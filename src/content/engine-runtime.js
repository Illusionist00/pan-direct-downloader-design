import { createCloudItem, createDownloadTask, createSignedUrl } from "../core/types.js";
import createAria2Engine from "../engines/aria2-engine.js";
import { buildAria2Url } from "../engines/aria2-rpc.js";
import createBrowserNativeEngine from "../engines/browser-native-engine.js";

export const QUARK_PC_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) QuarkCloudDrive/3.31.0 Chrome/114.0.5735.289 Electron/25.9.8 Safari/537.36";
export const IDM_CLIENT_STORAGE_KEY = "idmClientId";

function createAbortError() {
  const error = new Error("操作已取消");
  error.name = "AbortError";
  return error;
}

export function createChromeValueStorage(storageArea) {
  if (!storageArea?.get || !storageArea?.set) {
    throw new Error("Chrome storage area is required");
  }
  return {
    async get(key) {
      const result = await storageArea.get(key);
      return result?.[key];
    },
    async set(key, value) {
      await storageArea.set({ [key]: value });
    }
  };
}

export function createAria2RelayFetch({ sendMessage, profileId }) {
  if (typeof sendMessage !== "function") throw new Error("sendMessage is required");
  return async function relayFetch(url, options = {}) {
    const response = await sendMessage({
      type: "ARIA2_RPC_REQUEST",
      profileId,
      url: String(url),
      body: String(options.body || "")
    });
    if (!response?.ok) {
      const error = new Error(response?.error || "Aria2 RPC 请求失败");
      error.code = response?.code || "ARIA2_CONNECTION_FAILED";
      throw error;
    }
    return {
      ok: true,
      status: Number(response.status || 200),
      async json() {
        return response.data;
      }
    };
  };
}

function base64ToArrayBuffer(value) {
  const text = String(value || "");
  if (!text) return new ArrayBuffer(0);
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

const ENHANCED_FETCH_TIMEOUT_MS = 15_000;

function createEnhancedFetchAbortError() {
  const error = new Error("增强下载请求超时或已中止");
  error.name = "AbortError";
  error.code = "ENHANCED_FETCH_TIMEOUT";
  return error;
}

export function createEnhancedFetchRelay(sendMessage) {
  if (typeof sendMessage !== "function") throw new Error("sendMessage is required");
  return async function relayFetch(url, options = {}) {
    const headers = { ...(options?.headers || {}) };
    if (typeof window !== "undefined" && !headers.Referer && !headers.referer) {
      headers.Referer = `${window.location.origin}/`;
    }
    const timeoutMs = Number(options?.timeoutMs || 0) || ENHANCED_FETCH_TIMEOUT_MS;
    const timerAbort = new AbortController();
    const timeoutId = setTimeout(() => timerAbort.abort(), timeoutMs);
    const signal = options?.signal || null;

    const abortFromCaller = () => timerAbort.abort();
    if (signal) {
      if (signal.aborted) timerAbort.abort();
      else signal.addEventListener("abort", abortFromCaller, { once: true });
    }

    let onAbort = null;
    const abortPromise = new Promise((_, reject) => {
      onAbort = () => reject(createEnhancedFetchAbortError());
      if (timerAbort.signal.aborted) {
        onAbort();
        return;
      }
      timerAbort.signal.addEventListener("abort", onAbort, { once: true });
    });
    try {
      const response = await Promise.race([
        sendMessage({
          type: "ENHANCED_FETCH",
          url: String(url),
          headers
        }),
        abortPromise
      ]);
      if (!response?.ok) {
        const error = new Error(response?.error?.message || "增强下载请求失败");
        error.code = response?.error?.code || "ENHANCED_FETCH_FAILED";
        throw error;
      }
      const result = response.result || {};
      return {
        ok: result.ok === true,
        status: Number(result.status || 0),
        headers: {
          get(name) {
            return String(name || "").toLowerCase() === "content-range"
              ? result.contentRange || null
              : null;
          }
        },
        async arrayBuffer() {
          return base64ToArrayBuffer(result.body);
        }
      };
    } finally {
      clearTimeout(timeoutId);
      if (signal) signal.removeEventListener("abort", abortFromCaller);
      timerAbort.signal.removeEventListener("abort", onAbort);
    }
  };
}

export function createAria2PermissionProxy(sendMessage) {
  if (typeof sendMessage !== "function") throw new Error("sendMessage is required");
  async function call(type, request) {
    const response = await sendMessage({
      type,
      origins: request?.origins || []
    });
    if (!response?.ok) {
      const error = new Error(response?.error || "Aria2 RPC 权限操作失败");
      error.code = response?.code || "ARIA2_PERMISSION_FAILED";
      throw error;
    }
    return response.granted === true;
  }
  return {
    contains: (request) => call("ARIA2_PERMISSION_CONTAINS", request),
    request: (request) => call("ARIA2_PERMISSION_REQUEST", request)
  };
}

export async function ensureAria2HostPermission(profile, permissions) {
  if (!permissions?.contains || !permissions?.request) {
    throw new Error("Chrome permissions API is required");
  }
  const origin = new URL(buildAria2Url(profile)).origin;
  const request = { origins: [`${origin}/*`] };
  if (await permissions.contains(request)) return true;
  return permissions.request(request);
}

export function shouldCancelAria2Tasks({
  exportRunning = false,
  selectedEngine,
  hasDownloadingItem = false
} = {}) {
  return (
    exportRunning !== true &&
    selectedEngine === "aria2" &&
    hasDownloadingItem === true
  );
}

export function createBrowserNativeDownloadStarter({
  sendMessage,
  triggerPageDownload,
  cancelPageDownload,
  engineFactory = createBrowserNativeEngine,
  onStatus = () => {}
} = {}) {
  if (typeof sendMessage !== "function") throw new Error("sendMessage is required");
  if (typeof triggerPageDownload !== "function") {
    throw new Error("triggerPageDownload is required");
  }

  const active = new Map();
  const engine = engineFactory({
    sendMessage,
    triggerPageDownload,
    cancelPageDownload
  });

  async function start(file, { signal } = {}) {
    if (signal?.aborted) throw createAbortError();

    const item = createCloudItem({
      providerId: "quark",
      id: file.fid,
      rawId: file.fid,
      name: file.name,
      type: "file",
      size: file.size,
      path: file.relativePath || file.name
    });
    const task = createDownloadTask({
      item,
      engine: "browser-native",
      savePath: file.relativePath || file.name
    });
    const sourceSignedUrl = file.signedUrl || {};
    task.signedUrl = createSignedUrl({
      url: file.downloadUrl,
      expiresAt: sourceSignedUrl.expiresAt,
      headers: sourceSignedUrl.headers || file.headers || null,
      source: sourceSignedUrl.source || "quark"
    });

    const entry = { submitted: false, terminal: false };
    active.set(task.taskId, entry);
    const finish = () => {
      entry.terminal = true;
      active.delete(task.taskId);
    };
    const reportTerminal = (event) => {
      if (entry.terminal) return;
      finish();
      onStatus(event);
    };

    try {
      const result = await engine.start(task, {
        signal,
        onSubmitted() {
          entry.submitted = true;
        },
        onProgress() {},
        onComplete() {
          reportTerminal({ fid: file.fid, status: "complete" });
        },
        onError(error) {
          if (!entry.submitted) {
            finish();
            return;
          }
          const code = String(error?.code || "DOWNLOAD_INTERRUPTED");
          let status = "interrupted";
          if (code === "SIZE_MISMATCH") status = "size-mismatch";
          if (code === "AUTOMATIC_DOWNLOADS_BLOCKED") status = "not-started";
          reportTerminal({
            fid: file.fid,
            status,
            error: code,
            message: String(error?.message || code)
          });
        }
      });
      return { ok: true, downloadId: result.jobId };
    } catch (error) {
      finish();
      throw error;
    }
  }

  function handleStatus(message) {
    return engine.handleStatus(message);
  }

  async function cancelAll() {
    const taskIds = Array.from(active.keys());
    for (const taskId of taskIds) active.delete(taskId);
    await Promise.all(taskIds.map((taskId) => engine.cancel(taskId)));
  }

  return { start, handleStatus, cancelAll };
}

export function createAria2DownloadStarter({
  profileStore,
  sendMessage,
  engineFactory = createAria2Engine,
  onStatus = () => {}
} = {}) {
  if (!profileStore?.getDefault) throw new Error("Aria2 profile store is required");
  if (typeof sendMessage !== "function") throw new Error("sendMessage is required");
  const active = new Map();

  async function start(file, { signal } = {}) {
    if (signal?.aborted) throw createAbortError();
    const profile = await profileStore.getDefault();
    if (!profile) throw new Error("请先添加并选择一个 Aria2 / Motrix 配置");

    const item = createCloudItem({
      providerId: "quark",
      id: file.fid,
      rawId: file.fid,
      name: file.name,
      type: "file",
      size: file.size,
      path: file.relativePath || file.name
    });
    const task = createDownloadTask({
      item,
      engine: "aria2",
      engineProfile: profile.id,
      savePath: file.relativePath || file.name
    });
    task.signedUrl = createSignedUrl({
      url: file.downloadUrl,
      headers: { "User-Agent": QUARK_PC_USER_AGENT },
      source: "quark"
    });

    const engine = engineFactory({
      profile,
      fetchImpl: createAria2RelayFetch({ sendMessage, profileId: profile.id })
    });
    let bytesDownloaded = 0;
    let terminal = false;
    let abortListener = null;
    const finish = () => {
      if (abortListener) signal?.removeEventListener("abort", abortListener);
      active.delete(task.taskId);
    };
    const reportTerminal = (event) => {
      if (terminal) return;
      terminal = true;
      finish();
      onStatus(event);
    };
    const cancelTask = async () => {
      if (terminal) return;
      terminal = true;
      await engine.cancel(task.taskId).catch(() => {});
      finish();
      onStatus({
        fid: file.fid,
        status: "interrupted",
        error: "ARIA2_CANCELLED"
      });
    };

    const result = await engine.start(task, {
      onProgress: (bytes) => {
        bytesDownloaded = Number(bytes || 0);
      },
      onComplete: () => {
        if (Number(file.size || 0) !== bytesDownloaded) {
          reportTerminal({
            fid: file.fid,
            status: "size-mismatch",
            error: "ARIA2_SIZE_MISMATCH"
          });
          return;
        }
        reportTerminal({ fid: file.fid, status: "complete" });
      },
      onError: (error) => reportTerminal({
        fid: file.fid,
        status: "interrupted",
        error: error?.message || "Aria2 下载失败"
      })
    });
    active.set(task.taskId, { cancel: cancelTask });

    abortListener = () => {
      cancelTask().catch(() => {});
    };
    signal?.addEventListener("abort", abortListener, { once: true });
    if (signal?.aborted) {
      await cancelTask();
      throw createAbortError();
    }

    return { ok: true, downloadId: result.gid };
  }

  async function cancelAll() {
    const tasks = Array.from(active.values());
    await Promise.all(tasks.map(({ cancel }) => cancel()));
    active.clear();
  }

  return { start, cancelAll };
}

export function createIdmEngine({
  storage,
  sendMessage,
  getCookie = () => "",
  defaultHeaders = {
    "User-Agent": QUARK_PC_USER_AGENT,
    Referer: "https://pan.quark.cn/"
  }
} = {}) {
  if (!storage?.get) throw new Error("IDM storage is required");
  if (typeof sendMessage !== "function") throw new Error("sendMessage is required");
  const active = new Map();

  async function start(task, callbacks = {}) {
    const clientId = String(await storage.get(IDM_CLIENT_STORAGE_KEY) || "").trim();
    if (!clientId) {
      const error = new Error("请先保存 IDM 客户标识");
      error.code = "IDM_CONFIG_REQUIRED";
      error.retryable = false;
      callbacks.onError?.(error);
      throw error;
    }
    const signedUrl = task?.signedUrl;
    if (!signedUrl?.url) {
      const error = new Error("没有可用的下载链接");
      error.code = "NO_SIGNED_URL";
      error.retryable = false;
      callbacks.onError?.(error);
      throw error;
    }

    const state = { cancelled: false };
    active.set(task.taskId, state);
    const headers = {
      ...defaultHeaders,
      ...(signedUrl.headers || {})
    };
    const cookie = String(getCookie() || "");
    if (cookie) headers.Cookie = cookie;

    try {
      const response = await sendMessage({
        type: "IDM_PUSH_REQUEST",
        clientId,
        file: {
          downloadUrl: signedUrl.url,
          name: task.item.name,
          size: task.item.size
        },
        headers
      });
      if (state.cancelled) return { status: "cancelled" };
      if (!response?.ok) {
        const error = new Error(response?.error || "IDM 未确认接收下载任务");
        error.code = response?.code || "IDM_REJECTED";
        error.retryable = ![
          "IDM_CLIENT_ID_INVALID",
          "IDM_FORBIDDEN",
          "IDM_REQUEST_INVALID",
          "IDM_URL_FORBIDDEN"
        ].includes(error.code);
        callbacks.onError?.(error);
        throw error;
      }
      const downloadId = `idm-${response.requestId}`;
      callbacks.onSubmitted?.({ downloadId });
      return { status: "submitted", downloadId };
    } catch (cause) {
      if (cause?.code) throw cause;
      const error = new Error("无法连接本机 IDM 服务");
      error.code = "IDM_CONNECTION_FAILED";
      error.retryable = true;
      callbacks.onError?.(error);
      throw error;
    } finally {
      active.delete(task.taskId);
    }
  }

  function cancel(taskId) {
    const state = active.get(taskId);
    if (state) state.cancelled = true;
  }

  return { id: "idm", name: "IDM", start, cancel };
}

export function createIdmDownloadStarter({
  storage,
  sendMessage,
  getCookie = () => "",
  onStatus = () => {}
} = {}) {
  if (!storage?.get) throw new Error("IDM storage is required");
  if (typeof sendMessage !== "function") throw new Error("sendMessage is required");

  async function start(file, { signal } = {}) {
    if (signal?.aborted) throw createAbortError();
    const clientId = String(await storage.get(IDM_CLIENT_STORAGE_KEY) || "").trim();
    if (!clientId) {
      const error = new Error("请先保存 IDM 客户标识");
      error.code = "IDM_CONFIG_REQUIRED";
      error.retryable = false;
      throw error;
    }
    if (signal?.aborted) throw createAbortError();

    const headers = {
      "User-Agent": QUARK_PC_USER_AGENT,
      Referer: "https://pan.quark.cn/"
    };
    const cookie = String(getCookie() || "");
    if (cookie) headers.Cookie = cookie;

    let response;
    try {
      response = await sendMessage({
        type: "IDM_PUSH_REQUEST",
        clientId,
        file: {
          downloadUrl: file.downloadUrl,
          name: file.name,
          size: file.size
        },
        headers
      });
    } catch {
      const error = new Error("无法连接本机 IDM 服务");
      error.code = "IDM_CONNECTION_FAILED";
      error.retryable = true;
      throw error;
    }

    if (!response?.ok) {
      const error = new Error(response?.error || "IDM 未确认接收下载任务");
      error.code = response?.code || "IDM_REJECTED";
      error.retryable = ![
        "IDM_CLIENT_ID_INVALID",
        "IDM_FORBIDDEN",
        "IDM_REQUEST_INVALID",
        "IDM_URL_FORBIDDEN"
      ].includes(error.code);
      throw error;
    }

    onStatus({ fid: file.fid, status: "submitted" });
    return {
      ok: true,
      downloadId: `idm-${response.requestId}`,
      status: "submitted"
    };
  }

  return { start };
}

export default createAria2DownloadStarter;
