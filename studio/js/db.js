/**
 * Speicher auf dem Gerät (IndexedDB): Listings samt Fotos.
 * Bleibt erhalten, auch wenn iOS die App im Hintergrund beendet.
 */
const DB_NAME = "listing-studio";
const DB_VERSION = 1;

function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let dbPromise = null;
function open() {
  if (!dbPromise) {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("listings")) db.createObjectStore("listings", { keyPath: "id" });
      if (!db.objectStoreNames.contains("blobs")) db.createObjectStore("blobs");
    };
    dbPromise = request(req);
  }
  return dbPromise;
}

async function tx(name, mode, fn) {
  const db = await open();
  return request(fn(db.transaction(name, mode).objectStore(name)));
}

export const allListings = () => tx("listings", "readonly", (s) => s.getAll());
export const getListing = (id) => tx("listings", "readonly", (s) => s.get(id));
export const putListing = (row) => tx("listings", "readwrite", (s) => s.put(row));
export const deleteListing = (id) => tx("listings", "readwrite", (s) => s.delete(id));

export const getBlob = (key) => tx("blobs", "readonly", (s) => s.get(key));
export const putBlob = (key, blob) => tx("blobs", "readwrite", (s) => s.put(blob, key));
export const deleteBlob = (key) => tx("blobs", "readwrite", (s) => s.delete(key));
