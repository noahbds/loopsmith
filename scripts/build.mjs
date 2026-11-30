// Builds every target from src/:
//   dist/firefox/          Firefox extension (MV3, 128+)  + dist/loopsmith-firefox.xpi
//   dist/chrome/           Chrome / Edge / Brave (MV3)    + dist/loopsmith-chrome.zip
//
// Usage: npm run build

import { build } from 'esbuild';
import { zipSync } from 'fflate';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, watch, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUILT_IN } from '../src/sites.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const dist = join(root, 'dist');

// Name, description and shortcut names come from src/_locales/<lang>/messages.json.
const GECKO_ID = 'loopsmith@noahbds';

// Sites with a dedicated adapter run out of the box; every other site is opt-in from the popup
// (optional host permissions + a content script the background registers).
const MATCHES = BUILT_IN.flatMap((s) => s.matches);
const PAGE_WORLD = BUILT_IN.filter((s) => s.pageWorld).map((s) => ({
  matches: s.matches, src: s.pageWorld, js: s.pageWorld.map((f) => 'page-' + f.split('/').pop()),
}));
// The media hook is always built: the background registers it on sites the user turns on.
const PAGE_SOURCES = [...new Set(['src/page/media-hook.js', ...BUILT_IN.flatMap((s) => s.pageWorld || [])])];

// The browser supplies the translations (chrome.i18n): src/core/i18n.js only needs its bundled
// English copy outside the extension (tests), so the extension builds get an empty object instead.
const noFallbackMessages = {
  name: 'no-fallback-messages',
  setup(b) {
    b.onResolve({ filter: /_locales\/en\/messages\.json$/ }, (args) => (args.importer.endsWith(join('core', 'i18n.js')) ? { path: 'en-fallback', namespace: 'i18n-stub' } : undefined));
    b.onLoad({ filter: /.*/, namespace: 'i18n-stub' }, () => ({ contents: '{}', loader: 'json' }));
  },
};

const common = { bundle: true, format: 'iife', charset: 'utf8', legalComments: 'none', logLevel: 'warning', plugins: [noFallbackMessages] };

async function bundle(entry, outfile, extra = {}) {
  await build({ ...common, entryPoints: [join(root, entry)], outfile, ...extra });
}

const json = (file, obj) => writeFileSync(file, JSON.stringify(obj, null, 2) + '\n');

// Zips a folder with a fixed timestamp and sorted entries, so the same sources give the same package.
function zip(dir, out) {
  const files = {};
  const walk = (d) => {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else files[relative(dir, p).split(sep).join('/')] = [new Uint8Array(readFileSync(p)), { mtime: new Date(2020, 0, 1) }];
    }
  };
  walk(dir);
  writeFileSync(out, zipSync(files, { level: 9 }));
}

// The parts both extension builds share.
async function extension(out, target) {
  mkdirSync(out, { recursive: true });
  await bundle('src/entries/content.js', join(out, 'content.js'), { target });
  await bundle('src/background.js', join(out, 'background.js'), { target });
  await bundle('src/popup/popup.js', join(out, 'popup.js'), { target });
  for (const src of PAGE_SOURCES) await bundle(src, join(out, 'page-' + src.split('/').pop()), { target });
  for (const f of ['popup.html', 'popup.css']) cpSync(join(root, 'src/popup', f), join(out, f));
  cpSync(join(root, 'assets/icon.svg'), join(out, 'icon.svg'));
  cpSync(join(root, 'src/_locales'), join(out, '_locales'), { recursive: true });
  return {
    manifest_version: 3,
    name: '__MSG_extName__',
    short_name: 'Loopsmith',
    version: pkg.version,
    description: '__MSG_extDescription__',
    default_locale: 'en',
    permissions: ['storage', 'scripting', 'activeTab'],
    optional_host_permissions: ['*://*/*', 'file:///*'],
    action: { default_title: 'Loopsmith', default_popup: 'popup.html' },
    commands: {
      'toggle-looping': { description: '__MSG_cmdToggle__' },
      'play-loop': { description: '__MSG_cmdPlay__' },
      'mark-start': { description: '__MSG_cmdMarkStart__' },
      'mark-end': { description: '__MSG_cmdMarkEnd__' },
      'next-loop': { description: '__MSG_cmdNext__' },
      'prev-loop': { description: '__MSG_cmdPrev__' },
    },
    content_scripts: [
      ...PAGE_WORLD.map((p) => ({ matches: p.matches, js: p.js, run_at: 'document_start', all_frames: true, world: 'MAIN' })),
      { matches: MATCHES, js: ['content.js'], run_at: 'document_idle', all_frames: true },
    ],
  };
}

async function firefox() {
  const out = join(dist, 'firefox');
  const manifest = await extension(out, 'firefox128');
  json(join(out, 'manifest.json'), {
    ...manifest,
    // Firefox MV3 treats content-script matches as optional host access: without this list the
    // built-in sites only run once the user clicks the toolbar button (activeTab). Listed here,
    // Firefox 127+ grants them at install, like Chrome does for content-script matches.
    host_permissions: MATCHES,
    icons: { 48: 'icon.svg', 96: 'icon.svg' },
    action: { ...manifest.action, default_icon: 'icon.svg' },
    background: { scripts: ['background.js'] },
    browser_specific_settings: {
      gecko: { id: GECKO_ID, strict_min_version: '128.0', data_collection_permissions: { required: ['none'] } },
    },
  });
  zip(out, join(dist, 'loopsmith-firefox.xpi'));
}

async function chrome() {
  const out = join(dist, 'chrome');
  const manifest = await extension(out, 'chrome111');
  const icons = {};
  for (const size of [16, 32, 48, 128]) {
    cpSync(join(root, `assets/icon-${size}.png`), join(out, `icon-${size}.png`));
    icons[size] = `icon-${size}.png`;
  }
  json(join(out, 'manifest.json'), {
    ...manifest,
    icons,
    action: { ...manifest.action, default_icon: icons },
    background: { service_worker: 'background.js' },
    minimum_chrome_version: '111',
  });
  zip(out, join(dist, 'loopsmith-chrome.zip'));
}

async function buildAll() {
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });
  await Promise.all([firefox(), chrome()]);
  console.log(`Built Loopsmith ${pkg.version} into dist/`);
}

await buildAll();

// `npm run dev`: rebuild when a source file changes. Load dist/chrome as an unpacked extension, or run
// `npx web-ext run --source-dir dist/firefox`, and reload the extension after a rebuild.
if (process.argv.includes('--watch')) {
  let timer = 0;
  let running = false;
  watch(join(root, 'src'), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (running) return;
      running = true;
      try { await buildAll(); } catch (e) { console.error(e.message); }
      running = false;
    }, 150);
  });
  console.log('Watching src/ for changes (Ctrl+C to stop).');
}
