// Renders the app icon (assets/icon.png 512px, assets/tray.png 32px) from SVG.
// Run with:  npx electron scripts/make-icons.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const svg = (tray) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="SIZE" height="SIZE">
  <defs>
    <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="11" cy="11" r="2.6" fill="#8C5C18" opacity=".35"/>
    </pattern>
  </defs>
  <rect x="${tray ? 0 : 8}" y="${tray ? 0 : 8}" width="${tray ? 256 : 240}" height="${tray ? 256 : 240}" rx="${tray ? 56 : 52}" fill="#E9B83F"/>
  ${tray ? '' : '<rect x="8" y="8" width="240" height="240" rx="52" fill="url(#dots)"/>'}
  <g transform="translate(128 142)">
    <path d="M-78 -20 L-70 -96 L-22 -62 Z" fill="#E3894D"/>
    <path d="M78 -20 L70 -96 L22 -62 Z" fill="#E3894D"/>
    <path d="M-64 -40 L-62 -78 L-36 -60 Z" fill="#F5B9B4"/>
    <path d="M64 -40 L62 -78 L36 -60 Z" fill="#F5B9B4"/>
    <ellipse cx="0" cy="0" rx="88" ry="74" fill="#F6B27A"/>
    <path d="M-16 -72 Q0 -50 16 -72" fill="none" stroke="#E3894D" stroke-width="9" stroke-linecap="round"/>
    <path d="M-40 -66 Q-30 -48 -20 -64" fill="none" stroke="#E3894D" stroke-width="7" stroke-linecap="round"/>
    <path d="M40 -66 Q30 -48 20 -64" fill="none" stroke="#E3894D" stroke-width="7" stroke-linecap="round"/>
    <ellipse cx="0" cy="26" rx="40" ry="30" fill="#FFF3E0"/>
    <ellipse cx="-32" cy="-4" rx="10" ry="13" fill="#4A3626"/>
    <ellipse cx="32" cy="-4" rx="10" ry="13" fill="#4A3626"/>
    <circle cx="-28" cy="-9" r="3.6" fill="#FFFFFF"/>
    <circle cx="36" cy="-9" r="3.6" fill="#FFFFFF"/>
    <path d="M-8 14 L8 14 L0 23 Z" fill="#E58F8A"/>
    <path d="M0 23 Q-8 34 -16 30 M0 23 Q8 34 16 30" fill="none" stroke="#8A5530" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="-56" cy="18" rx="12" ry="7" fill="#F28C8C" opacity=".45"/>
    <ellipse cx="56" cy="18" rx="12" ry="7" fill="#F28C8C" opacity=".45"/>
  </g>
</svg>`;

async function render(size, tray, file) {
  const big = 512; // tiny windows fail to load; render big, then downscale
  const win = new BrowserWindow({ width: big, height: big, show: false, transparent: true, frame: false, useContentSize: true, webPreferences: { offscreen: true } });
  const html = `<html><body style="margin:0;background:transparent;overflow:hidden">${svg(tray).replace(/SIZE/g, big)}</body></html>`;
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise((r) => setTimeout(r, 300));
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: big, height: big });
  fs.writeFileSync(file, img.resize({ width: size, height: size, quality: 'best' }).toPNG());
  win.destroy();
}

app.on('window-all-closed', () => {}); // keep running between renders
app.whenReady().then(async () => {
  const out = path.join(__dirname, '..', 'assets');
  fs.mkdirSync(out, { recursive: true });
  await render(512, false, path.join(out, 'icon.png'));
  await render(32, true, path.join(out, 'tray.png'));
  await render(64, true, path.join(out, 'tray@2x.png'));
  console.log('icons written to', out);
  app.quit();
});
