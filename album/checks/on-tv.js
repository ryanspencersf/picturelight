'use strict';
// The one question everything rests on: can a phone reach a port this TV opens? Runs for three minutes, keeps nothing, and
// serves one plain sentence. Plain Node 8. It prints the addresses to open on a phone, and what else Album will need.
var http = require('http'), os = require('os'), cp = require('child_process'), dir = process.argv[2] || '/tmp', nets = os.networkInterfaces();
function say(x) { console.log(x); }
if (process.argv[2] === 'child') { process.send('ok'); process.disconnect(); return; }
say('Node ' + process.version + ', user ' + (process.getuid && process.getuid()) + ', program ' + process.execPath + ', free memory ' + Math.round(os.freemem() / 1e6) + ' MB');
cp.execFile('df', ['-k', dir], function (e, out) { say(e ? 'df does not run here: ' + e.message : out.trim()); });
try { cp.fork(__filename, ['child']).on('message', function () { say('A second process can be started.'); }).on('error', function (e) { say('NO second process: ' + e.message); }); } catch (e) { say('NO second process: ' + e.message); }
Object.keys(nets).forEach(function (n) { nets[n].forEach(function (x) {
  if (x.family !== 'IPv4' && x.family !== 4 || x.internal) return;
  var s = http.createServer(function (q, r) { say('REACHED from ' + q.socket.remoteAddress); r.writeHead(200, { 'Content-Type': 'text/plain' }); r.end('The TV can be reached.\n'); });
  s.on('error', function (e) { say('Could not open ' + n + ': ' + e.code); }); s.listen(8420, x.address, function () { say(n + ': open http://' + x.address + ':8420/ on a phone'); });
}); });
setTimeout(function () { process.exit(0); }, 180000);
