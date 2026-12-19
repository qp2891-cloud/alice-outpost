'use strict';
const fs = require('fs'), path = require('path');
const dir = __dirname;
const localArtDir = path.join(dir, 'art');
const outFile = process.argv[2] ? path.resolve(dir, process.argv[2]) : path.resolve(dir, '../ALICE_Outpost_v1.4.html');

let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(dir, 'style.css'), 'utf8');
let js = fs.readFileSync(path.join(dir, 'game.js'), 'utf8');

const ART_NAMES=fs.readdirSync(localArtDir).filter(f=>f.endsWith('.webp')).map(f=>f.slice(0,-5)).sort();
const embedded = {};
for (const k of ART_NAMES) {
  const localF = path.join(localArtDir, k + '.webp');
  const f = localF;
  embedded[k] = 'data:image/webp;base64,' + fs.readFileSync(f).toString('base64');
}

js = `const __ART_DATA__ = ${JSON.stringify(embedded)};\n` + js.replace(
  "im.src = 'art/' + k + '.webp';",
  "im.src = __ART_DATA__[k] || '';"
);

html = html
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}\n</style>`)
  .replace('<script src="game.js"></script>', () => `<script>\n${js}\n</script>`);

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, html);
console.log(outFile, Buffer.byteLength(html), 'bytes,', Object.keys(embedded).length, 'sprites embedded');
