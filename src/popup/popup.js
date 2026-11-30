// Toolbar popup:
// - Page: site permissions (including file://), live controls for the active player or background looping tab, diagnostics
// - Saved: searchable library of saved tracks/videos, delete with undo, JSON export & import
// - Keys: remappable keyboard shortcuts and browser-wide command shortcut instructions

import { BUILT_IN, builtInFor } from '../sites.js';
import { backend } from '../platform/extension.js';
import { createStore } from '../core/store.js';
import { exportBackup, importBackup, siteLabelOf, entryUrlOf } from '../core/backup.js';
import { SHORTCUT_DEFS, bindingFromEvent, cleanKeyMap, formatBinding, specFor } from '../core/keys.js';
import { el } from '../ui/dom.js';
import { t, tn, localizeDocument } from '../core/i18n.js';
import { buildReport } from './report.js';

const api = globalThis.browser || globalThis.chrome;
const ALL = '*://*/*';
const FILE_ORIGIN = 'file:///*';
const $ = (id) => document.getElementById(id);

const store = createStore(backend, { delay: 0 });
const params = new URLSearchParams(location.search);
const isStandalone = params.get('standalone') === '1';
const isPermPrompt = params.get('prompt') === 'permissions';
const isFirefox = typeof browser !== 'undefined' && !!browser.runtime;
if (isStandalone) document.body.classList.add('standalone');
localizeDocument(document);
// "Shift+1…9 jumps to loop 1…9", with the keys drawn as keys.
{
  const kbd = (text) => el('kbd', { text });
  const [before, after = ''] = t('keysFoot').split('{keys}');
  $('keysFoot').replaceChildren(before, kbd('Shift'), '+', kbd('1'), '…', kbd('9'), after);
}

let storeReady = false;
let tab = null;
let host = '';
let protocol = '';
let deletedItem = null; // { id, entry } for undo in the Saved tab
let recordingAction = null;

async function ensureStore() {
  if (storeReady) return;
  await store.load();
  store.subscribe(() => {
    updateSavedCount();
    if (!$('paneSaved').hidden) renderLibrary();
    if (!$('paneKeys').hidden) renderKeys();
  });
  storeReady = true;
}

// "A, B and C" in the popup's language.
function listOf(items) {
  try { return new Intl.ListFormat(document.documentElement.lang || undefined, { type: 'conjunction' }).format(items); } catch (_) { return items.join(', '); }
}

function show(node, text, onClick) {
  node.hidden = !text;
  node.textContent = text || '';
  node.onclick = onClick || null;
}

// Must run straight from the click: browsers only show the permission prompt for a user gesture.
function allow(origins) {
  api.permissions.request({ origins }).then((ok) => {
    if (!ok) return;
    renderPermBanner();
    renderPage();
    if (isPermPrompt) window.close();
  }, () => {});
}

async function renderPermBanner() {
  const banner = $('permBanner');
  if (!banner || !api.permissions || typeof api.permissions.contains !== 'function') return;
  const missing = [];
  for (const s of BUILT_IN) {
    const ok = await api.permissions.contains({ origins: s.matches }).catch(() => true);
    if (!ok) missing.push(s);
  }
  if (!missing.length) {
    banner.hidden = true;
    return;
  }
  const names = listOf(missing.map((s) => s.name));
  const origins = missing.flatMap((s) => s.matches);
  $('permTitle').textContent = missing.length === 1 ? t('permTitleOne', { site: names }) : t('permTitleMany');
  $('permSub').textContent = t('permSub', { sites: names });
  $('permAllowBtn').textContent = missing.length === 1 ? t('allowSite', { site: names }) : tn('allowSites', missing.length);
  $('permAllowBtn').onclick = () => allow(origins);
  const dismiss = $('permDismissBtn');
  dismiss.hidden = !isPermPrompt;
  dismiss.onclick = () => window.close();
  banner.hidden = false;
}

function revoke(origins) {
  api.permissions.remove({ origins }).then(() => renderPage({ removed: true }), () => {});
}

async function fileSchemeAllowed() {
  if (!api.extension || typeof api.extension.isAllowedFileSchemeAccess !== 'function') return true;
  try { return await api.extension.isAllowedFileSchemeAccess(); } catch (_) { return true; }
}

/* ---- Tabs ---- */

function selectTab(which) {
  recordingAction = null;
  for (const [id, pane] of [['tabBtnPage', 'panePage'], ['tabBtnSaved', 'paneSaved'], ['tabBtnKeys', 'paneKeys']]) {
    const active = id === 'tabBtn' + which[0].toUpperCase() + which.slice(1);
    $(id).setAttribute('aria-selected', String(active));
    $(pane).hidden = !active;
  }
  if (which === 'saved') renderLibrary();
  else if (which === 'keys') renderKeys();
  else renderPage();
}

for (const btn of document.querySelectorAll('.tabs button')) {
  btn.addEventListener('click', () => selectTab(btn.dataset.tab));
}

/* ---- Page tab ---- */

async function sendTabControl(tabId, action) {
  try {
    await api.tabs.sendMessage(tabId, { type: 'loopsmith:control', action });
  } catch (_) { /* tab closed or navigated */ }
  await renderLiveCards();
}

async function renderLiveCards() {
  const nowCard = $('nowCard');
  const otherCard = $('otherCard');
  nowCard.hidden = true;
  otherCard.hidden = true;

  let here = null;
  if (tab && tab.id != null) {
    try { here = await api.tabs.sendMessage(tab.id, { type: 'loopsmith:status' }); } catch (_) { here = null; }
  }
  if (here && here.mediaOk) {
    nowCard.hidden = false;
    $('nowDot').classList.toggle('on', !!here.active);
    $('nowTitle').textContent = here.title || t('currentMedia');
    $('nowSub').textContent = here.active
      ? (here.statusText || t('looping'))
      : here.loops
        ? tn('savedLoopsOff', here.loops)
        : t('noLoopsYet');
    const btns = $('nowBtns');
    btns.replaceChildren();
    const addBtn = (text, action, accent = false) => {
      const b = el('button', { type: 'button', class: accent ? 'pill-btn accent' : 'pill-btn', text });
      b.addEventListener('click', () => sendTabControl(tab.id, action));
      btns.append(b);
    };
    if (here.loops > 0) {
      addBtn(here.active ? t('turnOff') : t('turnOn'), 'toggle', !here.active);
      if (!here.active) addBtn(t('playLoop'), 'start');
      if (here.active && here.loops > 1) {
        addBtn(t('prevShort'), 'prev');
        addBtn(t('next'), 'next');
      }
    }
    addBtn(t('editor'), 'open', here.loops === 0);
  }

  let activeList = [];
  try { activeList = (await api.runtime.sendMessage({ type: 'loopsmith:active-tabs' })) || []; } catch (_) { activeList = []; }
  const other = activeList.find((item) => !tab || item.tabId !== tab.id);
  if (other) {
    otherCard.hidden = false;
    $('otherTitle').textContent = other.title || t('loopingOtherTab');
    $('otherSub').textContent = other.statusText || t('loopingActive');
    const btns = $('otherBtns');
    btns.replaceChildren();
    const goBtn = el('button', { type: 'button', class: 'pill-btn accent', text: t('goToTab') });
    goBtn.addEventListener('click', () => {
      api.tabs.update(other.tabId, { active: true });
      window.close();
    });
    const nextBtn = el('button', { type: 'button', class: 'pill-btn', text: t('next') });
    nextBtn.addEventListener('click', () => sendTabControl(other.tabId, 'next'));
    const stopBtn = el('button', { type: 'button', class: 'pill-btn', text: t('stop') });
    stopBtn.addEventListener('click', () => sendTabControl(other.tabId, 'stop'));
    btns.append(goBtn, nextBtn, stopBtn);
  }
}

async function renderPage(opts = {}) {
  const site = $('site');
  const status = $('status');
  const primary = $('primary');
  const secondary = $('secondary');
  const note = $('note');
  status.classList.remove('on');
  primary.classList.remove('quiet');
  show(secondary, '');
  show(note, '');

  await renderLiveCards();

  if (protocol === 'file:') {
    site.textContent = t('localMediaFile');
    const fileOk = await fileSchemeAllowed();
    const granted = await api.permissions.contains({ origins: [FILE_ORIGIN] });
    if (!fileOk) {
      status.textContent = t('fileAccessFirst');
      show(primary, t('openExtSettings'), () => {
        api.tabs.create({ url: `chrome://extensions/?id=${api.runtime.id}` });
        window.close();
      });
      show(note, t('fileAccessNote'));
      return;
    }
    if (granted) {
      status.textContent = t('onLocalFiles');
      status.classList.add('on');
      primary.classList.add('quiet');
      show(primary, t('turnOffLocalFiles'), () => revoke([FILE_ORIGIN]));
    } else {
      status.textContent = t('offLocalFiles');
      show(primary, t('turnOnLocalFiles'), () => allow([FILE_ORIGIN]));
    }
    if (opts.removed) show(note, t('reloadFileTab'));
    return;
  }

  if (!/^https?:$/.test(protocol)) {
    site.textContent = t('thisPage');
    status.textContent = t('cantRunHere');
    show(primary, '');
    return;
  }
  site.textContent = host;

  const builtIn = builtInFor(host);
  if (builtIn) {
    if (!(await api.permissions.contains({ origins: builtIn.matches }))) {
      status.textContent = t('noAccess', { site: builtIn.name });
      show(primary, t('allowOn', { site: builtIn.name }), () => allow(builtIn.matches));
      return;
    }
    status.textContent = t('worksOn', { site: builtIn.name });
    status.classList.add('on');
    show(primary, '');
    return;
  }

  const pattern = `*://${host}/*`;
  const everywhere = await api.permissions.contains({ origins: [ALL] });
  const here = everywhere || (await api.permissions.contains({ origins: [pattern] }));

  if (everywhere) {
    status.textContent = t('onEverywhere');
    status.classList.add('on');
    primary.classList.add('quiet');
    show(primary, t('turnOffEverywhere'), () => revoke([ALL]));
  } else if (here) {
    status.textContent = t('onThisSite');
    status.classList.add('on');
    primary.classList.add('quiet');
    show(primary, t('turnOffThisSite'), () => revoke([pattern]));
  } else {
    status.textContent = t('offThisSite');
    show(primary, t('turnOnThisSite'), () => allow([pattern]));
    show(secondary, t('turnOnEverywhere'), () => allow([ALL]));
  }

  if (opts.removed) {
    show(note, t('reloadToRemove'));
    show(secondary, t('reloadPage'), () => {
      api.tabs.reload(tab.id);
      window.close();
    });
  }
}

/* ---- Saved library & JSON backup ---- */

function updateSavedCount() {
  if (!storeReady) return;
  const n = store.entries().length;
  $('tabBtnSaved').textContent = n > 0 ? t('tabSavedCount', { n }) : t('tabSaved');
}

function readableTitle(id, entry) {
  if (entry.title) return entry.title;
  const colon = id.indexOf(':');
  const rest = colon > 0 ? id.slice(colon + 1) : id;
  if (rest.startsWith('file/')) return rest.slice(5).split('#')[0];
  return rest.split('#')[0];
}

async function renderLibrary() {
  await ensureStore();
  updateSavedCount();
  const q = ($('searchInput').value || '').trim().toLowerCase();
  const all = store.entries();
  const list = $('savedList');
  const empty = $('savedEmpty');
  list.replaceChildren();

  const matches = all.filter(({ id, entry }) => {
    if (!q) return true;
    const site = siteLabelOf(id).toLowerCase();
    const title = readableTitle(id, entry).toLowerCase();
    const names = (entry.loops || []).map((l) => (l && l.name ? l.name.toLowerCase() : '')).join(' ');
    return title.includes(q) || site.includes(q) || id.toLowerCase().includes(q) || names.includes(q);
  });

  $('undoBar').hidden = !deletedItem;
  if (deletedItem) {
    $('undoText').textContent = t('removedItem', { title: readableTitle(deletedItem.id, deletedItem.entry).slice(0, 26) });
  }

  if (!matches.length) {
    empty.hidden = false;
    empty.textContent = all.length ? t('noMatches') : t('libraryEmpty');
    return;
  }
  empty.hidden = true;

  for (const { id, entry } of matches) {
    const count = entry.loops.length;
    const site = siteLabelOf(id);
    const named = entry.loops.map((l) => l && l.name).filter(Boolean).slice(0, 2).join(', ');
    const meta = `${site} · ${tn('loopCount', count)}${named ? ` · ${named}` : ''}`;
    const targetUrl = entryUrlOf(id, entry);

    const openBtn = el('button', {
      type: 'button',
      class: 'saved-open',
      title: targetUrl || t('localFileTitle'),
    },
    el('span', { class: 'saved-title', text: readableTitle(id, entry) }),
    el('span', { class: 'saved-meta', text: meta }));

    openBtn.addEventListener('click', () => {
      if (!targetUrl) {
        show($('backupNote'), t('openLocalFileNote'));
        return;
      }
      api.tabs.create({ url: targetUrl });
      window.close();
    });

    const delBtn = el('button', {
      type: 'button',
      class: 'saved-del',
      'aria-label': t('deleteSavedFor', { title: readableTitle(id, entry) }),
      title: t('deleteSaved'),
      text: '×',
    });
    delBtn.addEventListener('click', async () => {
      deletedItem = { id, entry };
      store.put(id, null);
      await store.flush();
      renderLibrary();
    });

    list.append(el('div', { class: 'saved-item', role: 'listitem' }, openBtn, delBtn));
  }
}

$('searchInput').addEventListener('input', renderLibrary);

$('undoBtn').addEventListener('click', async () => {
  if (!deletedItem) return;
  store.put(deletedItem.id, deletedItem.entry);
  deletedItem = null;
  await store.flush();
  renderLibrary();
});

$('exportBtn').addEventListener('click', async () => {
  await ensureStore();
  const data = exportBackup(store, api.runtime.getManifest().version);
  const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const day = new Date().toISOString().slice(0, 10);
  const a = el('a', { href: url, download: `loopsmith-loops-${day}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  const count = Object.keys(data.items).length;
  show($('backupNote'), tn('exported', count));
});

async function importJsonText(text) {
  await ensureStore();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (_) {
    show($('backupNote'), t('cantReadJson'));
    return;
  }
  const res = importBackup(store, parsed);
  if (!res.ok) {
    show($('backupNote'), res.error);
    return;
  }
  await store.flush();
  await renderLibrary();
  const parts = [];
  if (res.imported) parts.push(tn('importAdded', res.imported));
  if (res.updated) parts.push(tn('importUpdated', res.updated));
  if (res.skipped) parts.push(tn('importKept', res.skipped));
  show($('backupNote'), parts.length ? t('importComplete', { parts: listOf(parts) }) : t('nothingNew'));
}

$('importBtn').addEventListener('click', () => {
  // Firefox closes extension popups as soon as the OS file picker opens: open a tab instead.
  if (isFirefox && !isStandalone) {
    api.tabs.create({ url: api.runtime.getURL('popup.html?tab=saved&standalone=1') });
    window.close();
    return;
  }
  $('importFile').value = '';
  $('importFile').click();
});

$('importFile').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (file) await importJsonText(await file.text());
});

const savedPane = $('paneSaved');
savedPane.addEventListener('dragover', (e) => {
  e.preventDefault();
  savedPane.classList.add('dragover');
});
for (const ev of ['dragleave', 'drop']) {
  savedPane.addEventListener(ev, () => savedPane.classList.remove('dragover'));
}
savedPane.addEventListener('drop', async (e) => {
  e.preventDefault();
  const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (file) await importJsonText(await file.text());
});

/* ---- Shortcuts tab ---- */

async function saveCustomKeys(nextMap) {
  await ensureStore();
  const prefs = { ...store.getPrefs() };
  const cleaned = cleanKeyMap(nextMap);
  if (Object.keys(cleaned).length) prefs.keys = cleaned;
  else delete prefs.keys;
  store.setPrefs(prefs);
  await store.flush();
}

async function renderKeys() {
  await ensureStore();
  const custom = cleanKeyMap(store.getPrefs().keys);
  const list = $('keysList');
  list.replaceChildren();

  for (const def of SHORTCUT_DEFS) {
    const spec = specFor(def.action, custom);
    const isRec = recordingAction === def.action;
    const text = isRec ? t('pressKeys') : formatBinding(spec);
    const btn = el('button', {
      type: 'button',
      class: `key-btn${isRec ? ' recording' : !spec ? ' off' : ''}`,
      text,
      title: t('keyBtnTitle'),
    });
    btn.addEventListener('click', () => {
      recordingAction = recordingAction === def.action ? null : def.action;
      renderKeys();
    });
    list.append(el('div', { class: 'key-row' }, el('span', { text: t(def.labelKey) }), btn));
  }
}

window.addEventListener('keydown', async (e) => {
  if (!recordingAction) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.key === 'Escape') {
    recordingAction = null;
    renderKeys();
    return;
  }
  const custom = cleanKeyMap(store.getPrefs().keys);
  if (e.key === 'Backspace' || e.key === 'Delete') {
    custom[recordingAction] = '';
    recordingAction = null;
    await saveCustomKeys(custom);
    renderKeys();
    return;
  }
  const spec = bindingFromEvent(e);
  if (!spec) {
    show($('keysNote'), t('needModifier'));
    return;
  }
  // Ensure no two actions share the same custom chord.
  for (const d of SHORTCUT_DEFS) {
    if (d.action !== recordingAction && specFor(d.action, custom) === spec) custom[d.action] = '';
  }
  if (spec === SHORTCUT_DEFS.find((d) => d.action === recordingAction)?.defaultSpec) delete custom[recordingAction];
  else custom[recordingAction] = spec;
  recordingAction = null;
  show($('keysNote'), '');
  await saveCustomKeys(custom);
  renderKeys();
}, true);

$('resetKeysBtn').addEventListener('click', async () => {
  recordingAction = null;
  await saveCustomKeys({});
  show($('keysNote'), t('restoredDefaults'));
  renderKeys();
});

$('browserKeysBtn').addEventListener('click', () => {
  if (isFirefox) {
    show($('keysNote'), t('firefoxShortcuts'));
  } else {
    api.tabs.create({ url: 'chrome://extensions/shortcuts' });
    if (!isStandalone) window.close();
  }
});

/* ---- Diagnostics ---- */

async function diagnostics() {
  let page = null;
  try { page = await api.tabs.sendMessage(tab.id, { type: 'loopsmith:diagnostics' }); } catch (_) { /* no Loopsmith in that page */ }
  const text = buildReport({ version: api.runtime.getManifest().version, userAgent: navigator.userAgent, host: host || protocol, page });
  const box = $('diagText');
  box.value = text;
  box.hidden = false;
  box.select();
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch (_) { /* the text is selected: Ctrl/Cmd+C works */ }
  show($('note'), copied ? t('reportCopied') : t('reportSelect'));
}

$('diag').addEventListener('click', diagnostics);

(async () => {
  [tab] = await api.tabs.query({ active: true, currentWindow: true });
  try {
    const u = new URL((tab && tab.url) || 'about:blank');
    protocol = u.protocol;
    host = u.hostname;
  } catch (_) {
    protocol = '';
    host = '';
  }
  const initialTab = params.get('tab');
  renderPermBanner();
  if (initialTab === 'saved' || initialTab === 'keys') selectTab(initialTab);
  else renderPage();
  ensureStore().then(updateSavedCount, () => {});
})();
