import createTaskCenter from "../core/task-center.js";

function toWorkflowFile(task) {
  const item = task.item || {};
  return {
    fid: String(item.rawId || item.id || ""),
    name: String(item.name || ""),
    relativePath: String(task.savePath || item.path || item.name || ""),
    size: Number(item.size || 0)
  };
}

function toWorkflowError(error = {}) {
  return {
    code: String(error.code || "DOWNLOAD_FAILED"),
    message: String(error.message || "下载失败"),
    retryable: error.retryable !== false
  };
}

export function createTaskCenterReducerAdapter({ dispatch, emitSubmitted = false } = {}) {
  if (typeof dispatch !== "function") throw new Error("dispatch is required");

  function handle(event = {}) {
    if (event.type === "BATCH_CANCELLED") {
      dispatch({ type: "CANCELLED" });
      return true;
    }
    if (event.type !== "TASK_UPDATED" || !event.task) return false;
    const task = event.task;
    const file = toWorkflowFile(task);
    if (!file.fid) return false;

    switch (task.status) {
      case "signing":
        dispatch({ type: "RESOLVE_STARTED", file });
        return true;
      case "downloading":
        dispatch({ type: "DOWNLOAD_QUEUED", file, downloadId: task.taskId });
        if (typeof task.bytesDownloaded === "number") {
          dispatch({
            type: "DOWNLOAD_PROGRESS",
            file,
            bytesDownloaded: task.bytesDownloaded,
            speed: Number(task.speed || 0),
            size: Number(task.item?.size || 0)
          });
        }
        return true;
      case "submitted":
        if (emitSubmitted) {
          dispatch({ type: "DOWNLOAD_STATUS", fid: file.fid, status: "submitted" });
        }
        return true;
      case "completed":
        dispatch({ type: "DOWNLOAD_STATUS", fid: file.fid, status: "complete" });
        return true;
      case "failed":
        dispatch({ type: "FILE_FAILED", file, error: toWorkflowError(task.error) });
        return true;
      case "cancelled":
        dispatch({ type: "FILE_CANCELLED", file });
        return true;
      default:
        return false;
    }
  }

  return { handle };
}

export function createTaskCenterRuntime({
  provider,
  engine,
  taskCenterFactory = createTaskCenter,
  dispatch,
  emitSubmitted = false
} = {}) {
  if (!provider?.id) throw new Error("provider is required");
  if (!engine) throw new Error("engine is required");
  if (typeof taskCenterFactory !== "function") throw new Error("taskCenterFactory is required");

  const adapter = createTaskCenterReducerAdapter({ dispatch, emitSubmitted });
  const taskCenter = taskCenterFactory({ provider, engine });
  taskCenter.on(adapter.handle);

  async function start(files, { signal } = {}) {
    dispatch({ type: "DOWNLOAD_BATCH_STARTED", files });
    try {
      return await taskCenter.signAndDownload(files, { signal });
    } finally {
      dispatch({ type: "DOWNLOAD_BATCH_FINISHED" });
    }
  }

  function cancelAll() {
    taskCenter.cancelAll();
  }

  return { start, cancelAll };
}

export function createBrowserTaskCenterRuntime(options = {}) {
  if (!options.engine?.handleStatus) throw new Error("Browser Native engine is required");
  const runtime = createTaskCenterRuntime(options);
  return {
    ...runtime,
    handleStatus(message) {
      return options.engine.handleStatus(message);
    }
  };
}

export function createEnhancedTaskCenterRuntime(options = {}) {
  if (options.engine?.id !== "enhanced") {
    throw new Error("Enhanced engine is required");
  }
  return createTaskCenterRuntime(options);
}

export function createAria2TaskCenterProvider({ provider, defaultHeaders = {} } = {}) {
  if (!provider?.id || typeof provider.signUrl !== "function") {
    throw new Error("provider with signUrl is required");
  }

  return {
    id: provider.id,
    cancel: () => provider.cancel?.(),
    async signUrl(items, options) {
      const signed = await provider.signUrl(items, options);
      const result = new Map();
      for (const [itemId, value] of signed || []) {
        if (value?.error) {
          result.set(itemId, value);
          continue;
        }
        result.set(itemId, {
          ...value,
          headers: { ...defaultHeaders, ...(value?.headers || {}) }
        });
      }
      return result;
    }
  };
}
