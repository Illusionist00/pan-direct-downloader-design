import {
  API_BASE,
  PC_API_BASE,
  PC_USER_AGENT,
  buildDetailRequest,
  buildDownloadRequest,
  buildPcDownloadRequest,
  buildUcPcDownloadRequest,
  buildTokenRequest,
  normalizeDownloadUrl,
  parseShareId,
  validateResolvedFile
} from "./quark-contract.js";
import { QuarkApiError } from "./errors.js";
import { scanShareTree } from "./share-tree.js";

const REQUEST_TIMEOUT_MS = 20000;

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
      ...(request.init || {}),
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
  return (
    message.includes("提取码") ||
    message.includes("访问密码") ||
    message.includes("提取码错误")
  );
}

export function createQuarkClient({ fetchImpl = fetch, shareUrl }) {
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
        // 23018 = size limit on web, try the next endpoint
        // timeout = try next endpoint as well
        const retryable =
          Number(error?.apiCode) === 23018 ||
          error?.code === "QUARK_REQUEST_TIMEOUT";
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

  // Resolve the file from every known endpoint in parallel and return all
  // successful results. Used by speed-probe to pick the fastest endpoint.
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
    const ids = (Array.isArray(fileIds) ? fileIds : []).filter((id) => id !== undefined && id !== null && id !== "").map(String);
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
      pr: "ucpro", fr: "pc", pdir_fid: String(pdirFid || "0"),
      _size: String(pageSize), _fetch_share: "0", _fetch_total: "1"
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
