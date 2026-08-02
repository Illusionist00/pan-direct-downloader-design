import assert from "node:assert/strict";
import test from "node:test";

import createBrowserNativeEngine from "../src/engines/browser-native-engine.js";
import {
  createCloudItem,
  createDownloadTask,
  createSignedUrl
} from "../src/core/types.js";

function makeTask({ url = "https://download.quark.cn/f1" } = {}) {
  const item = createCloudItem({
    providerId: "quark", id: "f1", name: "test.txt", size: 100, path: "dir/test.txt"
  });
  const task = createDownloadTask({
    item, engine: "browser-native", savePath: "dir/test.txt"
  });
  task.signedUrl = createSignedUrl({ url });
  return task;
}

test("engine has correct id, name, and type", () => {
  const engine = createBrowserNativeEngine();
  assert.equal(engine.id, "browser-native");
  assert.equal(engine.name, "浏览器原生下载");
  assert.equal(engine.type, "builtin");
});

test("start prepares download and triggers page download", async () => {
  let prepared = null;
  let triggered = null;
  const engine = createBrowserNativeEngine({
    sendMessage: async (msg) => {
      prepared = msg;
      return { ok: true, jobId: "job-1" };
    },
    triggerPageDownload: async ({ downloadUrl }) => {
      triggered = downloadUrl;
    }
  });
  const task = makeTask();
  await engine.start(task);
  assert.ok(prepared);
  assert.equal(prepared.type, "PREPARE_DOWNLOAD");
  assert.equal(prepared.file.downloadUrl, "https://download.quark.cn/f1");
  assert.equal(prepared.file.relativePath, "dir/test.txt");
  assert.equal(triggered, "https://download.quark.cn/f1");
});

test("start throws when no signed URL", async () => {
  const engine = createBrowserNativeEngine();
  const item = createCloudItem({ providerId: "quark", id: "f1", name: "a.txt" });
  const task = createDownloadTask({ item });
  // signedUrl is null
  try {
    await engine.start(task);
    assert.fail("should have thrown");
  } catch (err) {
    assert.equal(err.code, "NO_SIGNED_URL");
  }
});

test("start throws when prepare fails", async () => {
  const engine = createBrowserNativeEngine({
    sendMessage: async () => ({ ok: false, error: { message: "nope" } })
  });
  const task = makeTask();
  await assert.rejects(() => engine.start(task), /nope/);
});

test("cancel sends cancel prepared message", async () => {
  let cancelledJobId = null;
  const engine = createBrowserNativeEngine({
    sendMessage: async (msg) => {
      if (msg.type === "CANCEL_PREPARED_DOWNLOAD") {
        cancelledJobId = msg.jobId;
        return { ok: true };
      }
      return { ok: true, jobId: "job-1" };
    },
    triggerPageDownload: async () => {}
  });
  const task = makeTask();
  await engine.start(task);
  await engine.cancel(task.taskId);
  assert.equal(cancelledJobId, "job-1");
});

test("successful handoff reports submitted without reporting completion", async () => {
  const submitted = [];
  let progressCalled = false;
  let completeCalled = false;
  const engine = createBrowserNativeEngine({
    sendMessage: async () => ({ ok: true, jobId: "j" }),
    triggerPageDownload: async () => {}
  });
  const task = makeTask();
  const result = await engine.start(task, {
    onSubmitted: (metadata) => { submitted.push(metadata); },
    onProgress: () => { progressCalled = true; },
    onComplete: () => { completeCalled = true; }
  });
  assert.deepEqual(result, { status: "submitted", jobId: "j" });
  assert.deepEqual(submitted, [{ jobId: "j" }]);
  assert.equal(progressCalled, false);
  assert.equal(completeCalled, false);
});

test("routes a matching completion once and ignores unknown or duplicate jobs", async () => {
  const progress = [];
  let completed = 0;
  const engine = createBrowserNativeEngine({
    sendMessage: async () => ({ ok: true, jobId: "job-1" }),
    triggerPageDownload: async () => {}
  });
  const task = makeTask();
  await engine.start(task, {
    onProgress: (bytes, speed) => { progress.push([bytes, speed]); },
    onComplete: () => { completed += 1; }
  });

  assert.equal(engine.handleStatus({ jobId: "unknown", status: "complete" }), false);
  assert.equal(engine.handleStatus({
    jobId: "job-1",
    status: "complete",
    totalBytes: 100,
    downloadId: 42
  }), true);
  assert.deepEqual(progress, [[100, 0]]);
  assert.equal(completed, 1);
  assert.equal(engine.handleStatus({ jobId: "job-1", status: "complete" }), false);
});

test("maps browser terminal failures to stable download errors", async () => {
  const cases = [
    ["size-mismatch", "SIZE_MISMATCH"],
    ["not-started", "AUTOMATIC_DOWNLOADS_BLOCKED"],
    ["interrupted", "DOWNLOAD_INTERRUPTED"]
  ];

  for (const [status, code] of cases) {
    const errors = [];
    const engine = createBrowserNativeEngine({
      sendMessage: async () => ({ ok: true, jobId: `job-${status}` }),
      triggerPageDownload: async () => {}
    });
    await engine.start(makeTask(), {
      onError: (error) => { errors.push(error); }
    });

    assert.equal(engine.handleStatus({
      jobId: `job-${status}`,
      status,
      error: "SERVER_FAILED",
      expectedSize: 100,
      totalBytes: 50
    }), true);
    assert.equal(errors.length, 1);
    assert.equal(errors[0].code, code);
    assert.equal(engine.handleStatus({ jobId: `job-${status}`, status }), false);
  }
});

test("aborting a queued page trigger cancels the page token and prepared job", async () => {
  const messages = [];
  const cancelTokens = [];
  let markTriggerStarted;
  const triggerStarted = new Promise((resolve) => { markTriggerStarted = resolve; });
  let finishTrigger;
  const engine = createBrowserNativeEngine({
    sendMessage: async (message) => {
      messages.push(message);
      if (message.type === "PREPARE_DOWNLOAD") return { ok: true, jobId: "job-cancel" };
      return { ok: true };
    },
    triggerPageDownload: async () => {
      markTriggerStarted();
      await new Promise((resolve) => { finishTrigger = resolve; });
    },
    cancelPageDownload: async ({ cancelToken }) => {
      cancelTokens.push(cancelToken);
      finishTrigger();
      return { cancelled: true };
    }
  });
  const controller = new AbortController();
  const promise = engine.start(makeTask(), { signal: controller.signal });
  await triggerStarted;

  controller.abort();
  finishTrigger();

  await assert.rejects(promise, (error) => error.code === "CANCELLED");
  assert.deepEqual(cancelTokens, ["job-cancel"]);
  assert.deepEqual(messages.map((message) => message.type), [
    "PREPARE_DOWNLOAD",
    "CANCEL_PREPARED_DOWNLOAD"
  ]);
});

test("aborting while preparation is pending cancels before the page trigger", async () => {
  let finishPrepare;
  let triggerCalled = false;
  const messages = [];
  const controller = new AbortController();
  const engine = createBrowserNativeEngine({
    sendMessage: async (message) => {
      messages.push(message);
      if (message.type === "PREPARE_DOWNLOAD") {
        return new Promise((resolve) => { finishPrepare = resolve; });
      }
      return { ok: true };
    },
    triggerPageDownload: async () => { triggerCalled = true; },
    cancelPageDownload: async () => ({ cancelled: true })
  });
  const promise = engine.start(makeTask(), { signal: controller.signal });
  while (!finishPrepare) await Promise.resolve();

  controller.abort();
  finishPrepare({ ok: true, jobId: "job-preparing" });

  await assert.rejects(promise, (error) => error.code === "CANCELLED");
  assert.equal(triggerCalled, false);
  assert.deepEqual(messages.map((message) => message.type), [
    "PREPARE_DOWNLOAD",
    "CANCEL_PREPARED_DOWNLOAD"
  ]);
});

test("preserves submission when page cancellation loses the trigger race", async () => {
  const submitted = [];
  const controller = new AbortController();
  const engine = createBrowserNativeEngine({
    sendMessage: async () => ({ ok: true, jobId: "job-submitted" }),
    triggerPageDownload: async ({ cancelToken }) => {
      assert.equal(cancelToken, "job-submitted");
      controller.abort();
    },
    cancelPageDownload: async () => ({ cancelled: false })
  });

  const result = await engine.start(makeTask(), {
    signal: controller.signal,
    onSubmitted: (metadata) => { submitted.push(metadata); }
  });

  assert.deepEqual(result, { status: "submitted", jobId: "job-submitted" });
  assert.deepEqual(submitted, [{ jobId: "job-submitted" }]);
});

