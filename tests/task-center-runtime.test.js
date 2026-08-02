import assert from "node:assert/strict";
import test from "node:test";

import {
  createAria2TaskCenterProvider,
  createBrowserTaskCenterRuntime,
  createEnhancedTaskCenterRuntime,
  createTaskCenterRuntime,
  createTaskCenterReducerAdapter
} from "../src/content/task-center-runtime.js";

function makeTask(status, extra = {}) {
  return {
    taskId: "task-1",
    item: {
      id: "file-1",
      rawId: "fid-1",
      name: "movie.mp4",
      path: "folder/movie.mp4",
      size: 1024
    },
    savePath: "folder/movie.mp4",
    status,
    signedUrl: {
      url: "https://download.drive.quark.cn/movie.mp4?secret=private",
      headers: { Cookie: "private" }
    },
    ...extra
  };
}

test("Task Center reducer adapter maps Browser task states without signed data", () => {
  const events = [];
  const adapter = createTaskCenterReducerAdapter({
    dispatch(event) { events.push(event); }
  });

  for (const status of ["signing", "downloading", "submitted", "completed", "failed", "cancelled"]) {
    adapter.handle({
      type: "TASK_UPDATED",
      task: makeTask(status, status === "failed" ? {
        error: { code: "SIGN_FAILED", message: "sign failed", retryable: true }
      } : {})
    });
  }
  assert.equal(adapter.handle({ type: "SIGN_BATCH_STARTED" }), false);
  assert.equal(adapter.handle({ type: "BATCH_CANCELLED" }), true);

  assert.deepEqual(events, [
    { type: "RESOLVE_STARTED", file: {
      fid: "fid-1", name: "movie.mp4", relativePath: "folder/movie.mp4", size: 1024
    } },
    { type: "DOWNLOAD_QUEUED", file: {
      fid: "fid-1", name: "movie.mp4", relativePath: "folder/movie.mp4", size: 1024
    }, downloadId: "task-1" },
    { type: "DOWNLOAD_STATUS", fid: "fid-1", status: "complete" },
    { type: "FILE_FAILED", file: {
      fid: "fid-1", name: "movie.mp4", relativePath: "folder/movie.mp4", size: 1024
    }, error: { code: "SIGN_FAILED", message: "sign failed", retryable: true } },
    { type: "FILE_CANCELLED", file: {
      fid: "fid-1", name: "movie.mp4", relativePath: "folder/movie.mp4", size: 1024
    } },
    { type: "CANCELLED" }
  ]);
  assert.equal(JSON.stringify(events).includes("download.drive.quark.cn"), false);
  assert.equal(JSON.stringify(events).includes("private"), false);
});

test("Task Center reducer adapter forwards enhanced download progress", () => {
  const events = [];
  const adapter = createTaskCenterReducerAdapter({
    dispatch(event) { events.push(event); }
  });

  adapter.handle({
    type: "TASK_UPDATED",
    task: makeTask("downloading", { bytesDownloaded: 512, speed: 2048 })
  });

  assert.deepEqual(events, [
    {
      type: "DOWNLOAD_QUEUED",
      file: { fid: "fid-1", name: "movie.mp4", relativePath: "folder/movie.mp4", size: 1024 },
      downloadId: "task-1"
    },
    {
      type: "DOWNLOAD_PROGRESS",
      file: { fid: "fid-1", name: "movie.mp4", relativePath: "folder/movie.mp4", size: 1024 },
      bytesDownloaded: 512,
      speed: 2048,
      size: 1024
    }
  ]);
});

test("Task Center reducer adapter emits IDM submission only when configured", () => {
  const events = [];
  const adapter = createTaskCenterReducerAdapter({
    emitSubmitted: true,
    dispatch(event) { events.push(event); }
  });

  adapter.handle({ type: "TASK_UPDATED", task: makeTask("submitted") });

  assert.deepEqual(events, [{ type: "DOWNLOAD_STATUS", fid: "fid-1", status: "submitted" }]);
});

test("Browser Task Center runtime starts one selected batch and delegates status and cancellation", async () => {
  const events = [];
  let taskCenterEvent;
  let receivedStart;
  let cancelled = 0;
  let forwardedStatus;
  const controller = new AbortController();
  const runtime = createBrowserTaskCenterRuntime({
    provider: { id: "quark" },
    engine: {
      handleStatus(message) {
        forwardedStatus = message;
        return true;
      }
    },
    taskCenterFactory({ provider, engine }) {
      assert.equal(provider.id, "quark");
      assert.equal(typeof engine.handleStatus, "function");
      return {
        on(listener) {
          taskCenterEvent = listener;
          return () => {};
        },
        async signAndDownload(files, options) {
          receivedStart = { files, options };
          taskCenterEvent({ type: "TASK_UPDATED", task: makeTask("signing") });
          return { total: files.length };
        },
        cancelAll() { cancelled += 1; }
      };
    },
    dispatch(event) { events.push(event); }
  });
  const file = { ...makeTask("pending").item, fid: "fid-1", relativePath: "folder/movie.mp4" };

  const result = await runtime.start([file], { signal: controller.signal });

  assert.deepEqual(result, { total: 1 });
  assert.deepEqual(receivedStart.files, [file]);
  assert.equal(receivedStart.options.signal, controller.signal);
  assert.deepEqual(events.map((event) => event.type), [
    "DOWNLOAD_BATCH_STARTED", "RESOLVE_STARTED", "DOWNLOAD_BATCH_FINISHED"
  ]);
  const message = { type: "DOWNLOAD_STATUS", jobId: "job-1", status: "complete" };
  assert.equal(runtime.handleStatus(message), true);
  assert.equal(forwardedStatus, message);

  runtime.cancelAll();
  assert.equal(cancelled, 1);
});

test("generic Task Center runtime shares batch dispatch and cancellation", async () => {
  const events = [];
  let cancelled = 0;
  const runtime = createTaskCenterRuntime({
    provider: { id: "quark" },
    engine: { id: "aria2" },
    taskCenterFactory() {
      return {
        on() { return () => {}; },
        async signAndDownload() { return { total: 0 }; },
        cancelAll() { cancelled += 1; }
      };
    },
    dispatch(event) { events.push(event.type); }
  });

  await runtime.start([]);
  runtime.cancelAll();

  assert.deepEqual(events, ["DOWNLOAD_BATCH_STARTED", "DOWNLOAD_BATCH_FINISHED"]);
  assert.equal(cancelled, 1);
});

test("Enhanced Task Center runtime requires the enhanced engine and shares cancellation", async () => {
  const events = [];
  let cancelled = 0;
  const runtime = createEnhancedTaskCenterRuntime({
    provider: { id: "quark" },
    engine: { id: "enhanced" },
    taskCenterFactory() {
      return {
        on() { return () => {}; },
        async signAndDownload() { return { total: 1, completed: 1 }; },
        cancelAll() { cancelled += 1; }
      };
    },
    dispatch(event) { events.push(event.type); }
  });

  await runtime.start([makeTask("pending").item]);
  runtime.cancelAll();

  assert.deepEqual(events, ["DOWNLOAD_BATCH_STARTED", "DOWNLOAD_BATCH_FINISHED"]);
  assert.equal(cancelled, 1);
  assert.throws(
    () => createEnhancedTaskCenterRuntime({ provider: { id: "quark" }, engine: { id: "aria2" } }),
    /Enhanced engine/
  );
});

test("Aria2 Task Center provider keeps the desktop user agent out of UI events", async () => {
  const provider = createAria2TaskCenterProvider({
    provider: {
      id: "quark",
      cancel() {},
      async signUrl() {
        return new Map([["file-1", {
          url: "https://download.drive.quark.cn/file-1?secret=private",
          headers: { Referer: "https://pan.quark.cn/" },
          source: "web"
        }]]);
      }
    },
    defaultHeaders: { "User-Agent": "Quark Desktop" }
  });

  const result = await provider.signUrl([{ id: "file-1" }]);

  assert.deepEqual(result.get("file-1").headers, {
    Referer: "https://pan.quark.cn/",
    "User-Agent": "Quark Desktop"
  });
  assert.match(result.get("file-1").url, /secret=private/);
});
