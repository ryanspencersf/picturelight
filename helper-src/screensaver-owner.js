'use strict';
require('./compat-runtime');
'use strict';

// Only the existing authenticated Home-control consumer may call handle().
// Preferences are supplied by Home; capabilities and foreground are owner facts.
function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
module.exports = function (options) {
  var settings = options.settings || require('./screensaver/settings');
  var createAdapter = options.createAdapter || require('./screensaver-controller');
  var now = options.now;
  var state = settings.normalize({
    enabled: true
  });
  var sharedHome = options.sharedHome === true;
  var _installed = false;
  var _foreground = null;
  var armed = false;
  var startingUntil = null;
  function globalMode() {
    return state.scope === 'global' && !settings.personal(state.mode, state.assetId);
  }
  var generation = options.generation;
  if (generation === undefined) generation = parseInt(require('crypto').randomBytes(6).toString('hex'), 16);
  if (options.loadSettings) {
    try {
      var saved = options.loadSettings();
      if (!validSettings(saved)) throw new Error('Invalid saved screensaver settings');
      state = settings.normalize(saved);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  var personalMediaUrl = '';
  function healthy() {
    try {
      return options.healthy() === true;
    } catch (ignore) {
      return false;
    }
  }
  function available() {
    return _installed && !adapter.unavailable() && healthy() && (state.scope === 'cytv' || globalMode()) && (state.mode === 'ambient' || state.mode === 'clock' || !!settings.background(state.mode, state.assetId) || settings.personal(state.mode, state.assetId));
  }
  var adapter = createAdapter({
    generation: generation,
    service: options.service,
    sharedHome: sharedHome,
    now: now,
    log: options.log,
    context: function context() {
      return {
        ownerHealthy: healthy(),
        popupSupported: available(),
        previewEligible: !sharedHome && _foreground === 'com.local.galleryhome' && available(),
        inAppEligible: !sharedHome && _foreground === 'com.local.galleryhome' && available(),
        globalEligible: state.enabled && globalMode() && available() && typeof options.powerActive === 'function' && options.powerActive() && typeof _foreground === 'string' && !!_foreground && ['com.local.galleryhome', 'com.cleanyourtv.screensaver', 'com.webos.app.screensaver', 'com.webos.app.cpcover'].indexOf(_foreground) < 0,
        idleTimeoutMs: state.idleTimeoutMs,
        clockOverlay: state.clockOverlay,
        clock: state.clock,
        quality: state.quality,
        mode: state.mode,
        assetId: state.assetId,
        personalMediaUrl: personalMediaUrl
      };
    }
  });
  function stop() {
    armed = false;
    startingUntil = null;
    personalMediaUrl = '';
    adapter.stop();
  }
  function arm() {
    if (!state.enabled || !available() || _foreground !== 'com.local.galleryhome' && !globalMode()) return false;
    if (!armed) armed = adapter.enable() === true;
    return armed;
  }
  function status(ok, started) {
    var reply = {
      returnValue: ok !== false,
      available: available(),
      state: settings.normalize(state)
    };
    if (started !== undefined) reply.started = started;
    if (!reply.available) reply.reason = !healthy() ? 'owner-unavailable' : !_installed || adapter.unavailable() ? 'popup-unavailable' : state.scope !== 'cytv' ? 'global-media-unavailable' : 'media-unavailable';
    return reply;
  }
  function validSettings(value) {
    return !!(value && _typeof(value) === 'object' && !Array.isArray(value) && Object.keys(value).every(function (key) {
      return ['assetId', 'enabled', 'idleTimeoutMs', 'mode', 'scope', 'clockOverlay', 'clock', 'quality'].indexOf(key) >= 0;
    }) && (!Object.prototype.hasOwnProperty.call(value, 'clock') || settings.clockPresentation(value.clock)) && (!Object.prototype.hasOwnProperty.call(value, 'clockOverlay') || typeof value.clockOverlay === 'boolean') && (!Object.prototype.hasOwnProperty.call(value, 'quality') || settings.qualities.indexOf(value.quality) >= 0) && typeof value.enabled === 'boolean' && (value.scope === 'cytv' || value.scope === 'global') && ['ambient', 'clock', 'photo', 'video'].indexOf(value.mode) >= 0 && typeof value.assetId === 'string' && (!value.assetId || /^[A-Za-z0-9_-]{1,128}$/.test(value.assetId)) && typeof value.idleTimeoutMs === 'number' && isFinite(value.idleTimeoutMs));
  }
  return {
    installed: function installed(ids) {
      _installed = Array.isArray(ids) && ids.indexOf(sharedHome ? 'com.local.galleryhome' : 'com.cleanyourtv.screensaver') >= 0;
      if (!_installed) stop();else if (globalMode()) arm();
    },
    foreground: function foreground(id) {
      var previous = _foreground;
      _foreground = id;
      if (id === 'com.cleanyourtv.screensaver') {
        var session = adapter.getSession();
        if (!(armed && (adapter.ownsPopup && adapter.ownsPopup() || session && session.generation === generation || startingUntil !== null && now() < startingUntil))) stop();
      } else if (globalMode()) {
        if (armed && !available()) stop();
        arm();
      } else if (id !== 'com.local.galleryhome' || previous === 'com.cleanyourtv.screensaver') stop();
    },
    stop: stop,
    closePending: adapter.closePending,
    handle: function handle(method, payload, requestCurrent) {
      if (!healthy()) stop();
      if (method === 'screensaverStatus') return status(true);
      if (method === 'screensaverStop') {
        stop();
        return status(true);
      }
      if (method === 'screensaverConfigure') {
        if (!validSettings(payload)) return status(false);
        var nextState = settings.normalize(payload);
        try {
          if (options.saveSettings) options.saveSettings(nextState);
        } catch (ignore) {
          return status(false);
        }
        stop();
        state = nextState;
        arm();
        return status(true);
      }
      if (method === 'screensaverActivity') {
        if (_foreground !== 'com.local.galleryhome' || !arm()) return status(false);
        adapter.activity();
        return status(true);
      }
      if (method === 'screensaverPreview' || method === 'screensaverEligible') {
        if (sharedHome) return status(true, false);
        var personal = settings.personal(state.mode, state.assetId);
        if (personal) {
          if (startingUntil !== null && now() < startingUntil) return status(true, false);
          if (!payload || Object.keys(payload).join(',') !== 'mediaUrl' || !settings.personalMediaUrl(state.mode, payload.mediaUrl)) return status(false);
        } else if (payload && Object.keys(payload).length) return status(false);
        if (_foreground !== 'com.local.galleryhome' || !arm()) return status(true, false);
        return adapter.whenReady().then(function (ready) {
          if (!ready || requestCurrent && !requestCurrent() || !armed || !available() || _foreground !== 'com.local.galleryhome' || personal && startingUntil !== null && now() < startingUntil) return status(true, false);
          personalMediaUrl = personal ? payload.mediaUrl : '';
          var started = (method === 'screensaverPreview' ? adapter.preview() : adapter.eligible()) === true;
          if (started) startingUntil = now() + 10000;else personalMediaUrl = '';
          return status(true, started);
        });
      }
      return status(false);
    }
  };
};
