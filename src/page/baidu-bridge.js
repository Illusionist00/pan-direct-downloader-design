import { createBaiduClient } from "../core/baidu-client.js";
import { installProviderBridge } from "./provider-bridge.js";

const BAIDU_DIAGNOSTIC_LIMIT = 12;

function requestUrl(value, baseUrl) {
  try {
    return new URL(String(value || ""), baseUrl);
  } catch {
    return null;
  }
}

function isBaiduDownloadRequest(url) {
  if (!url || url.hostname !== "pan.baidu.com") return false;
  const path = url.pathname.toLowerCase();
  return path === "/share/tplconfig" || path === "/api/sharedownload" || path.includes("download");
}

function formBodyKeys(body) {
  if (typeof body !== "string") return [];
  try {
    return [...new URLSearchParams(body).keys()].sort();
  } catch {
    return [];
  }
}

function responseSummary(body) {
  const list = body?.list;
  return {
    errno: Number.isFinite(Number(body?.errno)) ? Number(body.errno) : null,
    listType: Array.isArray(list) ? "array" : typeof list === "string" ? "string" : "missing",
    hasDlink: Array.isArray(list) && list.some((entry) => Boolean(entry?.dlink))
  };
}

function diagnosticRequest(input, init, baseUrl, source) {
  const url = requestUrl(typeof input === "string" || input instanceof URL ? input : input?.url, baseUrl);
  if (!isBaiduDownloadRequest(url)) return null;
  return {
    bodyKeys: formBodyKeys(init?.body),
    method: String(init?.method || input?.method || "GET").toUpperCase(),
    path: url.pathname,
    queryKeys: [...url.searchParams.keys()].sort(),
    source
  };
}

function diagnosticResourceRequest(entry, baseUrl) {
  const request = diagnosticRequest(entry?.name, { method: "GET" }, baseUrl, "resource");
  return request ? { ...request, bodyKeys: [] } : null;
}

export function createBaiduNativeDownloadDiagnostics({ target = window } = {}) {
  const records = [];
  const append = (request, response) => {
    if (
      request.source === "resource" &&
      records.some(
        (record) =>
          record.path === request.path &&
          ["fetch", "xhr"].includes(record.source)
      )
    ) {
      return;
    }
    const previous = records.at(-1);
    if (previous && JSON.stringify(previous) === JSON.stringify({ ...request, ...response })) return;
    records.push({ ...request, ...response });
    if (records.length > BAIDU_DIAGNOSTIC_LIMIT) records.shift();
  };
  const summarizeResponse = async (response) => {
    let body = null;
    try {
      body = await response.clone().json();
    } catch {
      // Some official download responses are not JSON. Keep only the status.
    }
    return { status: Number(response?.status || 0) || null, ...responseSummary(body) };
  };

  if (typeof target.fetch === "function") {
    const originalFetch = target.fetch;
    target.fetch = async function baiduDiagnosticFetch(input, init) {
      const request = diagnosticRequest(input, init, target.location?.href, "fetch");
      const response = await originalFetch.call(this, input, init);
      if (request) summarizeResponse(response).then((summary) => append(request, summary));
      return response;
    };
  }

  const Xhr = target.XMLHttpRequest;
  if (Xhr?.prototype?.open && Xhr.prototype.send) {
    const originalOpen = Xhr.prototype.open;
    const originalSend = Xhr.prototype.send;
    Xhr.prototype.open = function baiduDiagnosticOpen(method, url, ...rest) {
      this.__baiduDiagnosticRequest = diagnosticRequest(
        { method, url },
        { method },
        target.location?.href,
        "xhr"
      );
      return originalOpen.call(this, method, url, ...rest);
    };
    Xhr.prototype.send = function baiduDiagnosticSend(body) {
      const request = this.__baiduDiagnosticRequest;
      if (request) {
        request.bodyKeys = formBodyKeys(body);
        this.addEventListener("loadend", () => {
          let response = null;
          try {
            response = JSON.parse(this.responseText || "");
          } catch {
            // The diagnostic intentionally ignores unparseable response bodies.
          }
          append(request, {
            status: Number(this.status || 0) || null,
            ...responseSummary(response)
          });
        }, { once: true });
      }
      return originalSend.call(this, body);
    };
  }

  const PerformanceObserverImpl = target.PerformanceObserver;
  if (typeof PerformanceObserverImpl === "function") {
    const observer = new PerformanceObserverImpl((list) => {
      for (const entry of list?.getEntries?.() || []) {
        const request = diagnosticResourceRequest(entry, target.location?.href);
        if (!request) continue;
        append(request, {
          status: Number(entry.responseStatus || 0) || null,
          ...responseSummary(null)
        });
      }
    });
    try {
      observer.observe({ type: "resource", buffered: true });
    } catch {
      try { observer.observe({ entryTypes: ["resource"] }); } catch { /* unsupported */ }
    }
  }

  return {
    get: () => records.map((record) => ({ ...record })),
    reset: () => { records.length = 0; }
  };
}

function unwrapValue(value) {
  let current = value;
  while (current && typeof current === "object" && "value" in current) {
    current = current.value;
  }
  return current;
}

function readValue(windowObject, keys) {
  const locals = windowObject.locals;
  const stores = [
    windowObject.yunData,
    typeof locals?.dump === "function" ? locals.dump() : null,
    locals,
    windowObject.cache?.list?.config?.params,
    windowObject.context,
    windowObject.__INITIAL_STATE__
  ];
  for (const key of keys) {
    if (windowObject[key] !== undefined) return unwrapValue(windowObject[key]);
    for (const store of stores) {
      if (typeof store?.get === "function") {
        const value = store.get(key);
        if (value !== undefined) return unwrapValue(value);
      }
      if (store?.[key] !== undefined) return unwrapValue(store[key]);
    }
  }
  return "";
}

function readCookie(documentObject, name) {
  const match = String(documentObject?.cookie || "").match(
    new RegExp(`(?:^|;\\s*)${name}=([^;]*)`)
  );
  return match ? decodeURIComponent(match[1]) : "";
}

export function readBaiduPageData(windowObject = window) {
  return {
    shareId: readValue(windowObject, ["shareid", "shareId", "primaryid"]),
    shareUk: readValue(windowObject, ["share_uk", "shareUk", "uk"]),
    bdstoken: readValue(windowObject, ["bdstoken"]),
    jsToken: readValue(windowObject, ["jsToken", "jstoken", "js_token"]),
    logid: readValue(windowObject, ["logid", "logId"]),
    baiduId: readCookie(windowObject.document, "BAIDUID"),
    sekey: readValue(windowObject, ["currentSekey", "sekey"])
  };
}

function readPasscodeFromUrl(value) {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:" || url.hostname !== "pan.baidu.com") return "";
    return url.searchParams.get("pwd") || "";
  } catch {
    return "";
  }
}

function readShareCodeFromUrl(value) {
  try {
    const url = new URL(String(value || ""));
    const directMatch = url.pathname.match(/^\/s\/1([^/?#]+)/);
    return directMatch?.[1] || url.searchParams.get("surl") || "";
  } catch {
    return "";
  }
}

function readStorageValue(storage, key) {
  if (typeof storage?.getItem === "function") return storage.getItem(key);
  if (typeof storage?.get === "function") return storage.get(key);
  return storage?.[key];
}

export function readBaiduPasscode(windowObject = window) {
  const pagePasscode = readValue(windowObject, ["sharePwd", "share_pwd", "pwd"]);
  const shareCode = readShareCodeFromUrl(windowObject.location?.href);
  const storedPasscode = shareCode ? readStorageValue(windowObject.localStorage, `${shareCode}_pwd`) : "";
  return readPasscodeFromUrl(windowObject.location?.href) ||
    String(pagePasscode || "") ||
    String(storedPasscode || "") ||
    readPasscodeFromUrl(windowObject.document?.referrer);
}

function selectedPageItems(windowObject, { useVisibleItems = false } = {}) {
  const documentObject = windowObject.document;
  const fileList = documentObject?.querySelector?.(".file-list");
  const selectedList = documentObject?.querySelector?.(".wp-s-core-pan")?.__vue__?.selectedList;
  const context = windowObject.require?.("system-core:context/context.js");
  const contextSelection = context?.instanceForSystem?.list?.getSelected?.();
  const contextList = context?.instanceForSystem?.list?.getList?.() ||
    context?.instanceForSystem?.list?.getCurrentList?.();
  if (!useVisibleItems && Array.isArray(contextSelection) && contextSelection.length > 0) return contextSelection;
  if (!useVisibleItems && Array.isArray(selectedList) && selectedList.length > 0) return selectedList;
  if (useVisibleItems && Array.isArray(contextList) && contextList.length > 0) return contextList;
  const allFileList = fileList?.__vue__?.allFileList;
  if (!Array.isArray(allFileList)) return [];
  return useVisibleItems ? allFileList : allFileList.filter((item) => item?.selected);
}

export function readBaiduSelectedItems(windowObject = window, options = {}) {
  return selectedPageItems(windowObject, options)
    .map((item) => ({
      fs_id: item?.fs_id ?? item?.fid ?? item?.id,
      server_filename: item?.server_filename ?? item?.name,
      isdir: item?.isdir ?? item?.is_dir ?? 0,
      size: item?.size ?? 0,
      path: item?.path || ""
    }))
    .filter((item) => item.fs_id && item.server_filename);
}

export function readBaiduVisibleDirectoryKey(windowObject = window) {
  const visibleItems = readBaiduSelectedItems(windowObject, { useVisibleItems: true });
  const identity = visibleItems
    .map((item) => `${item.fs_id}:${item.server_filename}`)
    .sort()
    .join("|");
  return `${windowObject.location?.href || ""}#${identity}`;
}

if (typeof window !== "undefined") {
  const nativeFetch = window.fetch.bind(window);
  const nativeDownloadDiagnostics = createBaiduNativeDownloadDiagnostics({ target: window });
  const client = createBaiduClient({
    fetchImpl: nativeFetch,
    pageData: () => readBaiduPageData(window),
    passcode: readBaiduPasscode(window),
    selectedItems: (options) => readBaiduSelectedItems(window, options),
    shareUrl: window.location.href
  });
  installProviderBridge({
    target: window,
    client,
    extraOperations: {
      transferShareFiles: (payload) => client.transferShareFiles(payload || {}),
      renameFile: (payload) => client.renameFile(payload || {}),
      getBaiduNativeDownloadDiagnostics: () => nativeDownloadDiagnostics.get(),
      resetBaiduNativeDownloadDiagnostics: () => {
        nativeDownloadDiagnostics.reset();
        return { reset: true };
      },
      getBaiduVisibleDirectoryKey: () => readBaiduVisibleDirectoryKey(window),
      searchPersonalFiles: (payload) => client.searchPersonalFiles(payload),
      resolvePersonalFile: (payload) => client.resolvePersonalFile(payload)
    }
  });
}
