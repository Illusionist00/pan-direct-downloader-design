const REQUEST_EVENT = "quark-direct:request";
const RESPONSE_EVENT = "quark-direct:response";

function createRequestId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createBridgeError(value) {
  const error = new Error(String(value?.message || "页面请求失败"));
  error.name = "BridgeError";
  error.code = String(value?.code || "BRIDGE_ERROR");
  error.retryable = value?.retryable !== false;
  return error;
}

export function createBridgeClient({ target, timeoutMs = 30000 }) {
  const pending = new Map();

  const listener = (event) => {
    let detail = {};
    try {
      detail = JSON.parse(event?.detail || "{}");
    } catch {
      return;
    }
    const entry = pending.get(detail.requestId);
    if (!entry) return;
    clearTimeout(entry.timeoutId);
    pending.delete(detail.requestId);
    if (detail.ok) entry.resolve(detail.result);
    else entry.reject(createBridgeError(detail.error));
  };
  target.addEventListener(RESPONSE_EVENT, listener);

  function call(operation, payload = {}) {
    const requestId = createRequestId();
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        pending.delete(requestId);
        reject(createBridgeError({ code: "BRIDGE_TIMEOUT", message: "夸克页面请求超时" }));
      }, timeoutMs);
      pending.set(requestId, { reject, resolve, timeoutId });
      target.dispatchEvent(
        new CustomEvent(REQUEST_EVENT, {
          detail: JSON.stringify({ requestId, operation, payload })
        })
      );
    });
  }

  function dispose() {
    target.removeEventListener(RESPONSE_EVENT, listener);
    for (const entry of pending.values()) {
      clearTimeout(entry.timeoutId);
      entry.reject(createBridgeError({ code: "BRIDGE_DISPOSED", message: "页面连接已关闭" }));
    }
    pending.clear();
  }

  return { call, dispose };
}
