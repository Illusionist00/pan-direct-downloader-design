import assert from "node:assert/strict";
import test from "node:test";

import createTaskCenter from "../src/core/task-center.js";
import { createCloudItem, createSignedUrl, createDownloadError } from "../src/core/types.js";

function makeItem(id, size = 100) {
  return createCloudItem({
    providerId: "test", id, name: `${id}.txt`, size, path: `${id}.txt`
  });
}

function makeFakeProvider({ signResult = "success", signDelayMs = 0 } = {}) {
  let signCallCount = 0;
  let cancelled = false;
  return {
    get signCallCount() { return signCallCount; },
    scan() {},
    cancel() { cancelled = true; },
    async signUrl(items, { signal } = {}) {
      signCallCount += 1;
      if (cancelled || signal?.aborted) {
        throw createDownloadError("CANCELLED", "cancelled", {
          category: "user", retryable: false
        });
      }
      if (signDelayMs > 0) {
        await new Promise((r) => setTimeout(r, signDelayMs));
      }
      const results = new Map();
      for (const item of items) {
        if (signResult === "error" || (signResult === "partial" && item.id === "bad")) {
          results.set(item.id, {
            error: createDownloadError("SIGN_ERR", "sign failed", {
              category: "network", retryable: true
            })
          });
        } else {
          results.set(item.id, createSignedUrl({
            url: `https://example.com/${item.id}.txt`,
            source: "web"
          }));
        }
      }
      return results;
    }
  };
}

function makeFakeEngine({ fail = false } = {}) {
  const started = [];
  const cancelled = [];
  return {
    get started() { return started; },
    get cancelled() { return cancelled; },
    async start(task, callbacks = {}) {
      started.push(task.taskId);
      if (fail) {
        callbacks.onError?.(createDownloadError("DOWNLOAD_ERR", "download failed"));
        throw createDownloadError("DOWNLOAD_ERR", "download failed");
      }
      callbacks.onProgress?.(task.item.size, 1000);
      callbacks.onComplete?.();
    },
    async cancel(taskId) {
      cancelled.push(taskId);
    }
  };
}

test("task center signs and downloads multiple files", async () => {
  const provider = makeFakeProvider();
  const engine = makeFakeEngine();
  const tc = createTaskCenter({ provider, engine });
  const items = [makeItem("a"), makeItem("b"), makeItem("c")];
  const result = await tc.signAndDownload(items);
  assert.equal(result.total, 3);
  assert.equal(result.signed, 3);
  assert.equal(result.completed, 3);
  assert.equal(result.failed, 0);
  assert.equal(engine.started.length, 3);
  const tasks = tc.getAllTasks();
  assert.equal(tasks.length, 3);
  assert.ok(tasks.every((t) => t.status === "completed"));
});

test("task center handles sign errors per-item", async () => {
  const provider = makeFakeProvider({ signResult: "partial" });
  const engine = makeFakeEngine();
  const tc = createTaskCenter({ provider, engine });
  const items = [makeItem("good"), makeItem("bad")];
  const result = await tc.signAndDownload(items);
  assert.equal(result.total, 2);
  assert.equal(result.signed, 1);
  assert.equal(result.completed, 1);
  assert.equal(result.failed, 1);
  assert.equal(engine.started.length, 1);
});

test("task center handles download errors", async () => {
  const provider = makeFakeProvider();
  const engine = makeFakeEngine({ fail: true });
  const tc = createTaskCenter({ provider, engine });
  const items = [makeItem("a")];
  const result = await tc.signAndDownload(items);
  assert.equal(result.total, 1);
  assert.equal(result.signed, 1);
  assert.equal(result.completed, 0);
  assert.equal(result.failed, 1);
  const tasks = tc.getAllTasks();
  assert.equal(tasks[0].status, "failed");
  assert.equal(tasks[0].error.code, "DOWNLOAD_ERR");
});

test("task center waits for engine submission and reports it without completion", async () => {
  const provider = makeFakeProvider();
  let startupFinished = false;
  const cancelled = [];
  const engine = {
    async start(task, callbacks = {}) {
      await new Promise((resolve) => setTimeout(resolve, 5));
      callbacks.onSubmitted?.({ jobId: `job-${task.item.id}` });
      startupFinished = true;
      return { status: "submitted", jobId: `job-${task.item.id}` };
    },
    async cancel(taskId) {
      cancelled.push(taskId);
    }
  };
  const tc = createTaskCenter({ provider, engine });

  const result = await tc.signAndDownload([makeItem("a")]);

  assert.equal(startupFinished, true);
  assert.equal(result.submitted, 1);
  assert.equal(result.completed, 0);
  assert.equal(result.downloading, 0);
  assert.equal(tc.getAllTasks()[0].status, "submitted");

  tc.cancelAll();
  assert.equal(tc.getAllTasks()[0].status, "submitted");
  assert.deepEqual(cancelled, []);
});

test("task center batch summary excludes tasks from earlier batches", async () => {
  const provider = makeFakeProvider();
  const engine = makeFakeEngine();
  const tc = createTaskCenter({ provider, engine });

  await tc.signAndDownload([makeItem("first")]);
  const result = await tc.signAndDownload([makeItem("second")]);

  assert.equal(result.total, 1);
  assert.equal(result.completed, 1);
  assert.equal(result.failed, 0);
});

test("task center emits events", async () => {
  const provider = makeFakeProvider();
  const engine = makeFakeEngine();
  const tc = createTaskCenter({ provider, engine });
  const events = [];
  tc.on((e) => events.push(e.type));
  const items = [makeItem("a")];
  await tc.signAndDownload(items);
  assert.ok(events.includes("TASK_ADDED"));
  assert.ok(events.includes("TASK_UPDATED"));
  assert.ok(events.includes("SIGN_BATCH_STARTED"));
  assert.ok(events.includes("SIGN_BATCH_COMPLETED"));
});

test("task center cancelAll calls provider cancel and marks tasks", async () => {
  const provider = makeFakeProvider({ signDelayMs: 100 });
  const engine = makeFakeEngine();
  const tc = createTaskCenter({ provider, engine });
  const items = [makeItem("a")];
  // Start and immediately cancel
  const promise = tc.signAndDownload(items);
  tc.cancelAll();
  const result = await promise;
  assert.equal(result.cancelled, true);
});

test("clearCompleted removes completed tasks", async () => {
  const provider = makeFakeProvider();
  const engine = makeFakeEngine();
  const tc = createTaskCenter({ provider, engine });
  const items = [makeItem("a"), makeItem("b")];
  await tc.signAndDownload(items);
  assert.equal(tc.getAllTasks().length, 2);
  tc.clearCompleted();
  assert.equal(tc.getAllTasks().length, 0);
});

test("reset clears everything", async () => {
  const provider = makeFakeProvider();
  const engine = makeFakeEngine();
  const tc = createTaskCenter({ provider, engine });
  const items = [makeItem("a")];
  await tc.signAndDownload(items);
  tc.reset();
  assert.equal(tc.getAllTasks().length, 0);
});

test("setEngine swaps the active engine", async () => {
  const provider = makeFakeProvider();
  const engine1 = makeFakeEngine();
  const engine2 = makeFakeEngine();
  const tc = createTaskCenter({ provider, engine: engine1 });
  tc.setEngine(engine2, "other");
  const items = [makeItem("a")];
  await tc.signAndDownload(items);
  assert.equal(engine1.started.length, 0);
  assert.equal(engine2.started.length, 1);
});

test("setSignConcurrency controls signing concurrency", async () => {
  const provider = makeFakeProvider();
  const engine = makeFakeEngine();
  const tc = createTaskCenter({ provider, engine });
  tc.setSignConcurrency(3);
  const items = [makeItem("a"), makeItem("b"), makeItem("c")];
  const result = await tc.signAndDownload(items);
  assert.equal(result.signed, 3);
});

test("size mismatch marks task as failed", async () => {
  const provider = makeFakeProvider();
  const engine = {
    async start(task, callbacks = {}) {
      callbacks.onProgress?.(50, 0);
      callbacks.onComplete?.();
    },
    async cancel() {}
  };
  const tc = createTaskCenter({ provider, engine });
  const items = [makeItem("a", 100)];
  await tc.signAndDownload(items);
  const tasks = tc.getAllTasks();
  assert.equal(tasks[0].status, "failed");
  assert.equal(tasks[0].error.code, "SIZE_MISMATCH");
});

test("getTask returns a single task by id", async () => {
  const provider = makeFakeProvider();
  const engine = makeFakeEngine();
  const tc = createTaskCenter({ provider, engine });
  const items = [makeItem("a")];
  await tc.signAndDownload(items);
  const all = tc.getAllTasks();
  const single = tc.getTask(all[0].taskId);
  assert.ok(single);
  assert.equal(single.item.id, "a");
});

test("getTask returns null for unknown id", () => {
  const tc = createTaskCenter({});
  assert.equal(tc.getTask("nonexistent"), null);
});


test("calls provider.finalizeTask after a task completes", async () => {
  const finalized = [];
  const provider = {
    id: "test",
    async signUrl() {
      return new Map([["t1", { url: "https://example.com/file", expiresAt: 0, headers: null, source: "web" }]]);
    },
    async finalizeTask(task) {
      finalized.push(task);
    }
  };
  const engine = {
    async start(task, callbacks) {
      callbacks.onProgress?.(task.item.size, 1000);
      callbacks.onComplete?.();
      return { ok: true };
    }
  };
  const taskCenter = createTaskCenter({ provider, engine });
  await taskCenter.signAndDownload([{ id: "t1", name: "a.bin", type: "file", size: 10, path: "a.bin" }]);

  assert.equal(finalized.length, 1);
  assert.equal(finalized[0].status, "completed");
  assert.equal(finalized[0].signedUrl.url, "https://example.com/file");
});
