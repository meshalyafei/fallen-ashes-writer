import { useStore, normalizeDoc, uid } from './store';
import { tFor } from './i18n';
import type { NovelDoc } from './types';

const DB = 'fallen-ashes-db';
let dbp: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('kv');
      r.result.createObjectStore('snapshots', { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const s = t.objectStore(store);
    const r = fn(s);
    t.oncomplete = () => res(r ? (r as IDBRequest<T>).result : (undefined as T));
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}
const kvGet = <T,>(k: string) => tx<T>('kv', 'readonly', (s) => s.get(k));
const kvSet = (k: string, v: unknown) => tx('kv', 'readwrite', (s) => { s.put(v, k); });
const kvDel = (k: string) => tx('kv', 'readwrite', (s) => { s.delete(k); });

export interface Snapshot { id: string; at: number; reason: string; doc: string; cards: number; links: number }

const t = (k: Parameters<typeof tFor>[1]) => tFor(useStore.getState().lang, k);
export const fsSupported = typeof (window as any).showSaveFilePicker === 'function';

let handle: any = null;
let handleOk = false;
let timer: number | undefined;
let pending = false;
let lastSnapRev = -1;
let writing: Promise<void> = Promise.resolve();

function serialize(doc: NovelDoc) {
  return JSON.stringify({ ...doc, savedAt: Date.now() });
}

async function writeFile(json: string) {
  if (!handle || !handleOk) return false;
  const w = await handle.createWritable();
  await w.write(json);
  await w.close();
  return true;
}

/** Open editors register here so their last keystrokes are pushed into the store before saving. */
export const editorFlushers = new Set<() => void>();

export function flush(): Promise<void> {
  editorFlushers.forEach((f) => { try { f(); } catch { /* ignore */ } });
  clearTimeout(timer);
  if (!pending) return writing;
  pending = false;
  const st = useStore.getState();
  const json = serialize(st.doc);
  writing = writing.then(async () => {
    try {
      await kvSet('doc', json);
      try { localStorage.setItem('ashes-doc-mirror', json); } catch { /* too big for localStorage: fine, IndexedDB has it */ }
      let inFile = false;
      try { inFile = await writeFile(json); } catch (e) {
        console.error('file save failed', e);
        handleOk = false;
        useStore.setState({ needsReconnect: true });
      }
      useStore.setState({ saveStatus: inFile ? 'saved' : 'browser' });
    } catch (e) {
      console.error('save failed', e);
      useStore.setState({ saveStatus: 'error' });
      pending = true;
      timer = window.setTimeout(flush, 3000);
    }
  });
  return writing;
}

function schedule() {
  pending = true;
  useStore.setState({ saveStatus: 'saving' });
  clearTimeout(timer);
  timer = window.setTimeout(flush, 400);
}

export async function addSnapshot(reason: string) {
  const { doc, rev } = useStore.getState();
  if (!doc.cards.length) return;
  lastSnapRev = rev;
  const light = doc.map ? { ...doc, map: { ...doc.map, image: '' } } : doc;
  const snap: Snapshot = { id: uid(), at: Date.now(), reason, doc: serialize(light), cards: doc.cards.length, links: doc.links.length };
  await tx('snapshots', 'readwrite', (s) => { s.put(snap); });
  const all = await listSnapshots();
  const extra = all.slice(60);
  if (extra.length) await tx('snapshots', 'readwrite', (s) => { extra.forEach((x) => s.delete(x.id)); });
}
export async function listSnapshots(): Promise<Snapshot[]> {
  const all = await tx<Snapshot[]>('snapshots', 'readonly', (s) => s.getAll());
  return all.sort((a, b) => b.at - a.at);
}
export async function restoreSnapshot(snap: Snapshot) {
  const d = normalizeDoc(JSON.parse(snap.doc));
  if (!d) return;
  const cur = useStore.getState().doc.map;
  if (d.map && !d.map.image) d.map = cur;
  await addSnapshot('before-restore');
  useStore.getState().replaceDoc(d);
}

async function readHandle(h: any): Promise<NovelDoc | null> {
  const f = await h.getFile();
  const text = await f.text();
  if (!text.trim()) return null;
  return normalizeDoc(JSON.parse(text));
}

/** After permission is granted for the stored handle: pick the newest copy (file or browser). */
async function attachHandle(h: any) {
  handle = h; handleOk = true;
  useStore.setState({ fileName: h.name, needsReconnect: false });
  let fileDoc: NovelDoc | null = null;
  try { fileDoc = await readHandle(h); } catch (e) { console.warn('could not read file', e); }
  const local = useStore.getState().doc;
  const localSaved = Number((await kvGet<string>('doc').then((s) => s && JSON.parse(s)?.savedAt).catch(() => 0)) || 0);
  if (fileDoc && fileDoc.savedAt > localSaved + 1000) {
    if (local.cards.length) await addSnapshot('before-file-load');
    useStore.getState().replaceDoc(fileDoc);
  } else {
    schedule();
  }
}

export async function init() {
  try { await navigator.storage?.persist?.(); } catch { /* ignore */ }
  let doc: NovelDoc | null = null;
  try {
    const s = await kvGet<string>('doc');
    if (s) doc = normalizeDoc(JSON.parse(s));
  } catch (e) { console.error(e); }
  if (!doc) {
    try { const m = localStorage.getItem('ashes-doc-mirror'); if (m) doc = normalizeDoc(JSON.parse(m)); } catch { /* ignore */ }
  }
  if (doc) useStore.setState({ doc });
  useStore.setState({ loaded: true, saveStatus: fsSupported ? 'browser' : 'browser' });

  if (doc) addSnapshot('open').catch(console.error);

  if (fsSupported) {
    try {
      const h = await kvGet<any>('fileHandle');
      if (h) {
        const p = await h.queryPermission({ mode: 'readwrite' });
        if (p === 'granted') await attachHandle(h);
        else { handle = h; useStore.setState({ needsReconnect: true, fileName: h.name }); }
      }
    } catch (e) { console.warn(e); }
  }

  useStore.subscribe((s, p) => { if (s.rev !== p.rev) schedule(); });
  setInterval(() => {
    if (useStore.getState().rev !== lastSnapRev) addSnapshot('auto').catch(console.error);
  }, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  window.addEventListener('beforeunload', (e) => {
    editorFlushers.forEach((f) => { try { f(); } catch { /* ignore */ } });
    if (pending) { flush(); e.preventDefault(); }
  });
}

export async function reconnect() {
  if (!handle) return;
  const p = await handle.requestPermission({ mode: 'readwrite' });
  if (p === 'granted') await attachHandle(handle);
}

const fileTypes = [{ description: 'Novel board', accept: { 'application/json': ['.json'] } }];

export async function linkFile() {
  if (!fsSupported) { alert(t('noFsApi')); return; }
  try {
    const h = await (window as any).showSaveFilePicker({ suggestedName: 'A-Grasp-of-the-Fallen-Ashes.json', types: fileTypes });
    handle = h; handleOk = true;
    await kvSet('fileHandle', h);
    useStore.setState({ fileName: h.name, needsReconnect: false });
    pending = true;
    await flush();
  } catch (e: any) { if (e?.name !== 'AbortError') alert(String(e)); }
}

export async function openFile() {
  if (!fsSupported) { alert(t('noFsApi')); return; }
  try {
    const [h] = await (window as any).showOpenFilePicker({ types: fileTypes });
    const d = await readHandle(h);
    if (!d) { alert(t('badFile')); return; }
    if (useStore.getState().doc.cards.length && !confirm(t('confirmImport'))) return;
    if ((await h.requestPermission({ mode: 'readwrite' })) !== 'granted') return;
    await addSnapshot('before-open');
    handle = h; handleOk = true;
    await kvSet('fileHandle', h);
    useStore.setState({ fileName: h.name, needsReconnect: false });
    useStore.getState().replaceDoc(d);
  } catch (e: any) { if (e?.name !== 'AbortError') alert(t('badFile')); }
}

export async function unlinkFile() {
  handle = null; handleOk = false;
  await kvDel('fileHandle');
  useStore.setState({ fileName: null, needsReconnect: false, saveStatus: 'browser' });
}

export function exportBackup() {
  const json = serialize(useStore.getState().doc);
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const name = `Fallen-Ashes-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}.json`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export async function importBackup(file: File) {
  let d: NovelDoc | null = null;
  try { d = normalizeDoc(JSON.parse(await file.text())); } catch { d = null; }
  if (!d) { alert(t('badFile')); return; }
  if (useStore.getState().doc.cards.length && !confirm(t('confirmImport'))) return;
  await addSnapshot('before-import');
  useStore.getState().replaceDoc(d);
}
