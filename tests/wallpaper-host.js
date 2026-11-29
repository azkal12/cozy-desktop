// Test host that behaves like Lively's web player (WebView2) for automated tests:
// a frameless window with a fresh, throw-away browser profile and no preload. Like
// Lively, it serves the wallpaper folder from a virtual host https://<hash>.localhost
// (Lively's log: "Opening local project …", page origin https://063d….localhost).
//   electron tests/wallpaper-host.js --file=<folder>/index.html [--file-url] --size=1920x1080 --remote-debugging-port=9555
const { app, BrowserWindow, protocol, net } = require('electron');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').slice(n.length + 3);
app.setPath('userData', path.join(os.tmpdir(), `cozy-wallpaper-host-${process.pid}`)); // fresh, like Lively's temporary profile
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
const [w, h] = (arg('size') || '1600x900').split('x').map(Number);
const file = path.resolve(arg('file'));
const folder = path.dirname(file);
const VHOST = 'cozytest0123abcd.localhost';

app.whenReady().then(() => {
  if (!process.argv.includes('--file-url')) {
    // map https://<hash>.localhost/… → the wallpaper folder (other https requests pass through)
    protocol.handle('https', (req) => {
      const u = new URL(req.url);
      if (u.hostname !== VHOST) return net.fetch(req, { bypassCustomProtocolHandlers: true });
      return net.fetch(pathToFileURL(path.join(folder, decodeURIComponent(u.pathname))).toString());
    });
  }
  const win = new BrowserWindow({ width: w, height: h, frame: false, useContentSize: true, show: true, webPreferences: { sandbox: true, contextIsolation: true } });
  if (process.argv.includes('--file-url')) win.loadFile(file);
  else win.loadURL(`https://${VHOST}/${path.basename(file)}`);
});
app.on('window-all-closed', () => app.quit());
