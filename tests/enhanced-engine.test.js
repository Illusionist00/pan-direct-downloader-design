import assert from "node:assert/strict";
import test from "node:test";

import { probeRange } from "../src/engines/enhanced/fetcher.js";
import { createEnhancedEngine } from "../src/engines/enhanced-engine.js";
import { createCloudItem, createDownloadTask, createSignedUrl } from "../src/core/types.js";

function makeResponse({ status = 206, contentRange = "bytes 0-0/1024" } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get(name) {
        return name.toLowerCase() === "content-range" ? contentRange : null;
      }
    }
  };
}

test("probeRange accepts an exact one-byte range response", async () => {
  let request;
  const result = await probeRange("https://download.drive.quark.cn/file", {
    size: 1024,
    headers: { Referer: "https://pan.quark.cn/" },
    fetchImpl: async (_url, options) => {
      request = options;
      return makeResponse();
    }
  });

  assert.deepEqual(request.headers, {
    Referer: "https://pan.quark.cn/",
    Range: "bytes=0-0"
  });
  assert.deepEqual(result, { total: 1024 });
});

test("probeRange rejects a full-content response", async () => {
  await assert.rejects(
    () => probeRange("https://download.drive.quark.cn/file", {
      size: 1024,
      fetchImpl: async () => makeResponse({ status: 200 })
    }),
    { code: "RANGE_UNSUPPORTED" }
  );
});

test("probeRange rejects a mismatched content range", async () => {
  await assert.rejects(
    () => probeRange("https://download.drive.quark.cn/file", {
      size: 1024,
      fetchImpl: async () => makeResponse({ contentRange: "bytes 1-1/1024" })
    }),
    { code: "RANGE_UNSUPPORTED" }
  );
});

test("enhanced engine rejects unsupported range before creating a writer", async () => {
  const task = createDownloadTask({
    item: createCloudItem({
      providerId: "quark",
      id: "file-1",
      name: "movie.mp4",
      size: 1024,
      path: "movie.mp4"
    }),
    engine: "enhanced",
    savePath: "movie.mp4"
  });
  task.signedUrl = createSignedUrl({ url: "https://download.drive.quark.cn/file-1" });
  let writerCalls = 0;
  const engine = createEnhancedEngine({
    fetchImpl: async () => makeResponse({ status: 200 }),
    createWriter: async () => {
      writerCalls += 1;
      throw new Error("writer must not be created");
    }
  });
  let callbackError;

  await assert.rejects(
    () => engine.start(task, { onError(error) { callbackError = error; } }),
    { code: "RANGE_UNSUPPORTED" }
  );
  assert.equal(writerCalls, 0);
  assert.equal(callbackError.code, "RANGE_UNSUPPORTED");
});

test("enhanced engine completes a zero-byte file without a range probe", async () => {
  const task = createDownloadTask({
    item: createCloudItem({
      providerId: "quark",
      id: "empty-file",
      name: "empty.txt",
      size: 0,
      path: "empty.txt"
    }),
    engine: "enhanced",
    savePath: "empty.txt"
  });
  task.signedUrl = createSignedUrl({ url: "https://download.drive.quark.cn/empty-file" });
  let fetchCalls = 0;
  const engine = createEnhancedEngine({
    fetchImpl: async () => {
      fetchCalls += 1;
      throw new Error("zero-byte download must not fetch");
    },
    createWriter: async () => ({
      async close() { return { size: 0 }; },
      async abort() {},
      async write() { throw new Error("zero-byte download must not write"); }
    })
  });

  const result = await engine.start(task);

  assert.equal(result.ok, true);
  assert.equal(fetchCalls, 0);
});

test("enhanced engine passes the task relative path to its writer", async () => {
  const task = createDownloadTask({
    item: createCloudItem({
      providerId: "quark",
      id: "nested-empty",
      name: "empty.txt",
      size: 0,
      path: "Series/Season 1/empty.txt"
    }),
    engine: "enhanced",
    savePath: "Series/Season 1/empty.txt"
  });
  task.signedUrl = createSignedUrl({ url: "https://download.drive.quark.cn/nested-empty" });
  let writerOptions;
  const engine = createEnhancedEngine({
    createWriter: async (options) => {
      writerOptions = options;
      return { async close() { return { size: 0 }; }, async abort() {}, async write() {} };
    }
  });

  await engine.start(task);

  assert.deepEqual(writerOptions, {
    fileName: "empty.txt",
    fileSize: 0,
    relativePath: "Series/Season 1/empty.txt"
  });
});
