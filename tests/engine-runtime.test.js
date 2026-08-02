import assert from "node:assert/strict";
import test from "node:test";

import {
  createAria2DownloadStarter,
  createBrowserNativeDownloadStarter,
  createAria2PermissionProxy,
  createAria2RelayFetch,
  createChromeValueStorage,
  createEnhancedFetchRelay,
  createIdmEngine,
  createIdmDownloadStarter,
  ensureAria2HostPermission,
  QUARK_PC_USER_AGENT,
  shouldCancelAria2Tasks
} from "../src/content/engine-runtime.js";
import { createCloudItem, createDownloadTask, createSignedUrl } from "../src/core/types.js";

const profile = {
  id: "local",
  name: "Local Aria2",
  domain: "http://localhost",
  port: "6800",
  path: "/jsonrpc",
  token: "",
  dir: "D:/Downloads",
  default: true
};

const resolvedFile = {
  fid: "file-1",
  name: "movie.mp4",
  relativePath: "folder/movie.mp4",
  size: 1024,
  downloadUrl: "https://download.drive.quark.cn/movie.mp4?auth=1"
};

test("Browser Native starter converts a resolved file and forwards terminal status", async () => {
  let receivedConfig;
  let receivedTask;
  let receivedCallbacks;
  let forwardedStatus;
  const events = [];
  const starter = createBrowserNativeDownloadStarter({
    sendMessage: async () => ({ ok: true }),
    triggerPageDownload: async () => {},
    cancelPageDownload: async () => ({ cancelled: false }),
    engineFactory(config) {
      receivedConfig = config;
      return {
        async start(task, callbacks) {
          receivedTask = task;
          receivedCallbacks = callbacks;
          callbacks.onSubmitted({ jobId: "job-browser-1" });
          return { status: "submitted", jobId: "job-browser-1" };
        },
        handleStatus(message) {
          forwardedStatus = message;
          return true;
        },
        async cancel() {}
      };
    },
    onStatus(event) { events.push(event); }
  });

  const result = await starter.start(resolvedFile);

  assert.equal(typeof receivedConfig.sendMessage, "function");
  assert.equal(typeof receivedConfig.triggerPageDownload, "function");
  assert.equal(typeof receivedConfig.cancelPageDownload, "function");
  assert.equal(receivedTask.item.id, "file-1");
  assert.equal(receivedTask.item.rawId, "file-1");
  assert.equal(receivedTask.savePath, "folder/movie.mp4");
  assert.equal(receivedTask.signedUrl.url, resolvedFile.downloadUrl);
  assert.deepEqual(result, { ok: true, downloadId: "job-browser-1" });

  const message = { type: "DOWNLOAD_STATUS", jobId: "job-browser-1", status: "complete" };
  assert.equal(starter.handleStatus(message), true);
  assert.equal(forwardedStatus, message);

  receivedCallbacks.onProgress(1024, 0);
  receivedCallbacks.onComplete();
  assert.deepEqual(events, [{ fid: "file-1", status: "complete" }]);
});

test("Browser Native starter maps submitted terminal errors to reducer statuses", async () => {
  const callbacks = [];
  const events = [];
  const starter = createBrowserNativeDownloadStarter({
    sendMessage: async () => ({ ok: true }),
    triggerPageDownload: async () => {},
    engineFactory() {
      return {
        async start(_task, received) {
          callbacks.push(received);
          received.onSubmitted({ jobId: `job-${callbacks.length}` });
          return { status: "submitted", jobId: `job-${callbacks.length}` };
        },
        handleStatus() { return false; },
        async cancel() {}
      };
    },
    onStatus(event) { events.push(event); }
  });

  for (const code of ["SIZE_MISMATCH", "AUTOMATIC_DOWNLOADS_BLOCKED", "DOWNLOAD_INTERRUPTED"]) {
    await starter.start(resolvedFile);
    const error = new Error(code);
    error.code = code;
    callbacks.at(-1).onError(error);
  }

  assert.deepEqual(events.map(({ status, error }) => [status, error]), [
    ["size-mismatch", "SIZE_MISMATCH"],
    ["not-started", "AUTOMATIC_DOWNLOADS_BLOCKED"],
    ["interrupted", "DOWNLOAD_INTERRUPTED"]
  ]);
});

test("Browser Native starter does not duplicate an error thrown before submission", async () => {
  const events = [];
  const failure = Object.assign(new Error("prepare failed"), { code: "PREPARE_FAILED" });
  const starter = createBrowserNativeDownloadStarter({
    sendMessage: async () => ({ ok: true }),
    triggerPageDownload: async () => {},
    engineFactory() {
      return {
        async start(_task, callbacks) {
          callbacks.onError(failure);
          throw failure;
        },
        handleStatus() { return false; },
        async cancel() {}
      };
    },
    onStatus(event) { events.push(event); }
  });

  await assert.rejects(() => starter.start(resolvedFile), failure);
  assert.deepEqual(events, []);
});

test("Browser Native starter cancels each retained task once", async () => {
  const cancelled = [];
  const starter = createBrowserNativeDownloadStarter({
    sendMessage: async () => ({ ok: true }),
    triggerPageDownload: async () => {},
    engineFactory() {
      let index = 0;
      return {
        async start(_task, callbacks) {
          index += 1;
          callbacks.onSubmitted({ jobId: `job-${index}` });
          return { status: "submitted", jobId: `job-${index}` };
        },
        handleStatus() { return false; },
        async cancel(taskId) { cancelled.push(taskId); }
      };
    }
  });

  await starter.start({ ...resolvedFile, fid: "file-a" });
  await starter.start({ ...resolvedFile, fid: "file-b" });
  await starter.cancelAll();
  await starter.cancelAll();

  assert.equal(cancelled.length, 2);
  assert.equal(new Set(cancelled).size, 2);
});

test("export cancellation never cancels unrelated active Aria2 tasks", () => {
  assert.equal(shouldCancelAria2Tasks({
    exportRunning: true,
    selectedEngine: "aria2",
    hasDownloadingItem: true
  }), false);
  assert.equal(shouldCancelAria2Tasks({
    exportRunning: false,
    selectedEngine: "aria2",
    hasDownloadingItem: true
  }), true);
  assert.equal(shouldCancelAria2Tasks({
    exportRunning: false,
    selectedEngine: "browser-native",
    hasDownloadingItem: true
  }), false);
  assert.equal(shouldCancelAria2Tasks({
    exportRunning: false,
    selectedEngine: "aria2",
    hasDownloadingItem: false
  }), false);
});

test("Chrome value storage maps key/value calls to storage.local shape", async () => {
  const values = {};
  const storage = createChromeValueStorage({
    async get(key) {
      return { [key]: values[key] };
    },
    async set(entries) {
      Object.assign(values, entries);
    }
  });

  await storage.set("engine", "aria2");

  assert.equal(await storage.get("engine"), "aria2");
});

test("Aria2 relay fetch uses the selected profile and exposes JSON response", async () => {
  const messages = [];
  const relayFetch = createAria2RelayFetch({
    profileId: "local",
    sendMessage: async (message) => {
      messages.push(message);
      return { ok: true, status: 200, data: { result: "gid-1" } };
    }
  });

  const response = await relayFetch("http://localhost:6800/jsonrpc", {
    method: "POST",
    body: "{\"method\":\"aria2.getVersion\"}"
  });

  assert.equal(messages[0].type, "ARIA2_RPC_REQUEST");
  assert.equal(messages[0].profileId, "local");
  assert.equal(messages[0].url, "http://localhost:6800/jsonrpc");
  assert.deepEqual(await response.json(), { result: "gid-1" });
});

test("Aria2 relay fetch throws a coded error returned by the service worker", async () => {
  const relayFetch = createAria2RelayFetch({
    profileId: "local",
    sendMessage: async () => ({
      ok: false,
      code: "ARIA2_CONNECTION_FAILED",
      error: "connection refused"
    })
  });

  await assert.rejects(
    () => relayFetch("http://localhost:6800/jsonrpc", { body: "{}" }),
    (error) => error.code === "ARIA2_CONNECTION_FAILED" && /refused/.test(error.message)
  );
});

test("Enhanced fetch relay forwards range requests through the service worker", async () => {
  let sent = null;
  const relayFetch = createEnhancedFetchRelay(async (message) => {
    sent = message;
    return {
      ok: true,
      result: { ok: true, status: 206, contentRange: "bytes 0-0/1024", body: "AQ==" }
    };
  });

  const response = await relayFetch("https://d.pcs.baidu.com/file/movie?sign=abc", {
    headers: { Range: "bytes=0-0" }
  });

  assert.equal(sent.type, "ENHANCED_FETCH");
  assert.equal(sent.url, "https://d.pcs.baidu.com/file/movie?sign=abc");
  assert.deepEqual(sent.headers, { Range: "bytes=0-0" });
  assert.equal(response.status, 206);
  assert.equal(response.ok, true);
  assert.equal(response.headers.get("content-range"), "bytes 0-0/1024");
  assert.equal(new Uint8Array(await response.arrayBuffer())[0], 1);
});

test("Enhanced fetch relay surfaces service-worker failures", async () => {
  const relayFetch = createEnhancedFetchRelay(async () => ({
    ok: false,
    error: { code: "ENHANCED_FETCH_FAILED", message: "增强下载请求失败" }
  }));

  await assert.rejects(
    () => relayFetch("https://d.pcs.baidu.com/file/movie"),
    (error) => error?.code === "ENHANCED_FETCH_FAILED"
  );
});
test("Enhanced fetch relay aborts when the caller signal aborts", async () => {
  const controller = new AbortController();
  const relayFetch = createEnhancedFetchRelay(() => new Promise(() => {}));
  const pending = relayFetch("https://d.pcs.baidu.com/file/movie", {
    signal: controller.signal
  });
  controller.abort();
  await assert.rejects(
    () => pending,
    (error) => error?.name === "AbortError" && error?.code === "ENHANCED_FETCH_TIMEOUT"
  );
});

test("Enhanced fetch relay times out when the service worker never responds", async () => {
  const relayFetch = createEnhancedFetchRelay(() => new Promise(() => {}));
  await assert.rejects(
    () => relayFetch("https://d.pcs.baidu.com/file/movie", { timeoutMs: 60 }),
    (error) => error?.name === "AbortError" && error?.code === "ENHANCED_FETCH_TIMEOUT"
  );
});

test("Enhanced fetch relay honors a caller abort that fires before the request", async () => {
  const controller = new AbortController();
  controller.abort();
  const relayFetch = createEnhancedFetchRelay(() => new Promise(() => {}));
  await assert.rejects(
    () => relayFetch("https://d.pcs.baidu.com/file/movie", {
      signal: controller.signal,
      timeoutMs: 2000
    }),
    (error) => error?.name === "AbortError" && error?.code === "ENHANCED_FETCH_TIMEOUT"
  );
});

test("download starter maps a resolved Quark file and reports terminal status", async () => {
  let receivedConfig = null;
  let receivedTask = null;
  let receivedCallbacks = null;
  const statusEvents = [];
  const starter = createAria2DownloadStarter({
    profileStore: { async getDefault() { return profile; } },
    sendMessage: async () => ({ ok: true, status: 200, data: {} }),
    engineFactory(config) {
      receivedConfig = config;
      return {
        async start(task, callbacks) {
          receivedTask = task;
          receivedCallbacks = callbacks;
          return { gid: "gid-1" };
        },
        async cancel() {}
      };
    },
    onStatus(event) {
      statusEvents.push(event);
    }
  });

  const result = await starter.start(resolvedFile);

  assert.equal(receivedConfig.profile.id, "local");
  assert.equal(receivedTask.item.id, "file-1");
  assert.equal(receivedTask.savePath, "folder/movie.mp4");
  assert.equal(receivedTask.engineProfile, "local");
  assert.match(receivedTask.signedUrl.headers["User-Agent"], /QuarkCloudDrive/);
  assert.deepEqual(result, { ok: true, downloadId: "gid-1" });

  receivedCallbacks.onProgress(1024, 0);
  receivedCallbacks.onComplete();
  assert.deepEqual(statusEvents, [
    { fid: "file-1", status: "complete" }
  ]);

  await starter.start(resolvedFile);
  receivedCallbacks.onError({ message: "failed" });
  assert.deepEqual(statusEvents[1], {
    fid: "file-1",
    status: "interrupted",
    error: "failed"
  });
});

test("download starter reports a size mismatch instead of completion", async () => {
  let callbacks = null;
  const events = [];
  const starter = createAria2DownloadStarter({
    profileStore: { async getDefault() { return profile; } },
    sendMessage: async () => ({ ok: true, status: 200, data: {} }),
    engineFactory() {
      return {
        async start(task, received) {
          callbacks = received;
          return { gid: "gid-1" };
        },
        async cancel() {}
      };
    },
    onStatus(event) { events.push(event); }
  });
  await starter.start(resolvedFile);

  callbacks.onProgress(512, 0);
  callbacks.onComplete();

  assert.deepEqual(events, [{
    fid: "file-1",
    status: "size-mismatch",
    error: "ARIA2_SIZE_MISMATCH"
  }]);
});

test("download starter rejects when no default profile exists", async () => {
  const starter = createAria2DownloadStarter({
    profileStore: { async getDefault() { return null; } },
    sendMessage: async () => assert.fail("RPC must not run")
  });

  await assert.rejects(() => starter.start(resolvedFile), /配置/);
});

test("download starter cancels the submitted task when aborted", async () => {
  const cancelled = [];
  const starter = createAria2DownloadStarter({
    profileStore: { async getDefault() { return profile; } },
    sendMessage: async () => ({ ok: true, status: 200, data: {} }),
    engineFactory() {
      return {
        async start() { return { gid: "gid-1" }; },
        async cancel(taskId) { cancelled.push(taskId); }
      };
    }
  });
  const controller = new AbortController();

  await starter.start(resolvedFile, { signal: controller.signal });
  controller.abort();
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.equal(cancelled.length, 1);
  assert.equal(typeof cancelled[0], "string");
});

test("cancelAll removes active Aria2 tasks and reports cancellation", async () => {
  const cancelled = [];
  const events = [];
  const starter = createAria2DownloadStarter({
    profileStore: { async getDefault() { return profile; } },
    sendMessage: async () => ({ ok: true, status: 200, data: {} }),
    engineFactory() {
      return {
        async start() { return { gid: "gid-1" }; },
        async cancel(taskId) { cancelled.push(taskId); }
      };
    },
    onStatus(event) { events.push(event); }
  });
  await starter.start(resolvedFile);

  await starter.cancelAll();

  assert.equal(cancelled.length, 1);
  assert.deepEqual(events, [{
    fid: "file-1",
    status: "interrupted",
    error: "ARIA2_CANCELLED"
  }]);
});

test("host permission requests only the configured RPC origin", async () => {
  const requests = [];
  const granted = await ensureAria2HostPermission(profile, {
    async contains() { return false; },
    async request(value) {
      requests.push(value);
      return true;
    }
  });

  assert.equal(granted, true);
  assert.deepEqual(requests, [{ origins: ["http://localhost:6800/*"] }]);
});

test("host permission does not prompt when the origin is already granted", async () => {
  let requested = false;
  const granted = await ensureAria2HostPermission(profile, {
    async contains() { return true; },
    async request() {
      requested = true;
      return false;
    }
  });

  assert.equal(granted, true);
  assert.equal(requested, false);
});

test("permission proxy delegates contains and request to the service worker", async () => {
  const messages = [];
  const proxy = createAria2PermissionProxy(async (message) => {
    messages.push(message);
    return { ok: true, granted: message.type === "ARIA2_PERMISSION_REQUEST" };
  });
  const request = { origins: ["http://localhost:6800/*"] };

  assert.equal(await proxy.contains(request), false);
  assert.equal(await proxy.request(request), true);
  assert.deepEqual(messages, [
    { type: "ARIA2_PERMISSION_CONTAINS", origins: request.origins },
    { type: "ARIA2_PERMISSION_REQUEST", origins: request.origins }
  ]);
});

test("IDM starter sends one Quark task with only the approved local headers", async () => {
  const messages = [];
  const events = [];
  const starter = createIdmDownloadStarter({
    storage: { async get(key) { return key === "idmClientId" ? "18423" : undefined; } },
    getCookie: () => "session=private",
    sendMessage: async (message) => {
      messages.push(message);
      return { ok: true, requestId: "7" };
    },
    onStatus(event) {
      events.push(event);
    }
  });

  const result = await starter.start(resolvedFile);

  assert.deepEqual(result, {
    ok: true,
    downloadId: "idm-7",
    status: "submitted"
  });
  assert.deepEqual(messages, [{
    type: "IDM_PUSH_REQUEST",
    clientId: "18423",
    file: {
      downloadUrl: resolvedFile.downloadUrl,
      name: resolvedFile.name,
      size: resolvedFile.size
    },
    headers: {
      "User-Agent": QUARK_PC_USER_AGENT,
      Referer: "https://pan.quark.cn/",
      Cookie: "session=private"
    }
  }]);
  assert.deepEqual(events, [{ fid: "file-1", status: "submitted" }]);
});

test("IDM starter omits an empty page-readable Cookie", async () => {
  let received;
  const starter = createIdmDownloadStarter({
    storage: { async get() { return "18423"; } },
    getCookie: () => "",
    sendMessage: async (message) => {
      received = message;
      return { ok: true, requestId: "1" };
    }
  });

  await starter.start(resolvedFile);

  assert.equal(Object.hasOwn(received.headers, "Cookie"), false);
});

test("IDM starter requires configuration before resolving a local request", async () => {
  const starter = createIdmDownloadStarter({
    storage: { async get() { return undefined; } },
    sendMessage: async () => assert.fail("IDM request must not run")
  });

  await assert.rejects(
    () => starter.start(resolvedFile),
    (error) => error.code === "IDM_CONFIG_REQUIRED" && error.retryable === false
  );
});

test("IDM starter maps a relay failure without exposing request data", async () => {
  const starter = createIdmDownloadStarter({
    storage: { async get() { return "18423"; } },
    sendMessage: async () => ({
      ok: false,
      code: "IDM_CONNECTION_FAILED",
      error: "无法连接本机 IDM 服务"
    })
  });

  await assert.rejects(
    () => starter.start(resolvedFile),
    (error) =>
      error.code === "IDM_CONNECTION_FAILED" &&
      error.message === "无法连接本机 IDM 服务" &&
      error.retryable === true
  );
});

test("IDM Task Center engine submits one task and never reports verified completion", async () => {
  const messages = [];
  const events = [];
  const engine = createIdmEngine({
    storage: { async get() { return "18423"; } },
    sendMessage: async (message) => {
      messages.push(message);
      return { ok: true, requestId: "9" };
    },
    getCookie: () => "session=private"
  });
  const item = createCloudItem({
    providerId: "quark", id: "file-1", rawId: "file-1", name: "movie.mp4", size: 1024,
    path: "folder/movie.mp4"
  });
  const task = createDownloadTask({ item, engine: "idm", savePath: "folder/movie.mp4" });
  task.signedUrl = createSignedUrl({
    url: "https://download.drive.quark.cn/movie.mp4?secret=private",
    source: "web"
  });

  const result = await engine.start(task, {
    onSubmitted: () => events.push("submitted"),
    onComplete: () => events.push("complete")
  });

  assert.deepEqual(result, { status: "submitted", downloadId: "idm-9" });
  assert.deepEqual(events, ["submitted"]);
  assert.equal(messages[0].type, "IDM_PUSH_REQUEST");
  assert.equal(messages[0].headers.Cookie, "session=private");
  assert.match(messages[0].headers["User-Agent"], /QuarkCloudDrive/);
});
