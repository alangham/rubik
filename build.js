/* Bundles src/ + lib/three.min.js into one self-contained HTML file. */
const fs = require('fs');
const path = require('path');

const read = p => fs.readFileSync(path.join(__dirname, p), 'utf8');
const safe = js => js.split('</script').join('<\\/script');

const out = read('src/index.html')
  .replace('/*__CSS__*/', () => read('src/styles.css'))
  .replace('/*__THREE__*/', () => safe(read('lib/three.min.js')))
  .replace('/*__CORE__*/', () => safe(read('src/cube-core.js')))
  .replace('/*__CONTENT__*/', () => safe(read('src/content.js')))
  .replace('/*__APP__*/', () => safe(read('src/app.js')));

const dest = path.join(__dirname, 'rubiks-tutorial.html');
fs.writeFileSync(dest, out, 'utf8');
console.log('built ' + dest + '  (' + (out.length / 1024).toFixed(0) + ' KB)');
