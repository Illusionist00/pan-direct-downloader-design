(() => {
  // src/core/quark-contract.js
  var API_BASE = "https://drive.quark.cn/1/clouddrive";
  var PC_API_BASE = "https://drive-pc.quark.cn/1/clouddrive";
  var UC_PC_API_BASE = "https://pc-api.uc.cn/1/clouddrive";
  var PC_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) QuarkCloudDrive/3.31.0 Chrome/114.0.5735.289 Electron/25.9.8 Safari/537.36";
  var UC_PC_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) uc-cloud-drive/2.5.20 Chrome/100.0.4896.160 Electron/18.3.5.4-b478491100 Safari/537.36 Channel/pckk_other_ch";
  function requireText(value, label) {
    const text = String(value ?? "").trim();
    if (!text) {
      throw new Error(`${label}不能为空`);
    }
    return text;
  }
  function parseShareId(input) {
    let url;
    try {
      url = new URL(input);
    } catch {
      throw new Error("请输入有效的夸克分享链接");
    }
    if (url.protocol !== "https:" || url.hostname !== "pan.quark.cn") {
      throw new Error("请输入有效的夸克分享链接");
    }
    const match = url.pathname.match(/^\/s\/([a-zA-Z0-9]+)/);
    if (!match) {
      throw new Error("请输入有效的夸克分享链接");
    }
    return match[1];
  }
  function buildTokenRequest(pwdId, passcode = "") {
    return {
      url: `${API_BASE}/share/sharepage/token?pr=ucpro&fr=pc`,
      init: {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json;charset=UTF-8" },
        body: JSON.stringify({
          pwd_id: requireText(pwdId, "分享 ID"),
          passcode: String(passcode ?? ""),
          support_visit_limit_private_share: true
        })
      }
    };
  }
  function buildDetailRequest({
    pwdId,
    stoken,
    parentFid = "0",
    page = 1,
    pageSize = 100
  }) {
    const url = new URL(`${API_BASE}/share/sharepage/detail`);
    const params = {
      pr: "ucpro",
      fr: "pc",
      pwd_id: requireText(pwdId, "分享 ID"),
      stoken: requireText(stoken, "分享令牌"),
      pdir_fid: requireText(parentFid, "目录 ID"),
      force: "0",
      _page: String(page),
      _size: String(pageSize),
      _fetch_banner: "0",
      _fetch_share: "1",
      _fetch_total: "1",
      _sort: "file_type:asc,file_name:asc"
    };
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
    return {
      url: url.toString(),
      init: { method: "GET", credentials: "include" }
    };
  }
  function buildDownloadRequest({ pwdId, stoken, file }) {
    return {
      url: `${API_BASE}/file/download?pr=ucpro&fr=pc`,
      init: {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json;charset=UTF-8" },
        body: JSON.stringify({
          fids: [requireText(file?.fid, "文件 ID")],
          pwd_id: requireText(pwdId, "分享 ID"),
          stoken: requireText(stoken, "分享令牌"),
          fids_token: [requireText(file?.shareFidToken, "文件令牌")]
        })
      }
    };
  }
  function buildPcDownloadRequest({ pwdId, stoken, file }) {
    return {
      url: `${PC_API_BASE}/file/download?entry=ft&fr=pc&pr=ucpro`,
      init: {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json;charset=UTF-8",
          "User-Agent": PC_USER_AGENT
        },
        body: JSON.stringify({
          fids: [requireText(file?.fid, "文件 ID")],
          fids_token: [requireText(file?.shareFidToken, "文件令牌")],
          pwd_id: requireText(pwdId, "分享 ID"),
          stoken: requireText(stoken, "分享令牌")
        })
      }
    };
  }
  function buildUcPcDownloadRequest({ pwdId, stoken, file }) {
    return {
      url: `${UC_PC_API_BASE}/file/download?entry=ft&fr=pc&pr=UCBrowser`,
      init: {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json;charset=UTF-8",
          "User-Agent": UC_PC_USER_AGENT
        },
        body: JSON.stringify({
          fids: [requireText(file?.fid, "文件 ID")],
          fids_token: [requireText(file?.shareFidToken, "文件令牌")],
          pwd_id: requireText(pwdId, "分享 ID"),
          stoken: requireText(stoken, "分享令牌")
        })
      }
    };
  }
  function normalizeShareItem(raw, parentPath = "") {
    const fid = requireText(raw?.fid, "文件 ID");
    const name = requireText(raw?.file_name, "文件名");
    const shareFidToken = requireText(raw?.share_fid_token, "文件令牌");
    const isDirectory = raw?.file_type === 0 || raw?.dir === true || raw?.is_dir === true;
    const pathPrefix = String(parentPath ?? "").split("/").filter(Boolean).join("/");
    return {
      fid,
      name,
      isDirectory,
      size: Number(raw?.size || 0),
      parentFid: String(raw?.pdir_fid || "0"),
      shareFidToken,
      relativePath: pathPrefix ? `${pathPrefix}/${name}` : name
    };
  }
  function normalizeDownloadUrl(value) {
    const text = requireText(value, "下载地址");
    const url = new URL(text.startsWith("//") ? `https:${text}` : text);
    const isQuarkHost = url.hostname === "quark.cn" || url.hostname.endsWith(".quark.cn");
    if (url.protocol !== "https:" || !isQuarkHost) {
      throw new Error(`下载地址不属于夸克（${url.hostname}）`);
    }
    return url.toString();
  }
  function validateResolvedFile(expected, raw) {
    if (String(raw?.fid || "") !== String(expected?.fid || "")) {
      throw new Error("解析结果的文件标识不一致");
    }
    if (String(raw?.file_name || "") !== String(expected?.name || "")) {
      throw new Error("解析结果的文件名不一致");
    }
    if (Number(raw?.size || 0) !== Number(expected?.size || 0)) {
      throw new Error("解析结果的文件大小不一致");
    }
    return {
      ...expected,
      md5: String(raw?.md5 || ""),
      downloadUrl: normalizeDownloadUrl(raw?.download_url)
    };
  }

  // src/core/errors.js
  var QuarkApiError = class extends Error {
    constructor(message, { apiCode = 0, status = 0, cause } = {}) {
      super(message, { cause });
      this.name = "QuarkApiError";
      this.apiCode = Number(apiCode || 0);
      this.status = Number(status || 0);
    }
  };
  function toUserError(error) {
    if (Number(error?.apiCode) === 23018) {
      return {
        code: "QUARK_FILE_SIZE_LIMIT",
        message: "夸克限制当前文件大小，未创建下载任务",
        retryable: false
      };
    }
    if (error?.name === "AbortError") {
      return { code: "CANCELLED", message: "操作已取消", retryable: false };
    }
    if (error?.status === 401 || error?.status === 403) {
      return {
        code: "QUARK_SESSION_EXPIRED",
        message: "登录状态或分享令牌已失效，请刷新页面后重试",
        retryable: true
      };
    }
    return {
      code: "QUARK_REQUEST_FAILED",
      message: String(error?.message || "夸克请求失败"),
      retryable: true
    };
  }

  // src/core/share-tree.js
  function throwIfAborted(signal) {
    if (!signal?.aborted) return;
    const error = new Error("操作已取消");
    error.name = "AbortError";
    throw error;
  }
  async function scanShareTree({
    fetchPage,
    rootFid = "0",
    rootPath = "",
    pageSize = 100,
    maxDepth = 10,
    maxFiles = 500,
    signal
  }) {
    if (typeof fetchPage !== "function") {
      throw new TypeError("fetchPage 必须是函数");
    }
    const files = [];
    const directories = [];
    const failures = [];
    const warnings = [];
    const seenFids = /* @__PURE__ */ new Set();
    const queue = [{ fid: String(rootFid), path: String(rootPath), depth: 0 }];
    while (queue.length > 0) {
      throwIfAborted(signal);
      const current = queue.shift();
      let page = 1;
      try {
        while (true) {
          throwIfAborted(signal);
          const response = await fetchPage({
            parentFid: current.fid,
            page,
            pageSize,
            signal
          });
          throwIfAborted(signal);
          const rawItems = Array.isArray(response?.items) ? response.items : [];
          for (const rawItem of rawItems) {
            throwIfAborted(signal);
            const item = normalizeShareItem(rawItem, current.path);
            if (seenFids.has(item.fid)) continue;
            seenFids.add(item.fid);
            if (item.isDirectory) {
              directories.push(item);
              if (current.depth < maxDepth) {
                queue.push({
                  fid: item.fid,
                  path: item.relativePath,
                  depth: current.depth + 1
                });
              } else if (!warnings.includes("depth-limit")) {
                warnings.push("depth-limit");
              }
              continue;
            }
            if (files.length >= maxFiles) {
              if (!warnings.includes("file-limit")) warnings.push("file-limit");
              return { files, directories, failures, warnings };
            }
            files.push(item);
          }
          const total = Number(response?.total ?? rawItems.length);
          if (page * pageSize >= total || rawItems.length === 0) break;
          page += 1;
        }
      } catch (error) {
        if (error?.name === "AbortError") throw error;
        failures.push({
          fid: current.fid,
          path: current.path || "根目录",
          message: String(error?.message || error)
        });
      }
    }
    return { files, directories, failures, warnings };
  }

  // src/core/quark-client.js
  var REQUEST_TIMEOUT_MS = 2e4;
  function createTimeoutError() {
    const error = new QuarkApiError("夸克请求超时，请检查网络后重试");
    error.code = "QUARK_REQUEST_TIMEOUT";
    return error;
  }
  async function requestJson(fetchImpl, request) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response;
    try {
      response = await fetchImpl(request.url, {
        ...request.init || {},
        signal: controller.signal
      });
    } catch (cause) {
      if (cause?.name === "AbortError") throw createTimeoutError();
      throw new QuarkApiError("网络请求失败", { cause });
    } finally {
      clearTimeout(timeoutId);
    }
    let body = {};
    try {
      body = await response.json();
    } catch (cause) {
      throw new QuarkApiError("夸克返回了无效数据", {
        status: response.status,
        cause
      });
    }
    if (!response.ok || Number(body?.code || 0) !== 0) {
      throw new QuarkApiError(body?.message || `夸克请求失败 (${response.status})`, {
        apiCode: body?.code,
        status: response.status
      });
    }
    return body;
  }
  function isPasscodeRequiredError(error) {
    const message = String(error?.message || "");
    return message.includes("提取码") || message.includes("访问密码") || message.includes("提取码错误");
  }
  function createQuarkClient({ fetchImpl = fetch, shareUrl }) {
    const pwdId = parseShareId(shareUrl);
    let stoken = "";
    async function ensureToken(passcode = "") {
      if (stoken) return stoken;
      let response;
      try {
        response = await requestJson(fetchImpl, buildTokenRequest(pwdId, passcode));
      } catch (error) {
        if (isPasscodeRequiredError(error)) {
          const passcodeError = new QuarkApiError("该分享需要提取码，请输入提取码后重试", {
            apiCode: error.apiCode,
            status: error.status,
            cause: error
          });
          passcodeError.code = "QUARK_PASSCODE_REQUIRED";
          passcodeError.category = "auth";
          passcodeError.retryable = false;
          throw passcodeError;
        }
        throw error;
      }
      stoken = String(response?.data?.stoken || "");
      if (!stoken) {
        throw new QuarkApiError("夸克未返回分享令牌");
      }
      return stoken;
    }
    async function fetchPage({ parentFid, page, pageSize }) {
      const token = await ensureToken();
      const response = await requestJson(
        fetchImpl,
        buildDetailRequest({ pwdId, stoken: token, parentFid, page, pageSize })
      );
      return {
        items: Array.isArray(response?.data?.list) ? response.data.list : [],
        total: Number(response?.metadata?._total || 0)
      };
    }
    async function scanShare(options = {}) {
      await ensureToken(options.passcode || "");
      return scanShareTree({
        fetchPage,
        pageSize: options.pageSize,
        maxDepth: options.maxDepth,
        maxFiles: options.maxFiles,
        signal: options.signal
      });
    }
    async function resolveRequest(file, request) {
      const response = await requestJson(fetchImpl, request);
      const raw = Array.isArray(response?.data) ? response.data[0] : null;
      if (!raw) {
        throw new QuarkApiError("夸克未返回文件下载地址");
      }
      return validateResolvedFile(file, raw);
    }
    async function resolveFile(file) {
      const token = await ensureToken();
      const endpoints = [
        { key: "web", build: () => buildDownloadRequest({ pwdId, stoken: token, file }) },
        { key: "pc", build: () => buildPcDownloadRequest({ pwdId, stoken: token, file }) },
        { key: "ucpc", build: () => buildUcPcDownloadRequest({ pwdId, stoken: token, file }) }
      ];
      let firstError = null;
      for (const ep of endpoints) {
        try {
          const resolved = await resolveRequest(file, ep.build());
          return { ...resolved, source: ep.key };
        } catch (error) {
          if (!firstError) firstError = error;
          const retryable = Number(error?.apiCode) === 23018 || error?.code === "QUARK_REQUEST_TIMEOUT";
          if (!retryable) throw error;
        }
      }
      throw firstError;
    }
    async function probePcLink(file) {
      const token = await ensureToken();
      const resolved = await resolveRequest(
        file,
        buildPcDownloadRequest({ pwdId, stoken: token, file })
      );
      return {
        available: true,
        fid: resolved.fid,
        host: new URL(resolved.downloadUrl).hostname
      };
    }
    async function probeEndpoint(file, endpointKey) {
      const token = await ensureToken();
      const builders = {
        web: () => buildDownloadRequest({ pwdId, stoken: token, file }),
        pc: () => buildPcDownloadRequest({ pwdId, stoken: token, file }),
        ucpc: () => buildUcPcDownloadRequest({ pwdId, stoken: token, file })
      };
      const builder = builders[endpointKey];
      if (!builder) throw new Error(`Unknown endpoint: ${endpointKey}`);
      const resolved = await resolveRequest(file, builder());
      return {
        available: true,
        endpoint: endpointKey,
        fid: resolved.fid,
        host: new URL(resolved.downloadUrl).hostname,
        downloadUrl: resolved.downloadUrl,
        source: endpointKey
      };
    }
    async function resolveAllEndpoints(file) {
      const token = await ensureToken();
      const endpoints = [
        { key: "web", build: () => buildDownloadRequest({ pwdId, stoken: token, file }) },
        { key: "pc", build: () => buildPcDownloadRequest({ pwdId, stoken: token, file }) },
        { key: "ucpc", build: () => buildUcPcDownloadRequest({ pwdId, stoken: token, file }) }
      ];
      const results = await Promise.all(
        endpoints.map(async (ep) => {
          try {
            const resolved = await resolveRequest(file, ep.build());
            return { ...resolved, source: ep.key, ok: true };
          } catch (error) {
            return { source: ep.key, ok: false, error };
          }
        })
      );
      return results.filter((r) => r.ok);
    }
    async function saveShareFiles({ fileIds = [], toPdirFid = "0", signal } = {}) {
      const token = await ensureToken();
      const ids = (Array.isArray(fileIds) ? fileIds : []).filter((id) => id !== void 0 && id !== null && id !== "").map(String);
      if (ids.length === 0) {
        throw new QuarkApiError("缺少要转存的文件标识");
      }
      const response = await requestJson(fetchImpl, {
        url: `${API_BASE}/share/sharepage/save?pr=ucpro&fr=pc`,
        init: {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json;charset=UTF-8" },
          body: JSON.stringify({
            fid_list: ids,
            fid_token_list: [],
            to_pdir_fid: String(toPdirFid || "0"),
            pwd_id: pwdId,
            stoken: token,
            pdir_fid: "0",
            pdir_save_all: false,
            exclude_fids: [],
            scene: "link"
          }),
          signal
        }
      });
      return { taskId: String(response?.data?.task_id || "") };
    }
    async function listPersonalFiles({ pdirFid = "0", pageSize = 100, signal } = {}) {
      const url = new URL(`${API_BASE}/file/list`);
      const params = {
        pr: "ucpro",
        fr: "pc",
        pdir_fid: String(pdirFid || "0"),
        _size: String(pageSize),
        _fetch_share: "0",
        _fetch_total: "1"
      };
      Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
      const response = await requestJson(fetchImpl, { url: url.toString(), init: { method: "GET", credentials: "include", signal } });
      return {
        items: Array.isArray(response?.data?.list) ? response.data.list : [],
        total: Number(response?.metadata?._total || 0)
      };
    }
    async function resolvePersonalDownload({ fid, signal } = {}) {
      const fileId = String(fid || "").trim();
      if (!fileId) {
        throw new QuarkApiError("缺少个人网盘文件标识");
      }
      const response = await requestJson(fetchImpl, {
        url: `${PC_API_BASE}/file/download?entry=ft&fr=pc&pr=ucpro&sys=win32&ve=2.5.56`,
        init: {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json;charset=UTF-8",
            "User-Agent": PC_USER_AGENT
          },
          body: JSON.stringify({ fids: [fileId] }),
          signal
        }
      });
      const raw = Array.isArray(response?.data) ? response.data[0] : null;
      if (!raw) {
        throw new QuarkApiError("夸克未返回个人网盘下载地址");
      }
      return {
        fid: String(raw.fid || fileId),
        name: String(raw.file_name || ""),
        size: Number(raw.size || 0),
        downloadUrl: normalizeDownloadUrl(raw.download_url)
      };
    }
    return { ensureToken, fetchPage, probePcLink, probeEndpoint, resolveAllEndpoints, pwdId, resolveFile, scanShare, saveShareFiles, listPersonalFiles, resolvePersonalDownload };
  }

  // src/page/provider-bridge.js
  var BRIDGE_REQUEST_EVENT = "quark-direct:request";
  var BRIDGE_RESPONSE_EVENT = "quark-direct:response";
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
    setTimeout(() => frame.remove(), 6e4);
    await new Promise((resolve) => setTimeout(resolve, 500));
    return { started: true };
  }
  function installProviderBridge({
    target,
    client,
    triggerDownload = triggerPageDownload,
    fetchImpl = typeof fetch !== "undefined" ? fetch : null,
    extraOperations = {}
  }) {
    let pageDownloadQueue = Promise.resolve();
    const pageDownloadStates = /* @__PURE__ */ new Map();
    const scanControllers = /* @__PURE__ */ new Map();
    const startPageDownload = (payload) => {
      const cancelToken = String(payload?.cancelToken || "");
      const state = { cancelled: false, started: false };
      if (cancelToken) pageDownloadStates.set(cancelToken, state);
      const task = pageDownloadQueue.then(() => {
        if (state.cancelled) {
          const error = new Error("页面下载已取消");
          error.name = "AbortError";
          throw error;
        }
        state.started = true;
        return triggerDownload({ downloadUrl: payload?.downloadUrl });
      }).finally(() => {
        if (pageDownloadStates.get(cancelToken) === state) pageDownloadStates.delete(cancelToken);
      });
      pageDownloadQueue = task.catch(() => {
      });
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
    const SPEED_PROBE_TIMEOUT_MS = 5e3;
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
            ...payload?.headers || {},
            Range: `bytes=0-${Math.max(0, Number(payload?.bytes || 256 * 1024) - 1)}`
          },
          signal: controller.signal
        });
        if (!response.ok) return { ok: false, status: response.status };
        const buffer = await response.arrayBuffer();
        const durationMs = Math.max(1, Date.now() - startTs);
        return {
          ok: true,
          bps: buffer.byteLength * 1e3 / durationMs,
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
          code: "UNSUPPORTED_OPERATION",
          message: `不支持的操作：${String(detail.operation || "")}`,
          retryable: false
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

  // src/page/quark-bridge.js
  function triggerQuarkPageDownload({ downloadUrl }) {
    const frame = document.createElement("iframe");
    frame.hidden = true;
    frame.src = normalizeDownloadUrl(downloadUrl);
    document.documentElement.appendChild(frame);
    setTimeout(() => frame.remove(), 6e4);
    return new Promise((resolve) => setTimeout(() => resolve({ started: true }), 500));
  }
  function readUrlPasscode(href) {
    try {
      return new URL(href).searchParams.get("pwd") || "";
    } catch {
      return "";
    }
  }
  function createBridgeQuarkClient(fetchImpl, shareUrl) {
    const client = createQuarkClient({ fetchImpl, shareUrl });
    const originalScanShare = client.scanShare.bind(client);
    client.scanShare = async (options = {}) => {
      const passcode = String(options.passcode || readUrlPasscode(shareUrl) || "");
      return originalScanShare({ ...options, passcode });
    };
    return client;
  }
  function installQuarkBridge(options) {
    return installProviderBridge({ ...options, triggerDownload: options?.triggerDownload || triggerQuarkPageDownload });
  }
  if (typeof window !== "undefined") {
    const client = createBridgeQuarkClient(window.fetch.bind(window), window.location.href);
    installQuarkBridge({
      target: window,
      client,
      extraOperations: {
        saveShareFiles: (payload) => client.saveShareFiles(payload || {}),
        listPersonalFiles: (payload) => client.listPersonalFiles(payload || {}),
        resolvePersonalDownload: (payload) => client.resolvePersonalDownload(payload || {})
      }
    });
  }
})();
