'use strict';
// Small files in one folder. The relay writes `blocked` and `watchdog` here too.
const fs = require('fs'), path = require('path');

module.exports = function openState(folder, log) {
  const at = name => path.join(folder, name);

  // "Cannot tell" counts as present: automatic start must then stay off.
  function present(name) {
    try { fs.lstatSync(at(name)); return true; } catch (e) { return e.code !== 'ENOENT'; }
  }
  function remove(name) {
    try { fs.unlinkSync(at(name)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  function write(name, text) {
    fs.writeFileSync(at(name + '.new'), text, { mode: 0o600 });
    fs.renameSync(at(name + '.new'), at(name));
  }
  function readJson(name) {
    let text;
    try { text = fs.readFileSync(at(name), 'utf8'); } catch (e) { return {}; }
    try {
      const value = JSON.parse(text);
      if (value && typeof value === 'object' && !Array.isArray(value)) return value;
    } catch (e) { /* reported below */ }
    log({ event: 'state-damaged', file: name });
    try { fs.renameSync(at(name), at(name + '.damaged')); } catch (e) { /* keep defaults */ }
    return {};
  }

  return {
    blocked: () => present('blocked'),
    watchdog: () => present('watchdog'),
    block: () => {
      try { write('blocked', 'stopped'); } catch (e) { log({ event: 'block-failed', error: e.code }); }
    },
    unblock: () => { remove('blocked'); remove('watchdog'); },
    clearWatchdog: () => remove('watchdog'),
    key: () => {
      const key = readJson('ssap-key.json').key;
      return typeof key === 'string' && key ? key : null;
    },
    saveKey: key => write('ssap-key.json', JSON.stringify({ key: key })),
    keepSource: () => readJson('settings.json').keepSource === true
  };
};
