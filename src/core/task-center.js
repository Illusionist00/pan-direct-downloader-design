// TaskCenter — the core download scheduler.
//
// Responsibilities:
//   - Accepts a provider and a list of selected CloudItems.
//   - Signs URLs in batches (controllable concurrency).
//   - Dispatches each task to the selected download engine.
//   - Tracks all DownloadTask states and emits events.
//   - Supports cancellation (signing + in-progress downloads).
//
// TaskCenter knows about CloudItem, DownloadTask, Provider interface,
// and Engine interface. It does NOT know about any specific provider
// or engine internals.

import {
  createDownloadError,
  createDownloadTask,
  setTaskError,
  setTaskStatus
} from "./types.js";

export function createTaskCenter({ provider, engine, defaultEngine = "browser-native" } = {}) {
  const tasks = new Map();
  const listeners = new Set();
  let signConcurrency = 2;
  let abortController = null;
  let activeEngine = engine || null;
  let activeEngineId = defaultEngine;

  function emit(event) {
    for (const listener of listeners) {
      try { listener(event); } catch { /* ignore listener errors */ }
    }
  }

  function on(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function getTask(taskId) {
    return tasks.get(taskId) || null;
  }

  function getAllTasks() {
    return Array.from(tasks.values());
  }

  function updateTask(taskId, updater) {
    const task = tasks.get(taskId);
    if (!task) return null;
    const updated = updater(task);
    tasks.set(taskId, updated);
    emit({ type: "TASK_UPDATED", task: updated });
    return updated;
  }

  function setEngine(newEngine, engineId) {
    activeEngine = newEngine;
    if (engineId) activeEngineId = engineId;
  }

  function setSignConcurrency(n) {
    signConcurrency = Math.max(1, Number(n) || 1);
  }

  async function signAndDownload(items, { engineId, signal } = {}) {
    if (!provider) throw createDownloadError("NO_PROVIDER", "未设置网盘 Provider", {
      category: "user", retryable: false
    });
    const theEngine = activeEngine;
    if (!theEngine) throw createDownloadError("NO_ENGINE", "未设置下载引擎", {
      category: "user", retryable: false
    });

    const actualEngineId = engineId || activeEngineId;
    const fileItems = items.filter((item) => item.type === "file");
    if (fileItems.length === 0) return { total: 0 };

    // Create tasks for all items
    for (const item of fileItems) {
      const task = createDownloadTask({
        item,
        engine: actualEngineId,
        savePath: item.path
      });
      tasks.set(task.taskId, task);
      emit({ type: "TASK_ADDED", task });
    }

    const taskIds = Array.from(tasks.keys()).slice(-fileItems.length);
    const outerSignal = signal || abortController?.signal;

    // Phase 1: Sign URLs concurrently
    emit({ type: "SIGN_BATCH_STARTED", count: fileItems.length });

    let signedCount = 0;
    let signIndex = 0;

    async function signWorker() {
      while (signIndex < taskIds.length) {
        if (outerSignal?.aborted) break;
        const idx = signIndex;
        signIndex += 1;
        const taskId = taskIds[idx];
        const task = tasks.get(taskId);
        if (!task) continue;

        updateTask(taskId, (t) => setTaskStatus(t, "signing"));

        try {
          const results = await provider.signUrl([task.item], { signal: outerSignal });
          const result = results.get(task.item.id);
          if (!result) {
            throw createDownloadError("SIGN_EMPTY", "签链未返回结果", {
              category: "network", retryable: true
            });
          }
          if (result.error) {
            throw result.error;
          }
          updateTask(taskId, (t) => ({ ...t, signedUrl: result, status: "queued", updatedAt: Date.now() }));
          signedCount += 1;
          emit({ type: "SIGN_PROGRESS", completed: signedCount, total: fileItems.length });

          // Phase 2: immediately start download for this task
          await startTaskDownload(taskId, theEngine);
        } catch (error) {
          updateTask(taskId, (t) => setTaskError(t, error));
          emit({ type: "SIGN_FAILED", taskId, error });
        }
      }
    }

    const workerCount = Math.min(signConcurrency, taskIds.length);
    await Promise.all(Array.from({ length: workerCount }, () => signWorker()));

    if (outerSignal?.aborted) {
      emit({ type: "BATCH_CANCELLED" });
    } else {
      emit({ type: "SIGN_BATCH_COMPLETED" });
    }

    const batchTasks = taskIds.map((taskId) => tasks.get(taskId)).filter(Boolean);
    const submitted = batchTasks.filter(
      (t) => t.status === "submitted"
    ).length;
    const downloading = batchTasks.filter(
      (t) => t.status === "downloading"
    ).length;
    const completed = batchTasks.filter(
      (t) => t.status === "completed"
    ).length;
    const failed = batchTasks.filter(
      (t) => t.status === "failed"
    ).length;

    return {
      total: fileItems.length,
      signed: signedCount,
      submitted,
      downloading,
      completed,
      failed,
      cancelled: outerSignal?.aborted === true
    };
  }

  async function startTaskDownload(taskId, engine) {
    const task = tasks.get(taskId);
    if (!task || !task.signedUrl) return;

    updateTask(taskId, (t) => setTaskStatus(t, "downloading"));

    const theEngine = engine || activeEngine;
    if (!theEngine) return;

    try {
      await theEngine.start(task, {
        onSubmitted: () => {
          updateTask(taskId, (t) => setTaskStatus(t, "submitted"));
        },
        onProgress: (bytes, speed) => {
          updateTask(taskId, (t) => ({
            ...t,
            bytesDownloaded: bytes,
            speed,
            updatedAt: Date.now()
          }));
        },
        onComplete: () => {
          updateTask(taskId, (t) => {
            const finalBytes = t.bytesDownloaded || t.item.size;
            const sizeOk = t.item.size === 0 || finalBytes === t.item.size;
            if (sizeOk) {
              return setTaskStatus(t, "completed", { bytesDownloaded: finalBytes });
            }
            return setTaskError(t, createDownloadError(
              "SIZE_MISMATCH",
              `下载大小不匹配（预期 ${t.item.size}，实际 ${finalBytes}）`,
              { category: "network", retryable: true }
            ));
          });
          // Best-effort post-download work (e.g. restoring a renamed cloud file).
          Promise.resolve(provider?.finalizeTask?.(tasks.get(taskId))).catch(() => {});
        },
        onError: (error) => {
          updateTask(taskId, (t) => setTaskError(t, error));
        }
      });
    } catch (error) {
      updateTask(taskId, (t) => setTaskError(t, error));
    }
  }

  function cancelAll() {
    if (abortController) {
      abortController.abort();
    }
    if (provider?.cancel) {
      provider.cancel();
    }
    // Cancel all active engine tasks
    if (activeEngine) {
      for (const task of tasks.values()) {
        if (["signing", "downloading", "queued"].includes(task.status)) {
          activeEngine.cancel(task.taskId).catch(() => {});
          updateTask(task.taskId, (t) => setTaskStatus(t, "cancelled"));
        }
      }
    }
    abortController = new AbortController();
  }

  function clearCompleted() {
    for (const [id, task] of tasks.entries()) {
      if (task.status === "completed") {
        tasks.delete(id);
      }
    }
    emit({ type: "COMPLETED_CLEARED" });
  }

  function reset() {
    cancelAll();
    tasks.clear();
    emit({ type: "RESET" });
  }

  abortController = new AbortController();

  return {
    on,
    getTask,
    getAllTasks,
    setEngine,
    setSignConcurrency,
    signAndDownload,
    cancelAll,
    clearCompleted,
    reset
  };
}

export default createTaskCenter;

