'use strict';
// Started by the small native launcher, which allows one copy at a time.
const fs = require('fs'), os = require('os');
const info = require('./appinfo.json');
const root = __dirname, logFile = root + '/state/helper.log';

function log(entry) {
  try {
    try { if (fs.statSync(logFile).size > 262144) fs.renameSync(logFile, logFile + '.old'); } catch (e) { /* new */ }
    fs.appendFileSync(logFile, JSON.stringify(Object.assign({ time: Date.now() }, entry)) + '\n');
  } catch (e) { /* a full disk must not stop the Home button */ }
}

let params = {};
try { params = JSON.parse(process.argv[2] || '{}') || {}; } catch (e) { /* opened by hand */ }
const automatic = params.auto === true;
const state = require('./state')(root + '/state', log);

// Leaving closes the relay's input. It then gives the remote back within one step.
process.on('uncaughtException', e => {
  log({ event: 'crash', error: String(e && e.stack) });
  state.block();
  process.exit(2);
});

const tv = require('./tv')(info.id, root, state, log);
const controller = require('./controller')(tv, {
  home: 'com.local.galleryhome', self: info.id, automatic: automatic, keepSource: state.keepSource()
});
controller.start();
tv.watchSaver(controller.saver);
if (!automatic) tv.setBoot(true, ok => log({ event: 'boot-start', ok: ok }));

require('./ssap')({
  WebSocket: require('ws'),
  log: log,
  readKey: state.key,
  saveKey: state.saveKey,
  addresses: () => {
    const all = os.networkInterfaces();
    return Object.keys(all).reduce((list, name) => list.concat(all[name]), [])
      .filter(a => !a.internal && a.family === 'IPv4' && a.address.indexOf('169.254.') !== 0)
      .map(a => a.address);
  }
}, {
  foreground: controller.foreground, power: controller.power,
  apps: controller.apps, lost: controller.screenLost
}, !automatic);
