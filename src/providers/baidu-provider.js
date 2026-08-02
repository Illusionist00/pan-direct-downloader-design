import { createBaiduClient } from "../core/baidu-client.js";
import { batchSign } from "../core/provider.js";
import { createCloudItem, createDownloadError, createSignedUrl } from "../core/types.js";

const PROVIDER_ID = "baidu";
const PROVIDER_NAME = "百度网盘";
const DOMAINS = ["pan.baidu.com"];

function toCloudItem(raw) {
  return createCloudItem({
    providerId: PROVIDER_ID,
    id: raw.fid,
    rawId: raw.fid,
    name: raw.name,
    type: raw.isDirectory ? "folder" : "file",
    size: raw.size,
    parentId: raw.parentFid || "/",
    path: raw.relativePath || raw.name,
    metadata: null
  });
}

function toDownloadError(error) {
  return createDownloadError(error?.code || "BAIDU_REQUEST_FAILED", error?.message || "百度请求失败", {
    category: error?.category || "network",
    retryable: error?.retryable !== false,
    cause: error
  });
}

export function createBaiduProvider({ fetchImpl, pageData, shareUrl, url, client: injectedClient } = {}) {
  const client = injectedClient || createBaiduClient({ fetchImpl, pageData, shareUrl: shareUrl || url });
  let cancelled = false;

  async function scan(options = {}) {
    if (cancelled) throw toDownloadError({ code: "CANCELLED", message: "操作已取消", category: "user", retryable: false });
    try {
      const result = await client.scanShare(options);
      return {
        files: (result.files || []).map(toCloudItem),
        directories: (result.directories || []).map(toCloudItem),
        failures: result.failures || [],
        warnings: result.warnings || []
      };
    } catch (error) {
      if (error?.name === "AbortError") {
        throw toDownloadError({ code: "CANCELLED", message: "操作已取消", category: "user", retryable: false });
      }
      throw toDownloadError(error);
    }
  }

  async function signOne(item, { signal } = {}) {
    if (cancelled || signal?.aborted) {
      throw toDownloadError({ code: "CANCELLED", message: "操作已取消", category: "user", retryable: false });
    }
    const personal = item?.metadata?.personalDisk;
    if (personal?.downloadUrl) {
      return createSignedUrl({
        url: String(personal.downloadUrl),
        headers: {
          Referer: "https://pan.baidu.com/",
          "User-Agent": "pan.baidu.com"
        },
        source: "personal-disk"
      });
    }
    try {
      const resolved = await client.resolveFile({
        fid: item.rawId || item.id, name: item.name, size: item.size
      }, { signal });
      return createSignedUrl({
        url: resolved.downloadUrl,
        headers: { Referer: "https://pan.baidu.com/" },
        source: "web"
      });
    } catch (error) {
      if (error?.name === "AbortError") {
        throw toDownloadError({ code: "CANCELLED", message: "操作已取消", category: "user", retryable: false });
      }
      throw toDownloadError(error);
    }
  }

  async function searchPersonalFiles(file) {
    return client.searchPersonalFiles({
      name: file?.name,
      size: file?.size,
      accessToken: file?.accessToken
    });
  }

  async function resolvePersonalFile(payload) {
    return client.resolvePersonalFile({
      fsid: payload?.fsid,
      accessToken: payload?.accessToken
    });
  }

  async function resolvePersonalDisk(file) {
    const search = await client.searchPersonalFiles({
      name: file?.name,
      size: file?.size,
      accessToken: file?.accessToken
    });
    if (!search?.found || !search?.fsid) {
      return {
        found: false,
        name: file?.name,
        size: file?.size,
        message: "个人网盘中未找到同名文件，请先在个人网盘保存该分享文件后重试"
      };
    }
    const resolved = await client.resolvePersonalFile({
      fsid: search.fsid,
      accessToken: file?.accessToken
    });
    let downloadUrl = String(resolved?.downloadUrl || "");
    if (downloadUrl && file?.accessToken) {
      try {
        const url = new URL(downloadUrl);
        url.searchParams.set("access_token", String(file.accessToken));
        downloadUrl = url.toString();
      } catch {
        // Keep the server-provided URL when it is not parseable.
      }
    }
    return { found: true, fsid: search.fsid, ...resolved, downloadUrl };
  }

  return {
    id: PROVIDER_ID,
    name: PROVIDER_NAME,
    matches: createBaiduProvider.matches,
    scan,
    signUrl: (items, options = {}) => batchSign(items, signOne, {
      concurrency: options.concurrency ?? 2, signal: options.signal
    }),
    searchPersonalFiles,
    resolvePersonalFile,
    resolvePersonalDisk,
    cancel() { cancelled = true; }
  };
}

createBaiduProvider.id = PROVIDER_ID;
Object.defineProperty(createBaiduProvider, "displayName", { value: PROVIDER_NAME, writable: false });
createBaiduProvider.domains = DOMAINS;
createBaiduProvider.matches = function (url) {
  try {
    const value = new URL(url);
    const isDirectShare = /^\/s\/1[^/]+/.test(value.pathname);
    const isRedirectedShare = value.pathname === "/share/init" && Boolean(value.searchParams.get("surl"));
    return value.protocol === "https:" && value.hostname === "pan.baidu.com" && (isDirectShare || isRedirectedShare);
  } catch {
    return false;
  }
};
createBaiduProvider.create = function (options) {
  return createBaiduProvider(options);
};

export default createBaiduProvider;
