import { toUserError } from "../core/errors.js";

export const BRIDGE_REQUEST_EVENT = "quark-direct:request";
export const BRIDGE_RESPONSE_EVENT = "quark-direct:response";

function parseDetail(value) {
  if (typeof value !== "string") return {};
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}

function respond(target, detail) {
  target.dispatchEvent(new CustomEvent(BRIDGE_RESPONSE_EVENT, { detail: JSON.stringify(detail) }));
}

function serializeError(error) {
  if (error?.code) {
    return {
      code: String(error.code),
      message: String(error.message || error.code),
      retryable: error.retryable !== false
    };
  }
  return toUserError(error);
}

async function triggerPageDownload({ downloadUrl }) {
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.src = String(downloadUrl || "");
  document.documentElement.appendChild(frame);
  setTimeout(() => frame.remove(), 60000);
  await new Promise((resolve) => setTimeout(resolve, 500));
  return { started: true };
}

export function installProviderBridge({
  target,
  client,
  triggerDownload = triggerPageDownload,
  fetchImpl = (typeof fetch !== "undefined" ? fetch : null),
  extraOperations = {}
}) {
  let pageDownloadQueue = Promise.resolve();
  const pageDownloadStates = new Map();
  const scanControllers = new Map();
  const startPageDownload = (payload) => {
    const cancelToken = String(payload?.cancelToken || "");
    const state = { cancelled: false, started: false };
    if (cancelToken) pageDownloadStates.set(cancelToken, state);
    const task = pageDownloadQueue
      .then(() => {
        if (state.cancelled) {
          const error = new Error("页面下载已取消");
          error.name = "AbortError";
          throw error;
        }
        state.started = true;
        return triggerDownload({ downloadUrl: payload?.downloadUrl });
      })
      .finally(() => {
        if (pageDownloadStates.get(cancelToken) === state) pageDownloadStates.delete(cancelToken);
      });
    pageDownloadQueue = task.catch(() => {});
    return task;
  };
  const cancelPageDownload = (payload = {}) => {
    const state = pageDownloadStates.get(String(payload.cancelToken || ""));
    if (!state || state.started) return { cancelled: false };
    state.cancelled = true;
    return { cancelled: true };
  };
  const scanShare = async (payload = {}) => {
    const cancelToken = String(payload.cancelToken || "");
    const controller = new AbortController();
    if (cancelToken) scanControllers.set(cancelToken, controller);
    const { cancelToken: _cancelToken, ...options } = payload;
    try {
      return await client.scanShare({ ...options, signal: controller.signal });
    } finally {
      if (scanControllers.get(cancelToken) === controller) scanControllers.delete(cancelToken);
    }
  };
  const cancelScan = (payload = {}) => {
    const controller = scanControllers.get(String(payload.cancelToken || ""));
    controller?.abort();
    return { cancelled: Boolean(controller) };
  };
  const SPEED_PROBE_TIMEOUT_MS = 5000;
  const probePageSpeed = async (payload = {}) => {
    const url = String(payload?.url || "");
    if (!url || !fetchImpl) return { ok: false };
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), SPEED_PROBE_TIMEOUT_MS);
    const startTs = Date.now();
    try {
      const response = await fetchImpl(url, {
        method: "GET",
        headers: {
          ...(payload?.headers || {}),
          Range: `bytes=0-${Math.max(0, Number(payload?.bytes || 256 * 1024) - 1)}`
        },
        signal: controller.signal
      });
      if (!response.ok) return { ok: false, status: response.status };
      const buffer = await response.arrayBuffer();
      const durationMs = Math.max(1, Date.now() - startTs);
      return {
        ok: true,
        bps: (buffer.byteLength * 1000) / durationMs,
        bytes: buffer.byteLength,
        durationMs
      };
    } catch {
      return { ok: false };
    } finally {
      clearTimeout(timeoutId);
    }
  };

  const operations = {
    scanShare,
    cancelScan,
    resolveFile: (payload) => client.resolveFile(payload),
    probePcLink: (payload) => {
      if (typeof client.probePcLink !== "function") {
        const error = new Error("当前网盘不支持登录态探测");
        error.code = "PROBE_UNSUPPORTED";
        error.retryable = false;
        throw error;
      }
      return client.probePcLink(payload);
    },
    resolveAllEndpoints: (payload) => {
      if (typeof client.resolveAllEndpoints !== "function") {
        const error = new Error("当前网盘不支持多端点测速");
        error.code = "ENDPOINT_UNSUPPORTED";
        error.retryable = false;
        throw error;
      }
      return client.resolveAllEndpoints(payload);
    },
    probeEndpoint: (payload) => {
      if (typeof client.probeEndpoint !== "function") {
        const error = new Error("当前网盘不支持端点测速");
        error.code = "ENDPOINT_UNSUPPORTED";
        error.retryable = false;
        throw error;
      }
      return client.probeEndpoint(payload?.file, payload?.endpoint);
    },
    probeDownloadSpeed: (payload) => probePageSpeed(payload || {}),
    cancelPageDownload,
    startPageDownload,
    ...extraOperations
  };

  const listener = async (event) => {
    const detail = parseDetail(event?.detail);
    const requestId = String(detail.requestId || "");
    if (!requestId) return;
    const operation = operations[detail.operation];
    if (!operation) {
      respond(target, { requestId, ok: false, error: {
        code: "UNSUPPORTED_OPERATION", message: `不支持的操作：${String(detail.operation || "")}`, retryable: false
      } });
      return;
    }
    try {
      respond(target, { requestId, ok: true, result: await operation(detail.payload || {}) });
    } catch (error) {
      respond(target, { requestId, ok: false, error: serializeError(error) });
    }
  };

  target.addEventListener(BRIDGE_REQUEST_EVENT, listener);
  return () => {
    target.removeEventListener(BRIDGE_REQUEST_EVENT, listener);
    for (const controller of scanControllers.values()) controller.abort();
    scanControllers.clear();
    for (const state of pageDownloadStates.values()) {
      if (!state.started) state.cancelled = true;
    }
    pageDownloadStates.clear();
  };
}
