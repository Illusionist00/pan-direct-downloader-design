// Browser Native Download Engine.
//
// Uses chrome.downloads via the service worker's download controller.
// The content-script side sends PREPARE_DOWNLOAD to the SW, then triggers
// the download through a page-context iframe (to preserve cookie session).
//
// This engine adapts the existing prepareDownload / page-download mechanism
// so the 59 existing tests keep passing unchanged.

import { createDownloadError } from "../core/types.js";
import { ENGINE_TYPES } from "../core/engine.js";

const ENGINE_ID = "browser-native";
const ENGINE_NAME = "浏览器原生下载";
const ENGINE_TYPE = ENGINE_TYPES.BUILTIN;

export function createBrowserNativeEngine({
  sendMessage,    // (msg) => Promise<any> — chrome.runtime.sendMessage
  triggerPageDownload,  // ({ downloadUrl }) => Promise<void>
  cancelPageDownload,   // ({ cancelToken }) => Promise<{ cancelled: boolean }>
  onStatusUpdate       // optional callback for status tracking
} = {}) {
  const activeTasks = new Map();
  const taskIdsByJobId = new Map();

  function clearActiveTask(taskId) {
    const entry = activeTasks.get(taskId);
    if (!entry) return null;
    activeTasks.delete(taskId);
    taskIdsByJobId.delete(entry.jobId);
    return entry;
  }

  function createCancelledError() {
    return createDownloadError("CANCELLED", "操作已取消", {
      category: "user", retryable: false
    });
  }

  async function cancelPrepared(jobId) {
    if (!jobId || !sendMessage) return;
    try {
      await sendMessage({ type: "CANCEL_PREPARED_DOWNLOAD", jobId });
    } catch {
      // best effort
    }
  }

  async function start(task, callbacks = {}) {
    const { onSubmitted, onProgress, onComplete, onError, signal } = callbacks;
    const signedUrl = task.signedUrl;
    if (signal?.aborted) throw createCancelledError();
    if (!signedUrl?.url) {
      const err = createDownloadError("NO_SIGNED_URL", "没有可用的下载链接", {
        category: "user", retryable: false
      });
      onError?.(err);
      throw err;
    }

    // 1. Prepare download in SW (registers expected size, filename).
    let prepareResult;
    try {
      const msg = {
        type: "PREPARE_DOWNLOAD",
        file: {
          downloadUrl: signedUrl.url,
          size: task.item.size,
          fid: task.item.rawId || task.item.id,
          relativePath: task.savePath || task.item.path,
          name: task.item.name
        }
      };
      if (sendMessage) {
        prepareResult = await sendMessage(msg);
      } else {
        // No SW available — we still attempt page-triggered download
        // but lose size-verification and filename control.
        prepareResult = { ok: true, jobId: null };
      }
    } catch (error) {
      const err = createDownloadError("PREPARE_FAILED", error?.message || "准备下载失败", {
        category: "network", retryable: true, cause: error
      });
      onError?.(err);
      throw err;
    }

    if (!prepareResult?.ok) {
      const err = createDownloadError(
        "PREPARE_FAILED",
        prepareResult?.error?.message || "准备下载失败",
        { category: "network", retryable: true }
      );
      onError?.(err);
      throw err;
    }

    const entry = {
      callbacks: { onProgress, onComplete, onError },
      expectedSize: Number(task.item.size || 0),
      jobId: prepareResult.jobId,
      taskId: task.taskId
    };
    activeTasks.set(task.taskId, entry);
    taskIdsByJobId.set(entry.jobId, task.taskId);

    let cancelPromise = null;
    const abort = () => {
      cancelPromise = cancel(task.taskId);
    };
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();

    // 2. Trigger download in page context (for cookie session).
    try {
      if (signal?.aborted && cancelPromise && await cancelPromise) {
        throw createCancelledError();
      }
      if (triggerPageDownload) {
        await triggerPageDownload({
          cancelToken: entry.jobId,
          downloadUrl: signedUrl.url
        });
      }
      if (signal?.aborted && cancelPromise && await cancelPromise) {
        throw createCancelledError();
      }
      // Download has been queued to the browser. Actual completion is tracked
      // through chrome.downloads events, so handoff is not completion.
      if (activeTasks.has(task.taskId)) {
        onSubmitted?.({ jobId: entry.jobId });
      }
      return { status: "submitted", jobId: entry.jobId };
    } catch (error) {
      if (error?.code === "CANCELLED") throw error;
      clearActiveTask(task.taskId);
      await cancelPrepared(entry.jobId);
      const err = createDownloadError("TRIGGER_FAILED", error?.message || "触发下载失败", {
        category: "network", retryable: true, cause: error
      });
      onError?.(err);
      throw err;
    } finally {
      signal?.removeEventListener("abort", abort);
    }
  }

  async function cancel(taskId) {
    const entry = activeTasks.get(taskId);
    if (!entry) return false;

    if (cancelPageDownload) {
      try {
        const result = await cancelPageDownload({ cancelToken: entry.jobId });
        if (result?.cancelled !== true) return false;
      } catch {
        return false;
      }
    }

    await cancelPrepared(entry.jobId);
    clearActiveTask(taskId);
    return true;
  }

  function handleStatus(message = {}) {
    const jobId = String(message.jobId || "");
    const taskId = taskIdsByJobId.get(jobId);
    if (!taskId) return false;
    const status = String(message.status || "");
    if (!["complete", "size-mismatch", "not-started", "interrupted"].includes(status)) {
      return false;
    }

    const entry = clearActiveTask(taskId);
    if (!entry) return false;
    const { onProgress, onComplete, onError } = entry.callbacks;
    const totalBytes = Number(message.totalBytes || 0);

    if (status === "complete") {
      onProgress?.(totalBytes, 0);
      onComplete?.({
        downloadId: message.downloadId,
        totalBytes
      });
    } else {
      let code = "DOWNLOAD_INTERRUPTED";
      let text = String(message.error || "浏览器下载已中断");
      let category = "network";
      if (status === "size-mismatch") {
        code = "SIZE_MISMATCH";
        text = `下载大小不匹配（预期 ${entry.expectedSize}，实际 ${totalBytes}）`;
      } else if (status === "not-started") {
        code = "AUTOMATIC_DOWNLOADS_BLOCKED";
        text = "浏览器未创建下载任务，请允许多个文件下载后重试";
        category = "user";
      }
      onError?.(createDownloadError(code, text, {
        category,
        retryable: true
      }));
    }

    onStatusUpdate?.(message);
    return true;
  }

  return {
    id: ENGINE_ID,
    name: ENGINE_NAME,
    type: ENGINE_TYPE,
    start,
    cancel,
    handleStatus
  };
}

// Factory descriptor for the registry.
// (We use Object.defineProperty because function.name is read-only in strict mode.)
Object.defineProperty(createBrowserNativeEngine, "displayName", { value: ENGINE_NAME, writable: false });
createBrowserNativeEngine.id = ENGINE_ID;
createBrowserNativeEngine.type = ENGINE_TYPE;
createBrowserNativeEngine.create = function (config) {
  return createBrowserNativeEngine(config);
};

export default createBrowserNativeEngine;

