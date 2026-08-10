const BAIDU_BASE_URL = "https://pan.baidu.com";
const BAIDU_COMMON_PARAMS = {
  app_id: "250528",
  channel: "chunlei",
  clienttype: "0",
  web: "1"
};

export class BaiduApiError extends Error {
  constructor(message, {
    code = "BAIDU_REQUEST_FAILED",
    category = "network",
    retryable = true,
    status = 0,
    apiCode = 0,
    cause
  } = {}) {
    super(message, { cause });
    this.name = "BaiduApiError";
    this.code = code;
    this.category = category;
    this.retryable = retryable;
    this.status = Number(status || 0);
    this.apiCode = Number(apiCode || 0);
  }
}

function createUrl(path, params = {}) {
  const url = new URL(path, BAIDU_BASE_URL);
  for (const [key, value] of Object.entries({ ...BAIDU_COMMON_PARAMS, ...params })) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

// Personal-disk requests use the OAuth access_token and must NOT carry the
// web-session params (bdstoken/logid/channel/...) that pan.baidu.com rejects.
function createPersonalUrl(path, params = {}) {
  const url = new URL(path, BAIDU_BASE_URL);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function throwIfAborted(signal) {
  if (!signal?.aborted) return;
  const error = new Error("operation cancelled");
  error.name = "AbortError";
  throw error;
}

function toPageData(source) {
  const value = typeof source === "function" ? source() : source;
  return value && typeof value === "object" ? value : {};
}

function pageValue(data, ...keys) {
  for (const key of keys) {
    const value = data[key];
    if (value !== undefined && value !== null && value !== "") return String(value);
  }
  return "";
}

function encodeBaiduLogId(value) {
  const text = String(value || "");
  if (!text || typeof btoa !== "function") return "";
  try {
    return btoa(text);
  } catch {
    return "";
  }
}

function sessionDiagnostic(context) {
  const fields = [
    ["shareId", context.shareId],
    ["shareUk", context.shareUk],
    ["bdstoken", context.bdstoken],
    ["jsToken", context.jsToken],
    ["sekey", context.sekey],
    ["logid", context.logid]
  ];
  return fields.map(([name, value]) => `${name}=${value ? "已读取" : "缺失"}`).join("，");
}

function addSigningDiagnostic(error, phase, context) {
  if (error instanceof BaiduApiError && (error.apiCode !== 0 || error.status !== 0)) {
    const details = [`签链阶段：${phase}`];
    if (error.apiCode !== 0) details.push(`errno：${error.apiCode}`);
    if (error.status) details.push(`HTTP ${error.status}`);
    details.push(`会话：${sessionDiagnostic(context)}`);
    error.message = `${error.message}（${details.join("；")}）`;
  }
  return error;
}

function responseMessage(body, fallback) {
  return String(body?.errmsg || body?.message || body?.error_msg || fallback);
}

function isPersonalStorageLimit(body) {
  const message = responseMessage(body, "").toLowerCase();
  return /save.+(netdisk|baidu)|transfer.+netdisk|personal.+disk|转存|保存到.*网盘/.test(message);
}

function toBaiduError(body, { status = 0, fallback = "Baidu request failed" } = {}) {
  if (isPersonalStorageLimit(body)) {
    return new BaiduApiError("百度服务端未为该分享文件签发直链；切换下载方式或重复重试无效，请使用百度官方允许的下载方式", {
      code: "BAIDU_FILE_SIZE_LIMIT", category: "limit", retryable: false, status,
      apiCode: body?.errno
    });
  }
  const errno = Number(body?.errno ?? body?.error_code ?? 0);
  if (errno === 105 || errno === -130 || errno === -131) {
    return new BaiduApiError("百度限制该文件的直链下载大小或容量，未创建下载任务；切换下载方式或重复重试无效，请使用百度官方允许的下载方式", {
      code: "BAIDU_FILE_SIZE_LIMIT", category: "limit", retryable: false, status, apiCode: errno
    });
  }
  if (errno === -9 || errno === -12 || errno === 2) {
    return new BaiduApiError("百度分享提取码错误或已失效", {
      code: "BAIDU_PASSCODE_INVALID", category: "auth", retryable: false, status, apiCode: errno
    });
  }
  if (status === 401 || status === 403 || errno === -6 || errno === -7) {
    return new BaiduApiError("百度登录态或分享会话已失效，请刷新页面后重试", {
      code: "BAIDU_SESSION_EXPIRED", category: "auth", retryable: true, status, apiCode: errno
    });
  }
  return new BaiduApiError(responseMessage(body, fallback), {
    status, apiCode: errno
  });
}

function toShareDownloadError(error) {
  if (
    error instanceof BaiduApiError &&
    error.apiCode === -20 &&
    error.code !== "BAIDU_FILE_SIZE_LIMIT"
  ) {
    return new BaiduApiError(
      "百度提示该分享文件不存在或已失效，请刷新分享页后重试；仍失败时可保存到个人网盘后用「从个人网盘解析」下载",
      {
        code: "BAIDU_SHARE_FILE_UNAVAILABLE",
        category: "limit",
        retryable: true,
        apiCode: error.apiCode,
        status: error.status,
        cause: error
      }
    );
  }
  return error;
}

function toPersonalApiError(error, phase) {
  if (error instanceof BaiduApiError) {
    if (
      error.apiCode === 2 ||
      error.apiCode === -16 ||
      error.apiCode === -17
    ) {
      return new BaiduApiError(
        `个人网盘中未找到对应文件或目录，可能已被移动或删除；请确认文件仍在个人网盘后重试（个人盘阶段：${phase}）`,
        {
          code: "BAIDU_PERSONAL_FILE_NOT_FOUND",
          retryable: true,
          status: error.status,
          apiCode: error.apiCode,
          cause: error
        }
      );
    }
    if (
      error.apiCode === 9019 ||
      error.apiCode === 112 ||
      error.apiCode === 31030 ||
      error.apiCode === -6 ||
      error.apiCode === -7 ||
      error.code === "BAIDU_SESSION_EXPIRED"
    ) {
      return new BaiduApiError(
        `百度个人网盘登录态或访问令牌已失效，请刷新页面并确认已登录后重试（个人盘阶段：${phase}）`,
        {
          code: "BAIDU_PERSONAL_SESSION_REQUIRED",
          category: "auth",
          retryable: true,
          status: error.status,
          apiCode: error.apiCode,
          cause: error
        }
      );
    }
    if (error.apiCode !== 0 || error.status !== 0) {
      const details = [`个人盘阶段：${phase}`];
      if (error.apiCode !== 0) details.push(`errno：${error.apiCode}`);
      if (error.status) details.push(`HTTP ${error.status}`);
      error.message = `${error.message}（${details.join("；")}）`;
    }
  }
  return error;
}

const REQUEST_TIMEOUT_MS = 20000;

async function requestJson(fetchImpl, url, init = {}) {
  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), REQUEST_TIMEOUT_MS);
  const externalSignal = init.signal;
  if (externalSignal?.aborted) {
    clearTimeout(timeoutId);
    const cancelled = new Error("operation cancelled");
    cancelled.name = "AbortError";
    throw cancelled;
  }
  const onExternalAbort = () => timeoutController.abort();
  externalSignal?.addEventListener("abort", onExternalAbort, { once: true });
  let response;
  try {
    response = await fetchImpl(url, { ...init, signal: timeoutController.signal });
  } catch (cause) {
    if (externalSignal?.aborted) throw cause;
    if (cause?.name === "AbortError") {
      throw new BaiduApiError("百度请求超时，请检查网络后重试", {
        code: "BAIDU_REQUEST_TIMEOUT",
        retryable: true
      });
    }
    throw new BaiduApiError("百度请求失败", { cause });
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
  let body = {};
  try {
    body = await response.json();
  } catch (cause) {
    throw new BaiduApiError("百度返回了无效数据", { status: response.status, cause });
  }
  if (!response.ok || Number(body?.errno || 0) !== 0) {
    throw toBaiduError(body, { status: response.status });
  }
  return body;
}

function relativePath(raw, parentPath) {
  const source = String(raw?.path || raw?.server_filename || raw?.name || "").replace(/^\/+/, "");
  if (raw?.path) return source;
  return [parentPath, source].filter(Boolean).join("/");
}

function normalizeItem(raw, parentPath) {
  const isDirectory = Number(raw?.isdir || raw?.is_dir || 0) === 1;
  const path = relativePath(raw, parentPath);
  return {
    fid: String(raw?.fs_id || raw?.fid || raw?.id || path),
    name: String(raw?.server_filename || raw?.name || path.split("/").at(-1) || "unnamed"),
    isDirectory,
    size: Number(raw?.size || 0),
    parentFid: String(parentPath || "/"),
    relativePath: path
  };
}

export function parseBaiduShareCode(shareUrl) {
  let url;
  try {
    url = new URL(shareUrl);
  } catch {
    throw new BaiduApiError("无效的百度分享链接", { code: "BAIDU_SHARE_URL_INVALID", category: "user", retryable: false });
  }
  const directMatch = url.pathname.match(/^\/s\/1([^/?#]+)/);
  const redirectedShareCode = url.pathname === "/share/init" ? url.searchParams.get("surl") : "";
  const shareCode = directMatch?.[1] || redirectedShareCode;
  if (url.protocol !== "https:" || !/(^|\.)pan\.baidu\.com$/.test(url.hostname) || !shareCode) {
    throw new BaiduApiError("不是百度分享链接", { code: "BAIDU_SHARE_URL_INVALID", category: "user", retryable: false });
  }
  return shareCode;
}

export function createBaiduClient({ fetchImpl = fetch, pageData, passcode: providedPasscode, selectedItems, shareUrl } = {}) {
  const shareCode = parseBaiduShareCode(shareUrl);
  const passcode = String(providedPasscode || new URL(shareUrl).searchParams.get("pwd") || "");
  let verified = false;
  let template = null;

  function pageSelection(options = {}) {
    const selection = typeof selectedItems === "function" ? selectedItems(options) : selectedItems;
    return Array.isArray(selection) ? selection : [];
  }

  function shareContext() {
    const data = toPageData(pageData);
    const shareId = pageValue(data, "shareId", "shareid", "primaryid");
    const shareUk = pageValue(data, "shareUk", "share_uk", "uk");
    const bdstoken = pageValue(data, "bdstoken", "bdstoken");
    const jsToken = pageValue(data, "jsToken", "jstoken", "js_token");
    if (!shareId || !shareUk || !bdstoken) {
      throw new BaiduApiError("未读取到百度分享页登录会话，请登录并刷新页面后重试", {
        code: "BAIDU_SESSION_REQUIRED", category: "auth", retryable: true
      });
    }
    const logid = pageValue(data, "logid", "logId") || encodeBaiduLogId(
      pageValue(data, "baiduId", "baiduid")
    );
    return {
      bdstoken,
      jsToken,
      shareId,
      shareUk,
      logid,
      sekey: pageValue(data, "sekey", "currentSekey")
    };
  }

  function personalContext({ accessToken = "" } = {}) {
    const data = toPageData(pageData);
    const token = String(accessToken || pageValue(data, "accessToken", "access_token") || "");
    if (!token) {
      throw new BaiduApiError("尚未授权百度网盘访问令牌，请先完成一次授权后重试", {
        code: "BAIDU_PERSONAL_TOKEN_REQUIRED",
        category: "auth",
        retryable: true
      });
    }
    return { accessToken: token };
  }

  async function ensureVerified(signal) {
    throwIfAborted(signal);
    if (verified || !passcode) return;
    const body = new URLSearchParams({ pwd: passcode }).toString();
    await requestJson(fetchImpl, createUrl("/share/verify", { surl: shareCode }), {
      method: "POST",
      body,
      credentials: "include",
      headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
      signal
    });
    verified = true;
  }

  async function ensureTemplate(signal, { force = false } = {}) {
    if (template && !force) return template;
    const context = shareContext();
    let body;
    try {
      body = await requestJson(fetchImpl, createUrl("/share/tplconfig", {
        fields: "sign,timestamp",
        view_mode: 1,
        surl: `1${shareCode}$bdstoken=${context.bdstoken}`,
        logid: context.logid
      }), { credentials: "include", signal });
    } catch (error) {
      throw addSigningDiagnostic(error, "模板配置", context);
    }
    const data = body?.data || body;
    if (!data?.sign || !data?.timestamp) {
      throw new BaiduApiError("百度未返回下载签名", { code: "BAIDU_SIGN_CONTEXT_MISSING", retryable: true });
    }
    template = { sign: String(data.sign), timestamp: String(data.timestamp) };
    return template;
  }

  async function fetchPage({ dir, page, pageSize, signal }) {
    const context = shareContext();
    const body = await requestJson(fetchImpl, createUrl("/share/list", {
      dir, page, num: pageSize, order: "time", desc: 1, showempty: 0,
      shareid: context.shareId, uk: context.shareUk, surl: shareCode, shorturl: shareCode
    }), { credentials: "include", signal });
    return {
      items: Array.isArray(body?.list) ? body.list : [],
      hasMore: Number(body?.has_more || 0) === 1
    };
  }

  async function scanShare({ pageSize = 100, maxDepth = 10, maxFiles = 500, signal, useVisibleItems = false } = {}) {
    const selection = pageSelection({ useVisibleItems });
    if (selection.length > 0) {
      const items = selection.map((item) => normalizeItem(item, ""));
      return {
        files: items.filter((item) => !item.isDirectory),
        directories: items.filter((item) => item.isDirectory),
        failures: [],
        warnings: []
      };
    }
    await ensureVerified(signal);
    const files = [];
    const directories = [];
    const failures = [];
    const warnings = [];
    const seen = new Set();
    const queue = [{ dir: "/", path: "", depth: 0 }];
    while (queue.length > 0) {
      throwIfAborted(signal);
      const current = queue.shift();
      let page = 1;
      try {
        while (true) {
          const response = await fetchPage({ dir: current.dir, page, pageSize, signal });
          for (const raw of response.items) {
            const item = normalizeItem(raw, current.path);
            if (seen.has(item.fid)) continue;
            seen.add(item.fid);
            if (item.isDirectory) {
              directories.push(item);
              if (current.depth < maxDepth) {
                queue.push({ dir: String(raw?.path || `/${item.relativePath}`), path: item.relativePath, depth: current.depth + 1 });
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
          if (!response.hasMore || response.items.length === 0) break;
          page += 1;
        }
      } catch (error) {
        if (error?.name === "AbortError") throw error;
        failures.push({ fid: current.dir, path: current.path || "根目录", message: String(error?.message || error) });
        const failure = failures.at(-1);
        if (failure) {
          failure.code = String(error?.code || "BAIDU_REQUEST_FAILED");
          failure.apiCode = Number(error?.apiCode || 0);
          failure.status = Number(error?.status || 0);
        }
      }
    }
    return { files, directories, failures, warnings };
  }

  async function resolveFile(file, { signal } = {}) {
    if (pageSelection().length === 0) await ensureVerified(signal);
    const context = shareContext();
    let freshRetried = false;
    while (true) {
      const signing = await ensureTemplate(signal, { force: freshRetried });
      const body = new URLSearchParams({
        encrypt: "0",
        product: "share",
        uk: context.shareUk,
        primaryid: context.shareId,
        fid_list: JSON.stringify([String(file?.fid || file?.rawId || file?.id)])
      });
      if (context.sekey) body.set("extra", JSON.stringify({ sekey: context.sekey }));
      let result;
      try {
        result = await requestJson(fetchImpl, createUrl("/api/sharedownload", {
          sign: signing.sign,
          timestamp: signing.timestamp,
          bdstoken: context.bdstoken,
          logid: context.logid,
          jsToken: context.jsToken
        }), {
          method: "POST",
          body: body.toString(),
          credentials: "include",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            "User-Agent": "netdisk;",
            Origin: "https://pan.baidu.com",
            Referer: "https://pan.baidu.com/"
          },
          signal
        });
      } catch (error) {
        const remapped = toShareDownloadError(error);
        if (!freshRetried && remapped.code === "BAIDU_SHARE_FILE_UNAVAILABLE") {
          freshRetried = true;
          template = null;
          continue;
        }
        throw addSigningDiagnostic(remapped, "下载链接", context);
      }
      if (typeof result?.list === "string") {
        throw new BaiduApiError("百度服务端未为该分享文件签发直链；切换下载方式或重复重试无效，请使用百度官方允许的下载方式", {
          code: "BAIDU_FILE_SIZE_LIMIT", category: "limit", retryable: false
        });
      }
      const downloadUrl = result?.dlink || result?.list?.[0]?.dlink;
      if (!downloadUrl) {
        throw new BaiduApiError("百度未返回下载链接", { code: "BAIDU_SIGN_EMPTY", retryable: true });
      }
      return { ...file, downloadUrl: String(downloadUrl) };
    }
  }

  async function searchPersonalFiles({
    name,
    size,
    accessToken,
    limit = 100,
    maxPages = 5,
    maxDepth = 8,
    signal
  } = {}) {
    const context = personalContext({ accessToken });
    const fileName = String(name || "").trim();
    if (!fileName) {
      throw new BaiduApiError("缺少文件名，无法在个人网盘中查找", {
        code: "BAIDU_PERSONAL_QUERY_MISSING",
        category: "user",
        retryable: false
      });
    }
    const wantSize = Number(size || 0);
    const matches = [];
    const pageLimit = Math.min(Math.max(1, Number(limit) || 100), 1000);
    const pagesPerDir = Math.min(Math.max(1, Number(maxPages) || 1), 10);
    const depthLimit = Math.max(1, Number(maxDepth) || 8);
    const queue = [{ dir: "/", depth: 0 }];
    const visited = new Set(["/"]);
    let requests = 0;
    while (queue.length > 0 && requests < 100) {
      const { dir, depth } = queue.shift();
      if (depth > depthLimit) continue;
      let cursor = 0;
      for (let page = 0; page < pagesPerDir; page += 1) {
        throwIfAborted(signal);
        requests += 1;
        let body;
        try {
          body = await requestJson(fetchImpl, createPersonalUrl("/rest/2.0/xpan/file", {
            method: "list",
            dir,
            start: cursor,
            limit: pageLimit,
            showempty: 1,
            access_token: context.accessToken
          }), {
            credentials: "include",
            headers: {
              "User-Agent": "pan.baidu.com",
              Referer: "https://pan.baidu.com/"
            },
            signal
          });
        } catch (error) {
          throw toPersonalApiError(error, "文件列表");
        }
        const items = Array.isArray(body?.list) ? body.list : [];
        for (const raw of items) {
          if (Number(raw?.isdir || raw?.is_dir || 0) === 1) {
            const subPath = String(raw?.path || "");
            if (subPath && !visited.has(subPath) && depth < depthLimit) {
              visited.add(subPath);
              queue.push({ dir: subPath, depth: depth + 1 });
            }
            continue;
          }
          const itemName = String(raw?.server_filename || raw?.name || "");
          if (itemName !== fileName) continue;
          const itemSize = Number(raw?.size || 0);
          const entry = {
            fsid: String(raw?.fs_id || raw?.fid || ""),
            name: itemName,
            size: itemSize,
            path: String(raw?.path || `${dir === "/" ? "" : dir}/${itemName}`),
            matchedBy: wantSize > 0 && itemSize === wantSize ? "name-size" : "name"
          };
          if (!entry.fsid) continue;
          if (wantSize > 0 && itemSize === wantSize) {
            return { found: true, ...entry, matches: [...matches, entry] };
          }
          matches.push(entry);
        }
        const hasMore = Number(body?.has_more || 0) === 1 || items.length >= pageLimit;
        if (!hasMore || items.length === 0) break;
        cursor += items.length;
      }
    }
    if (matches.length > 0) {
      return { found: true, ...matches[0], matches };
    }
    return {
      found: false,
      fsid: "",
      name: fileName,
      size: wantSize,
      path: "",
      matchedBy: "",
      matches: []
    };
  }

  async function resolvePersonalFile({ fsid, accessToken, signal } = {}) {
    const context = personalContext({ accessToken });
    const fsId = String(fsid || "").trim();
    if (!fsId) {
      throw new BaiduApiError("缺少个人网盘文件标识", {
        code: "BAIDU_PERSONAL_QUERY_MISSING",
        category: "user",
        retryable: false
      });
    }
    const numericFsId = /^\d+$/.test(fsId) ? Number(fsId) : fsId;
    const requestFsId = Number.isSafeInteger(numericFsId) ? numericFsId : fsId;
    let body;
    try {
      body = await requestJson(fetchImpl, createPersonalUrl("/rest/2.0/xpan/multimedia", {
        method: "filemetas",
        dlink: 1,
        fsids: JSON.stringify([requestFsId]),
        access_token: context.accessToken
      }), {
        credentials: "include",
        headers: {
          "User-Agent": "pan.baidu.com",
          Referer: "https://pan.baidu.com/"
        },
        signal
      });
    } catch (error) {
      throw toPersonalApiError(error, "签链");
    }
    const entry = Array.isArray(body?.list)
      ? body.list.find((item) => String(item?.fs_id || "") === fsId)
      : null;
    const downloadUrl = entry?.dlink || body?.dlink;
    if (!downloadUrl) {
      throw new BaiduApiError("百度个人网盘未返回下载链接", {
        code: "BAIDU_PERSONAL_SIGN_EMPTY",
        retryable: true
      });
    }
    return {
      fsid: fsId,
      downloadUrl: String(downloadUrl),
      name: String(entry?.server_filename || ""),
      size: Number(entry?.size || 0),
      path: String(entry?.path || "")
    };
  }

  async function transferShareFiles({ fsIds = [], signal } = {}) {
    const context = shareContext();
    const ids = (Array.isArray(fsIds) ? fsIds : []).filter((id) => id !== undefined && id !== null && id !== "").map(String);
    if (ids.length === 0) {
      throw new BaiduApiError("缺少要转存的文件标识", {
        code: "BAIDU_TRANSFER_EMPTY", category: "user", retryable: false
      });
    }
    const body = new URLSearchParams();
    body.set("shareid", context.shareId);
    body.set("from", context.shareUk);
    body.set("bdstoken", context.bdstoken);
    body.set("fs_id", JSON.stringify(ids.map(Number)));
    body.set("item_num", String(ids.length));
    if (context.sekey) body.set("randsk", context.sekey);
    let result;
    try {
      result = await requestJson(fetchImpl, createUrl("/share/transfer", { logid: context.logid }), {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
        body: body.toString(),
        credentials: "include",
        signal
      });
    } catch (error) {
      throw addSigningDiagnostic(error, "转存", context);
    }
    return { errno: Number(result?.errno || 0), transferred: ids.length };
  }

  async function renameFile({ path, newname, signal } = {}) {
    const context = shareContext();
    const filePath = String(path || "");
    const newName = String(newname || "");
    if (!filePath || !newName) {
      throw new BaiduApiError("缺少重命名参数", {
        code: "BAIDU_RENAME_PARAMS_MISSING", category: "user", retryable: false
      });
    }
    const body = new URLSearchParams();
    body.set("async", "0");
    body.set("filelist", JSON.stringify([{ path: filePath, newname: newName }]));
    body.set("bdstoken", context.bdstoken);
    let result;
    try {
      result = await requestJson(fetchImpl, createUrl("/api/filemanager", { opera: "rename", logid: context.logid }), {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
        body: body.toString(),
        credentials: "include",
        signal
      });
    } catch (error) {
      throw addSigningDiagnostic(error, "重命名", context);
    }
    return { errno: Number(result?.errno || 0) };
  }

  return {
    ensureVerified,
    fetchPage,
    resolveFile,
    scanShare,
    shareCode,
    searchPersonalFiles,
    resolvePersonalFile,
    transferShareFiles,
    renameFile
  };
}
