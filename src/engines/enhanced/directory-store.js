// Enhanced download directory store — remembers the user-selected
// FileSystemDirectoryHandle so the destination survives across sessions.
//
// FileSystemDirectoryHandle cannot be serialized into chrome.storage.local,
// but IndexedDB supports structured cloning, so the handle is stored there.

const DB_NAME = "pan-downloader-enhanced-directory";
const DB_VERSION = 1;
const STORE_HANDLES = "handles";

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB not available"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_HANDLES)) {
        db.createObjectStore(STORE_HANDLES, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
}

function promisifyRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function createEnhancedDirectoryStore() {
  let db = null;

  async function ensureDb() {
    if (!db) db = await openDb();
    return db;
  }

  async function get(key) {
    const database = await ensureDb();
    const record = await promisifyRequest(
      database
        .transaction(STORE_HANDLES, "readonly")
        .objectStore(STORE_HANDLES)
        .get(String(key))
    );
    return record?.handle || null;
  }

  async function set(key, handle) {
    const database = await ensureDb();
    await promisifyRequest(
      database
        .transaction(STORE_HANDLES, "readwrite")
        .objectStore(STORE_HANDLES)
        .put({ key: String(key), handle, updatedAt: Date.now() })
    );
  }

  async function remove(key) {
    const database = await ensureDb();
    await promisifyRequest(
      database
        .transaction(STORE_HANDLES, "readwrite")
        .objectStore(STORE_HANDLES)
        .delete(String(key))
    );
  }

  function close() {
    if (db) {
      db.close();
      db = null;
    }
  }

  return { get, set, remove, close };
}

// In-memory fake for environments without IndexedDB and for tests.
export function createNullEnhancedDirectoryStore() {
  const values = new Map();
  return {
    async get(key) {
      return values.get(String(key)) || null;
    },
    async set(key, handle) {
      values.set(String(key), handle);
    },
    async remove(key) {
      values.delete(String(key));
    },
    close() {}
  };
}