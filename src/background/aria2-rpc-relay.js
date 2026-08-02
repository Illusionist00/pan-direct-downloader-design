import { buildAria2Url } from "../engines/aria2-rpc.js";
import { isSupportedDownloadUrl, isSupportedSharePageUrl } from "../core/supported-providers.js";

const ALLOWED_METHODS = new Set([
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

export function isTrustedShareSender(sender) {
  return isSupportedSharePageUrl(sender?.tab?.url);
}

export const isTrustedQuarkSender = isTrustedShareSender;

function validateAddUri(params) {
  const offset = typeof params[0] === "string" && params[0].startsWith("token:") ? 1 : 0;
  const urls = params[offset];
  return Array.isArray(urls) && urls.length > 0 && urls.every(isSupportedDownloadUrl);
}

export function createAria2RpcRelay({ fetchImpl = fetch, getProfiles } = {}) {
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
    const profile = Array.isArray(profiles)
      ? profiles.find((entry) => entry?.id === message?.profileId)
      : null;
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

export default createAria2RpcRelay;
