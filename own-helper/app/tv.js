'use strict';
// The only file that touches the TV: Luna calls, the relay process and the page list.
const cp = require('child_process'), http = require('http');

module.exports = function createTv(self, root, state, log) {
  const Service = require('/usr/lib/node_modules/webos-service');
  const service = new Service(self);
  service.activityManager.create('controller', () => {}); // otherwise it exits when idle

  function luna(uri, args, done) {
    try { service.call(uri, args, m => done(m && m.payload || {})); } catch (e) { done({}); }
  }
  // webOS 6 refuses these to the helper's own name but allows its public tool.
  function publicLuna(uri, args, done) {
    cp.execFile('/usr/bin/luna-send-pub', ['-n', '1', uri, JSON.stringify(args)], { timeout: 2500 },
      (error, out) => {
        let reply = {};
        try { reply = JSON.parse(out); } catch (e) { /* no answer */ }
        done(reply || {});
      });
  }

  function spawnRelay(on) {
    // "boot" lets the relay wait for a remote that is not connected yet.
    const child = cp.spawn(root + '/relay', ['boot'], { stdio: ['pipe', 'pipe', 'ignore'] });
    let text = '', ended = false;
    const close = (code, signal) => { if (!ended) { ended = true; on.closed(code, signal); } };
    child.stdout.on('data', data => {
      text += data;
      const lines = text.split('\n');
      text = lines.pop();
      lines.forEach(on.line);
    });
    child.stdin.on('error', () => {});
    child.on('error', e => { log({ event: 'relay-error', error: e.code }); close(1, null); });
    child.on('close', close);
    return { send: letter => { child.stdin.write(letter); }, kill: () => { child.kill('SIGKILL'); } };
  }

  // The loaded developer pages, hidden ones included. Needs Developer Mode.
  function pages(done) {
    let settled = false;
    const settle = list => {
      if (settled) return;
      settled = true;
      if (list) return done(list);
      publicLuna('luna://com.webos.applicationManager/dev/running', {}, r => {
        done(r.returnValue === true && Array.isArray(r.running)
          ? r.running.map(a => ({ id: a && a.id, title: '' })) : null);
      });
    };
    const request = http.get({ host: '127.0.0.1', port: 9998, path: '/json' }, reply => {
      let body = '';
      reply.setEncoding('utf8');
      reply.on('data', part => { if (body.length < 65536) body += part; });
      reply.on('end', () => {
        try {
          settle(JSON.parse(body).map(page => {
            const id = /\/applications\/([^/]+)\//.exec(String(page.url));
            return { id: id ? id[1] : 'other', title: String(page.title) };
          }));
        } catch (e) { settle(null); }
      });
    });
    request.on('error', () => settle(null));
    request.setTimeout(2000, () => request.abort());
  }

  // Calls back with each request; asks again if webOS drops the registration.
  function watchSaver(onRequest) {
    let lost = false;
    const again = () => { if (!lost) { lost = true; setTimeout(() => watchSaver(onRequest), 30000); } };
    try {
      const watch = service.subscribe('luna://com.webos.service.tvpower/power/registerScreenSaverRequest',
        { subscribe: true, clientName: self });
      watch.on('response', m => {
        const p = m && m.payload;
        if (lost) return;
        if (!p || p.returnValue === false) { watch.cancel(); again(); } else onRequest(p);
      });
      watch.on('cancel', again);
      watch.on('error', again);
    } catch (e) { again(); }
  }

  function setBoot(on, done) {
    luna('luna://' + self + '.service/' + (on ? 'enable' : 'disable'), {}, r => {
      if (!on || r.returnValue !== true) return done(r.returnValue === true);
      luna('luna://com.palm.activitymanager/create', {
        activity: {
          name: self + '.boot', description: 'Start Home Helper once after power-on',
          type: { foreground: true, persist: true },
          schedule: { interval: '30s', precise: true },
          callback: { method: 'luna://' + self + '.service/tick', params: {} }
        }, start: true, replace: true, subscribe: false
      }, a => done(a.returnValue === true));
    });
  }

  return {
    now: () => { const t = process.hrtime(); return t[0] * 1000 + t[1] / 1e6; },
    after: (ms, f) => { const t = setTimeout(f, ms); return () => clearTimeout(t); },
    log: log,
    spawnRelay: spawnRelay,
    cleanupRelay: done => {
      cp.execFile(root + '/relay', ['cleanup'], { timeout: 2300, killSignal: 'SIGKILL' }, e => done(!e));
    },
    launch: (id, params, preload, done) => {
      const args = { id: id, params: params };
      if (preload) args.preload = 'full';
      luna('luna://com.webos.applicationManager/launch', args, r => {
        if (r.returnValue !== true) log({ event: 'launch-refused', id: id, code: r.errorCode, text: r.errorText });
        done(r.returnValue === true);
      });
    },
    close: (id, done) => {
      publicLuna('luna://com.webos.applicationManager/dev/closeByAppId', { id: id }, r => done(r.returnValue === true));
    },
    pages: pages,
    answerSaver: (timestamp, allow) => {
      luna('luna://com.webos.service.tvpower/power/responseScreenSaverRequest',
        { clientName: self, ack: allow, timestamp: timestamp },
        r => log({ event: 'saver-answer', lg: allow, accepted: r.returnValue === true }));
    },
    toast: message => publicLuna('luna://com.webos.notification/createToast', { message: message }, () => {}),
    watchSaver: watchSaver,
    setBoot: setBoot,
    blocked: state.blocked, watchdog: state.watchdog, block: state.block,
    unblock: state.unblock, clearWatchdog: state.clearWatchdog,
    exit: code => process.exit(code)
  };
};
