function asWorkflowError(error) {
  return {
    code: String(error?.code || "DOWNLOAD_FAILED"),
    message: String(error?.message || "创建下载失败"),
    retryable: error?.retryable !== false
  };
}

function asCopyError(error) {
  return {
    code: String(error?.code || "COPY_FAILED"),
    message: String(error?.message || "复制链接失败"),
    retryable: error?.retryable !== false
  };
}

export function isBaiduDirectLinkLimit(item) {
  return [item?.error, item?.copyError].some(
    (error) =>
      error?.code === "BAIDU_FILE_SIZE_LIMIT" ||
      error?.code === "BAIDU_SHARE_FILE_UNAVAILABLE"
  );
}

function canSelectForDirectLink(item) {
  return (
    ["pending", "failed"].includes(item?.status) &&
    !isBaiduDirectLinkLimit(item)
  );
}

function baiduDirectLinkLimitError(item) {
  const error = [item?.error, item?.copyError].find(
    (candidate) =>
      candidate?.code === "BAIDU_FILE_SIZE_LIMIT" ||
      candidate?.code === "BAIDU_SHARE_FILE_UNAVAILABLE"
  );
  if (!error) return null;
  return {
    code: error.code,
    message: String(error.message || "百度服务端未为该分享文件签发直链"),
    retryable: error.retryable === true
  };
}

export function formatClipboardWriteError(error) {
  const detail = String(error?.message || "").trim();
  return {
    code: String(error?.code || "CLIPBOARD_WRITE_FAILED"),
    message: detail ? `写入剪贴板失败：${detail}` : "写入剪贴板失败"
  };
}

function createAbortError() {
  const error = new Error("操作已取消");
  error.name = "AbortError";
  error.code = "CANCELLED";
  return error;
}

function createOperationToken() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function withAbort(promise, signal) {
  if (!signal) return Promise.resolve(promise);
  if (signal.aborted) return Promise.reject(createAbortError());
  return new Promise((resolve, reject) => {
    const abort = () => {
      cleanup();
      reject(createAbortError());
    };
    const cleanup = () => signal.removeEventListener("abort", abort);
    signal.addEventListener("abort", abort, { once: true });
    Promise.resolve(promise).then(
      (value) => {
        cleanup();
        resolve(value);
      },
      (error) => {
        cleanup();
        reject(error);
      }
    );
  });
}

let copyQueue = Promise.resolve();

export function canProbePcLink(item) {
  return (
    item?.status === "failed" &&
    item?.error?.code === "QUARK_FILE_SIZE_LIMIT" &&
    item?.probe?.status !== "probing" &&
    item?.probe?.status !== "available"
  );
}

export function formatProbeError(error) {
  const code = String(error?.code || "PROBE_FAILED");
  return {
    code,
    message:
      code === "QUARK_FILE_SIZE_LIMIT"
        ? "登录态探测仍返回 23018，当前登录态无法签发直链"
        : String(error?.message || "登录态探测失败")
  };
}

export function canResolvePersonalDisk(item) {
  return (
    isBaiduDirectLinkLimit(item) &&
    ["failed", "pending"].includes(item?.status) &&
    item?.personalDisk?.status !== "searching" &&
    item?.personalDisk?.status !== "available"
  );
}

export function createInitialDownloadState() {
  return {
    phase: "idle",
    total: 0,
    queued: 0,
    completed: 0,
    failed: 0,
    cancelled: false,
    warnings: [],
    folderFailures: [],
    globalError: null,
    items: {}
  };
}

export function getSelectedFiles(state) {
  return Object.values(state?.items || {}).filter(
    (item) => item.selected === true && canSelectForDirectLink(item)
  );
}

export function reduceDownloadState(state, event) {
  switch (event.type) {
    case "SCAN_STARTED":
      return { ...createInitialDownloadState(), phase: "scanning" };
    case "SCAN_SUCCEEDED": {
      const items = Object.fromEntries(
        event.files.map((file) => [
          file.fid,
          {
            ...file,
            status: "pending",
            error: null,
            everQueued: false,
            probe: null,
            selected: true,
            copyStatus: "idle",
            copyError: null
          }
        ])
      );
      return {
        ...state,
        phase: "ready",
        total: event.files.length,
        warnings: event.warnings || [],
        folderFailures: event.failures || [],
        items
      };
    }
    case "SET_FILE_SELECTED": {
      const item = state.items[event.fid];
      if (!item || !canSelectForDirectLink(item)) return state;
      return {
        ...state,
        items: {
          ...state.items,
          [event.fid]: { ...item, selected: event.selected === true }
        }
      };
    }
    case "SET_ALL_SELECTED":
      return {
        ...state,
        items: Object.fromEntries(
          Object.entries(state.items).map(([fid, item]) => [
            fid,
            canSelectForDirectLink(item)
              ? { ...item, selected: event.selected === true }
              : item
          ])
        )
      };
    case "COPY_STARTED": {
      const item = state.items[event.file.fid];
      if (!item) return state;
      return {
        ...state,
        items: {
          ...state.items,
          [event.file.fid]: { ...item, copyStatus: "copying", copyError: null }
        }
      };
    }
    case "COPY_SUCCEEDED": {
      const item = state.items[event.file.fid];
      if (!item) return state;
      return {
        ...state,
        items: {
          ...state.items,
          [event.file.fid]: { ...item, copyStatus: "copied", copyError: null }
        }
      };
    }
    case "COPY_FAILED": {
      const item = state.items[event.file.fid];
      if (!item) return state;
      return {
        ...state,
        items: {
          ...state.items,
          [event.file.fid]: {
            ...item,
            selected: isBaiduDirectLinkLimit({ copyError: event.error })
              ? false
              : item.selected,
            copyStatus: "failed",
            copyError: event.error
          }
        }
      };
    }
    case "COPY_RESET": {
      const item = state.items[event.file.fid];
      if (!item) return state;
      return {
        ...state,
        items: {
          ...state.items,
          [event.file.fid]: { ...item, copyStatus: "idle", copyError: null }
        }
      };
    }
    case "SCAN_FAILED":
      return { ...state, phase: "partial", globalError: event.error };
    case "DOWNLOAD_BATCH_STARTED":
      return { ...state, cancelled: false, phase: "resolving" };
    case "DOWNLOAD_BATCH_FINISHED": {
      const active = Object.values(state.items).some((item) =>
        ["resolving", "downloading"].includes(item.status)
      );
      const hasSubmitted = Object.values(state.items).some(
        (item) => item.status === "submitted"
      );
      return {
        ...state,
        phase: active
            ? "downloading"
            : state.failed > 0
              ? "partial"
              : hasSubmitted
                ? "submitted"
                : state.cancelled
                  ? "cancelled"
                  : "ready"
      };
    }
    case "RESOLVE_STARTED": {
      const current = state.items[event.file.fid] || {};
      return {
        ...state,
        phase: "resolving",
        failed: Math.max(0, state.failed - (current.status === "failed" ? 1 : 0)),
        items: {
          ...state.items,
          [event.file.fid]: {
            ...current,
            error: null,
            nativeTerminal: false,
            progress: null,
            status: "resolving"
          }
        }
      };
    }
    case "FILE_CANCELLED": {
      const current = state.items[event.file.fid];
      if (!current || !["resolving", "downloading"].includes(current.status)) return state;
      const restoreFailure = event.file.status === "failed";
      return {
        ...state,
        failed: state.failed + (restoreFailure ? 1 : 0),
        items: {
          ...state.items,
          [event.file.fid]: {
            ...current,
            error: restoreFailure ? event.file.error : null,
            selected: event.file.selected !== false,
            status: restoreFailure ? "failed" : "pending"
          }
        }
      };
    }
    case "DOWNLOAD_QUEUED":
      {
        const current = state.items[event.file.fid] || {};
        return {
        ...state,
        phase: current.nativeTerminal ? state.phase : "downloading",
        queued: state.queued + (current.everQueued ? 0 : 1),
        items: {
          ...state.items,
          [event.file.fid]: {
            ...current,
            downloadId: event.downloadId,
            everQueued: true,
            nativeTerminal: current.nativeTerminal === true,
            selected: false,
            status: current.nativeTerminal ? current.status : "downloading"
          }
        }
      };
      }
    case "DOWNLOAD_PROGRESS":
      {
        const item = state.items[event.file.fid];
        if (!item || item.status === "complete" || item.nativeTerminal) return state;
        return {
          ...state,
          items: {
            ...state.items,
            [event.file.fid]: {
              ...item,
              progress: {
                bytesDownloaded: Math.max(0, Number(event.bytesDownloaded || 0)),
                size: Math.max(0, Number(event.size || item.size || 0)),
                speed: Math.max(0, Number(event.speed || 0))
              }
            }
          }
        };
      }
    case "FILE_FAILED":
      {
        const current = state.items[event.file.fid] || {};
        const blocked = isBaiduDirectLinkLimit({ error: event.error });
      return {
        ...state,
        failed: state.failed + (current.status === "failed" ? 0 : 1),
        items: {
          ...state.items,
          [event.file.fid]: {
            ...current,
            error: event.error,
            selected: blocked ? false : current.selected,
            status: "failed"
          }
        }
      };
      }
    case "RETRY_STARTED": {
      const item = state.items[event.file.fid];
      if (!item) return state;
      return {
        ...state,
        phase: "resolving",
        failed: Math.max(0, state.failed - (item.status === "failed" ? 1 : 0)),
        items: {
          ...state.items,
          [event.file.fid]: {
            ...item,
            error: null,
            nativeTerminal: false,
            progress: null,
            status: "resolving"
          }
        }
      };
    }
    case "PROBE_STARTED": {
      const item = state.items[event.file.fid];
      if (!item) return state;
      return {
        ...state,
        items: {
          ...state.items,
          [event.file.fid]: {
            ...item,
            probe: {
              status: "probing",
              message: "正在使用当前登录态申请 PC 端直链"
            }
          }
        }
      };
    }
    case "PROBE_SUCCEEDED": {
      const item = state.items[event.file.fid];
      if (!item) return state;
      return {
        ...state,
        items: {
          ...state.items,
          [event.file.fid]: {
            ...item,
            probe: {
              status: "available",
              host: String(event.result?.host || ""),
              message: "当前登录态可签发直链，尚未开始下载"
            }
          }
        }
      };
    }
    case "PROBE_FAILED": {
      const item = state.items[event.file.fid];
      if (!item) return state;
      return {
        ...state,
        items: {
          ...state.items,
          [event.file.fid]: {
            ...item,
            probe: {
              status: "failed",
              code: String(event.error?.code || "PROBE_FAILED"),
              message: String(event.error?.message || "登录态探测失败")
            }
          }
        }
      };
    }
    case "PERSONAL_DISK_STARTED": {
      const item = state.items[event.file.fid];
      if (!item) return state;
      return {
        ...state,
        items: {
          ...state.items,
          [event.file.fid]: {
            ...item,
            personalDisk: {
              status: "searching",
              message: "正在个人网盘中查找同名文件"
            }
          }
        }
      };
    }
    case "PERSONAL_DISK_RESOLVED": {
      const item = state.items[event.file.fid];
      if (!item) return state;
      const failed = state.failed - (item.status === "failed" ? 1 : 0);
      return {
        ...state,
        failed: Math.max(0, failed),
        items: {
          ...state.items,
          [event.file.fid]: {
            ...item,
            status: "pending",
            error: null,
            selected: true,
            copyStatus: "idle",
            copyError: null,
            personalDisk: {
              status: "available",
              fsid: String(event.result?.fsid || ""),
              downloadUrl: String(event.result?.downloadUrl || ""),
              message: "已从个人网盘取得下载链接"
            },
            metadata: {
              ...(item.metadata || {}),
              personalDisk: {
                fsid: String(event.result?.fsid || ""),
                downloadUrl: String(event.result?.downloadUrl || "")
              }
            }
          }
        }
      };
    }
    case "PERSONAL_DISK_FAILED": {
      const item = state.items[event.file.fid];
      if (!item) return state;
      return {
        ...state,
        items: {
          ...state.items,
          [event.file.fid]: {
            ...item,
            personalDisk: {
              status: "failed",
              code: String(event.error?.code || "PERSONAL_DISK_FAILED"),
              message: String(event.error?.message || "从个人网盘解析失败")
            }
          }
        }
      };
    }
    case "CANCELLED": {
      const active = Object.values(state.items).some((item) =>
        ["resolving", "downloading"].includes(item.status)
      );
      const hasSubmitted = Object.values(state.items).some(
        (item) => item.status === "submitted"
      );
      return {
        ...state,
        cancelled: true,
        phase: active
          ? "downloading"
          : state.failed > 0
            ? "partial"
            : hasSubmitted
              ? "submitted"
              : "cancelled"
      };
    }
    case "WORKFLOW_FINISHED": {
      const hasSubmitted = Object.values(state.items).some(
        (item) => item.status === "submitted"
      );
      return {
        ...state,
        phase: state.failed > 0
          ? "partial"
          : hasSubmitted
            ? "submitted"
            : state.cancelled
              ? "cancelled"
              : state.completed >= state.total
                ? "complete"
                : state.queued > 0
                  ? "downloading"
                  : "complete"
      };
    }
    case "DOWNLOAD_STATUS": {
      const item = state.items[event.fid];
      if (!item || item.status === "complete" || item.nativeTerminal) return state;
      if (event.status === "submitted") {
        const nextItems = {
          ...state.items,
          [event.fid]: {
            ...item,
            error: null,
            nativeTerminal: true,
            selected: false,
            status: "submitted"
          }
        };
        const active = Object.values(nextItems).some((candidate) =>
          ["resolving", "downloading"].includes(candidate.status)
        );
        return {
          ...state,
          phase: active ? "downloading" : state.failed > 0 ? "partial" : "submitted",
          items: nextItems
        };
      }
      const succeeded = event.status === "complete";
      const completed = state.completed + (succeeded ? 1 : 0);
      const failed = state.failed + (succeeded ? 0 : 1);
      const nextItems = {
        ...state.items,
        [event.fid]: {
          ...item,
          error: succeeded
            ? null
            : {
                code: event.status,
                message:
                  event.message ||
                  (event.status === "size-mismatch"
                    ? "下载完成，但文件大小与网盘元数据不一致"
                    : event.status === "not-started"
                      ? "浏览器阻止了连续下载，请在地址栏允许多个文件下载后重试"
                      : `浏览器下载已中断${event.error ? `（${event.error}）` : ""}`),
                retryable: true
              },
          nativeTerminal: true,
          status: succeeded ? "complete" : "failed"
        }
      };
      const active = Object.values(nextItems).some((candidate) =>
        ["resolving", "downloading"].includes(candidate.status)
      );
      return {
        ...state,
        completed,
        failed,
        phase: active ? "downloading" : failed > 0 ? "partial" : "complete",
        items: nextItems
      };
    }
    default:
      return state;
  }
}

export async function runDownloadWorkflow({
  bridge,
  startDownload,
  onEvent = () => {},
  concurrency = 2,
  signal
}) {
  const scan = await scanShareWorkflow({ bridge, onEvent, signal });
  return downloadFilesWorkflow({
    files: scan.files,
    bridge,
    startDownload,
    onEvent,
    concurrency,
    signal
  });
}

export async function downloadFilesWorkflow({
  files = [],
  bridge,
  startDownload,
  onEvent = () => {},
  concurrency = 2,
  signal
}) {
  const targets = Array.isArray(files)
    ? files.filter((file) => !isBaiduDirectLinkLimit(file))
    : [];
  onEvent({ type: "DOWNLOAD_BATCH_STARTED", files: targets });

  let index = 0;
  let queued = 0;
  let failed = 0;

  async function worker() {
    while (index < targets.length && !signal?.aborted) {
      const fileIndex = index;
      index += 1;
      const target = targets[fileIndex];
      onEvent({ type: "RESOLVE_STARTED", file: target });
      try {
        const resolved = await withAbort(bridge("resolveFile", target), signal);
        const result = await startDownload(resolved, { signal });
        if (!result?.ok) {
          throw result?.error || new Error("创建浏览器下载失败");
        }
        queued += 1;
        onEvent({
          type: "DOWNLOAD_QUEUED",
          file: target,
          downloadId: result.downloadId
        });
        if (signal?.aborted) break;
      } catch (error) {
        if (signal?.aborted || error?.name === "AbortError") {
          onEvent({ type: "FILE_CANCELLED", file: target });
          break;
        }
        failed += 1;
        onEvent({ type: "FILE_FAILED", file: target, error: asWorkflowError(error) });
      }
    }
  }

  const workerCount = Math.min(Math.max(1, Number(concurrency) || 1), targets.length || 1);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  const cancelled = signal?.aborted === true;
  if (cancelled) onEvent({ type: "CANCELLED" });
  onEvent({ type: "DOWNLOAD_BATCH_FINISHED" });
  return { total: targets.length, queued, failed, cancelled };
}

async function performCopyFileLink({
  file,
  bridge,
  writeText,
  onEvent = () => {}
}) {
  const unavailable = baiduDirectLinkLimitError(file);
  if (unavailable) {
    onEvent({ type: "COPY_FAILED", file, error: unavailable });
    return { ok: false, error: unavailable };
  }
  onEvent({ type: "COPY_STARTED", file });
  let writingClipboard = false;
  try {
    const resolved = await bridge("resolveFile", file);
    const downloadUrl = String(resolved?.downloadUrl || "").trim();
    if (!downloadUrl) {
      const error = new Error("未获取到有效下载链接");
      error.code = "MISSING_DOWNLOAD_URL";
      throw error;
    }
    writingClipboard = true;
    await writeText(downloadUrl);
    onEvent({ type: "COPY_SUCCEEDED", file });
    return { ok: true };
  } catch (error) {
    const copyError = writingClipboard
      ? formatClipboardWriteError(error)
      : asCopyError(error);
    onEvent({ type: "COPY_FAILED", file, error: copyError });
    return { ok: false, error: copyError };
  }
}

export function copyFileLink(options) {
  const operation = copyQueue.then(() => performCopyFileLink(options));
  copyQueue = operation.then(
    () => undefined,
    () => undefined
  );
  return operation;
}

export async function scanShareWorkflow({
  bridge,
  onEvent = () => {},
  signal,
  scanOptions = {}
}) {
  onEvent({ type: "SCAN_STARTED" });
  if (signal?.aborted) {
    onEvent({ type: "CANCELLED" });
    throw createAbortError();
  }
  const cancelToken = createOperationToken();
  const cancelRemoteScan = () => {
    void bridge("cancelScan", { cancelToken }).catch(() => {});
  };
  signal?.addEventListener("abort", cancelRemoteScan, { once: true });
  try {
    const scan = await withAbort(bridge("scanShare", {
      cancelToken,
      maxDepth: 10,
      maxFiles: 500,
      pageSize: 100,
      ...scanOptions
    }), signal);
    const result = {
      files: Array.isArray(scan?.files) ? scan.files : [],
      directories: scan?.directories || [],
      failures: scan?.failures || [],
      warnings: scan?.warnings || []
    };
    onEvent({ type: "SCAN_SUCCEEDED", ...result });
    return result;
  } catch (error) {
    if (signal?.aborted || error?.name === "AbortError") {
      onEvent({ type: "CANCELLED" });
      throw createAbortError();
    }
    onEvent({ type: "SCAN_FAILED", error: asWorkflowError(error) });
    throw error;
  } finally {
    signal?.removeEventListener("abort", cancelRemoteScan);
  }
}
