'use strict';
require('./compat-runtime');
'use strict';

// Public activation generations fence late replies; they are not credentials.
module.exports = function (options) {
  options = options || {};
  var now = options.now || Date.now,
    _generation = options.seed,
    _active = false,
    reason = null,
    source = null,
    _sourceRevision = 0,
    content = null,
    observed = null;
  if (_generation === undefined) {
    var bytes = require('crypto').randomBytes(6);
    _generation = 0;
    for (var i = 0; i < bytes.length; i++) _generation = _generation * 256 + bytes[i];
  }
  function valid(n) {
    return typeof n === 'number' && isFinite(n) && n >= 0 && Math.floor(n) === n && n <= 9007199254740991;
  }
  if (!valid(_generation)) throw Error('Invalid presentation seed');
  function invalidate() {
    if (_generation >= 9007199254740991) throw Error('Presentation generation exhausted');
    _generation++;
    _active = false;
    reason = null;
    source = null;
    content = null;
    observed = null;
  }
  return {
    generation: function generation() {
      return _generation;
    },
    active: function active() {
      return _active;
    },
    sameSource: function sameSource(id) {
      return !!id && _active && reason === 'home' && id === source;
    },
    sourceRevision: function sourceRevision() {
      return _sourceRevision;
    },
    begin: function begin(next, retain) {
      if (retain && _active && reason === 'home' && next === 'home') return _generation;
      invalidate();
      _active = true;
      reason = next;
      return _generation;
    },
    observe: function observe(n, id) {
      if (n !== _generation || !_active) return false;
      // Becoming foreground does not erase or renew the prelaunch underlay fact.
      if (id === 'com.local.galleryhome') return true;
      if (id !== source) {
        source = id;
        _sourceRevision++;
      }
      content = typeof id === 'string' && options.content && options.content(id) === true ? true : null;
      observed = now();
      return true;
    },
    context: function context() {
      var age = observed === null ? 0 : now() - observed,
        fresh = _active && observed !== null && age >= 0 && age <= 2000;
      // Unknown is never evidence that the decoder is free.
      return {
        returnValue: true,
        eligible: fresh && reason === 'home' && content === true,
        content: fresh ? content : null,
        generation: _generation,
        observedAgeMs: fresh ? age : 0
      };
    },
    dismiss: function dismiss(n) {
      if (!valid(n) || n !== _generation) return false;
      invalidate();
      return true;
    },
    invalidate: invalidate
  };
};
