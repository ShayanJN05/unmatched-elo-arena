const fs = require('fs');
const path = require('path');

const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
const swPath = path.join(__dirname, '..', 'docs', 'sw.js');
const stamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 12);
const newVersion = `unmatched-elo-v${pkg.version}-${stamp}`;

let sw = fs.readFileSync(swPath, 'utf8');
sw = sw.replace(/const CACHE_NAME = '[^']+';/, `const CACHE_NAME = '${newVersion}';`);
fs.writeFileSync(swPath, sw, 'utf8');
console.log(`Updated Service Worker cache name to: ${newVersion}`);
