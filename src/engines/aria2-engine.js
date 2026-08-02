// Aria2 / Motrix Download Engine.
//
// Implements the DownloadEngine interface via Aria2 JSON-RPC over HTTP.
// Supports multiple named profiles, connection testing, and default profile.
//
// Behavior is aligned with LinkSwift's Aria2 integration:
//   - RPC URL: domain:port/path (default: http://localhost:6800/jsonrpc)
//   - Auth: token-based secret
//   - Method: aria2.addUri with dir/out/header options
//   - Test: aria2.getVersion

import {
  createAria2ClientFromProfile,
  buildAria2Url
} from "./aria2-rpc.js";
import { ENGINE_TYPES } from "../core/engine.js";
import { createDownloadError } from "../core/types.js";

const ENGINE_ID = "aria2";
const ENGINE_NAME = "Aria2 / Motrix";
const ENGINE_TYPE = ENGINE_TYPES.EXTERNAL_RPC;

export function createAria2Engine({
  profile,           // aria2 profile with domain/port/path/token/dir
  fetchImpl,        // injectable for testing
  pollIntervalMs    // polling interval for status updates (default 2000ms)
} = {}) {
  const POLL_INTERVAL_MS = Math.max(100, Number(pollIntervalMs) || 2000);
  if (!profile) throw new Error("Aria2 engine requires a profile");

  let client = null;
  let activeTasks = new Map(); // taskId → { gid, pollTimer, completed }

  function ensureClient() {
    if (client) return client;
    client = createAria2ClientFromProfile(profile, fetchImpl);
    return client;
  }

  function buildAria2Options(task) {
    const opts = {};
    // Output filename (preserve relative path structure)
    if (task.savePath) {
      // For aria2, 'out' sets the filename and 'dir' sets the base directory.
      // We use dir + relative path in out to preserve structure.
      const segments = task.savePath.split("/").filter(Boolean);
      if (segments.length > 1) {
        // Combine profile dir with subdirectory from savePath
        const baseDir = profile.dir || "";
        const subDir = segments.slice(0, -1).join("/");
        opts.dir = baseDir ? `${baseDir}/${subDir}` : subDir;
        opts.out = segments[segments.length - 1];
      } else {
        opts.out = segments[0] || task.item.name || "download";
        if (profile.dir) opts.dir = profile.dir;
      }
    } else if (task.item?.name) {
      opts.out = task.item.name;
      if (profile.dir) opts.dir = profile.dir;
    }
    // Custom headers (e.g. User-Agent for PC endpoint)
    if (task.signedUrl?.headers) {
      const headerList = [];
      for (const [key, value] of Object.entries(task.signedUrl.headers)) {
        headerList.push(`${key}: ${value}`);
      }
      if (headerList.length > 0) opts.header = headerList;
    }
    // Conservative multithread tuned for per-account bandwidth limits.
    // When the server caps total speed per account, more connections just
    // add overhead and make things slower. 4 connections is a good balance
    // between handling slow individual streams and not wasting overhead.
    opts["max-connection-per-server"] = "4";
    opts["min-split-size"] = "4M";
    opts.split = "4";
    opts["continue"] = "true";
    opts["max-tries"] = "10";
    opts["retry-wait"] = "3";
    return opts;
  }

  async function start(task, callbacks = {}) {
    const { onProgress, onComplete, onError } = callbacks;
    const signedUrl = task.signedUrl;

    if (!signedUrl?.url) {
      const err = createDownloadError("NO_SIGNED_URL", "没有可用的下载链接", {
        category: "user", retryable: false
      });
      onError?.(err);
      throw err;
    }

    const aria2 = ensureClient();
    const options = buildAria2Options(task);

    let gid;
    try {
      gid = await aria2.addUri([signedUrl.url], options);
    } catch (error) {
      const aria2Err = mapAria2Error(error);
      onError?.(aria2Err);
      throw aria2Err;
    }

    const state = {
      gid,
      pollTimer: null,
      completed: false,
      totalBytes: task.item.size || 0
    };
    activeTasks.set(task.taskId, state);

    // Start polling for progress
    poll(task, state, callbacks);

    return { gid };
  }

  function poll(task, state, callbacks) {
    const aria2 = ensureClient();
    const { onProgress, onComplete, onError } = callbacks;

    async function tick() {
      if (state.completed) return;
      try {
        const status = await aria2.tellStatus(state.gid, [
          "status", "totalLength", "completedLength", "downloadSpeed", "errorMessage", "errorCode"
        ]);

        const statusStr = status.status;
        const completed = Number(status.completedLength || 0);
        const total = Number(status.totalLength || state.totalBytes);
        const speed = Number(status.downloadSpeed || 0);

        state.totalBytes = total || state.totalBytes;

        if (["complete", "error", "removed"].includes(statusStr)) {
          state.completed = true;
          if (statusStr === "complete") {
            onProgress?.(completed, 0);
            onComplete?.({ gid: state.gid });
          } else if (statusStr === "error") {
            const msg = status.errorMessage || `Aria2 下载错误 (code: ${status.errorCode})`;
            const err = createDownloadError("ARIA2_DOWNLOAD_ERROR", msg, {
              category: "network", retryable: true
            });
            onError?.(err);
          } else if (statusStr === "removed") {
            // Cancelled externally
            const err = createDownloadError("ARIA2_REMOVED", "任务已被移除", {
              category: "user", retryable: false
            });
            onError?.(err);
          }
          activeTasks.delete(task.taskId);
          return;
        }

        // active / waiting / paused — report progress
        onProgress?.(completed, speed);

        // Schedule next poll
        state.pollTimer = setTimeout(tick, POLL_INTERVAL_MS);
      } catch (error) {
        if (state.completed) return;
        state.completed = true;
        const aria2Err = mapAria2Error(error);
        onError?.(aria2Err);
        activeTasks.delete(task.taskId);
      }
    }

    state.pollTimer = setTimeout(tick, POLL_INTERVAL_MS);
  }

  async function cancel(taskId) {
    const state = activeTasks.get(taskId);
    if (!state) return;
    if (state.pollTimer) clearTimeout(state.pollTimer);
    state.completed = true;

    const aria2 = ensureClient();
    try {
      await aria2.remove(state.gid);
    } catch {
      // best effort
    }
    activeTasks.delete(taskId);
  }

  async function pause(taskId) {
    const state = activeTasks.get(taskId);
    if (!state) return;
    const aria2 = ensureClient();
    try {
      await aria2.pause(state.gid);
    } catch {
      // best effort
    }
  }

  async function resume(taskId) {
    const state = activeTasks.get(taskId);
    if (!state) return;
    const aria2 = ensureClient();
    try {
      await aria2.unpause(state.gid);
    } catch {
      // best effort
    }
  }

  return {
    id: ENGINE_ID,
    name: ENGINE_NAME,
    type: ENGINE_TYPE,
    start,
    cancel,
    pause,
    resume
  };
}

function mapAria2Error(error) {
  if (error?.name === "DownloadError") return error;
  let code = "ARIA2_ERROR";
  let category = "network";
  let retryable = true;
  let message = error?.message || "Aria2 错误";

  if (error?.code === "ARIA2_CONNECTION_FAILED") {
    code = "ARIA2_NOT_REACHABLE";
    message = "无法连接到 Aria2，请确认服务已启动并配置正确";
    category = "user";
    retryable = false;
  } else if (error?.rpcCode) {
    code = `ARIA2_RPC_${error.rpcCode}`;
  }

  return createDownloadError(code, message, { category, retryable, cause: error });
}

// Connection test — static helper, works with any profile
export async function testAria2Connection(profile, { fetchImpl } = {}) {
  const start = Date.now();
  try {
    const client = createAria2ClientFromProfile(profile, fetchImpl);
    const result = await client.getVersion();
    return {
      ok: true,
      version: result.version,
      latency: Date.now() - start,
      enabledFeatures: result.enabledFeatures || []
    };
  } catch (error) {
    return {
      ok: false,
      error: error?.message || "连接失败",
      latency: Date.now() - start,
      code: error?.code || "UNKNOWN"
    };
  }
}

// Factory descriptor for the registry.
Object.defineProperty(createAria2Engine, "displayName", { value: ENGINE_NAME, writable: false });
createAria2Engine.id = ENGINE_ID;
createAria2Engine.type = ENGINE_TYPE;
createAria2Engine.create = function (config) {
  return createAria2Engine(config);
};
createAria2Engine.testConnection = testAria2Connection;
createAria2Engine.buildUrl = buildAria2Url;

export default createAria2Engine;

