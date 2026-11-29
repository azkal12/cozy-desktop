// npm 11+ may skip dependencies' install scripts, which leaves Electron without its
// binary. This project-level postinstall fetches it when missing (uses npm's cache).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const pkgDir = path.dirname(require.resolve('electron/package.json'));
const exe = path.join(pkgDir, 'dist', process.platform === 'win32' ? 'electron.exe' : 'electron');
if (!fs.existsSync(exe)) {
  console.log('Downloading the Electron binary…');
  execFileSync(process.execPath, [path.join(pkgDir, 'install.js')], { stdio: 'inherit' });
}
