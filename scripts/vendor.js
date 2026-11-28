// Copies three.js and bundles Trystero into public/vendor so the site is fully static
// (works on GitHub Pages or any plain file host, no server needed).
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const out = path.join(root, 'public', 'vendor');
fs.mkdirSync(out, { recursive: true });

fs.copyFileSync(
  path.join(root, 'node_modules/three/build/three.module.js'),
  path.join(out, 'three.module.js'),
);

esbuild.buildSync({
  entryPoints: [require.resolve('trystero', { paths: [root] }).replace(/index\.mjs$/, 'index.mjs')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2020',
  minify: true,
  outfile: path.join(out, 'trystero.js'),
  logLevel: 'warning',
});

console.log('vendor: three.module.js + trystero.js ready in public/vendor');
