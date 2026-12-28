'use strict';
// Decides whether a tick is the first of this power-on. The marker lives in memory-backed
// /tmp and names the boot, so either a cleared /tmp or a new boot id counts as new.
const fs = require('fs');

module.exports = function createBoot(files) {
  const read = f => { try { return fs.readFileSync(f, 'utf8').trim(); } catch (e) { return ''; } };
  return {
    enable: on => {
      if (on) fs.writeFileSync(files.marker, read(files.bootId)); // already running now
      fs.writeFileSync(files.enabled, on ? 'on' : 'off');
    },
    // Marks before starting: if the mark cannot be kept, starting could loop.
    claim: () => {
      const boot = read(files.bootId);
      if (read(files.enabled) !== 'on' || !boot || read(files.marker) === boot) return false;
      try { fs.writeFileSync(files.marker, boot); } catch (e) { return false; }
      return read(files.marker) === boot;
    }
  };
};
