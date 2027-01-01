const https = require('https');
const fs = require('fs');
const path = require('path');

const FONT_URL = 'https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/webfonts/Vazirmatn[wght].woff2';
const DEST = path.join(__dirname, '..', 'docs', 'fonts', 'Vazirmatn-VF.woff2');

fs.mkdirSync(path.dirname(DEST), { recursive: true });

function download(url, dest) {
  https.get(url, (res) => {
    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
      return download(res.headers.location, dest);
    }
    if (res.statusCode !== 200) {
      console.error(`Failed to download Vazirmatn font (HTTP ${res.statusCode})`);
      process.exit(1);
    }
    const file = fs.createWriteStream(dest);
    res.pipe(file);
    file.on('finish', () => {
      file.close();
      console.log(`Saved Vazirmatn-VF.woff2 to ${dest}`);
    });
  }).on('error', (err) => {
    console.error('Download error:', err.message);
    process.exit(1);
  });
}

download(FONT_URL, DEST);
