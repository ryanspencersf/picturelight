'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), EventEmitter = require('events');
const openState = require('../app/state'), createBoot = require('../service/boot'), ssap = require('../app/ssap');
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'helper-'));

test('damaged state falls back to defaults and is set aside', () => {
  const dir = temp(), logs = [], state = openState(dir, x => logs.push(x));
  fs.writeFileSync(dir + '/ssap-key.json', '{"key":');
  fs.writeFileSync(dir + '/settings.json', '[]');
  assert.equal(state.key(), null);
  assert.equal(state.keepSource(), false);
  assert.equal(logs.length, 2);
  assert.ok(fs.existsSync(dir + '/ssap-key.json.damaged'));
  state.saveKey('k');
  assert.equal(state.key(), 'k');
});

test('stop file: set, cleared, and assumed present when unreadable', () => {
  const dir = temp(), state = openState(dir, () => {});
  assert.equal(state.blocked(), false);
  state.block();
  assert.equal(state.blocked(), true);
  state.unblock();
  assert.equal(state.blocked(), false);
  fs.writeFileSync(dir + '/file', '');
  assert.equal(openState(dir + '/file', () => {}).blocked(), true);
});

test('power-on start: once per boot, never when off or unmarkable', () => {
  const dir = temp(), files = { bootId: dir + '/id', marker: dir + '/marker', enabled: dir + '/enabled' };
  const boot = createBoot(files);
  fs.writeFileSync(files.bootId, 'one\n');
  assert.equal(boot.claim(), false, 'off until turned on');
  boot.enable(true);
  assert.equal(boot.claim(), false, 'already running in this boot');
  fs.unlinkSync(files.marker);                     // power cut, same boot id
  assert.equal(boot.claim(), true);
  assert.equal(boot.claim(), false);
  fs.writeFileSync(files.bootId, 'two\n');
  assert.equal(boot.claim(), true);
  boot.enable(false);
  fs.writeFileSync(files.bootId, 'three\n');
  assert.equal(boot.claim(), false);
  boot.enable(true);
  assert.equal(createBoot(Object.assign({}, files, { marker: dir + '/none/marker' })).claim(), false);
});

function connect(t, key, mayAsk) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const seen = { sockets: [], front: [], apps: [], lost: 0, saved: [], logs: [] };
  class Socket extends EventEmitter {
    constructor(url) { super(); this.url = url; this.sent = []; seen.sockets.push(this); }
    send(x) { this.sent.push(JSON.parse(x)); }
    ping() {}
    terminate() { this.emit('close'); }
    get(m) { this.emit('message', typeof m === 'string' ? m : JSON.stringify(m)); }
  }
  ssap({ WebSocket: Socket, addresses: () => ['10.0.0.2'], readKey: () => key,
    saveKey: k => seen.saved.push(k), log: x => seen.logs.push(x) },
  { foreground: x => seen.front.push(x), power: () => {}, apps: x => seen.apps.push(x), lost: () => { seen.lost++; } }, mayAsk);
  return seen;
}

test('screen connection: reads the app in front and a short app list, and reconnects', t => {
  const seen = connect(t, 'k', false), s = seen.sockets[0];
  s.emit('open');
  assert.equal(s.sent[0].payload['client-key'], 'k');
  s.get({ type: 'registered', payload: { 'client-key': 'k' } });
  s.get('not json');
  s.get('null');
  s.get({ id: 'front', type: 'response', payload: { appId: 'netflix' } });
  s.get({ id: 'apps', type: 'response', payload: { launchPoints: [
    { id: 'a', title: 'A', iconColor: '#123456' }, { id: 'b', title: 'B', hidden: true }, null] } });
  assert.deepStrictEqual(seen.front, ['netflix']);
  assert.deepStrictEqual(seen.apps, [[['a', 'A', '#123456']]]);
  assert.deepStrictEqual(seen.saved, []);
  t.mock.timers.tick(5000);
  t.mock.timers.tick(5000);                        // no pong: dropped
  assert.equal(seen.lost, 1);
  t.mock.timers.tick(2000);
  assert.equal(seen.sockets.length, 2);
});

test('pairing is asked for only when the owner opened the helper', t => {
  assert.equal(connect(t, null, false).sockets.length, 0);
  t.mock.timers.reset();
  const seen = connect(t, null, true), s = seen.sockets[0];
  s.emit('open');
  s.get({ id: 'register', type: 'response', payload: { pairingType: 'PROMPT', returnValue: true } });
  s.get({ type: 'registered', payload: { 'client-key': 'new' } });
  assert.deepStrictEqual(seen.saved, ['new']);
  t.mock.timers.reset();
  const withdrawn = connect(t, 'old', false);
  withdrawn.sockets[0].get({ id: 'register', payload: { pairingType: 'PROMPT' } });
  t.mock.timers.tick(600000);
  assert.equal(withdrawn.sockets.length, 1, 'no unattended question');
});
