'use strict';
// A clock that only moves when told to, and a TV that records what it is asked.
const create = require('../app/controller');
const HOME = 'com.local.galleryhome', LG = 'com.webos.app.home', APP = 'netflix';

module.exports = function fakeTv(options) {
  options = options || {};
  let now = 1000, timers = [], order = 0;
  const tv = {
    launches: [], closed: [], answers: [], boot: [], relays: [], logs: [], toasts: [], cleanups: 0, exits: [],
    files: { blocked: !!options.blocked, watchdog: !!options.watchdog },
    loaded: [],                          // what the page list reports; null = unavailable
    reply: () => true,                   // answer to a launch; undefined = never answers
    relayAnswers: true, cleanupOk: true
  };
  const io = {
    now: () => now,
    after: (ms, run) => {
      const t = { at: now + ms, order: order++, run: run };
      timers.push(t);
      return () => { timers = timers.filter(x => x !== t); };
    },
    log: x => tv.logs.push(x),
    spawnRelay: on => {
      const relay = {
        sent: [], alive: true,
        say: line => on.line(line),
        close: (code, signal) => { if (relay.alive) { relay.alive = false; on.closed(code, signal || null); } }
      };
      tv.relays.push(relay);
      return {
        send: letter => {
          relay.sent.push(letter);
          if (letter === 'P' && tv.relayAnswers) io.after(1, () => relay.alive && relay.say('P'));
          if (letter === 'Q' && tv.relayAnswers) io.after(5, () => { tv.files.blocked = true; relay.close(0); });
        },
        kill: () => io.after(1, () => relay.close(null, 'SIGKILL'))
      };
    },
    cleanupRelay: done => { tv.cleanups++; io.after(5, () => done(tv.cleanupOk)); },
    launch: (id, params, preload, done) => {
      const call = { id: id, params: params, preload: preload, at: now, done: done };
      tv.launches.push(call);
      const answer = tv.reply(call);
      if (answer !== undefined) io.after(10, () => done(answer));
    },
    close: (id, done) => { tv.closed.push(id); io.after(5, () => done(true)); },
    pages: done => io.after(5, () => done(tv.loaded)),
    answerSaver: (stamp, allow) => tv.answers.push([stamp, allow]),
    setBoot: (on, done) => { tv.boot.push(on); done(true); },
    toast: x => tv.toasts.push(x),
    blocked: () => tv.files.blocked,
    watchdog: () => tv.files.watchdog,
    block: () => { tv.files.blocked = true; },
    unblock: () => { tv.files.blocked = tv.files.watchdog = false; },
    clearWatchdog: () => { tv.files.watchdog = false; },
    exit: code => { tv.exits.push(code); timers = []; }
  };
  tv.controller = create(io, {
    home: HOME, self: 'com.local.galleryhelper',
    automatic: options.automatic !== false, keepSource: options.keepSource === true
  });
  tv.advance = ms => {
    const end = now + ms;
    for (;;) {
      const next = timers.filter(t => t.at <= end).sort((a, b) => a.at - b.at || a.order - b.order)[0];
      if (!next) break;
      timers = timers.filter(t => t !== next);
      now = Math.max(now, next.at);
      next.run();
    }
    now = end;
  };
  // The whole process held up: time passes, nothing runs.
  tv.freeze = ms => { now += ms; };
  tv.relay = () => tv.relays[tv.relays.length - 1];
  tv.homes = reason => tv.launches.filter(l => l.id === HOME && l.params.reason === reason);
  tv.preloads = () => tv.launches.filter(l => l.preload);
  tv.lgs = () => tv.launches.filter(l => l.id === LG);
  tv.home = () => tv.relay().say('HOME');
  // Running, with an app in front and Home already loaded.
  tv.ready = front => {
    tv.controller.start();
    tv.relay().say('READY');
    tv.controller.foreground(front || APP);
    tv.loaded = [{ id: HOME, title: 'Home' }];
    tv.advance(3000);
    tv.launches.length = 0;
    return tv;
  };
  return tv;
};
Object.assign(module.exports, { HOME: HOME, LG: LG, APP: APP });
