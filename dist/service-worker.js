(() => {
  // src/core/download-path.js
  var RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
  function sanitizeSegment(value) {
    const trimmed = String(value ?? "").trim();
    if (trimmed === "." || trimmed === "..") return "_";
    let segment = trimmed.replace(/[<>:"\\|?*\u0000-\u001f]/g, "_");
    segment = segment.replace(/[. ]+$/g, "");
    if (!segment) return "未命名";
    const dotIndex = segment.indexOf(".");
    const baseName = dotIndex === -1 ? segment : segment.slice(0, dotIndex);
    if (RESERVED_NAME.test(baseName)) {
      segment = `${baseName}_${dotIndex === -1 ? "" : segment.slice(dotIndex)}`;
    }
    return segment;
  }
  function sanitizeDownloadPath(relativePath) {
    const segments = String(relativePath ?? "").replace(/\\/g, "/").split("/").filter((segment) => segment.length > 0).map(sanitizeSegment);
    return segments.length > 0 ? segments.join("/") : "未命名";
  }

  // src/engines/aria2-rpc.js
  function buildAria2Url({ domain, port, path = "/jsonrpc" }) {
    const base = String(domain || "").replace(/\/+$/, "");
    const portStr = port ? `:${port}` : "";
    const pathStr = path ? path.startsWith("/") ? path : `/${path}` : "/jsonrpc";
    return `${base}${portStr}${pathStr}`;
  }

  // src/core/supported-providers.js
  function parseUrl(value) {
    try {
      return new URL(String(value || ""));
    } catch {
      return null;
    }
  }
  function isSupportedSharePageUrl(value) {
    const url = parseUrl(value);
    if (!url || url.protocol !== "https:") return false;
    if (url.hostname === "pan.quark.cn") return url.pathname.startsWith("/s/");
    if (url.hostname !== "pan.baidu.com") return false;
    return url.pathname.startsWith("/s/") || url.pathname === "/share/init" && Boolean(url.searchParams.get("surl"));
  }
  function isSupportedDownloadUrl(value) {
    const url = parseUrl(value);
    if (!url || url.protocol !== "https:") return false;
    const { hostname } = url;
    return hostname === "quark.cn" || hostname.endsWith(".quark.cn") || hostname === "d.pcs.baidu.com" || hostname === "pcs.baidu.com" || hostname === "baidupcs.com" || hostname.endsWith(".baidupcs.com");
  }
  function supportedShareOrigin(value) {
    const url = parseUrl(value);
    return isSupportedSharePageUrl(url?.toString()) ? url.origin : "";
  }

  // src/background/aria2-rpc-relay.js
  var ALLOWED_METHODS = /* @__PURE__ */ new Set([
    "aria2.addUri",
    "aria2.tellStatus",
    "aria2.remove",
    "aria2.getVersion",
    "aria2.pause",
    "aria2.unpause"
  ]);
  function failure(code, error) {
    return { ok: false, code, error: String(error || code) };
  }
  function isTrustedShareSender(sender) {
    return isSupportedSharePageUrl(sender?.tab?.url);
  }
  function validateAddUri(params) {
    const offset = typeof params[0] === "string" && params[0].startsWith("token:") ? 1 : 0;
    const urls = params[offset];
    return Array.isArray(urls) && urls.length > 0 && urls.every(isSupportedDownloadUrl);
  }
  function createAria2RpcRelay({ fetchImpl = fetch, getProfiles } = {}) {
    if (typeof fetchImpl !== "function") throw new Error("Aria2 relay requires fetch");
    if (typeof getProfiles !== "function") throw new Error("Aria2 relay requires profiles");
    async function handle(message, sender) {
      if (!isTrustedShareSender(sender)) {
        return failure("ARIA2_RPC_FORBIDDEN", "仅允许从受支持的网盘分享页调用 Aria2");
      }
      let profiles;
      try {
        profiles = await getProfiles();
      } catch (error) {
        return failure(
          "ARIA2_PROFILE_READ_FAILED",
          error?.message || "读取 Aria2 配置失败"
        );
      }
      const profile = Array.isArray(profiles) ? profiles.find((entry) => entry?.id === message?.profileId) : null;
      if (!profile) return failure("ARIA2_PROFILE_NOT_FOUND", "Aria2 配置不存在");
      let expectedUrl;
      let requestedUrl;
      try {
        expectedUrl = new URL(buildAria2Url(profile)).toString();
        requestedUrl = new URL(String(message?.url || "")).toString();
      } catch {
        return failure("ARIA2_PROFILE_MISMATCH", "Aria2 RPC 地址无效");
      }
      if (expectedUrl !== requestedUrl) {
        return failure("ARIA2_PROFILE_MISMATCH", "Aria2 RPC 地址与保存的配置不一致");
      }
      let body;
      try {
        body = JSON.parse(String(message?.body || ""));
      } catch {
        return failure("ARIA2_INVALID_REQUEST", "Aria2 RPC 请求不是有效 JSON");
      }
      if (!ALLOWED_METHODS.has(body?.method)) {
        return failure("ARIA2_METHOD_FORBIDDEN", "不允许调用这个 Aria2 RPC 方法");
      }
      if (body.method === "aria2.addUri" && !validateAddUri(body.params || [])) {
        return failure("ARIA2_URI_FORBIDDEN", "只允许提交受支持网盘的 HTTPS 下载地址");
      }
      try {
        const response = await fetchImpl(requestedUrl, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json"
          },
          body: JSON.stringify(body)
        });
        const data = await response.json();
        return { ok: true, status: Number(response.status || 200), data };
      } catch (error) {
        return failure(
          "ARIA2_CONNECTION_FAILED",
          error?.message || "无法连接到 Aria2"
        );
      }
    }
    return { handle };
  }

  // src/background/aria2-permissions.js
  function failure2(code, error) {
    return { ok: false, code, error };
  }
  function normalizeOriginPattern(origins) {
    if (!Array.isArray(origins) || origins.length !== 1) return null;
    const pattern = String(origins[0] || "");
    if (!pattern.endsWith("/*")) return null;
    try {
      const url = new URL(pattern.slice(0, -2));
      if (!["http:", "https:"].includes(url.protocol)) return null;
      if (!url.hostname || url.hostname.includes("*")) return null;
      if (url.username || url.password) return null;
      const normalized = `${url.origin}/*`;
      return normalized === pattern ? normalized : null;
    } catch {
      return null;
    }
  }
  function createAria2PermissionHandler({ permissions } = {}) {
    if (!permissions?.contains || !permissions?.request) {
      throw new Error("Chrome permissions API is required");
    }
    async function handle(message, sender) {
      if (!isTrustedShareSender(sender)) {
        return failure2("ARIA2_PERMISSION_FORBIDDEN", "仅允许从受支持的网盘分享页申请权限");
      }
      const origin = normalizeOriginPattern(message?.origins);
      if (!origin) {
        return failure2("ARIA2_PERMISSION_INVALID_ORIGIN", "Aria2 RPC 来源格式无效");
      }
      const request = { origins: [origin] };
      try {
        const granted = message.type === "ARIA2_PERMISSION_CONTAINS" ? await permissions.contains(request) : message.type === "ARIA2_PERMISSION_REQUEST" ? await permissions.request(request) : false;
        if (!["ARIA2_PERMISSION_CONTAINS", "ARIA2_PERMISSION_REQUEST"].includes(message.type)) {
          return failure2("ARIA2_PERMISSION_FORBIDDEN", "不允许的权限操作");
        }
        return { ok: true, granted: granted === true };
      } catch (error) {
        return failure2(
          "ARIA2_PERMISSION_FAILED",
          error?.message || "Aria2 RPC 权限操作失败"
        );
      }
    }
    return { handle };
  }

  // src/engines/idm-protocol.js
  function idmError(code, message) {
    const error = new Error(message);
    error.code = code;
    error.retryable = false;
    return error;
  }
  function requirePositiveInteger(value, label) {
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number <= 0) {
      throw idmError("IDM_REQUEST_INVALID", `${label}无效`);
    }
    return number;
  }
  function requireNonNegativeInteger(value, label) {
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number < 0) {
      throw idmError("IDM_REQUEST_INVALID", `${label}无效`);
    }
    return number;
  }
  function requireText(value, label) {
    const text = String(value ?? "");
    if (!text || /[\0\r\n]/.test(text)) {
      throw idmError("IDM_REQUEST_INVALID", `${label}无效`);
    }
    return text;
  }
  function byteLength(value) {
    return new TextEncoder().encode(String(value)).byteLength;
  }
  function formatField(key, value) {
    const text = String(value ?? "");
    return `${key}=${byteLength(text)}:${text}`;
  }
  function getExtension(filename) {
    return filename.match(/\.([A-Za-z0-9]+)$/)?.[1]?.toUpperCase() || "";
  }
  function formatHeaders(headers) {
    if (!headers || typeof headers !== "object" || Array.isArray(headers)) {
      throw idmError("IDM_REQUEST_INVALID", "请求头无效");
    }
    const lines = Object.entries(headers).map(([key, value]) => {
      const name = String(key || "").trim();
      const text = String(value ?? "");
      if (!name || /[\0\r\n:]/.test(name) || /[\0\r\n]/.test(text)) {
        throw idmError("IDM_REQUEST_INVALID", "请求头无效");
      }
      return `${name}: ${text}`;
    });
    return `${lines.join("\n")}
`;
  }
  function normalizeIdmClientId(value) {
    const clientId = String(value ?? "").trim();
    if (!/^\d+$/.test(clientId) || BigInt(clientId) <= 0n) {
      throw idmError("IDM_CLIENT_ID_INVALID", "IDM 客户标识必须是正整数");
    }
    return clientId;
  }
  function buildIdmMessage({
    sequence,
    timestamp,
    link,
    filename,
    filesize,
    sourceOrigin,
    headers = {}
  } = {}) {
    const seq = requirePositiveInteger(sequence, "IDM 请求序号");
    const time = requireNonNegativeInteger(timestamp, "IDM 请求时间");
    const size = requireNonNegativeInteger(filesize, "文件大小");
    const downloadUrl = requireText(link, "下载地址");
    const outputName = requireText(filename, "文件名");
    const origin = requireText(sourceOrigin, "来源页面");
    const headerText = formatHeaders(headers);
    const fields = [
      formatField(4, getExtension(outputName)),
      formatField(6, downloadUrl),
      formatField(7, origin),
      formatField(11, headerText),
      formatField(100, outputName),
      formatField(122, 4)
    ];
    return `MSG#${seq}#13#1#10241:${seq + 1e3}:0:${time}:0:1:2:${size}:0,${fields.join(",")};`;
  }
  function isIdmAcknowledgement(responseText, sequence) {
    const seq = requirePositiveInteger(sequence, "IDM 请求序号");
    const escaped = String(seq).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?:^|\\D)${escaped}:3;$`).test(String(responseText ?? ""));
  }

  // src/background/idm-relay.js
  var IDM_ORIGIN = "http://127.0.0.1:1001";
  var ALLOWED_HEADERS = /* @__PURE__ */ new Map([
    ["user-agent", "User-Agent"],
    ["referer", "Referer"],
    ["cookie", "Cookie"]
  ]);
  function failure3(code, error) {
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
  function createIdmRelay({
    fetchImpl = fetch,
    now = Date.now,
    timeoutMs = 15e3,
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
        return failure3("IDM_CLIENT_ID_INVALID", "IDM 客户标识必须是正整数");
      }
      const file = message?.file;
      if (!isSupportedDownloadUrl(file?.downloadUrl)) {
        return failure3("IDM_URL_FORBIDDEN", "只允许推送受支持网盘的 HTTPS 下载地址");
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
        return failure3("IDM_REQUEST_INVALID", "IDM 推送参数无效");
      }
      const controller = new AbortController();
      let timedOut = false;
      const timeoutId = setTimer(() => {
        timedOut = true;
        controller.abort();
      }, Math.max(1, Number(timeoutMs) || 15e3));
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
        if (timedOut) return failure3("IDM_TIMEOUT", "连接本机 IDM 服务超时");
        if (response.status < 200 || response.status >= 300) {
          return failure3("IDM_REJECTED", "IDM 未确认接收下载任务");
        }
        const responseText = await response.text();
        if (!isIdmAcknowledgement(responseText, currentSequence)) {
          return failure3("IDM_REJECTED", "IDM 未确认接收下载任务");
        }
        sequence += 1;
        return { ok: true, requestId: String(currentSequence) };
      } catch {
        return timedOut ? failure3("IDM_TIMEOUT", "连接本机 IDM 服务超时") : failure3("IDM_CONNECTION_FAILED", "无法连接本机 IDM 服务");
      } finally {
        clearTimer(timeoutId);
      }
    }
    function handle(message, sender) {
      const sourceOrigin = supportedShareOrigin(sender?.tab?.url);
      if (!isTrustedShareSender(sender) || !sourceOrigin) {
        return Promise.resolve(failure3("IDM_FORBIDDEN", "仅允许从受支持的网盘分享页调用 IDM"));
      }
      const operation = requestLock.then(() => push(message, sourceOrigin));
      requestLock = operation.then(() => void 0, () => void 0);
      return operation;
    }
    return { handle };
  }

  // src/background/service-worker.js
  function normalizeSupportedDownloadUrl(value) {
    const url = new URL(String(value || ""));
    if (!isSupportedDownloadUrl(url)) throw new Error(`下载地址不属于受支持网盘（${url.hostname}）`);
    return url.toString();
  }
  function createJobId() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
  var BAIDU_ACCESS_TOKEN_KEY = "baidu_access_token";
  var BAIDU_OAUTH_URL = "https://openapi.baidu.com/oauth/2.0/authorize?response_type=token&scope=basic,netdisk&client_id=omiOnr2tYnN9vSyDErcVFWpPU2mZA7YO&redirect_uri=oob&confirm_login=0";
  function bufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const step = 32768;
    for (let i = 0; i < bytes.length; i += step) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    }
    return btoa(binary);
  }
  async function performEnhancedFetch(message) {
    const url = normalizeSupportedDownloadUrl(message?.url);
    const headers = {};
    for (const [key, value] of Object.entries(message?.headers || {})) {
      if (value !== void 0 && value !== null) headers[key] = String(value);
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6e4);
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
  function createDownloadController({
    downloads,
    tabs,
    clearTimer = clearTimeout,
    setTimer = setTimeout,
    prepareTimeoutMs = 8e3
  }) {
    const pendingByUrl = /* @__PURE__ */ new Map();
    const jobs = /* @__PURE__ */ new Map();
    let installed = false;
    async function notify(tabId, message) {
      if (!Number.isInteger(tabId)) return;
      try {
        await tabs.sendMessage(tabId, message);
      } catch {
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
      if (!job || state !== "complete" && state !== "interrupted") return;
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
      const status = job.expectedSize > 0 && totalBytes > 0 && totalBytes !== job.expectedSize ? "size-mismatch" : "complete";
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
              chrome.tabs.remove(sender.tab.id).catch(() => {
              });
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
})();
