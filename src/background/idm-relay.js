import { buildIdmMessage, isIdmAcknowledgement, normalizeIdmClientId } from "../engines/idm-protocol.js";
import { isTrustedShareSender } from "./aria2-rpc-relay.js";
import { isSupportedDownloadUrl, supportedShareOrigin } from "../core/supported-providers.js";

const IDM_ORIGIN = "http://127.0.0.1:1001";
const ALLOWED_HEADERS = new Map([
  ["user-agent", "User-Agent"],
  ["referer", "Referer"],
  ["cookie", "Cookie"]
]);

function failure(code, error) {
  return { ok: false, code, error };
}

function normalizeHeaders(headers) {
  if (!headers || typeof headers !== "object" || Array.isArray(headers)) {
    throw new Error("请求头无效");
  }
  const normalized = {};
  for (const [key, value] of Object.entries(headers)) {
    const canonical = ALLOWED_HEADERS.get(String(key).toLowerCase());
    if (!canonical || Object.hasOwn(normalized, canonical)) {
      throw new Error("请求头无效");
    }
    const text = String(value ?? "");
    if (/[\0\r\n]/.test(text)) throw new Error("请求头无效");
    normalized[canonical] = text;
  }
  return normalized;
}

export function createIdmRelay({
  fetchImpl = fetch,
  now = Date.now,
  timeoutMs = 15_000,
  setTimer = setTimeout,
  clearTimer = clearTimeout
} = {}) {
  if (typeof fetchImpl !== "function") throw new Error("IDM relay requires fetch");

  let sequence = 1;
  let requestLock = Promise.resolve();

  async function push(message, sourceOrigin) {
    let clientId;
    try {
      clientId = normalizeIdmClientId(message?.clientId);
    } catch {
      return failure("IDM_CLIENT_ID_INVALID", "IDM 客户标识必须是正整数");
    }

    const file = message?.file;
    if (!isSupportedDownloadUrl(file?.downloadUrl)) {
      return failure("IDM_URL_FORBIDDEN", "只允许推送受支持网盘的 HTTPS 下载地址");
    }

    let headers;
    let body;
    const currentSequence = sequence;
    try {
      headers = normalizeHeaders(message?.headers || {});
      body = buildIdmMessage({
        sequence: currentSequence,
        timestamp: now(),
        link: file.downloadUrl,
        filename: file.name,
        filesize: file.size,
        sourceOrigin,
        headers
      });
    } catch {
      return failure("IDM_REQUEST_INVALID", "IDM 推送参数无效");
    }

    const controller = new AbortController();
    let timedOut = false;
    const timeoutId = setTimer(() => {
      timedOut = true;
      controller.abort();
    }, Math.max(1, Number(timeoutMs) || 15_000));

    try {
      const endpoint = `${IDM_ORIGIN}/client/${clientId}?seq=${currentSequence}`;
      const response = await fetchImpl(endpoint, {
        method: "POST",
        redirect: "error",
        headers: {
          Accept: "*/*",
          "Content-Type": "text/plain;charset=UTF-8"
        },
        body,
        signal: controller.signal
      });
      if (timedOut) return failure("IDM_TIMEOUT", "连接本机 IDM 服务超时");
      if (response.status < 200 || response.status >= 300) {
        return failure("IDM_REJECTED", "IDM 未确认接收下载任务");
      }
      const responseText = await response.text();
      if (!isIdmAcknowledgement(responseText, currentSequence)) {
        return failure("IDM_REJECTED", "IDM 未确认接收下载任务");
      }
      sequence += 1;
      return { ok: true, requestId: String(currentSequence) };
    } catch {
      return timedOut
        ? failure("IDM_TIMEOUT", "连接本机 IDM 服务超时")
        : failure("IDM_CONNECTION_FAILED", "无法连接本机 IDM 服务");
    } finally {
      clearTimer(timeoutId);
    }
  }

  function handle(message, sender) {
    const sourceOrigin = supportedShareOrigin(sender?.tab?.url);
    if (!isTrustedShareSender(sender) || !sourceOrigin) {
      return Promise.resolve(failure("IDM_FORBIDDEN", "仅允许从受支持的网盘分享页调用 IDM"));
    }
    const operation = requestLock.then(() => push(message, sourceOrigin));
    requestLock = operation.then(() => undefined, () => undefined);
    return operation;
  }

  return { handle };
}

export default createIdmRelay;
