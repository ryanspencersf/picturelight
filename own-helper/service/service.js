'use strict';
// webOS wakes this service every 30 seconds. It starts the helper once per power-on.
const Service = require('webos-service');
const name = 'com.local.galleryhelper';
const service = new Service(name + '.service');
const boot = require('./boot')({
  bootId: '/proc/sys/kernel/random/boot_id',
  marker: '/tmp/' + name + '.boot',
  enabled: __dirname + '/state/enabled'
});

function answer(message, work) {
  let ok = true;
  try { work(); } catch (e) { ok = false; }
  message.respond({ returnValue: ok });
}

service.register('enable', m => answer(m, () => boot.enable(true)));
service.register('disable', m => answer(m, () => {
  service.call('luna://com.palm.activitymanager/cancel', { activityName: name + '.boot' }, () => {});
  boot.enable(false);
}));
service.register('tick', m => {
  const done = () => {
    if (!m.activity) return m.respond({ returnValue: true });
    service.activityManager.complete(m.activity, { restart: true }, () => m.respond({ returnValue: true }));
  };
  if (!boot.claim()) return done();
  service.call('luna://com.webos.applicationManager/launch', { id: name, params: { auto: true } }, done);
});
