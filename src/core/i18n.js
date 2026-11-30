// Translated UI text, from the browser's own extension i18n (`_locales/<lang>/messages.json`):
// the browser picks the language, and falls back to English for anything a translation lacks.
//
// Messages use `{name}` placeholders, filled in here (not the browser's `$1` / placeholders, so
// translators can move them freely). Plural forms are separate keys: `<key>_one`, `<key>_other`
// (and `_few`, `_many`… where a language needs them), chosen with Intl.PluralRules.
//
// Outside the extension (unit tests, the e2e test page) there is no `i18n` API: the English
// messages are used directly. The extension build swaps that import for an empty object, so the
// English text isn't bundled twice (see scripts/build.mjs).

import EN from '../_locales/en/messages.json';

/** @type {Record<string, { message: string }>} */
const FALLBACK = /** @type {any} */ (EN);

const api = /** @type {any} */ (globalThis).browser || /** @type {any} */ (globalThis).chrome;
const native = api && api.i18n && typeof api.i18n.getMessage === 'function' ? api.i18n : null;

/** @param {string} key */
function raw(key) {
  let s = '';
  if (native) {
    try { s = native.getMessage(key) || ''; } catch (_) { s = ''; }
  }
  if (!s && FALLBACK[key]) s = FALLBACK[key].message;
  return s;
}

/**
 * The language the messages are in (the `locale` message of the chosen translation).
 * @returns {string}
 */
export function locale() {
  return raw('locale') || 'en';
}

/** @type {Intl.PluralRules | null} */
let rules = null;

/**
 * Translated text for `key`, with `{name}` placeholders filled from `vars`.
 * An unknown key comes back as itself, so a missing message shows up instead of blank text.
 * @param {string} key
 * @param {Record<string, string | number>} [vars]
 * @returns {string}
 */
export function t(key, vars) {
  const s = raw(key) || key;
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
}

/**
 * The plural form of `key` for the count `n`, which is available to the message as `{n}`.
 * @param {string} key
 * @param {number} n
 * @param {Record<string, string | number>} [vars]
 * @returns {string}
 */
export function tn(key, n, vars) {
  if (!rules) {
    try { rules = new Intl.PluralRules(locale()); } catch (_) { rules = new Intl.PluralRules('en'); }
  }
  const all = { n, ...vars };
  const form = rules.select(n);
  return raw(`${key}_${form}`) ? t(`${key}_${form}`, all) : t(`${key}_other`, all);
}

/**
 * Fills in a popup page: a `data-i18n` attribute names the message for the element's text, and
 * `data-i18n-attr` lists `attribute:message` pairs separated by `;`. Also sets `<html lang>`.
 * @param {ParentNode & { documentElement?: HTMLElement }} doc
 */
export function localizeDocument(doc) {
  if (doc.documentElement) doc.documentElement.lang = locale();
  for (const node of doc.querySelectorAll('[data-i18n]')) {
    node.textContent = t(/** @type {string} */ (node.getAttribute('data-i18n')));
  }
  for (const node of doc.querySelectorAll('[data-i18n-attr]')) {
    for (const pair of (node.getAttribute('data-i18n-attr') || '').split(';')) {
      const [attr, key] = pair.split(':').map((x) => x.trim());
      if (attr && key) node.setAttribute(attr, t(key));
    }
  }
}
