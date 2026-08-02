import { isTrustedShareSender } from "./aria2-rpc-relay.js";

function failure(code, error) {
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

export function createAria2PermissionHandler({ permissions } = {}) {
  if (!permissions?.contains || !permissions?.request) {
    throw new Error("Chrome permissions API is required");
  }

  async function handle(message, sender) {
    if (!isTrustedShareSender(sender)) {
      return failure("ARIA2_PERMISSION_FORBIDDEN", "仅允许从受支持的网盘分享页申请权限");
    }
    const origin = normalizeOriginPattern(message?.origins);
    if (!origin) {
      return failure("ARIA2_PERMISSION_INVALID_ORIGIN", "Aria2 RPC 来源格式无效");
    }
    const request = { origins: [origin] };
    try {
      const granted = message.type === "ARIA2_PERMISSION_CONTAINS"
        ? await permissions.contains(request)
        : message.type === "ARIA2_PERMISSION_REQUEST"
          ? await permissions.request(request)
          : false;
      if (!["ARIA2_PERMISSION_CONTAINS", "ARIA2_PERMISSION_REQUEST"].includes(message.type)) {
        return failure("ARIA2_PERMISSION_FORBIDDEN", "不允许的权限操作");
      }
      return { ok: true, granted: granted === true };
    } catch (error) {
      return failure(
        "ARIA2_PERMISSION_FAILED",
        error?.message || "Aria2 RPC 权限操作失败"
      );
    }
  }

  return { handle };
}

export default createAria2PermissionHandler;
