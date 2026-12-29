// A copy of the project with integration.md applied exactly as written, and Home built from it.   node joined.js <empty folder>
// The owner's own photos and town are never copied.
const fs = require('fs'), path = require('path'), cp = require('child_process'), root = path.resolve(__dirname, '../..');
module.exports = function (to) {
  for (const d of ['design', 'tv-src', 'helper-src', 'checks', 'tools', 'album']) fs.cpSync(path.join(root, d), path.join(to, d), { recursive: true, filter: f => !/home-place\.js$|\/(earlier|original|old)$/.test(f) });
  fs.mkdirSync(to + '/tv-app'); fs.copyFileSync(root + '/tv-app/icon.png', to + '/tv-app/icon.png'); fs.copyFileSync(root + '/build-home.py', to + '/build-home.py'); if (fs.existsSync(root + '/removed.json')) fs.copyFileSync(root + '/removed.json', to + '/removed.json');
  const text = fs.readFileSync(root + '/album/integration.md', 'utf8'), edits = [...text.matchAll(/### `([^`]+)`[\s\S]*?Find:\n````\n([\s\S]*?)\n````\nReplace with:\n````\n([\s\S]*?)\n````/g)];
  if (edits.length < 9) throw Error('integration.md could not be read');
  for (const [, f, a, b] of edits) { const s = fs.readFileSync(to + '/' + f, 'utf8'), n = s.split(a).length - 1; if (n !== 1) throw Error(f + ': the text to find is there ' + n + ' times: ' + a.slice(0, 70)); fs.writeFileSync(to + '/' + f, s.split(a).join(b)); }
  cp.execFileSync('python3', ['-I', to + '/build-home.py', 'tv-next', 'com.local.galleryhome', '9.9.9', 'Picturelight'], { stdio: 'pipe' });
  return to + '/tv-next';
};
if (require.main === module) { const to = path.resolve(process.argv[2] || ''); if (!process.argv[2] || fs.existsSync(to) && fs.readdirSync(to).length) { console.error('Give the name of a new or empty folder.'); process.exit(1); } fs.mkdirSync(to, { recursive: true }); console.log('Built in ' + module.exports(to)); }
