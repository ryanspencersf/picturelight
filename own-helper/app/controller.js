'use strict';
// The helper's decisions, with no TV access of its own. Everything outside comes in
// through `io` (see tv.js), so the tests can run it with a fake clock and a fake TV.
//
// The relay is the separate native program that holds the remote. If it stops, for any
// reason, Linux gives the remote back to webOS and LG's Home button works again.

const LG_HOMES = ['com.webos.app.home', 'com.webos.app.fullhome'];
const COVER = 'com.webos.app.cpcover'; // shown briefly between apps
const INPUT = /^com\.webos\.app\.(hdmi\d+|livetv|av\d*|comp\d*|externalinput\..+)$/;
const ASLEEP = ['Active Standby', 'Standby', 'Suspend', 'Power Off'];
const LEAVING = ['Request Power Off', 'Request Active Standby', 'Prepare Active Standby',
  'Request Suspend', 'Prepare Power Off'];

const TICK = 400;
const RELAY_SILENT = 2500;       // the relay itself gives up after 2000 without us
const RELAY_START = 8000;
const CRASHES_ALLOWED = 3;       // within CRASH_WINDOW
const CRASH_WINDOW = 600000;
const TRY_AGAIN = [2000, 4000, 8000, 16000, 30000]; // when webOS will not open Home
const YIELD = 60000;             // how long LG keeps the button if nothing opens
const PRELOAD_AGAIN = [30000, 120000, Infinity]; // wait after each try; its length is the limit

module.exports = function createController(io, options) {
  const home = options.home, self = options.self;
  let phase = 'down';            // down, starting, waiting (no remote yet), ready
  let relay = null, stopping = false, started = false;
  let crashes = [], lastTick = 0;
  let front = null, frontAt = 0, appLeftAt = null, lgHome = LG_HOMES[0], lgWanted = false;
  let apps = null, opening = false, turn = 0, lastPress = -Infinity;
  let asleep = false, leaving = false;
  let arrival = null;            // a reason to show Home without a key press
  let warm = { tries: 0, next: 0 }, checking = false;

  const isLG = id => LG_HOMES.indexOf(id) >= 0;
  const isApp = id => !!id && id !== COVER && id !== home && id !== self && !isLG(id);

  // Calls that never answer are normal on a TV. done() runs exactly once: with the
  // answer, or with undefined after `ms`. late() gets an answer that came after that.
  function within(ms, call, done, late) {
    let state = 'open';
    const cancel = io.after(ms, () => { state = 'late'; done(undefined); });
    call(value => {
      if (state === 'late' && late) late(value);
      if (state !== 'open') { state = 'closed'; return; }
      state = 'closed';
      cancel();
      done(value);
    });
  }

  // ---- The relay -------------------------------------------------------------------

  function startRelay() {
    const mine = relay = { reason: null, ackAt: io.now(), deadline: io.now() + RELAY_START, killed: false };
    phase = 'starting';
    mine.process = io.spawnRelay({
      line: text => { if (relay === mine) relayLine(mine, text); },
      closed: (code, signal) => { if (relay === mine) relayClosed(mine, code, signal); }
    });
  }

  function relayLine(mine, text) {
    const exit = /^EXIT (\d+)/.exec(text);
    if (text === 'P') { mine.ackAt = io.now(); return; }
    io.log({ event: 'relay', text: text });
    if (exit) { mine.reason = Number(exit[1]); phase = 'down'; return; }
    if (stopping || mine.killed || mine.reason !== null) return;
    if (text === 'INPUT_WAIT') {
      phase = 'waiting';
      mine.deadline = 0;
      mine.ackAt = io.now();
      if (leaving) asleep = true;
    } else if (text === 'READY') {
      phase = 'ready';
      mine.deadline = 0;
      mine.ackAt = io.now();
      io.clearWatchdog();
      if (!started) firstReady();
    } else if (text === 'HOME' && phase === 'ready') press('home');
  }

  function relayClosed(mine, code, signal) {
    relay = null;
    phase = 'down';
    io.log({ event: 'relay-closed', code: code, signal: signal, reason: mine.reason });
    if (stopping) return finish(signal || mine.killed);
    if (code === 18 && !started) {
      // Another copy already holds the remote. Leave it, and its state, alone.
      stopping = true;
      return io.exit(0);
    }
    if (mine.reason === 27 || code === 27) return stop('three-presses', true);
    // The relay writes the stop file itself for every fault that must not be retried.
    const crashed = (signal || mine.killed || code === 20) && !io.blocked();
    crashes = crashes.filter(at => io.now() - at < CRASH_WINDOW);
    if (!crashed || crashes.length >= CRASHES_ALLOWED) return stop('relay-fault', false, true);
    crashes.push(io.now());
    // Node 8 on the TV can abort if a process is started inside this callback.
    io.after(1, () => within(2500, io.cleanupRelay, ok => {
      if (stopping) return;
      if (ok !== true) return stop('cleanup-failed', false, true);
      io.after(1500, () => { if (!stopping) startRelay(); });
    }));
  }

  // ---- Showing Home ----------------------------------------------------------------

  function openHome(params, preload, ms, done, late) {
    if (apps) params.apps = apps;
    within(ms, answer => io.launch(home, params, preload, answer), done, late);
  }

  function press(reason) {
    if (phase !== 'ready' || stopping || opening) return;
    arrival = null;
    lgWanted = false;
    lastPress = io.now();
    warm = { tries: 0, next: 0 };
    show(reason, 0);
  }

  // webOS refuses to open Home while its package is being updated ("app is locked"),
  // and may refuse at power-on. That is never a reason to stop: LG's Home answers the
  // press, and ours takes over once it can, if nothing else was opened meanwhile.
  function show(reason, tries) {
    const mine = ++turn;
    opening = true;
    openHome({ reason: reason, over: isApp(front), under: front }, false, 5000, ok => {
      opening = false;
      if (ok === true || stopping) return;
      io.log({ event: 'home-failed', reason: reason, attempt: tries + 1, answered: ok === false });
      if (reason === 'home' && tries === 0) openLG(opened => { if (opened !== true) yieldButton(); });
      if (tries >= TRY_AGAIN.length) return;
      io.after(TRY_AGAIN[tries], () => {
        const free = !front || front === COVER || isLG(front);
        if (turn === mine && free && phase === 'ready' && !stopping && !opening) show(reason, tries + 1);
      });
    });
  }

  // Neither Home will open. Let the key itself through to webOS for a while.
  function yieldButton() {
    if (stopping || !relay) return;
    const mine = relay;
    io.log({ event: 'button-yielded' });
    mine.process.send('D');
    io.after(YIELD, () => { if (relay === mine && !stopping) mine.process.send('E'); });
  }

  function openLG(done) {
    lgWanted = true;
    within(3000, answer => io.launch(lgHome, {}, false, answer), done);
  }

  function firstReady() {
    started = true;
    if (options.automatic) arrival = { reason: 'startup', until: io.now() + 12000 };
    else press('start');
  }

  // After power-on, wake, or an app closing, wait until webOS shows what is in front.
  function checkArrival(now) {
    if (!arrival || phase !== 'ready' || opening) return;
    const reason = arrival.reason;
    if (front === home) arrival = null;
    else if (isLG(front)) {
      if (now - Math.max(frontAt, arrival.from || 0) >= (reason === 'return' ? 600 : 1500)) press(reason);
    } else if (isApp(front)) {
      const keep = reason !== 'wake' || (options.keepSource && INPUT.test(front));
      if (keep) arrival = null; else press(reason);
    } else if (now >= arrival.until) {
      if (reason === 'startup') press(reason); else arrival = null;
    }
  }

  // ---- Keeping a hidden Home ready -------------------------------------------------

  function mayPreload(now) {
    return phase === 'ready' && !stopping && !opening && !arrival && !asleep && isApp(front) &&
      now - frontAt >= 600 && now - lastPress >= 1500;
  }

  function checkPreload(now) {
    if (checking || now < warm.next || !mayPreload(now)) return;
    const mine = warm;
    checking = true;
    within(6000, io.pages, pages => {
      const at = io.now();
      checking = false;
      if (mine !== warm) return;
      if (!pages) { mine.next = at + 15000; return; }        // unknown is not "closed"
      if (pages.some(p => p.id === home)) {
        mine.next = at + (at - lastPress < 60000 ? 1500 : 15000);
        return;
      }
      if (!mayPreload(at)) return;
      mine.next = at + PRELOAD_AGAIN[mine.tries++];
      io.log({ event: 'preload', attempt: mine.tries });
      openHome({ preload: true }, true, 15000, ok => io.log({ event: 'preload-result', ok: ok === true }));
    });
  }

  // Home shows the opening app's colour, and names that app in its page title. Tell it
  // when the app is really in front. If this is missed, Home leaves by itself.
  function handOver(id) {
    io.after(350, () => within(6000, io.pages, pages => {
      if (stopping || front !== id || !pages) return;
      if (pages.some(p => p.id === home && p.title === 'opening:' + id)) {
        io.launch(home, { opened: id }, false, () => {});
      }
    }));
  }

  // ---- Stopping --------------------------------------------------------------------

  // Every deliberate stop is remembered, so the next power-on does not undo it.
  function stop(why, showLG, releaseKeys) {
    if (stopping) return;
    stopping = { showLG: showLG, releaseKeys: releaseKeys };
    arrival = null;
    phase = 'down';
    io.log({ event: 'stopping', why: why });
    io.block();
    if (!relay) return finish(false);
    const mine = relay;
    mine.process.send('Q');
    io.after(2000, () => { if (relay === mine) { mine.killed = true; mine.process.kill(); } });
    io.after(4000, () => { if (relay === mine) { relay = null; finish(true); } });
  }

  function finish(unclean) {
    const plan = stopping, until = io.now() + 5000;
    if (plan.done) return;
    plan.done = true;
    io.after(1, () => {
      if (unclean || plan.releaseKeys) within(2500, io.cleanupRelay, screen); else screen();
    });
    function screen() {
      if (!plan.showLG) return leave();
      // A Home still opening would land on top of LG's.
      if (opening && io.now() < until) return io.after(50, screen);
      within(3000, answer => io.close(home, answer), () => openLG(leave));
    }
    function leave() {
      io.toast('Home button returned to LG. Open Home Helper to turn it back on.');
      within(10000, answer => io.setBoot(false, answer), () => io.exit(0));
    }
  }

  function tick() {
    if (stopping) return;
    io.after(TICK, tick);
    const now = io.now();
    if (io.blocked()) return stop('stop-file', false);
    if (relay && !relay.killed && relay.reason === null) {
      // If this process was itself held up, give the relay's waiting answers a turn.
      if (now - lastTick > 1500) relay.ackAt = now;
      if (relay.deadline ? now >= relay.deadline : now - relay.ackAt > RELAY_SILENT) {
        io.log({ event: 'relay-silent' });
        relay.killed = true;
        phase = 'down';
        relay.process.kill();
      } else relay.process.send('P');
    }
    lastTick = now;
    checkArrival(now);
    checkPreload(now);
  }

  return {
    start: function () {
      // blocked() also answers true when it cannot tell, so power-on stays off then.
      if (options.automatic && (io.blocked() || io.watchdog())) return io.exit(0);
      if (!options.automatic) io.unblock();
      lastTick = io.now();
      startRelay();
      io.after(TICK, tick);
    },

    stop: () => stop('asked', true),

    apps: list => { apps = list; },

    foreground: function (id) {
      if (id === front) return;
      const now = io.now(), before = front;
      front = id;
      frontAt = now;
      if (isApp(before) && !INPUT.test(before)) appLeftAt = now;
      if (isLG(id)) {
        lgHome = id;
        if (appLeftAt !== null && now - appLeftAt <= 2500 && !lgWanted && !arrival && !asleep) {
          arrival = { reason: 'return', until: now + 2500 };
        }
        appLeftAt = null;
      } else if (id && id !== COVER) {
        appLeftAt = null;
        lgWanted = false;
        warm = { tries: 0, next: 0 };
        if (isApp(id)) handOver(id);
      }
    },

    // The connection that reports the foreground and power has dropped.
    screenLost: function () {
      front = null;
      appLeftAt = null;
      if (leaving) asleep = true;
    },

    power: function (p) {
      if (!p || typeof p.state !== 'string') return;
      const sleeping = ASLEEP.indexOf(p.state) >= 0;
      if (sleeping) asleep = true;
      leaving = sleeping || p.onOff === 'off' || LEAVING.indexOf(p.state) >= 0;
      if (leaving) { arrival = null; return; }
      if (p.state === 'Active' && !p.processing && asleep) {
        asleep = false;
        const now = io.now();
        arrival = { reason: 'wake', from: now, until: now + 10000 };
      }
    },

    // webOS asks before showing its own screensaver. "Allow" is always the safe answer.
    saver: function (request) {
      if (!request || request.timestamp === undefined) return;
      const stamp = request.timestamp;
      if (request.state !== 'Active' || phase !== 'ready' || stopping || opening || asleep) {
        return io.answerSaver(stamp, true);
      }
      const mine = ++turn;
      openHome({ saver: true, over: isApp(front), under: front }, false, 1500,
        ok => io.answerSaver(stamp, ok !== true),
        ok => {
          // Too late, LG's is showing. Take ours away unless Home was opened since.
          if (ok === true && (turn === mine || stopping)) io.close(home, () => {});
        });
    }
  };
};
