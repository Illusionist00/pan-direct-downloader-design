import assert from "node:assert/strict";
import test from "node:test";

import { resolveFilesForExport } from "../src/content/export-workflow.js";

function file(fid) {
  return {
    fid,
    name: `${fid}.txt`,
    relativePath: `分享/${fid}.txt`,
    shareFidToken: `${fid}-token`,
    size: 10
  };
}

test("batch export resolves with bounded concurrency and preserves source order", async () => {
  const files = [file("a"), file("b"), file("c")];
  const delays = { a: 20, b: 1, c: 5 };
  const operations = [];
  const progress = [];
  let active = 0;
  let maxActive = 0;

  const result = await resolveFilesForExport({
    files,
    concurrency: 2,
    bridge: async (operation, payload) => {
      operations.push(operation);
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, delays[payload.fid]));
      active -= 1;
      return { ...payload, downloadUrl: `https://dl.drive.quark.cn/${payload.fid}` };
    },
    onProgress: (value) => progress.push(value)
  });

  assert.equal(maxActive, 2);
  assert.deepEqual(operations, ["resolveFile", "resolveFile", "resolveFile"]);
  assert.deepEqual(result.successes.map(({ file: target }) => target.fid), ["a", "b", "c"]);
  assert.deepEqual(result.failures, []);
  assert.equal(result.total, 3);
  assert.equal(result.cancelled, false);
  assert.deepEqual(progress.at(-1), { total: 3, completed: 3, succeeded: 3, failed: 0 });
});

test("batch export isolates signing failures and missing URLs", async () => {
  const files = [file("a"), file("b"), file("c")];
  const result = await resolveFilesForExport({
    files,
    bridge: async (_operation, payload) => {
      if (payload.fid === "b") {
        throw { code: "QUARK_FILE_SIZE_LIMIT", message: "夸克限制当前文件大小" };
      }
      if (payload.fid === "c") return { ...payload, downloadUrl: "" };
      return { ...payload, downloadUrl: "https://dl.drive.quark.cn/a" };
    }
  });

  assert.deepEqual(result.successes.map(({ file: target }) => target.fid), ["a"]);
  assert.deepEqual(
    result.failures.map(({ file: target, error }) => [target.fid, error.code]),
    [
      ["b", "QUARK_FILE_SIZE_LIMIT"],
      ["c", "MISSING_DOWNLOAD_URL"]
    ]
  );
  assert.equal(result.cancelled, false);
});

test("cancellation stops new resolutions and discards partial successes", async () => {
  const controller = new AbortController();
  const started = [];
  let release;
  const firstResolve = new Promise((resolve) => {
    release = resolve;
  });

  const operation = resolveFilesForExport({
    files: [file("a"), file("b"), file("c")],
    concurrency: 1,
    signal: controller.signal,
    bridge: async (_operation, payload) => {
      started.push(payload.fid);
      await firstResolve;
      return { ...payload, downloadUrl: `https://dl.drive.quark.cn/${payload.fid}` };
    }
  });

  controller.abort();
  release();
  const result = await operation;

  assert.deepEqual(started, ["a"]);
  assert.equal(result.cancelled, true);
  assert.deepEqual(result.successes, []);
  assert.deepEqual(result.failures, []);
});

test("an already-aborted export does not call the bridge", async () => {
  const controller = new AbortController();
  controller.abort();
  let called = false;

  const result = await resolveFilesForExport({
    files: [file("a")],
    signal: controller.signal,
    bridge: async () => {
      called = true;
    }
  });

  assert.equal(called, false);
  assert.deepEqual(result, {
    total: 1,
    successes: [],
    failures: [],
    cancelled: true
  });
});
