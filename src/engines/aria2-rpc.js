// Aria2 JSON-RPC client (HTTP transport).
//
// Implements the subset of the Aria2 RPC interface we need:
//   - addUri          submit a download task
//   - tellStatus      check progress of a task
//   - remove          stop and remove a task
//   - getVersion      test connectivity
//
// Reference: https://aria2.github.io/manual/en/html/aria2c.html#rpc-interface
// Matches the LinkSwift approach (JSON-RPC 2.0, token auth, HTTP POST).

function createRpcRequest(method, params, token, id) {
  const payload = {
    jsonrpc: "2.0",
    id: id ?? `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    method,
    params: []
  };
  if (token) {
    payload.params.push(`token:${token}`);
  }
  if (Array.isArray(params)) {
    payload.params.push(...params);
  }
  return payload;
}

export function createAria2Client({
  url,         // full RPC URL like "http://localhost:6800/jsonrpc"
  token = "",
  fetchImpl     // injectable for testing
} = {}) {
  if (!url) throw new Error("Aria2 RPC URL is required");

  const httpFetch = fetchImpl || (typeof fetch !== "undefined" ? fetch : null);

  async function call(method, params = []) {
    if (!httpFetch) throw new Error("No fetch implementation available");
    const body = JSON.stringify(createRpcRequest(method, params, token));
    let response;
    try {
      response = await httpFetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body
      });
    } catch (cause) {
      const err = new Error(`无法连接到 Aria2 (${url})`);
      err.code = "ARIA2_CONNECTION_FAILED";
      err.category = "network";
      err.cause = cause;
      throw err;
    }

    let data;
    try {
      data = await response.json();
    } catch (cause) {
      const err = new Error("Aria2 返回了无效的 JSON");
      err.code = "ARIA2_INVALID_RESPONSE";
      err.category = "network";
      err.status = response.status;
      err.cause = cause;
      throw err;
    }

    if (data.error) {
      const err = new Error(data.error.message || `Aria2 RPC 错误: ${method}`);
      err.code = "ARIA2_RPC_ERROR";
      err.category = "network";
      err.rpcCode = data.error.code;
      throw err;
    }

    return data.result;
  }

  // Submit a download. Returns the GID of the new task.
  async function addUri(uris, options = {}) {
    const uriList = Array.isArray(uris) ? uris : [uris];
    const params = [uriList];
    if (Object.keys(options).length > 0) {
      // Aria2 expects options as a dict in the second param position
      // (after the token, which call() prepends)
      params.push(options);
    }
    return call("aria2.addUri", params);
  }

  // Get status of a task by GID.
  async function tellStatus(gid, keys = null) {
    const params = [gid];
    if (keys && Array.isArray(keys)) params.push(keys);
    return call("aria2.tellStatus", params);
  }

  // Remove (stop + delete) a task by GID.
  async function remove(gid) {
    try {
      await call("aria2.remove", [gid]);
    } catch (err) {
      // If already completed/removed, ignore
      if (err?.rpcCode === 1) return; // "No such download"
      throw err;
    }
  }

  // Test connectivity by calling getVersion.
  async function getVersion() {
    return call("aria2.getVersion", []);
  }

  // Pause a download.
  async function pause(gid) {
    return call("aria2.pause", [gid]);
  }

  // Resume a paused download.
  async function unpause(gid) {
    return call("aria2.unpause", [gid]);
  }

  return {
    addUri,
    tellStatus,
    remove,
    getVersion,
    pause,
    unpause,
    _call: call
  };
}

// Build RPC URL from individual components (same convention as LinkSwift).
export function buildAria2Url({ domain, port, path = "/jsonrpc" }) {
  const base = String(domain || "").replace(/\/+$/, "");
  const portStr = port ? `:${port}` : "";
  const pathStr = path ? (path.startsWith("/") ? path : `/${path}`) : "/jsonrpc";
  return `${base}${portStr}${pathStr}`;
}

// Profile shape (matches LinkSwift config structure for interoperability).
// {
//   id: "profile-id",
//   name: "家里的 Aria2",
//   domain: "http://localhost",
//   port: "6800",
//   path: "/jsonrpc",
//   token: "",
//   dir: "",
//   default: true
// }

export function createAria2ClientFromProfile(profile, fetchImpl) {
  const url = buildAria2Url(profile);
  return createAria2Client({ url, token: profile.token || "", fetchImpl });
}
