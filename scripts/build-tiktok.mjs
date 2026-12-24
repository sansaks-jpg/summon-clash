import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'game');
const ASSETS_SRC = path.join(ROOT, 'assets');
const ASSETS_OUT = path.join(OUT, 'assets');

const MAIN_LIMIT = 4 * 1024 * 1024; // 4 MB non-Unity main package limit
const TOTAL_LIMIT = 30 * 1024 * 1024; // 30 MB total package limit

const SOURCE_FILES = [
  'src/platform.js',
  'src/data.js',
  'src/state.js',
  'src/audio.js',
  'src/fx.js',
  'src/gfx.js',
  'src/combat.js',
  'src/screens/menu.js',
  'src/screens/battle.js',
  'src/screens/hub.js',
  'src/engine.js'
];

function stripComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function collectFilesRecursive(dir, baseDir, outSet) {
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = fs.statSync(full);
    if (st.isDirectory()) {
      collectFilesRecursive(full, baseDir, outSet);
    } else if (st.isFile()) {
      outSet.add(path.relative(baseDir, full));
    }
  }
}

function removeStaleRecursive(outDir, validRelSet) {
  let removed = 0;
  for (const entry of fs.readdirSync(outDir)) {
    const full = path.join(outDir, entry);
    const rel = path.relative(ASSETS_OUT, full);
    const st = fs.statSync(full);
    if (st.isDirectory()) {
      removed += removeStaleRecursive(full, validRelSet);
      if (fs.readdirSync(full).length === 0) {
        fs.rmdirSync(full);
        removed++;
      }
    } else if (!validRelSet.has(rel)) {
      fs.rmSync(full, { force: true });
      removed++;
    }
  }
  return removed;
}

fs.mkdirSync(ASSETS_OUT, { recursive: true });

// 1) Bundle modular source files in exact load order into game/game.js
const warnings = [];
const parts = SOURCE_FILES.map((rel) => {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing required source file: ${rel}`);
  }
  const code = fs.readFileSync(full, 'utf8');

  // Warn on potential unguarded DOM references outside platform.js
  if (rel !== 'src/platform.js') {
    const cleaned = stripComments(code);
    if (/\bdocument\s*\./.test(cleaned) || /\bwindow\s*\./.test(cleaned)) {
      warnings.push(`Possible unguarded DOM usage in ${rel} (document./window.) — verify pure Canvas runtime compatibility.`);
    }
  }

  return `/* === ${rel} === */\n${code}`;
});

const gameJs =
  parts.join('\n\n') +
  '\n\n// TikTok Mini Games Native Runtime Startup\nglobalThis.SummonEngine.startGame();\n';
const gameJsPath = path.join(OUT, 'game.js');
fs.writeFileSync(gameJsPath, gameJs, 'utf8');

// 2) Write game.json (runtime orientation & config per TikTok docs)
const gameJsonPath = path.join(OUT, 'game.json');
const gameJsonStr = JSON.stringify({
  deviceOrientation: 'portrait',
  showStatusBar: false
}, null, 2) + '\n';
fs.writeFileSync(gameJsonPath, gameJsonStr, 'utf8');

// 3) Write project.config.json (preserve real appid if already configured)
const projectCfgPath = path.join(OUT, 'project.config.json');
let existingAppId = 'REPLACE_WITH_YOUR_TIKTOK_CLIENT_KEY';
if (fs.existsSync(projectCfgPath)) {
  try {
    const prev = JSON.parse(fs.readFileSync(projectCfgPath, 'utf8'));
    if (prev && typeof prev.appid === 'string' && prev.appid.trim()) {
      existingAppId = prev.appid.trim();
    }
  } catch {}
}
const projectCfgStr = JSON.stringify({
  projectname: 'summon-clash',
  appid: existingAppId,
  setting: { es6: true, minified: false }
}, null, 2) + '\n';
fs.writeFileSync(projectCfgPath, projectCfgStr, 'utf8');

// 4) Recursively copy assets/ (including assets/audio/*.mp3) into game/assets/ and clean stale files
const srcRelFiles = new Set();
collectFilesRecursive(ASSETS_SRC, ASSETS_SRC, srcRelFiles);

let assetBytes = 0;
for (const rel of srcRelFiles) {
  const srcPath = path.join(ASSETS_SRC, rel);
  const dstPath = path.join(ASSETS_OUT, rel);
  fs.mkdirSync(path.dirname(dstPath), { recursive: true });
  fs.copyFileSync(srcPath, dstPath);
  assetBytes += fs.statSync(dstPath).size;
}
const removedStale = removeStaleRecursive(ASSETS_OUT, srcRelFiles);

// 5) Account for complete package size (game.js + game.json + project.config.json + assets/)
const codeBytes = Buffer.byteLength(gameJs, 'utf8');
const cfgBytes = Buffer.byteLength(gameJsonStr, 'utf8') + Buffer.byteLength(projectCfgStr, 'utf8');
const totalBytes = codeBytes + cfgBytes + assetBytes;

// 6) Release checklist warnings
if (existingAppId.includes('REPLACE_WITH')) {
  warnings.push(`Placeholder appid detected in game/project.config.json ("${existingAppId}"). Replace with real TikTok Client Key before DevTool upload.`);
}
if (gameJs.includes('REPLACE_WITH_REWARDED_AD_UNIT_ID')) {
  warnings.push('Placeholder REWARDED_AD_UNIT_ID detected in src/platform.js. Replace before release.');
}
if (gameJs.includes('REPLACE_WITH_INTERSTITIAL_AD_UNIT_ID')) {
  warnings.push('Placeholder INTERSTITIAL_AD_UNIT_ID detected in src/platform.js. Replace if enabling interstitial ads.');
}

const kb = (n) => (n / 1024).toFixed(1);
console.log(`Built TikTok Mini Game package at ${OUT}`);
console.log(`Bundled ${SOURCE_FILES.length} modules -> game.js (${kb(codeBytes)} KB), config (${cfgBytes} B), assets (${srcRelFiles.size} files, ${kb(assetBytes)} KB)`);
if (removedStale > 0) console.log(`Cleaned ${removedStale} stale item(s) from game/assets/`);
console.log(`Total package size: ${kb(totalBytes)} KB (main limit: 4096 KB -> ${totalBytes <= MAIN_LIMIT ? 'PASS' : 'OVER'}; total limit: 30720 KB -> ${totalBytes <= TOTAL_LIMIT ? 'PASS' : 'OVER'})`);

if (warnings.length > 0) {
  console.warn('\nWarnings:');
  for (const w of warnings) console.warn(`  [WARN] ${w}`);
}
