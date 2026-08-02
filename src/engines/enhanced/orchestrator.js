// Download orchestrator — ties together chunk-map, fetcher, file-writer,
// adaptive concurrency, and resume store.
//
// Lifecycle:
//   1. createDownloader({ task, writer, resumeStore, ... })
//   2. downloader.start() → runs all workers until complete/failed/aborted
//   3. downloader.pause() / resume()  (optional)
//   4. downloader.cancel()  (stops and cleans up)
//
// Events via callbacks:
//   onProgress(bytesDownloaded, speedBps)
//   onComplete(result)
//   onError(error)

import {
  CHUNK_STATE,
  applyResumeData,
  createChunkMap,
  countByState,
  getNextPendingChunk,
  isComplete,
  markDownloaded,
  markDownloading,
  markFailed,
  resetFailed,
  serializeForResume,
  totalBytesDownloaded
} from "./chunk-map.js";
import { fetchChunk } from "./fetcher.js";
import { createAdaptiveConcurrency } from "./adaptive-concurrency.js";
import { createNullResumeStore } from "./resume-store.js";

const DEFAULT_CHUNK_SIZE = 512 * 1024; // 512 KB
const DEFAULT_MAX_RETRIES = 3;
const RESUME_SAVE_INTERVAL_MS = 5000; // save progress every 5s
const GLOBAL_STALL_TIMEOUT_MS = 20_000; // abort if no byte progress for 20s

export function createDownloader({
  task,               // DownloadTask with signedUrl already set
  writer,             // file writer instance (write/close/abort)
  resumeStore = null, // optional resume store instance
  chunkSize = DEFAULT_CHUNK_SIZE,
  concurrency: { min = 2, max = 16, initial = 4 } = {},
  maxRetries = DEFAULT_MAX_RETRIES,
  fetchImpl,          // optional fetch override (for testing)
  onProgress = () => {},
  onComplete = () => {},
  onError = () => {}
} = {}) {
  if (!task?.signedUrl?.url) {
    throw new Error("Downloader requires a task with signedUrl");
  }
  if (!writer) {
    throw new Error("Downloader requires a file writer");
  }

  const store = resumeStore || createNullResumeStore();
  const chunkMap = createChunkMap(task.item.size, chunkSize);
  const concurrency = createAdaptiveConcurrency({ min, max, initial });
  const abortController = new AbortController();

  let running = false;
  let paused = false;
  let lastResumeSaveAt = 0;
  let lastProgressBytes = 0;
  let lastProgressTime = 0;
  let currentSpeed = 0;
  let lastChunkError = null;
  let cancelled = false;
  let downloadPromise = null;

  async function loadResumeState() {
    try {
      const taskData = await store.getTask(task.taskId);
      if (taskData && taskData.itemSize === task.item.size) {
        const chunkStates = await store.getChunkStates(task.taskId);
        if (chunkStates.length > 0) {
          const resumeData = {
            fileSize: taskData.itemSize,
            chunkSize: taskData.chunkSize,
            states: chunkStates.map((c) => ({
              index: c.index,
              state: c.state,
              bytesDownloaded: c.bytesDownloaded,
              retries: c.retries
            }))
          };
          applyResumeData(chunkMap, resumeData);
          // Reset downloading chunks back to pending (they were interrupted)
          for (let i = 0; i < chunkMap.count; i++) {
            if (chunkMap.chunks[i].state === CHUNK_STATE.DOWNLOADING) {
              chunkMap.chunks[i].state = CHUNK_STATE.PENDING;
              chunkMap.chunks[i].bytesDownloaded = 0;
            }
          }
          return true;
        }
      }
    } catch {
      // Resume is best-effort; failures should not block the download
    }
    return false;
  }

  async function saveResumeIfNeeded() {
    const now = Date.now();
    if (now - lastResumeSaveAt < RESUME_SAVE_INTERVAL_MS) return;
    lastResumeSaveAt = now;
    try {
      await store.saveTask({
        taskId: task.taskId,
        itemId: task.item.id,
        itemName: task.item.name,
        itemSize: task.item.size,
        providerId: task.item.providerId,
        fileMetadata: task.item.metadata || null,
        signedUrl: task.signedUrl,
        savePath: task.savePath,
        engine: task.engine,
        chunkSize: chunkMap.chunkSize
      });
      await store.saveChunkStates(task.taskId, chunkMap.chunks);
    } catch {
      // Best-effort persistence
    }
  }

  function computeSpeed(bytes) {
    const now = Date.now();
    const dt = now - lastProgressTime;
    if (dt > 0 && lastProgressTime > 0) {
      const db = bytes - lastProgressBytes;
      const instantSpeed = (db / dt) * 1000;
      // Exponential moving average
      currentSpeed = currentSpeed * 0.7 + instantSpeed * 0.3;
    }
    lastProgressBytes = bytes;
    lastProgressTime = now;
    return Math.round(currentSpeed);
  }

  async function runWorker(workerId) {
    while (running && !abortController.signal.aborted) {
      if (paused) {
        await new Promise((r) => setTimeout(r, 100));
        continue;
      }

      const chunk = getNextPendingChunk(chunkMap);
      if (!chunk) {
        // Check if there are failed chunks we can retry
        const reset = resetFailed(chunkMap, maxRetries);
        if (reset === 0) break; // nothing more to do
        continue;
      }

      markDownloading(chunkMap, chunk.index);

      try {
        const data = await fetchChunk(task.signedUrl.url, {
          start: chunk.start,
          end: chunk.end,
          signal: abortController.signal,
          headers: task.signedUrl.headers || undefined,
          fetchImpl,
          onProgress: (bytes) => {
            chunk.bytesDownloaded = bytes;
            const total = totalBytesDownloaded(chunkMap);
            const speed = computeSpeed(total);
            onProgress(total, speed);
          }
        });

        // Write to file
        await writer.write(chunk.start, data);

        markDownloaded(chunkMap, chunk.index);
        concurrency.onSuccess();

        const total = totalBytesDownloaded(chunkMap);
        const speed = computeSpeed(total);
        onProgress(total, speed);

        await saveResumeIfNeeded();
      } catch (error) {
        // Only a real cancellation exits the worker. Timeouts surface as
        // AbortError too, but they must be counted as failures and retried.
        if (abortController.signal.aborted) {
          return; // cancelled, exit worker
        }
        lastChunkError = error;
        markFailed(chunkMap, chunk.index);
        concurrency.onFailure();
      }
    }
  }

  async function runAll() {
    running = true;
    paused = false;
    lastProgressTime = 0;
    currentSpeed = 0;

    let lastProgressAt = Date.now();
    let lastProgressTotal = 0;
    const stallTimer = setInterval(() => {
      const now = Date.now();
      const total = totalBytesDownloaded(chunkMap);
      if (total > lastProgressTotal) {
        lastProgressAt = now;
        lastProgressTotal = total;
        return;
      }
      if (now - lastProgressAt >= GLOBAL_STALL_TIMEOUT_MS && !isComplete(chunkMap)) {
        const activeCount = countByState(chunkMap, CHUNK_STATE.DOWNLOADING);
        const pendingCount = countByState(chunkMap, CHUNK_STATE.PENDING);
        const totalMB = Math.round(chunkMap.fileSize / (1024 * 1024));
        const downloadedMB = Math.round(lastProgressTotal / (1024 * 1024));
        const stallError = new Error(
          `下载已停滞 ${Math.round((now - lastProgressAt) / 1000)} 秒无进度（${activeCount} 个连接挂起，已下 ${downloadedMB}/${totalMB} MB），请重试或换用浏览器下载`
        );
        stallError.code = "DOWNLOAD_STALLED";
        stallError.failedChunks = stuck;
        lastChunkError = stallError;
        abortController.abort();
      }
    }, 2000);

    try {
      // Zero-size file: nothing to download, just close the writer.
      if (chunkMap.fileSize === 0) {
        const result = await writer.close();
        try { await store.deleteTask(task.taskId); } catch {}
        onProgress(0, 0);
        onComplete(result);
        return { ok: true, result };
      }

      // Attempt to resume previous state
      await loadResumeState();

      const initialWorkers = concurrency.currentCount();
      const workers = [];
      for (let i = 0; i < initialWorkers; i++) {
        workers.push(runWorker(i));
      }

      // Spawn additional workers as concurrency grows.
      // Speed-based ceiling: after each increase, wait 5s then check if
      // total speed went up by at least 10%. If not → freeze at the
      // previous level. The server is likely limiting total bandwidth,
      // not per-connection, so adding more threads just wastes them.
      let spawnedWorkers = initialWorkers;
      let lastConcurrency = initialWorkers;
      let probeStartSpeed = 0;
      let probeStartAt = 0;
      let noGainStreak = 0;
      const SPEED_PROBE_WAIT_MS = 5000;
      const MIN_GAIN_RATIO = 0.1; // require 10% gain to justify +1
      const MAX_NO_GAIN = 2;   // freeze after 2 consecutive no-gain increases
      const monitor = setInterval(() => {
        if (!running || abortController.signal.aborted) return;
        if (concurrency.isFrozen) return;
        const target = concurrency.currentCount();
        while (spawnedWorkers < target) {
          workers.push(runWorker(spawnedWorkers));
          spawnedWorkers += 1;
        }
        const now = Date.now();
        if (spawnedWorkers > lastConcurrency && probeStartAt === 0) {
          probeStartAt = now;
          probeStartSpeed = currentSpeed;
          lastConcurrency = spawnedWorkers;
          return;
        }
        if (probeStartAt === 0) return;
        if (now - probeStartAt < SPEED_PROBE_WAIT_MS) return;
        // Evaluate: did the last concurrency bump produce a real speed gain?
        probeStartAt = 0;
        if (spawnedWorkers <= concurrency.min) return;
        const gainThreshold = probeStartSpeed > 0
          ? probeStartSpeed * (1 + MIN_GAIN_RATIO)
          : 1024; // at least 1 KB/s for the first measurement
        if (currentSpeed >= gainThreshold) {
          noGainStreak = 0;
          return;
        }
        noGainStreak += 1;
        if (noGainStreak >= MAX_NO_GAIN) {
          concurrency.freeze();
        }
      }, 1000);

      await Promise.all(workers);
      clearInterval(monitor);

      if (cancelled) {
        try { await writer.abort(); } catch { /* ignore */ }
        try { await store.deleteTask(task.taskId); } catch {}
        return { ok: false, cancelled: true };
      }
      if (abortController.signal.aborted && lastChunkError) {
        // Aborted by internal stall detection — report as failure, not cancellation
        const error = lastChunkError;
        try { await writer.abort(); } catch { /* ignore */ }
        onError(error);
        return { ok: false, error };
      }

      if (isComplete(chunkMap)) {
        const result = await writer.close();
        try { await store.deleteTask(task.taskId); } catch {}
        onComplete(result);
        return { ok: true, result };
      }

      // Not complete and not cancelled → some chunks failed beyond retries
            const failedCount = countByState(chunkMap, CHUNK_STATE.FAILED);
      const stuckCount = countByState(chunkMap, CHUNK_STATE.DOWNLOADING) +
        countByState(chunkMap, CHUNK_STATE.PENDING);
      const detail = lastChunkError?.message ? `（${lastChunkError.message}）` : "";
      let error;
      if (stuckCount > 0) {
        error = new Error(`${stuckCount} 个分片请求无响应或挂起，已中止本次下载${detail}`);
        error.code = "CHUNK_STALLED";
      } else {
        error = new Error(`${failedCount} 个分片下载失败，已达最大重试次数${detail}`);
        error.code = "CHUNK_FAILURE";
      }
      error.failedChunks = failedCount + stuckCount;
      abortController.abort();
      try { await writer.abort(); } catch { /* ignore */ }
      onError(error);
      return { ok: false, error };
    } catch (error) {
      onError(error);
      return { ok: false, error };
    } finally {
      clearInterval(stallTimer);
      running = false;
    }
  }

  function start() {
    if (downloadPromise) return downloadPromise;
    downloadPromise = runAll();
    return downloadPromise;
  }

  function pause() {
    paused = true;
  }

  function resume() {
    paused = false;
  }

  function cancel() {
    cancelled = true;
    abortController.abort();
  }

  function getStats() {
    return {
      total: chunkMap.fileSize,
      downloaded: totalBytesDownloaded(chunkMap),
      speed: currentSpeed,
      completed: countByState(chunkMap, CHUNK_STATE.DOWNLOADED),
      failed: countByState(chunkMap, CHUNK_STATE.FAILED),
      totalChunks: chunkMap.count,
      concurrency: concurrency.currentCount()
    };
  }

  return {
    start,
    pause,
    resume,
    cancel,
    getStats,
    get chunkMap() { return chunkMap; }
  };
}

