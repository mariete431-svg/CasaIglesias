// Borrador del portfolio guardado en el propio navegador (IndexedDB).
// Se usa IndexedDB y no localStorage porque las fotos ocupan mucho más de lo que cabe allí.
const DB = "casa-iglesias-portfolio";
const STORE = "borrador";
const KEY = "actual";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadPortfolio<T>(): Promise<T | null> {
  try {
    const db = await openDb();
    return await new Promise<T | null>(resolve => {
      const req = db.transaction(STORE).objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch { return null; }
}

/** Devuelve false si el navegador no deja guardar (modo privado, sin espacio…). */
export async function savePortfolio(value: unknown): Promise<boolean> {
  try {
    const db = await openDb();
    return await new Promise<boolean>(resolve => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    });
  } catch { return false; }
}
