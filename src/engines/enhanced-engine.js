// Enhanced Multipart Download Engine.
//
// Implements the DownloadEngine interface using the orchestrator,
// chunk-based fetch workers, and a file writer (FSA or blob fallback).
//
// Features:
//   - Adaptive concurrency (default 2-16 threads)
//   - Configurable chunk size (default 4MB)
//   - Resume across browser restarts via IndexedDB
//   - Retries with exponential backoff
//   - Progress + speed reporting
//   - Pause / resume / cancel

import { createDownloader } from "./enhanced/orchestrator.js";
import { createBlobWriter, createFsaWriter, createFileWriter } from "./enhanced/file-writer.js";
import { createResumeStore, createNullResumeStore } from "./enhanced/resume-store.js";
import { probeRange } from "./enhanced/fetcher.js";
import { ENGINE_TYPES } from "../core/engine.js";

const ENGINE_ID = "enhanced";
const ENGINE_NAME = "增强多线程下载";
const ENGINE_TYPE = ENGINE_TYPES.BUILTIN;

const DEFAULT_SETTINGS = {
  chunkSize: 256 * 1024,        // 256 KB — smaller chunks = faster recovery on slow links
  concurrencyMin: 1,
  concurrencyMax: 16,
  concurrencyInitial: 1,        // start low and ramp up to find the sweet spot
  concurrencyCooldownMs: 3000,  // wait longer between increases to measure speed
  concurrencyIncreaseAfter: 5,  // require more consecutive successes before +1
  maxRetries: 3,
  useFsa: true,                  // use File System Access API when available
  resumeEnabled: true            // persist progress to IndexedDB
};

function mergeSettings(userSettings = {}) {
  return { ...DEFAULT_SETTINGS, ...userSettings };
}

export function createEnhancedEngine({
  settings = {},
  resumeStore,   // injectable for testing
  createWriter,  // injectable for testing (receives { fileName, fileSize })
  fetchImpl
} = {}) {
  const config = mergeSettings(settings);
  const activeDownloads = new Map(); // taskId → downloader instance
  let store = resumeStore || null;

  async function ensureStore() {
    if (store) return store;
    if (!config.resumeEnabled) {
      store = createNullResumeStore();
      return store;
    }
    try {
      store = await createResumeStore();
    } catch {
      store = createNullResumeStore();
    }
    return store;
  }

  async function start(task, callbacks = {}) {
    const { onProgress, onComplete, onError } = callbacks;
    const signedUrl = task.signedUrl;

    if (!signedUrl?.url) {
      const err = createEnhancedError("NO_SIGNED_URL", "没有可用的下载链接", {
        category: "user", retryable: false
      });
      onError?.(err);
      throw err;
    }

    if (task.item.size > 0) {
      try {
        await probeRange(signedUrl.url, {
          size: task.item.size,
          headers: signedUrl.headers || null,
          fetchImpl
        });
      } catch (cause) {
        const error = cause?.name === "AbortError"
          ? cause
          : createEnhancedError(
              cause?.code || "RANGE_UNSUPPORTED",
              cause?.message || "下载链接不支持分段并发",
              { category: "network", retryable: false, cause }
            );
        onError?.(error);
        throw error;
      }
    }

    // Create file writer
    const fileName = task.savePath?.split("/").pop() || task.item.name || "download";
    let writer;
    if (createWriter) {
      writer = await createWriter({
        fileName,
        fileSize: task.item.size,
        relativePath: task.savePath || task.item.path || fileName
      });
    } else {
      writer = await createFileWriter({
        fileName,
        fileSize: task.item.size,
        useFsa: config.useFsa
      });
    }

    const theStore = await ensureStore();

    const downloader = createDownloader({
      task,
      writer,
      resumeStore: theStore,
      chunkSize: config.chunkSize,
      concurrency: {
        min: config.concurrencyMin,
        max: config.concurrencyMax,
        initial: config.concurrencyInitial,
        cooldownMs: config.concurrencyCooldownMs,
        increaseAfter: config.concurrencyIncreaseAfter
      },
      maxRetries: config.maxRetries,
      fetchImpl,
      onProgress: (bytes, speed) => {
        onProgress?.(bytes, speed);
      },
      onComplete: (result) => {
        activeDownloads.delete(task.taskId);
        onComplete?.(result);
      },
      onError: (error) => {
        activeDownloads.delete(task.taskId);
        const enhancedError = error.name === "DownloadError"
          ? error
          : createEnhancedError(
              error?.code || "DOWNLOAD_FAILED",
              error?.message || "增强下载失败",
              { category: "network", retryable: true, cause: error }
            );
        onError?.(enhancedError);
      }
    });

    activeDownloads.set(task.taskId, downloader);
    const result = await downloader.start();

    if (!result.ok && !result.cancelled) {
      throw result.error || new Error("下载失败");
    }
    return result;
  }

  async function pause(taskId) {
    const downloader = activeDownloads.get(taskId);
    if (downloader) downloader.pause();
  }

  async function resume(taskId) {
    const downloader = activeDownloads.get(taskId);
    if (downloader) downloader.resume();
  }

  async function cancel(taskId) {
    const downloader = activeDownloads.get(taskId);
    if (downloader) {
      downloader.cancel();
      activeDownloads.delete(taskId);
    }
  }

  function getStats(taskId) {
    const downloader = activeDownloads.get(taskId);
    return downloader ? downloader.getStats() : null;
  }

  return {
    id: ENGINE_ID,
    name: ENGINE_NAME,
    type: ENGINE_TYPE,
    start,
    pause,
    resume,
    cancel,
    getStats
  };
}

// Helper: create errors with the same shape as createDownloadError
function createEnhancedError(code, message, { category = "network", retryable = true, cause = null } = {}) {
  const error = new Error(message);
  error.name = "DownloadError";
  error.code = code;
  error.category = category;
  error.retryable = retryable;
  if (cause) error.cause = cause;
  return error;
}

// Factory descriptor for the registry.
Object.defineProperty(createEnhancedEngine, "displayName", { value: ENGINE_NAME, writable: false });
createEnhancedEngine.id = ENGINE_ID;
createEnhancedEngine.type = ENGINE_TYPE;
createEnhancedEngine.create = function (config) {
  return createEnhancedEngine(config);
};

export default createEnhancedEngine;
