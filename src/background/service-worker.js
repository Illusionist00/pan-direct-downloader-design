import { sanitizeDownloadPath } from "../core/download-path.js";
import { createAria2PermissionHandler } from "./aria2-permissions.js";
import { createAria2RpcRelay } from "./aria2-rpc-relay.js";
import { createIdmRelay } from "./idm-relay.js";
import { isSupportedDownloadUrl } from "../core/supported-providers.js";

function normalizeSupportedDownloadUrl(value) {
  const url = new URL(String(value || ""));
  if (!isSupportedDownloadUrl(url)) throw new Error(`下载地址不属于受支持网盘（${url.hostname}）`);
  return url.toString();
}

function createJobId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

const BAIDU_ACCESS_TOKEN_KEY = "baidu_access_token";
const BAIDU_OAUTH_URL =
  "https://openapi.baidu.com/oauth/2.0/authorize?response_type=token" +
  "&scope=basic,netdisk" +
  "&client_id=omiOnr2tYnN9vSyDErcVFWpPU2mZA7YO" +
  "&redirect_uri=oob" +
  "&confirm_login=0";

// LinkSwift-style enhanced download fetches the file via cross-origin script
// requests. Chrome message passing is JSON-based, so an ArrayBuffer cannot be
// returned as-is — encode the body as base64 and decode it in the content side.
function bufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

async function performEnhancedFetch(message) {
  const url = normalizeSupportedDownloadUrl(message?.url);
  const headers = {};
  for (const [key, value] of Object.entries(message?.headers || {})) {
    if (value !== undefined && value !== null) headers[key] = String(value);
  }
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch(url, {
      method: "GET",
      headers,
      credentials: "include",
      signal: controller.signal
    });
    const buffer = await response.arrayBuffer();
    return {
      ok: response.ok,
      status: response.status,
      contentRange: response.headers.get("content-range") || "",
      body: bufferToBase64(buffer)
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export function createDownloadController({
  downloads,
  tabs,
  clearTimer = clearTimeout,
  setTimer = setTimeout,
  prepareTimeoutMs = 8000
}) {
  const pendingByUrl = new Map();
  const jobs = new Map();
  let installed = false;

  async function notify(tabId, message) {
    if (!Number.isInteger(tabId)) return;
    try {
      await tabs.sendMessage(tabId, message);
    } catch {
      // The source tab may close while the native browser download continues.
    }
  }

  function prepareDownload(file, tabId) {
    const url = normalizeSupportedDownloadUrl(file?.downloadUrl);
    const job = {
      expectedSize: Number(file?.size || 0),
      fid: String(file?.fid || ""),
      filename: sanitizeDownloadPath(file?.relativePath || file?.name),
      jobId: createJobId(),
      tabId,
      url
    };
    const queue = pendingByUrl.get(url) || [];
    queue.push(job);
    pendingByUrl.set(url, queue);
    job.timeoutId = setTimer(async () => {
      if (!cancelPrepared(job.jobId)) return;
      await notify(job.tabId, {
        type: "DOWNLOAD_STATUS",
        fid: job.fid,
        jobId: job.jobId,
        status: "not-started",
        error: "AUTOMATIC_DOWNLOADS_BLOCKED"
      });
    }, prepareTimeoutMs);
    return { ok: true, jobId: job.jobId };
  }

  function cancelPrepared(jobId) {
    for (const [url, queue] of pendingByUrl.entries()) {
      const next = queue.filter((job) => job.jobId !== jobId);
      if (next.length === queue.length) continue;
      const removed = queue.find((job) => job.jobId === jobId);
      clearTimer(removed?.timeoutId);
      if (next.length > 0) pendingByUrl.set(url, next);
      else pendingByUrl.delete(url);
      return true;
    }
    return false;
  }

  function handleDeterminingFilename(item, suggest) {
    let url;
    try {
      url = normalizeSupportedDownloadUrl(item?.finalUrl || item?.url);
    } catch {
      return;
    }
    let queue = pendingByUrl.get(url);
    let job = queue?.shift() || null;
    if (job) {
      if (queue.length > 0) pendingByUrl.set(url, queue);
      else pendingByUrl.delete(url);
    } else {
      // Baidu dlinks redirect to CDN hosts, so the final download URL usually
      // differs from the prepared URL. Fall back to the oldest prepared job.
      const firstEntry = pendingByUrl.entries().next().value;
      if (!firstEntry) return;
      const [firstUrl, firstQueue] = firstEntry;
      job = firstQueue.shift();
      if (firstQueue.length > 0) pendingByUrl.set(firstUrl, firstQueue);
      else pendingByUrl.delete(firstUrl);
    }
    clearTimer(job.timeoutId);
    jobs.set(item.id, job);
    suggest({ filename: job.filename, conflictAction: "uniquify" });
  }

  async function handleChanged(delta) {
    const job = jobs.get(delta?.id);
    const state = delta?.state?.current;
    if (!job || (state !== "complete" && state !== "interrupted")) return;

    if (state === "interrupted") {
      await notify(job.tabId, {
        type: "DOWNLOAD_STATUS",
        downloadId: delta.id,
        fid: job.fid,
        jobId: job.jobId,
        status: "interrupted",
        error: String(delta?.error?.current || "DOWNLOAD_INTERRUPTED")
      });
      jobs.delete(delta.id);
      return;
    }

    const [item] = await downloads.search({ id: delta.id });
    const totalBytes = Number(item?.totalBytes || 0);
    const status =
      job.expectedSize > 0 && totalBytes > 0 && totalBytes !== job.expectedSize
        ? "size-mismatch"
        : "complete";
    await notify(job.tabId, {
      type: "DOWNLOAD_STATUS",
      downloadId: delta.id,
      fid: job.fid,
      jobId: job.jobId,
      status,
      expectedSize: job.expectedSize,
      totalBytes
    });
    jobs.delete(delta.id);
  }

  function install() {
    if (installed) return;
    downloads.onDeterminingFilename.addListener(handleDeterminingFilename);
    downloads.onChanged.addListener(handleChanged);
    installed = true;
  }

  return {
    cancelPrepared,
    handleChanged,
    handleDeterminingFilename,
    install,
    prepareDownload
  };
}

if (typeof chrome !== "undefined") {
  const controller = createDownloadController({
    downloads: chrome.downloads,
    tabs: chrome.tabs
  });
  const aria2Relay = createAria2RpcRelay({
    fetchImpl: fetch,
    getProfiles: async () => {
      const stored = await chrome.storage.local.get("aria2Profiles");
      return Array.isArray(stored?.aria2Profiles) ? stored.aria2Profiles : [];
    }
  });
  const aria2Permissions = createAria2PermissionHandler({
    permissions: chrome.permissions
  });
  const idmRelay = createIdmRelay({ fetchImpl: fetch });
  controller.install();

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type === "IDM_PUSH_REQUEST") {
      idmRelay.handle(message, sender).then(sendResponse);
      return true;
    }
    if (message?.type === "ARIA2_RPC_REQUEST") {
      aria2Relay.handle(message, sender).then(sendResponse);
      return true;
    }
    if (["ARIA2_PERMISSION_CONTAINS", "ARIA2_PERMISSION_REQUEST"].includes(message?.type)) {
      aria2Permissions.handle(message, sender).then(sendResponse);
      return true;
    }
    if (message?.type === "PREPARE_DOWNLOAD") {
      try {
        sendResponse(controller.prepareDownload(message.file, sender?.tab?.id));
      } catch (error) {
        sendResponse({ ok: false, error: { message: String(error?.message || "准备下载失败") } });
      }
      return false;
    }
    if (message?.type === "CANCEL_PREPARED_DOWNLOAD") {
      sendResponse({ ok: controller.cancelPrepared(message.jobId) });
      return false;
    }
    if (message?.type === "ENHANCED_FETCH") {
      performEnhancedFetch(message).then(
        (result) => sendResponse({ ok: true, result }),
        (error) => sendResponse({
          ok: false,
          error: {
            code: error?.code || "ENHANCED_FETCH_FAILED",
            message: String(error?.message || "增强下载请求失败")
          }
        })
      );
      return true;
    }
    if (message?.type === "OPEN_BAIDU_OAUTH") {
      chrome.tabs.create({ url: BAIDU_OAUTH_URL }).then(
        () => sendResponse({ ok: true }),
        (error) => sendResponse({
          ok: false,
          error: { message: String(error?.message || "打开百度授权页失败") }
        })
      );
      return true;
    }
    if (message?.type === "BAIDU_OAUTH_TOKEN") {
      const token = String(message?.token || "");
      if (!token) {
        sendResponse({ ok: false, error: { message: "未捕获到百度访问令牌" } });
        return false;
      }
      chrome.storage.local.set({ [BAIDU_ACCESS_TOKEN_KEY]: token }).then(() => {
        if (Number.isInteger(sender?.tab?.id)) {
          setTimeout(() => {
            chrome.tabs.remove(sender.tab.id).catch(() => {});
          }, 1500);
        }
        sendResponse({ ok: true });
      }).catch((error) => {
        sendResponse({
          ok: false,
          error: { message: String(error?.message || "保存百度访问令牌失败") }
        });
      });
      return true;
    }
    return false;
  });
}
