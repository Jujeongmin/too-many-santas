// The sculpted santa body, kept in the browser (IndexedDB) after it is first made: making it samples a signed distance
// for a couple of seconds in a worker at every page load; a visit after the first reads it back at once instead.
// The key carries the worker script's URL, which a build names by its content hash, so a changed santa misses the
// old body and makes (and keeps) the new one. Any failure (private mode, no IndexedDB, quota) is a plain miss.
import type { SantaMeshData } from './sdfSanta.ts';

const DB = 'santa-body', STORE = 'mesh';
let dbP: Promise<IDBDatabase | null> | null = null;
function db(): Promise<IDBDatabase | null> {
  if (!dbP) dbP = new Promise((resolve) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => resolve(r.result); r.onerror = () => resolve(null); r.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbP;
}
export async function cachedSanta(key: string): Promise<SantaMeshData | null> {
  const d = await db(); if (!d) return null;
  return new Promise((resolve) => {
    try {
      const r = d.transaction(STORE, 'readonly').objectStore(STORE).get(key);
      r.onsuccess = () => resolve((r.result as SantaMeshData | undefined) ?? null); r.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}
/** keep it (structured clone, taken now: the arrays may be handed to the GPU right after) and drop other versions */
export async function keepSanta(key: string, data: SantaMeshData) {
  const d = await db(); if (!d) return;
  try {
    const st = d.transaction(STORE, 'readwrite').objectStore(STORE), keys = st.getAllKeys(), step = key.split('|')[1];
    keys.onsuccess = () => { for (const k of keys.result) if (String(k).split('|')[1] === step && k !== key) st.delete(k); };
    st.put(data, key);
  } catch { /* a full or closed store: next visit makes it again */ }
}
