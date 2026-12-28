// Packs the family version into one HTML file: family/index.html (goes on the web) and the
// same file as family/Saber Duel.html (to email). Invite only, no blood, no links to anything of ours.
//   node tools/family.js https://the-web-address/
// Phones only share motion with https pages, so the emailed file sends them to that address.
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), OUT = path.join(R, 'family');
const url = process.argv[2] || '';
if (url && !/^(https:\/\/|http:\/\/localhost)/.test(url)) throw Error('The address must start with https://');
const read = f => fs.readFileSync(path.join(R, f), 'utf8');
const js = t => '<script>' + t.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--') + '</script>';
const MIME = {jpg:'image/jpeg', png:'image/png', woff2:'font/woff2', m4a:'audio/mp4'};
const data = f => `data:${MIME[f.split('.').pop()]};base64,${fs.readFileSync(path.join(R, f)).toString('base64')}`;
(async () => {
  let h = read('index.html');
  const sub = (re, fn) => { if (!re.test(h)) throw Error('not found: ' + re); h = h.replace(re, fn); };
  const libs = [...h.matchAll(/<script src="(https:[^"]+)"><\/script>/g)];
  if (libs.length !== 3) throw Error('expected 3 libraries, found ' + libs.length);
  sub(/<script src="film\.js[^"]*"><\/script>/, () => js('window.FAMILY = ' + JSON.stringify({url}) + ';') + '\n' + js(read('duelists.js')) + '\n' + js(read('cowboys.js')) + '\n' + js(read('west.js')) + '\n' + js(read('film.js')) + '\n' + js(read('sports.js')) + '\n' + js(read('standoff.js').replace("'art/standoff.m4a'", () => JSON.stringify(data('art/standoff.m4a')))) + '\n' + js(read('range.js')));
  sub(/<script src="west\.js[^"]*"><\/script>\s*/, () => '');
  sub(/<script src="standoff\.js[^"]*"><\/script>\s*/, () => '');
  sub(/<script src="sports\.js[^"]*"><\/script>\s*/, () => '');
  sub(/<script src="range\.js[^"]*"><\/script>\s*/, () => '');
  sub(/<link rel="manifest"[^>]*>/, () => '<meta name="robots" content="noindex">');
  sub(/const BUILD = '[^']*'/, m => `const BUILD = '${m.match(/build \S+/)[0]}-family'`);
  h = h.replace(/(href="|url\()(art\/[\w\/.-]+)/g, (_, a, f) => a + data(f));
  const left = h.match(/(src|href)="(?!data:|#|https:\/\/(unpkg\.com|cdn\.jsdelivr\.net)\/)[^"$]*"|github|ed-slopper/gi);
  // (checked before the libraries go in: their licence notes mention their own GitHub pages)
  if (left) throw Error('still points outside: ' + left.join(' '));
  for (const [tag, src] of libs){ const r = await fetch(src); if (!r.ok) throw Error(src + ' ' + r.status); const t = await r.text(); h = h.replace(tag, () => js(t)); }
  fs.mkdirSync(OUT, {recursive:true});
  for (const n of ['index.html', 'Saber Duel.html']) fs.writeFileSync(path.join(OUT, n), h);
  console.log((h.length/1e6).toFixed(1) + ' MB', url || '(no web address yet: phones only work from the web copy)');
})().catch(e => { console.error(e.message); process.exit(1); });
