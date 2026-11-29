// Makes Lively's thumbnail.jpg / preview.jpg from a screenshot of the running wallpaper
// (screenshots/lively-preview-source.png: npm run capture with --capture=screenshots/lively-preview-source.png).
//   npx electron scripts/make-wallpaper-preview.js
const { app, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

app.whenReady().then(() => {
  const src = path.join(__dirname, '..', 'screenshots', 'lively-preview-source.png');
  const out = path.join(__dirname, '..', 'wallpaper', 'lively');
  const img = nativeImage.createFromPath(src);
  if (img.isEmpty()) throw new Error('screenshot missing: ' + src);
  fs.writeFileSync(path.join(out, 'preview.jpg'), img.resize({ width: 960, quality: 'best' }).toJPEG(82));
  fs.writeFileSync(path.join(out, 'thumbnail.jpg'), img.resize({ width: 320, quality: 'best' }).toJPEG(80));
  console.log('written', out);
  app.quit();
});
