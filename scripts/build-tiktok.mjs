import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'game');
const ASSETS_SRC = path.join(ROOT, 'assets');
const ASSETS_OUT = path.join(OUT, 'assets');

fs.mkdirSync(ASSETS_OUT, { recursive: true });

// 1) Bundle src/platform.js + src/data.js + src/engine.js into TikTok native entry game/game.js
const parts = ['src/platform.js', 'src/data.js', 'src/engine.js'].map((f) =>
  fs.readFileSync(path.join(ROOT, f), 'utf8')
);
const gameJs = parts.join('\n\n') + '\n\n// TikTok Mini Games Native Runtime Startup\nglobalThis.SummonEngine.startGame();\n';
fs.writeFileSync(path.join(OUT, 'game.js'), gameJs, 'utf8');

// 2) Write game.json (runtime orientation & config per TikTok docs)
fs.writeFileSync(path.join(OUT, 'game.json'), JSON.stringify({
  deviceOrientation: 'portrait',
  showStatusBar: false
}, null, 2) + '\n');

// 3) Write project.config.json (for TikTok DevTool import)
fs.writeFileSync(path.join(OUT, 'project.config.json'), JSON.stringify({
  projectname: 'summon-clash',
  appid: 'REPLACE_WITH_YOUR_TIKTOK_CLIENT_KEY',
  setting: { es6: true, minified: false }
}, null, 2) + '\n');

// 4) Copy all optimized PNG/JPG assets into game/assets/
let totalBytes = Buffer.byteLength(gameJs, 'utf8');
for (const file of fs.readdirSync(ASSETS_SRC)) {
  const srcPath = path.join(ASSETS_SRC, file);
  const dstPath = path.join(ASSETS_OUT, file);
  fs.copyFileSync(srcPath, dstPath);
  totalBytes += fs.statSync(dstPath).size;
}

const kb = (totalBytes / 1024).toFixed(1);
console.log(`Built TikTok Mini Game package at ${OUT}`);
console.log(`Total package size: ${kb} KB (TikTok main package limit: 4096 KB -> ${totalBytes <= 4 * 1024 * 1024 ? 'PASS' : 'OVER'})`);
