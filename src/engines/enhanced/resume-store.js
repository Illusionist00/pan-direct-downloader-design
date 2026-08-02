// Resume store — persists download state to IndexedDB for cross-session recovery.
//
// Stores per-task:
//   - task metadata (item id, name, size, engine, save path, provider info)
//   - signed URL (with expiry)
//   - chunk states (which chunks are downloaded/failed/pending)
//
// The store is optional — the downloader works without it, just can't resume.

const DB_NAME = "pan-downloader-enhanced";
const DB_VERSION = 1;
const STORE_TASKS = "tasks";
const STORE_CHUNKS = "chunks"; // keyed by [taskId, chunkIndex]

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
      if (!db.objectStoreNames.contains(STORE_TASKS)) {
        db.createObjectStore(STORE_TASKS, { keyPath: "taskId" });
      }
      if (!db.objectStoreNames.contains(STORE_CHUNKS)) {
        const store = db.createObjectStore(STORE_CHUNKS, { keyPath: "id" });
        store.createIndex("byTask", "taskId", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
}

function dbTx(db, storeName, mode = "readonly") {
  return db.transaction(storeName, mode).objectStore(storeName);
}

function promisifyRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function createResumeStore() {
  let db = null;

  async function ensureDb() {
    if (!db) db = await openDb();
    return db;
  }

  async function saveTask(taskData) {
    const database = await ensureDb();
    const tx = database.transaction([STORE_TASKS, STORE_CHUNKS], "readwrite");
    const taskStore = tx.objectStore(STORE_TASKS);
    await promisifyRequest(taskStore.put({
      taskId: taskData.taskId,
      itemId: taskData.itemId,
      itemName: taskData.itemName,
      itemSize: taskData.itemSize,
      providerId: taskData.providerId,
      fileMetadata: taskData.fileMetadata || null,
      signedUrl: taskData.signedUrl || null,
      savePath: taskData.savePath || "",
      engine: taskData.engine || "enhanced",
      chunkSize: taskData.chunkSize || 0,
      updatedAt: Date.now()
    }));
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function saveChunkStates(taskId, chunks) {
    const database = await ensureDb();
    const tx = database.transaction(STORE_CHUNKS, "readwrite");
    const store = tx.objectStore(STORE_CHUNKS);
    // Clear old states for this task first
    const index = store.index("byTask");
    const cursorReq = index.openCursor(IDBKeyRange.only(taskId));
    await new Promise((resolve, reject) => {
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        } else {
          resolve();
        }
      };
      cursorReq.onerror = () => reject(cursorReq.error);
    });
    // Insert new states
    for (const chunk of chunks) {
      store.put({
        id: `${taskId}:${chunk.index}`,
        taskId,
        index: chunk.index,
        state: chunk.state,
        bytesDownloaded: chunk.bytesDownloaded,
        retries: chunk.retries
      });
    }
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getTask(taskId) {
    const database = await ensureDb();
    const store = dbTx(database, STORE_TASKS);
    return promisifyRequest(store.get(taskId));
  }

  async function getChunkStates(taskId) {
    const database = await ensureDb();
    const store = dbTx(database, STORE_CHUNKS);
    const index = store.index("byTask");
    const results = [];
    return new Promise((resolve, reject) => {
      const req = index.openCursor(IDBKeyRange.only(taskId));
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          results.push(cursor.value);
          cursor.continue();
        } else {
          resolve(results);
        }
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function deleteTask(taskId) {
    const database = await ensureDb();
    const tx = database.transaction([STORE_TASKS, STORE_CHUNKS], "readwrite");
    tx.objectStore(STORE_TASKS).delete(taskId);
    // Delete chunks by task
    const chunkStore = tx.objectStore(STORE_CHUNKS);
    const index = chunkStore.index("byTask");
    const cursorReq = index.openCursor(IDBKeyRange.only(taskId));
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      }
    };
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function listUnfinished() {
    const database = await ensureDb();
    const store = dbTx(database, STORE_TASKS);
    const all = await promisifyRequest(store.getAll());
    // All saved tasks are "unfinished" — we delete on completion
    return all || [];
  }

  function close() {
    if (db) {
      db.close();
      db = null;
    }
  }

  return {
    saveTask,
    saveChunkStates,
    getTask,
    getChunkStates,
    deleteTask,
    listUnfinished,
    close
  };
}

// No-op store for when IndexedDB is unavailable or during testing.
export function createNullResumeStore() {
  return {
    async saveTask() {},
    async saveChunkStates() {},
    async getTask() { return null; },
    async getChunkStates() { return []; },
    async deleteTask() {},
    async listUnfinished() { return []; },
    close() {}
  };
}
