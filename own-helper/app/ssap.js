'use strict';
// Reads which app is in front, the power state and the app list through LG's own
// remote-control connection. The TV refuses 127.0.0.1, so it calls its own address.

const PERMISSIONS = ['READ_APP_STATUS', 'READ_RUNNING_APPS', 'READ_POWER_STATE', 'READ_INSTALLED_APPS'];
const APPS_EVERY = 600000;

// deps: WebSocket, addresses(), readKey(), saveKey(key), log(entry)
// events: foreground(id), power(payload), apps(list), lost()
module.exports = function connectScreen(deps, events, mayAsk) {
  let socket = null, wait = 2000, turn = 0, closed = false;

  function later() {
    if (closed) return;
    setTimeout(connect, wait);
    wait = Math.min(wait * 2, 60000);
  }

  function connect() {
    if (closed) return;
    const key = deps.readKey(), hosts = deps.addresses();
    if (!key && !mayAsk) return deps.log({ event: 'screen-unavailable', why: 'not-paired' });
    if (!hosts.length) return later();
    const s = socket = new deps.WebSocket('wss://' + hosts[turn++ % hosts.length] + ':3001', {
      rejectUnauthorized: false, handshakeTimeout: 5000, maxPayload: 1048576, perMessageDeflate: false
    });
    let alive = true, registered = false, pulse = null, refresh = null;
    // Pairing waits for a person; a saved key does not.
    const deadline = setTimeout(() => { if (!registered) s.terminate(); }, key ? 10000 : 65000);
    const send = message => { try { s.send(JSON.stringify(message)); } catch (e) { s.terminate(); } };
    const askApps = () => send({ type: 'request', id: 'apps', uri: 'ssap://com.webos.applicationManager/listLaunchPoints' });

    s.on('open', () => {
      const payload = {
        forcePairing: false, pairingType: 'PROMPT',
        manifest: { manifestVersion: 1, appVersion: '1.0', permissions: PERMISSIONS }
      };
      if (key) payload['client-key'] = key;
      send({ type: 'register', id: 'register', payload: payload });
    });
    s.on('pong', () => { alive = true; });
    s.on('message', raw => {
      let m;
      try { m = JSON.parse(String(raw)); } catch (e) { return; }
      const p = m && m.payload || {};
      if (m && m.type === 'registered') {
        registered = true;
        mayAsk = false;
        wait = 2000;
        if (p['client-key'] && p['client-key'] !== key) deps.saveKey(p['client-key']);
        send({ type: 'subscribe', id: 'front', uri: 'ssap://com.webos.applicationManager/getForegroundAppInfo' });
        send({ type: 'subscribe', id: 'power', uri: 'ssap://com.webos.service.tvpower/power/getPowerState' });
        askApps();
        refresh = setInterval(askApps, APPS_EVERY);
        pulse = setInterval(() => {
          if (!alive) return s.terminate();
          alive = false;
          s.ping(() => {});
        }, 5000);
      } else if (p.pairingType && key) {
        // The saved key was withdrawn. Never leave a question on the screen unasked.
        deps.log({ event: 'screen-unavailable', why: 'pairing-withdrawn' });
        closed = true;
        s.terminate();
      } else if (!registered && m && m.type === 'error') {
        deps.log({ event: 'screen-unavailable', why: 'refused' });
        closed = true;
        s.terminate();
      } else if (!m || m.type === 'error' || p.returnValue === false) {
        if (m) deps.log({ event: 'screen-refused', id: String(m.id) });
      } else if (m.id === 'front' && typeof p.appId === 'string') events.foreground(p.appId);
      else if (m.id === 'power' && p.state) events.power(p);
      else if (m.id === 'apps' && Array.isArray(p.launchPoints)) events.apps(shorten(p.launchPoints));
    });
    s.on('error', () => {});     // 'close' always follows
    s.on('close', () => {
      clearTimeout(deadline);
      clearInterval(pulse);
      clearInterval(refresh);
      if (socket !== s) return;
      socket = null;
      events.lost();
      later();
    });
  }

  connect();
  return { close: () => { closed = true; if (socket) socket.terminate(); } };
};

// Home reads [id, title, colour]. A launch message must stay small.
function shorten(points) {
  return points.filter(a => a && typeof a.id === 'string' && typeof a.title === 'string' &&
    !a.hidden && a.visible !== false).slice(0, 100)
    .map(a => [a.id, a.title.slice(0, 60), String(a.iconColor || a.bgColor || '')]);
}
module.exports.shorten = shorten;
