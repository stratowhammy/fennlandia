import type { SpriteTextureMap } from './opensc2kImporter';

const DB_NAME = 'fennlandia-opensc2k-sprites';
const DB_VERSION = 1;
const SPRITE_STORE = 'sprites';
const META_STORE = 'meta';

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openSpriteDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SPRITE_STORE)) {
        db.createObjectStore(SPRITE_STORE);
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open sprite cache.'));
  });
}

function blobToImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode cached sprite image.'));
    };
    img.src = url;
  });
}

export async function saveImportedSpritePack(
  packName: string,
  entries: Array<{ tileId: number; blob: Blob }>
): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    const db = await openSpriteDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([SPRITE_STORE, META_STORE], 'readwrite');
      const sStore = tx.objectStore(SPRITE_STORE);
      const mStore = tx.objectStore(META_STORE);
      sStore.clear();
      for (const entry of entries) {
        sStore.put(entry.blob, entry.tileId);
      }
      mStore.put({ packName, count: entries.length, savedAt: new Date().toISOString() }, 'current');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save sprite cache.'));
    });
    db.close();
  } catch {
    // Gracefully skip persistence if storage is blocked or full
  }
}

export async function loadImportedSpritePack(): Promise<{
  packName: string;
  count: number;
  sprites: SpriteTextureMap;
} | null> {
  if (!hasIndexedDb()) return null;
  try {
    const db = await openSpriteDb();
    const meta = await new Promise<{ packName: string; count: number } | undefined>((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readonly');
      const req = tx.objectStore(META_STORE).get('current');
      req.onsuccess = () => resolve(req.result as { packName: string; count: number } | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!meta || meta.count <= 0) {
      db.close();
      return null;
    }

    const keysAndBlobs = await new Promise<Array<{ key: number; blob: Blob }>>((resolve, reject) => {
      const tx = db.transaction(SPRITE_STORE, 'readonly');
      const store = tx.objectStore(SPRITE_STORE);
      const out: Array<{ key: number; blob: Blob }> = [];
      const cursorReq = store.openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          out.push({ key: Number(cursor.key), blob: cursor.value as Blob });
          cursor.continue();
        } else {
          resolve(out);
        }
      };
      cursorReq.onerror = () => reject(cursorReq.error);
    });
    db.close();

    const sprites: SpriteTextureMap = new Map();
    for (const item of keysAndBlobs) {
      try {
        const img = await blobToImage(item.blob);
        sprites.set(item.key, img);
      } catch {
        // Skip corrupt entry
      }
    }
    if (sprites.size === 0) return null;
    return { packName: meta.packName, count: sprites.size, sprites };
  } catch {
    return null;
  }
}

export async function clearImportedSpritePack(): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    const db = await openSpriteDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([SPRITE_STORE, META_STORE], 'readwrite');
      tx.objectStore(SPRITE_STORE).clear();
      tx.objectStore(META_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage errors
  }
}
