// Saves live in IndexedDB (room for decades of results); older saves in
// localStorage are moved over on first load. Writes are batched so a long
// simulation saves once at the end.
import { createLeague, SAVE_VERSION, GAME, migrateLeague } from './engine/league.js?v=20261209205041';

// One save per gender (two linked dynasties), in slots 'men' and 'women'.
const OLD_KEY = 'vb-dynasty-save';
const DB = 'vb-dynasty';
const STORE = 'saves';

let dbPromise = null;
function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in globalThis)) return reject(new Error('IndexedDB is not available'));
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('Storage is blocked by another tab'));
    }).catch(e => {
      dbPromise = null;
      throw e;
    });
  }
  return dbPromise;
}

function idb(mode, fn) {
  return db().then(d => new Promise((resolve, reject) => {
    const tx = d.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error || req?.error);
    tx.onabort = () => reject(tx.error || new Error('Save was aborted'));
  }));
}

let onError = () => {};
export function onSaveError(fn) {
  onError = fn;
}

export async function loadLeague(gender = 'men') {
  try {
    const stored = await idb('readonly', s => s.get(gender));
    if (stored && stored.version === SAVE_VERSION && stored.game === GAME) return migrateLeague(stored);
  } catch (e) {
    console.warn('IndexedDB load failed', e);
  }
  try {
    const raw = localStorage.getItem(`${OLD_KEY}-${gender}`);
    if (raw) {
      const l = JSON.parse(raw);
      if (l && l.version === SAVE_VERSION && l.game === GAME) return migrateLeague(l);
    }
  } catch {}
  return null;
}

async function writeNow(league, { quiet = false } = {}) {
  try {
    await idb('readwrite', s => s.put(JSON.parse(JSON.stringify(league)), league.gender || 'men'));
    return true;
  } catch (e) {
    console.warn('IndexedDB save failed, trying localStorage', e);
    try {
      localStorage.setItem(`${OLD_KEY}-${league.gender || 'men'}`, JSON.stringify(league));
      return true;
    } catch (e2) {
      if (!quiet) onError(e2);
      return false;
    }
  }
}

const pending = new Map();
let timer = null;
/** Queue a save (batched); failures are reported through onSaveError. */
export function saveLeague(league) {
  pending.set(league.gender || 'men', league);
  clearTimeout(timer);
  timer = setTimeout(flushSave, 250);
  return true;
}
export function flushSave() {
  clearTimeout(timer);
  if (!pending.size) return Promise.resolve(true);
  const ls = [...pending.values()];
  pending.clear();
  return Promise.all(ls.map(l => writeNow(l))).then(r => r.every(Boolean));
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flushSave());
  addEventListener('pagehide', () => flushSave());
}

export function newLeague(seed, gender = 'men') {
  const l = createLeague(seed || Math.floor(Math.random() * 2147483647), gender);
  saveLeague(l);
  return l;
}

export function exportLeague(league) {
  const blob = new Blob([JSON.stringify(league)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `volleyball-dynasty-${league.gender || 'men'}-${league.year}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function importLeague(file) {
  return file.text().then(txt => {
    const l = JSON.parse(txt);
    if (!l || l.version !== SAVE_VERSION || l.game !== GAME || !l.nations) throw new Error('Not a Volleyball Dynasty save file.');
    migrateLeague(l);
    saveLeague(l);
    return l;
  });
}
