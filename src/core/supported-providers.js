function parseUrl(value) {
  try {
    return new URL(String(value || ""));
  } catch {
    return null;
  }
}

export function isSupportedSharePageUrl(value) {
  const url = parseUrl(value);
  if (!url || url.protocol !== "https:") return false;
  if (url.hostname === "pan.quark.cn") return url.pathname.startsWith("/s/");
  if (url.hostname !== "pan.baidu.com") return false;
  return url.pathname.startsWith("/s/") ||
    (url.pathname === "/share/init" && Boolean(url.searchParams.get("surl")));
}

export function isSupportedDownloadUrl(value) {
  const url = parseUrl(value);
  if (!url || url.protocol !== "https:") return false;
  const { hostname } = url;
  return hostname === "quark.cn" || hostname.endsWith(".quark.cn") ||
    hostname === "d.pcs.baidu.com" || hostname === "pcs.baidu.com" ||
    hostname === "baidupcs.com" || hostname.endsWith(".baidupcs.com");
}

export function supportedShareOrigin(value) {
  const url = parseUrl(value);
  return isSupportedSharePageUrl(url?.toString()) ? url.origin : "";
}
