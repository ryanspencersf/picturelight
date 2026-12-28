'use strict';
// The door: a small web page the TV offers to the home network, only while the code is on the TV's screen. It runs as a
// process of its own, so nothing a stranger sends can disturb the Home button, and ending the process shuts the door.
const http = require('http'), fs = require('fs'), os = require('os'), crypto = require('crypto'), path = require('path');
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', PORTS = [8420, 8421, 8422, 8423];
const T = { code: 5 * 60000, idle: 15 * 60000, longest: 2 * 3600000, beat: 12000, page: 6 };

const number = a => a.split('.').reduce((n, x) => n * 256 + +x, 0), plain = a => String(a || '').replace(/^::ffff:/, '');
const home = a => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a);
const sameNet = (a, net) => /^\d+\.\d+\.\d+\.\d+$/.test(a) && (number(a) & number(net.netmask)) === (number(net.address) & number(net.netmask));
// The TV's own address at home: Wi-Fi or cable, never a tunnel or a link straight to another device.
function network(all) {
  const found = [];
  Object.keys(all).forEach(n => { if (!/^(p2p|tun|tap|utun|docker|veth|bridge|br-|awdl|llw|ppp|rmnet|usb)/.test(n)) all[n].forEach(x => { if ((x.family === 'IPv4' || x.family === 4) && !x.internal && home(x.address)) found.push({ name: n, address: x.address, netmask: x.netmask }); }); });
  return found.sort((a, b) => /^e/.test(b.name) - /^e/.test(a.name))[0] || null;
}
function newCode() { let s = ''; while (s.length < 6) { const b = crypto.randomBytes(1)[0]; if (b < 248) s += LETTERS[b % 31]; } return s; }
const equal = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); };

module.exports = function (store, o) {
  const time = Object.assign({}, T, o.time), page = fs.readFileSync(path.join(__dirname, 'album-phone.html')), text = String(page);
  const hash = tag => { const m = new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>').exec(text); return "'sha256-" + crypto.createHash('sha256').update(m[1]).digest('base64') + "'"; };
  const POLICY = "default-src 'none'; script-src " + hash('script') + '; style-src ' + hash('style') + "; img-src blob:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";
  const now = () => { const t = process.hrtime(); return { wall: Date.now(), run: t[0] * 1000 + t[1] / 1e6 }; };
  // Whichever clock moved more: one stands still while the TV sleeps, the other can be set.
  const since = t => { const n = now(); return Math.max(Math.abs(n.wall - t.wall), n.run - t.run); };
  const phones = new Map(), wrong = new Map(), sockets = new Set(); let code = '', old = '', codeAt = now(), wrongs = 0, sending = 0, added = 0, used = now(), beat = now(), born = now(), net, host, server, shut = false, clock;
  const tell = () => { let left = 0; phones.forEach(p => { if (since(p.at) < 45000) left += p.left; }); if (o.tell) o.tell({ open: !shut, code, url: 'http://' + host + '/', host, phones: phones.size, added, left, rev: store.rev(), codeLeft: Math.max(0, Math.round((time.code - since(codeAt)) / 1000)) }); };
  const turn = () => { old = code; code = newCode(); codeAt = now(); wrong.clear(); wrongs = 0; };
  function close(why) { if (shut) return; shut = true; clearInterval(clock); if (server) server.close(); sockets.forEach(s => s.destroy()); phones.clear(); tell(); if (o.closed) o.closed(why); }
  function check() { if (shut) return true; if (since(beat) > time.beat) close('unseen'); else if (since(used) > time.idle) close('idle'); else if (since(born) > time.longest) close('long'); else if (since(codeAt) > time.code) { turn(); tell(); } return shut; }

  const base = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Cross-Origin-Resource-Policy': 'same-origin' };
  function send(r, status, body, more) { if (r.headersSent || r.finished) return; const b = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body)); r.writeHead(status, Object.assign({ 'Content-Type': 'application/json', 'Content-Length': b.length }, base, more)); r.end(b); }
  // An unwanted body is not read to its end: the answer goes out and the line is dropped.
  function refuse(q, r, status, error) { send(r, status, { error }, q.method === 'POST' ? { Connection: 'close' } : {}); if (q.method === 'POST' && !q.complete) { q.resume(); setTimeout(() => q.destroy(), 400); } }
  function body(q, most, done) {
    const n = +q.headers['content-length']; if (!(n >= 0 && n <= most) || q.headers['transfer-encoding']) return done(n > most ? 413 : 411);
    const parts = []; let got = 0, over = false; const end = (e, b) => { if (over) return; over = true; clearTimeout(slow); done(e, b); }, slow = setTimeout(() => { end(408); q.destroy(); }, 180000);
    q.on('data', d => { got += d.length; if (got > n) { end(413); return q.destroy(); } if (!over) parts.push(d); }); q.on('end', () => got === n ? end(null, Buffer.concat(parts, n)) : end(400)); ['aborted', 'error', 'close'].forEach(e => q.on(e, () => end(400)));
  }
  const small = (q, r, f) => body(q, 65536, (e, b) => { let x; if (!e) try { x = JSON.parse(b); } catch (y) {} if (!x || typeof x !== 'object') return refuse(q, r, e || 400, 'bad-request'); f(x); });

  function answer(q, r) {
    const from = plain(q.socket.remoteAddress);
    // Only this network, only by this address, and never on behalf of some other web page.
    if (check() || !sameNet(from, net) || q.headers.host !== host || q.headers.origin && q.headers.origin !== 'http://' + host) { r.writeHead(403, { Connection: 'close' }); return r.end(); }
    const at = q.method + ' ' + q.url;
    if (at === 'GET /') return send(r, 200, page, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': POLICY });
    if (at === 'POST /enter') return small(q, r, x => {
      const said = String(x.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
      if ((wrong.get(from) || 0) >= 5) return send(r, 429, { error: 'many' });
      if (!equal(said, code)) { const past = old && equal(said, old); if (!past) { wrong.set(from, (wrong.get(from) || 0) + 1); if (++wrongs >= 20) { turn(); tell(); } } return send(r, 403, { error: past ? 'old' : 'wrong' }); }
      if (phones.size >= 8) { const first = [...phones.keys()].sort((a, b) => phones.get(a).at.run - phones.get(b).at.run)[0]; if (since(phones.get(first).at) < 60000) return send(r, 503, { error: 'busy' }); phones.delete(first); }
      const key = crypto.randomBytes(24).toString('hex'); phones.set(key, { from, left: 0, at: now(), sending: false }); used = now(); tell(); send(r, 200, { key });
    });
    const me = phones.get(String(q.headers['x-album'] || '')); if (!me || me.from !== from) return refuse(q, r, 401, 'code');
    me.at = now();
    const state = more => store.info().then(i => send(r, 200, Object.assign(i, more)), () => send(r, 500, { error: 'not-saved' }));
    if (at === 'GET /state') return state();
    if (at === 'GET /list') return state({ photos: store.list().map(x => ({ id: x.id, title: x.title })) });
    const one = /^GET \/photo\/([0-9a-f]{16})$/.exec(at); if (one) return fs.readFile(store.path(one[1], true), (e, b) => e || !store.has(one[1]) ? send(r, 404, { error: 'gone' }) : send(r, 200, b, { 'Content-Type': 'image/jpeg' }));
    if (at === 'POST /have') return small(q, r, x => Array.isArray(x.prints) && x.prints.length <= 1000 ? send(r, 200, { have: store.have(x.prints) }) : send(r, 400, { error: 'bad-request' }));
    if (at === 'POST /left') return small(q, r, x => { me.left = Math.max(0, Math.min(9999, Math.floor(+x.left) || 0)); tell(); send(r, 200, {}); });
    if (at === 'POST /remove') return small(q, r, x => { if (!Array.isArray(x.ids) || x.ids.length > 1000) return send(r, 400, { error: 'bad-request' }); used = now(); store.remove(x.ids.filter(i => /^[0-9a-f]{16}$/.test(i))).then(n => { tell(); state({ removed: n }); }, () => send(r, 500, { error: 'not-saved' })); });
    if (at === 'POST /photo') {
      if (me.sending || sending >= 3) return refuse(q, r, 503, 'busy'); me.sending = true; sending++;
      const done = () => { me.sending = false; sending--; };
      return body(q, store.LIMIT.big + store.LIMIT.small + 4096, (e, b) => {
        if (e) { done(); return refuse(q, r, e, e === 413 ? 'too-big' : 'cut-off'); }
        used = now(); let x, n = b.slice(0, 4096).indexOf(10); try { x = JSON.parse(b.toString('utf8', 0, n)); } catch (y) {}
        const size = v => Number.isInteger(v) && v > 0;
        if (n < 2 || !x || x.v !== 1 || !size(x.big) || !size(x.small) || x.big > store.LIMIT.big || x.small > store.LIMIT.small || n + 1 + x.big + x.small !== b.length) { done(); return send(r, 422, { error: 'bad-request' }); }
        store.add(x, b.slice(n + 1, n + 1 + x.big), b.slice(n + 1 + x.big)).then(got => { done(); me.left = Math.max(0, Math.min(9999, Math.floor(+x.left) || 0)); if (!got.already) added++; tell(); return state(got); }, y => { done(); send(r, y.status || 500, { error: y.status ? y.code : 'not-saved' }); });
      });
    }
    refuse(q, r, 404, 'nothing-here');
  }

  function open(done) {
    net = o.net || network(os.networkInterfaces()); if (!net) return done('no-network'); const ports = (o.ports || PORTS).slice();
    (function next() {
      if (!ports.length) return done('no-door'); const port = ports.shift(); let settled = false;
      server = http.createServer((q, r) => { try { answer(q, r); } catch (e) { try { refuse(q, r, 500, 'not-saved'); } catch (x) {} } });
      server.maxConnections = 24; server.keepAliveTimeout = 8000; server.headersTimeout = 12000; server.setTimeout(25000, s => s.destroy());
      server.on('connection', s => { if (!sameNet(plain(s.remoteAddress), net)) return s.destroy(); sockets.add(s); s.on('close', () => sockets.delete(s)); }); server.on('clientError', (e, s) => s.destroy());
      server.on('error', () => { if (!settled) { settled = true; next(); } });
      server.listen(port, net.address, () => { settled = true; host = net.address + ':' + server.address().port; turn(); old = ''; beat = born = used = now(); clock = setInterval(check, Math.min(1000, time.beat / 4)); tell(); done(null); });
    })();
  }
  return { open, close, beat: () => { if (!check()) beat = now(); tell(); }, turn };
};
Object.assign(module.exports, { network, sameNet, newCode });

if (require.main === module) { // started by album.js
  const o = JSON.parse(process.argv[2]), store = require('./album-store')(o.dir, o.store), say = m => { if (process.connected) process.send(m, () => {}); }, leave = () => setTimeout(() => process.exit(0), 200);
  process.on('uncaughtException', e => { say({ closed: 'fault', detail: String(e && e.message) }); leave(); }); process.on('unhandledRejection', () => {});
  const door = module.exports(store, { net: o.net, ports: o.ports, time: o.time, tell: s => say({ state: s }), closed: why => { say({ closed: why }); leave(); } });
  process.on('disconnect', () => process.exit(0)); process.on('message', m => { if (m === 'beat') door.beat(); else if (m === 'close') door.close('asked'); });
  store.tidy(); door.open(e => { if (e) { say({ failed: e }); leave(); } });
}
