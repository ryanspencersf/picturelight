'use strict';
// Album in the Home Helper. Serves the photos to Home on this TV alone (127.0.0.1, behind a key that only Home is given),
// and starts the door for phones when Home shows the code. Nothing in here may throw: the Home button lives next door.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), cp = require('child_process');
module.exports = function (o) {
  const log = x => { try { if (o.log) o.log(x); } catch (e) {} }, dir = path.join(o.dir, 'album'); let store, key, port = 0, child = null, state = { open: false }, waiting = [], stale = false;
  try {
    store = require('./album-store')(dir, o.store); store.tidy();
    // The key stays the same from day to day, so Home can show a photo before the helper has said a word.
    try { key = fs.readFileSync(path.join(dir, 'key'), 'utf8').trim(); } catch (e) {}
    if (!/^[0-9a-f]{32}$/.test(key || '')) { key = crypto.randomBytes(16).toString('hex'); fs.writeFileSync(path.join(dir, 'new-key'), key, { mode: 0o600 }); fs.renameSync(path.join(dir, 'new-key'), path.join(dir, 'key')); }
  } catch (e) { log({ event: 'album-unavailable', reason: String(e.code || e.message) }); return { params: () => undefined, isOpen: () => false, close: () => {}, stop: () => {} }; }

  function settle(s) { state = s; waiting.splice(0).forEach(f => f()); }
  function shut() { const c = child; if (!c) return; child = null; over(); settle({ open: false }); try { c.send('close', () => {}); } catch (e) {} setTimeout(() => { try { c.kill('SIGKILL'); } catch (e) {} }, 1500); }
  // The list is read again only when somebody asks for it. Files of removed photos go once nobody can be showing them.
  function over() { stale = true; setTimeout(() => { if (!child) try { store.read(); stale = false; store.tidy(); } catch (e) {} }, 15000); }
  function open(done) {
    if (o.awake && !o.awake()) return done(); if (child && state.open) return done(); waiting.push(done); if (child) return;
    try { child = cp.fork(path.join(__dirname, 'album-door.js'), [JSON.stringify({ dir, store: o.store, net: o.net, ports: o.ports, time: o.time })], { execArgv: ['--max-old-space-size=48'], stdio: ['ignore', 'ignore', 'ignore', 'ipc'] }); }
    catch (e) { child = null; return settle({ open: false, error: 'no-door' }); }
    const c = child, ended = error => { clearTimeout(slow); if (child !== c) return; child = null; over(); settle({ open: false, error, closed: state.closed }); }, slow = setTimeout(() => { try { c.kill('SIGKILL'); } catch (e) {} ended('no-door'); }, 8000);
    c.on('message', m => { if (child !== c) return; if (m.state) { clearTimeout(slow); if (m.state.rev !== state.rev) stale = true; if (m.state.open) settle(m.state); } if (m.closed) { log({ event: 'album-door-closed', reason: m.closed, detail: m.detail }); state = { open: false, closed: m.closed }; } if (m.failed) state.error = m.failed; });
    c.on('error', () => ended('no-door')); c.on('exit', () => ended(state.error || (state.open ? 'no-door' : undefined)));
  }

  const photos = () => { if (stale) { stale = false; try { store.read(); } catch (e) {} } return store.list().map(x => ({ id: x.id, title: x.title, tone: x.tone, wall: x.wall, light: x.light, lum: x.lum })); };
  function answer(q, r) {
    const say = (s, x) => { const b = Buffer.from(JSON.stringify(x)); r.writeHead(s, { 'Content-Type': 'application/json', 'Content-Length': b.length, 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }); r.end(b); };
    const from = String(q.socket.remoteAddress).replace('::ffff:', ''), m = /^\/([0-9a-f]{32})\/(.*)$/.exec(q.url); q.resume();
    if (from !== '127.0.0.1' || q.headers.host !== '127.0.0.1:' + port || !m || !crypto.timingSafeEqual(Buffer.from(m[1]), Buffer.from(key))) { r.writeHead(403); return r.end(); }
    const p = /^photo\/([0-9a-f]{16})(-s)?\.jpg$/.exec(m[2]), all = () => Object.assign({ photos: photos() }, state);
    if (p && q.method === 'GET') { const f = fs.createReadStream(store.path(p[1], !!p[2])); f.on('open', fd => fs.fstat(fd, (e, s) => { if (e) return f.destroy(), r.destroy(); r.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': s.size, 'Cache-Control': 'private, max-age=86400', 'Access-Control-Allow-Origin': '*' }); f.pipe(r); })); f.on('error', () => { if (r.headersSent) r.destroy(); else { r.writeHead(404); r.end(); } }); r.on('close', () => f.destroy()); return; }
    if (m[2] === 'list' && q.method === 'GET') return say(200, all());
    if (m[2] === 'open' && q.method === 'POST') return open(() => say(200, all()));
    if (m[2] === 'beat' && q.method === 'POST') { if (o.awake && !o.awake()) shut(); else if (child) try { child.send('beat', () => {}); } catch (e) {} return say(200, state); }
    if (m[2] === 'close' && q.method === 'POST') { shut(); return say(200, {}); }
    r.writeHead(404); r.end();
  }
  const ports = (o.localPorts || [8425, 8426, 8427, 0]).slice(); let server;
  (function next() {
    if (!ports.length) return log({ event: 'album-unavailable', reason: 'no port' }); let up = false; const s = server = http.createServer((q, r) => { try { answer(q, r); } catch (e) { try { r.destroy(); } catch (x) {} } });
    s.on('error', e => { if (!up) next(); else log({ event: 'album-error', reason: String(e.code) }); }); s.on('clientError', (e, x) => x.destroy());
    s.listen(ports.shift(), '127.0.0.1', () => { up = true; port = s.address().port; log({ event: 'album-ready', photos: store.list().length }); if (o.ready) o.ready(); });
  })();
  return {
    // Goes to Home with everything else it is told when it is opened.
    params: () => port ? { port, key } : undefined,
    isOpen: () => !!(child && state.open), close: shut, stop: () => { shut(); try { server.close(); } catch (e) {} }
  };
};
