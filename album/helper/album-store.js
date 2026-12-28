'use strict';
// The family's photos on the TV's own storage. Each photo is three files: the picture, a small one, and a note of what
// Home needs to know. The note is written last and removed first, so a photo is there completely or not at all, whatever
// happens to the power. Plain Node 8, nothing to install.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), cp = require('child_process');
const LIMIT = { photos: 150, bytes: 400e6, leave: 200e6, big: 6e6, small: 6e5 };
const SHAPE = 3840 / 2280, MONTHS = 'January February March April May June July August September October November December'.split(' ');
const fail = (code, status) => Object.assign(Error(code), { code, status: status || 422 });

// Reads a JPEG piece by piece and writes a new one from only the pieces needed to draw it. Location, camera, dates, notes,
// hidden thumbnails and anything tucked in after the picture are never copied. Anything that is not a whole JPEG is refused.
function clean(b) {
  const out = [Buffer.from([0xff, 0xd8])]; let p = 2, w = 0, h = 0, drawn = false, tables = false;
  if (b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8) throw fail('not-a-photo');
  for (;;) {
    if (b[p] !== 0xff) throw fail('not-a-photo');
    while (b[p] === 0xff) p++;
    const m = b[p++];
    if (m === undefined) throw fail('not-whole');
    if (m === 0xd9) break;
    if (m === 0 || m === 1 || m >= 0xd0 && m <= 0xd8 || p + 2 > b.length) throw fail('not-a-photo');
    const n = b.readUInt16BE(p), end = p + n;
    if (n < 2 || end > b.length) throw fail('not-whole');
    if (m === 0xc0 || m === 0xc1 || m === 0xc2) {
      if (w || n < 8 || b[p + 2] !== 8 || b[p + 7] !== 3 && b[p + 7] !== 1 || n !== 8 + 3 * b[p + 7]) throw fail('not-a-photo');
      h = b.readUInt16BE(p + 3); w = b.readUInt16BE(p + 5);
      if (!w || !h || w > 3840 || h > 2280) throw fail('wrong-size');
    } else if (m === 0xdb) tables = true;
    else if (m === 0xee) { // says how the colors are stored; only that one number is kept
      if (n >= 14 && b.toString('latin1', p + 2, p + 7) === 'Adobe') { const a = Buffer.alloc(16); a[0] = 0xff; a[1] = 0xee; a[3] = 14; a.write('Adobe', 4, 'latin1'); a[10] = 100; a[15] = b[p + 13] ? 1 : 0; out.push(a); }
      p = end; continue;
    } else if (m >= 0xe0 && m <= 0xef || m === 0xfe) { p = end; continue; }
    else if (m !== 0xc4 && m !== 0xdd && m !== 0xda) throw fail('not-a-photo');
    if (m === 0xda && (!w || !tables)) throw fail('not-a-photo');
    const from = p - 2; p = end;
    if (m === 0xda) { // the picture itself runs until the next real marker
      drawn = true;
      for (;;) {
        p = b.indexOf(0xff, p);
        if (p < 0 || p + 1 >= b.length) throw fail('not-whole');
        const x = b[p + 1];
        if (x === 0 || x >= 0xd0 && x <= 0xd7) p += 2; else if (x === 0xff) p++; else break;
      }
    }
    if (b[from] !== 0xff) throw fail('not-a-photo');
    out.push(b.slice(from, p));
  }
  if (!w || !drawn) throw fail('not-a-photo');
  out.push(Buffer.from([0xff, 0xd9]));
  return { data: Buffer.concat(out), width: w, height: h };
}

// What the sender says about a photo. Everything is checked against what it may be, and nothing else is kept.
function facts(x) {
  const color = c => typeof c === 'string' && /^#[0-9a-f]{6}$/.test(c), m = /^(\d{4})-(\d\d)$/.exec(x.taken || '');
  if (!color(x.tone) || !color(x.wall) || !/^(bright|dusk|dark)$/.test(x.light) || !Array.isArray(x.lum) || x.lum.length !== 4 || !x.lum.every(v => typeof v === 'number' && v >= 0 && v <= 1) || !/^[0-9a-f]{16,64}$/.test(x.print)) throw fail('bad-facts');
  const year = m && +m[1], month = m && +m[2], good = m && year > 1825 && year <= new Date().getFullYear() + 1 && month > 0 && month < 13;
  return { title: good ? MONTHS[month - 1] + ' ' + year : '', tone: x.tone, wall: x.wall, light: x.light, lum: x.lum.map(v => Math.round(v * 1000) / 1000), print: x.print };
}

module.exports = function (dir, options) {
  const o = Object.assign({}, LIMIT, options), photos = new Map(); let line = Promise.resolve(), bytes = 0, rev = 0, room = null, roomAt = 0;
  const file = n => path.join(dir, n), P = f => new Promise((ok, no) => f((e, v) => e ? no(e) : ok(v)));
  const gone = n => P(d => fs.unlink(file(n), () => d()));
  const inLine = f => { const r = line.then(f); line = r.catch(() => {}); return r; };
  const read = () => {
    photos.clear(); bytes = 0;
    for (const n of fs.readdirSync(dir)) {
      const m = /^([0-9a-f]{16})\.json$/.exec(n); if (!m) continue;
      try {
        const x = JSON.parse(fs.readFileSync(file(n), 'utf8'));
        if (fs.statSync(file(m[1] + '.jpg')).size !== x.big || fs.statSync(file(m[1] + '-s.jpg')).size !== x.small) continue;
        photos.set(m[1], Object.assign(facts(Object.assign({}, x, { taken: '' })), { id: m[1], title: String(x.title || ''), added: +x.added || 0, big: x.big, small: x.small })); bytes += x.big + x.small;
      } catch (e) {}
    }
    rev++;
  };
  fs.existsSync(dir) || fs.mkdirSync(dir, 0o700);
  read();
  // A write that the power cut short, or a photo removed a moment before it.
  const tidy = () => fs.readdirSync(dir).forEach(n => { const m = /^([0-9a-f]{16})(-s)?\.(jpg|json)$/.exec(n); if (/^new-/.test(n) || m && !photos.has(m[1])) try { fs.unlinkSync(file(n)); } catch (e) {} });

  // On the disk for certain before it is given its real name.
  const write = async (name, data) => {
    const t = file('new-' + name), fd = await P(d => fs.open(t, 'w', 0o600, d));
    try { let at = 0; while (at < data.length) at += await P(d => fs.write(fd, data, at, data.length - at, at, d)); await P(d => fs.fsync(fd, d)); } finally { await P(d => fs.close(fd, () => d())); }
    await P(d => fs.rename(t, file(name), d));
  };
  const free = o.free !== undefined ? async () => o.free : (() => P(d => cp.execFile('df', ['-k', dir], { timeout: 3000 }, (e, s) => { const m = /(\d+)\s+(\d+)\s+(-?\d+)\s+\d+%/.exec(e ? '' : s.split('\n').slice(1).join(' ')); d(null, m ? m[3] * 1024 : null); })));
  // How much may still be added: what this folder is allowed, or what the TV has to spare, whichever is less.
  const spare = async () => {
    if (!roomAt || Date.now() - roomAt > 20000 || Date.now() < roomAt) { const f = await free(); room = f === null ? Infinity : f - o.leave; roomAt = Date.now(); }
    return Math.min(o.bytes - bytes, room);
  };
  const info = async () => { const s = await spare(); return { count: photos.size, limit: o.photos, room: Math.max(0, Math.min(o.photos - photos.size, Math.floor(s / 3e6))), rev }; };

  return {
    LIMIT: o, read, tidy, info, rev: () => rev,
    list: () => [...photos.values()].sort((a, b) => b.added - a.added),
    has: id => photos.has(id),
    have: prints => { const all = new Set([...photos.values()].map(x => x.print)); return prints.filter(p => all.has(p)); },
    path: (id, small) => file(id + (small ? '-s' : '') + '.jpg'),
    size: (id, small) => (photos.get(id) || {})[small ? 'small' : 'big'],
    add: (said, bigFile, smallFile) => inLine(async () => {
      const f = facts(said), twin = [...photos.values()].find(x => x.print === f.print);
      if (twin) return { id: twin.id, already: true };
      if (photos.size >= o.photos) throw fail('full', 409);
      const big = clean(bigFile), small = clean(smallFile), ok = (x, least) => x.width >= least && Math.abs(x.width / x.height / SHAPE - 1) < .012;
      if (!ok(big, 1280) || !ok(small, 640) || small.width > 960) throw fail('wrong-size');
      const total = big.data.length + small.data.length, id = crypto.createHash('sha1').update(big.data).digest('hex').slice(0, 16);
      if (photos.has(id)) return { id, already: true };
      if (await spare() < total) throw fail('no-space', 507);
      const x = Object.assign(f, { id, added: Date.now(), big: big.data.length, small: small.data.length });
      while ([...photos.values()].some(p => p.added === x.added)) x.added++;
      try { await write(id + '.jpg', big.data); await write(id + '-s.jpg', small.data); await write(id + '.json', Buffer.from(JSON.stringify(x))); }
      catch (e) { for (const n of ['.json', '.jpg', '-s.jpg']) { await gone('new-' + id + n); await gone(id + n); } roomAt = 0; throw e.code === 'ENOSPC' || e.code === 'EDQUOT' ? fail('no-space', 507) : fail('not-saved', 500); }
      photos.set(id, x); bytes += total; if (room !== null) room -= total; rev++;
      return { id };
    }),
    // It leaves the list at once. The files go a little later, so a TV that is showing it has time to move on.
    remove: ids => inLine(async () => {
      let n = 0;
      for (const id of ids) { const x = photos.get(id); if (!x) continue; await gone(id + '.json'); photos.delete(id); bytes -= x.big + x.small; roomAt = 0; n++;
        const last = () => { if (photos.has(id)) return; gone(id + '.jpg'); gone(id + '-s.jpg'); }; if (o.linger === 0) last(); else setTimeout(last, o.linger || 15000); }
      if (n) rev++; return n;
    })
  };
};
module.exports.clean = clean; module.exports.facts = facts; module.exports.LIMIT = LIMIT;
