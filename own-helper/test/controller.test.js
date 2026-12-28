'use strict';
const test = require('node:test'), assert = require('node:assert');
const fakeTv = require('./fake-tv');
const HOME = fakeTv.HOME, LG = fakeTv.LG, APP = fakeTv.APP;
const loaded = title => [{ id: HOME, title: title || 'Home' }];

test('Home press opens Home, with the app underneath and the app list', () => {
  const tv = fakeTv().ready();
  tv.controller.apps([['netflix', 'Netflix', '#000']]);
  tv.home();
  assert.deepStrictEqual(tv.launches[0].params,
    { reason: 'home', over: true, under: APP, apps: [['netflix', 'Netflix', '#000']] });
  tv.home();                                       // while the first is still opening
  assert.equal(tv.homes('home').length, 1);
  tv.advance(100);
  tv.home();
  assert.equal(tv.homes('home').length, 2);
});

test('Home still works when nothing is known about the screen', () => {
  const tv = fakeTv().ready();
  tv.controller.screenLost();
  tv.home();
  assert.deepStrictEqual(tv.homes('home')[0].params, { reason: 'home', over: false, under: null });
});

test('locked Home (package updating): LG Home answers, ours retries, helper stays alive', () => {
  const tv = fakeTv().ready();
  tv.reply = call => call.id === LG;               // -102 "app is locked" for ours
  tv.home();
  tv.advance(50);
  assert.equal(tv.lgs().length, 1);
  tv.controller.foreground(LG);
  tv.advance(10000);                               // retries at 2 s and 4 s more
  assert.equal(tv.homes('home').length, 3);
  assert.equal(tv.lgs().length, 1, 'LG Home is asked for once per press');
  tv.reply = () => true;                           // update finished
  tv.advance(10000);
  assert.equal(tv.homes('home').length, 4);
  tv.advance(120000);
  assert.equal(tv.homes('home').length, 4, 'no retry after success');
  assert.deepStrictEqual(tv.exits, []);
  assert.equal(tv.files.blocked, false);
  assert.equal(tv.relays.length, 1);
});

test('locked for a long time: retries are bounded and every new press still works', () => {
  const tv = fakeTv().ready();
  tv.reply = call => call.id === LG;
  for (let i = 0; i < 6; i++) { tv.home(); tv.advance(50); tv.controller.foreground(LG); tv.advance(3000); }
  assert.equal(tv.lgs().length, 6);
  tv.advance(600000);
  const after = tv.homes('home').length;
  tv.advance(600000);
  assert.equal(tv.homes('home').length, after);
  assert.deepStrictEqual(tv.exits, []);
  tv.reply = () => true;
  tv.home();
  assert.equal(tv.homes('home').length, after + 1);
});

test('a retry never covers an app opened meanwhile', () => {
  const tv = fakeTv().ready();
  tv.reply = call => call.id === LG;
  tv.home();
  tv.advance(50);
  tv.controller.foreground(LG);
  tv.controller.foreground('youtube');
  tv.reply = () => true;
  tv.advance(60000);
  assert.equal(tv.homes('home').length, 1);
});

test('if neither Home opens, webOS gets the key for a minute, then we take it back', () => {
  const tv = fakeTv().ready();
  tv.reply = () => false;
  tv.home();
  tv.advance(100);
  assert.ok(tv.relay().sent.includes('D'));
  assert.ok(!tv.relay().sent.includes('E'));
  tv.advance(61000);
  assert.ok(tv.relay().sent.includes('E'));
  assert.deepStrictEqual(tv.exits, []);
});

test('preload: once the app settles, at most three tries, reset by a Home press', () => {
  const tv = fakeTv().ready();
  tv.loaded = [];
  tv.controller.foreground('youtube');
  tv.advance(400);
  assert.equal(tv.preloads().length, 0);
  tv.advance(1000);
  assert.deepStrictEqual(tv.preloads()[0].params, { preload: true });
  tv.advance(28000);
  assert.equal(tv.preloads().length, 1);
  tv.advance(600000);
  assert.equal(tv.preloads().length, 3);
  tv.home();
  tv.advance(3000);
  assert.equal(tv.preloads().length, 4);
});

test('no preload when Home is loaded, the list is unknown, or LG Home is in front', () => {
  for (const [list, front] of [[loaded(), 'youtube'], [null, 'youtube'], [[], LG]]) {
    const tv = fakeTv().ready('com.webos.app.hdmi1');
    tv.loaded = list;
    tv.controller.foreground(front);
    tv.advance(120000);
    assert.equal(tv.preloads().length, 0);
  }
});

test('handover: Home is told only about the app it is waiting for', () => {
  const tv = fakeTv().ready();
  tv.loaded = loaded('opening:youtube');
  tv.controller.foreground('youtube');
  tv.advance(500);
  assert.deepStrictEqual(tv.launches.map(l => l.params), [{ opened: 'youtube' }]);
  tv.controller.foreground('spotify');
  tv.advance(500);
  assert.equal(tv.launches.length, 1);
});

test('screensaver: Home shown in time, LG told no', () => {
  const tv = fakeTv().ready();
  tv.controller.saver({ state: 'Active', timestamp: 'a' });
  tv.advance(20);
  assert.deepStrictEqual(tv.launches[0].params, { saver: true, over: true, under: APP });
  tv.advance(5000);
  assert.deepStrictEqual(tv.answers, [['a', false]]);
});

test('screensaver: refused or silent launch lets LG show its own', () => {
  const tv = fakeTv().ready();
  tv.reply = () => false;
  tv.controller.saver({ state: 'Active', timestamp: 'a' });
  tv.advance(20);
  tv.reply = () => undefined;
  tv.controller.saver({ state: 'Active', timestamp: 'b' });
  tv.advance(1600);
  assert.deepStrictEqual(tv.answers, [['a', true], ['b', true]]);
});

test('screensaver: a late Home is taken away, unless a press has opened it since', () => {
  const tv = fakeTv().ready();
  tv.reply = () => undefined;
  tv.controller.saver({ state: 'Active', timestamp: 'a' });
  tv.advance(2000);
  tv.launches[0].done(true);
  assert.deepStrictEqual(tv.closed, [HOME]);
  tv.controller.saver({ state: 'Active', timestamp: 'b' });
  tv.advance(2000);
  tv.reply = () => true;
  tv.home();
  tv.launches[1].done(true);
  assert.deepStrictEqual(tv.closed, [HOME]);
  assert.deepStrictEqual(tv.answers, [['a', true], ['b', true]]);
});

test('screensaver: always answered, even when we cannot act', () => {
  const tv = fakeTv();
  tv.controller.start();
  tv.controller.saver({ state: 'Active', timestamp: 1 });
  tv.controller.saver({ returnValue: true, subscribed: true });   // registration, not a request
  assert.deepStrictEqual(tv.answers, [[1, true]]);
});

test('power-on: Home replaces LG Home, but not an app or input', () => {
  for (const [front, count] of [[LG, 1], ['com.webos.app.hdmi1', 0], [APP, 0]]) {
    const tv = fakeTv();
    tv.controller.start();
    tv.relay().say('READY');
    tv.controller.foreground(front);
    tv.advance(20000);
    assert.equal(tv.homes('startup').length, count, front);
  }
  const blind = fakeTv();
  blind.controller.start();
  blind.relay().say('READY');
  blind.advance(11000);
  assert.equal(blind.homes('startup').length, 0);
  blind.advance(2000);
  assert.equal(blind.homes('startup').length, 1);
});

test('power-on: a refused first launch is retried', () => {
  const tv = fakeTv();
  tv.reply = () => false;
  tv.controller.start();
  tv.relay().say('READY');
  tv.controller.foreground(LG);
  tv.advance(3000);
  tv.reply = () => true;
  tv.advance(10000);
  assert.equal(tv.homes('startup').length, 2);
  assert.equal(tv.lgs().length, 0);
});

test('sleep and wake: quiet while asleep, Home once after wake', () => {
  const tv = fakeTv().ready();
  tv.loaded = [];
  tv.controller.power({ state: 'Active Standby' });
  tv.advance(3600000);
  assert.equal(tv.launches.length, 0);
  tv.controller.power({ state: 'Active', processing: 'Screen On' });
  tv.controller.foreground('');
  tv.advance(2000);
  assert.equal(tv.homes('wake').length, 0);
  tv.controller.power({ state: 'Active' });
  tv.controller.foreground(LG);
  tv.advance(1000);
  assert.equal(tv.homes('wake').length, 0, 'webOS may still be restoring the last screen');
  tv.advance(1000);
  assert.equal(tv.homes('wake').length, 1);
  tv.advance(60000);
  assert.equal(tv.homes('wake').length, 1);
});

test('wake on an input: Home opens, unless the owner chose to stay', () => {
  for (const keepSource of [false, true]) {
    const tv = fakeTv({ keepSource: keepSource }).ready('com.webos.app.hdmi1');
    tv.controller.power({ state: 'Suspend' });
    tv.controller.power({ state: 'Active' });
    tv.advance(3000);
    assert.equal(tv.homes('wake').length, keepSource ? 0 : 1);
  }
});

test('wake is recognised when the connection and remote dropped on the way down', () => {
  const tv = fakeTv().ready();
  tv.controller.power({ state: 'Request Power Off' });
  tv.controller.screenLost();
  tv.relay().say('INPUT_WAIT');
  tv.controller.power({ state: 'Active' });
  tv.controller.foreground(LG);
  tv.relay().say('READY');
  tv.advance(3000);
  assert.equal(tv.homes('wake').length, 1);
  assert.equal(tv.relays.length, 1);
});

test('an app that closes to LG Home returns to ours; LG Home by itself does not', () => {
  const tv = fakeTv().ready();
  tv.controller.foreground('');
  tv.advance(500);
  tv.controller.foreground(LG);
  tv.advance(1500);
  assert.equal(tv.homes('return').length, 1);
  tv.controller.foreground(HOME);
  tv.controller.foreground(LG);
  tv.advance(5000);
  assert.equal(tv.homes('return').length, 1);
});

test('relay crash: keys released, restarted, no surprise Home', () => {
  const tv = fakeTv().ready();
  tv.relay().close(null, 'SIGSEGV');
  tv.advance(2000);
  assert.equal(tv.cleanups, 1);
  assert.equal(tv.relays.length, 2);
  tv.relay().say('READY');
  tv.advance(5000);
  assert.equal(tv.launches.length, 0);
  tv.home();
  assert.equal(tv.homes('home').length, 1);
});

test('relay crashing repeatedly: after three restarts LG keeps the button', () => {
  const tv = fakeTv().ready();
  for (let i = 0; i < 4; i++) { tv.relay().close(null, 'SIGSEGV'); tv.advance(2000); }
  assert.equal(tv.relays.length, 4);
  assert.deepStrictEqual(tv.exits, [0]);
  assert.equal(tv.files.blocked, true);
  assert.deepStrictEqual(tv.boot, [false]);
});

test('a fault the relay marked as final is not retried', () => {
  const tv = fakeTv().ready();
  tv.files.blocked = true;
  tv.relay().say('EXIT 26');
  tv.relay().close(26);
  tv.advance(5000);
  assert.equal(tv.relays.length, 1);
  assert.deepStrictEqual(tv.exits, [0]);
});

test('failed key release stops instead of restarting', () => {
  const tv = fakeTv().ready();
  tv.cleanupOk = false;
  tv.relay().close(null, 'SIGSEGV');
  tv.advance(10000);
  assert.equal(tv.relays.length, 1);
  assert.deepStrictEqual(tv.exits, [0]);
});

test('silent relay is killed; our own delay is not blamed on it', () => {
  const tv = fakeTv().ready();
  tv.freeze(5000);
  tv.advance(2000);
  assert.equal(tv.relays.length, 1);
  tv.relayAnswers = false;
  tv.advance(5500);
  assert.equal(tv.relays.length, 2);
});

test('remote not connected yet: waits as long as needed', () => {
  const tv = fakeTv();
  tv.controller.start();
  tv.relay().say('INPUT_WAIT');
  tv.advance(600000);
  assert.equal(tv.relays.length, 1);
  tv.relay().say('READY');
  tv.home();
  assert.equal(tv.homes('home').length, 1);
});

test('three quick presses: LG Home after ours has settled, and it stays off', () => {
  const tv = fakeTv().ready();
  tv.reply = call => call.id === LG ? true : undefined;
  tv.home();
  tv.files.blocked = true;                         // written by the relay
  tv.relay().say('EXIT 27');
  tv.relay().close(27);
  tv.advance(1000);
  assert.equal(tv.lgs().length, 0, 'our Home is still opening');
  tv.launches[0].done(true);
  tv.advance(1000);
  assert.deepStrictEqual(tv.closed, [HOME]);
  assert.equal(tv.lgs().length, 1);
  assert.equal(tv.launches[tv.launches.length - 1].id, LG);
  assert.deepStrictEqual(tv.boot, [false]);
  assert.deepStrictEqual(tv.exits, [0]);
  assert.equal(tv.toasts.length, 1);
});

test('three presses still leave if our Home never answers', () => {
  const tv = fakeTv().ready();
  tv.reply = call => call.id === LG ? true : undefined;
  tv.home();
  tv.relay().say('EXIT 27');
  tv.relay().close(27);
  tv.advance(8000);
  assert.equal(tv.lgs().length, 1);
  assert.deepStrictEqual(tv.exits, [0]);
});

test('a stop file placed by hand stops it, even with a stuck relay', () => {
  for (const answers of [true, false]) {
    const tv = fakeTv().ready();
    tv.relayAnswers = answers;
    tv.files.blocked = true;
    tv.advance(6000);
    assert.equal(tv.relay().alive, false);
    assert.deepStrictEqual(tv.exits, [0]);
  }
});

test('after a stop, power-on stays off and opening the helper turns it on', () => {
  for (const latch of ['blocked', 'watchdog']) {
    const boot = fakeTv({ [latch]: true });
    boot.controller.start();
    assert.equal(boot.relays.length, 0);
    assert.deepStrictEqual(boot.exits, [0]);
  }
  const byHand = fakeTv({ blocked: true, automatic: false });
  byHand.controller.start();
  byHand.relay().say('READY');
  assert.equal(byHand.homes('start').length, 1);
  assert.equal(byHand.files.blocked, false);
});

test('duplicate start: the second copy leaves without touching anything', () => {
  const tv = fakeTv();
  tv.controller.start();
  tv.relay().say('EXIT 18');
  tv.relay().close(18);
  tv.advance(5000);
  assert.deepStrictEqual(tv.exits, [0]);
  assert.equal(tv.files.blocked, false);
  assert.equal(tv.cleanups, 0);
  assert.equal(tv.launches.length, 0);
  assert.deepStrictEqual(tv.boot, []);
});

test('damaged messages are ignored', () => {
  const tv = fakeTv().ready();
  tv.controller.power(null);
  tv.controller.power({});
  tv.controller.saver(null);
  tv.relay().say('HOMEHOME');
  tv.relay().say('');
  tv.advance(1000);
  assert.equal(tv.launches.length, 0);
});
