import assert from "node:assert/strict";
import test from "node:test";

import * as workflow from "../src/content/download-workflow.js";
import {
  canProbePcLink,
  createInitialDownloadState,
  formatProbeError,
  getSelectedFiles,
  reduceDownloadState,
  runDownloadWorkflow
} from "../src/content/download-workflow.js";

function file(fid) {
  return {
    fid,
    name: `${fid}.txt`,
    size: 10,
    shareFidToken: `${fid}-token`,
    relativePath: `分享/${fid}.txt`
  };
}

test("scan-only workflow lists files without resolving or downloading", async () => {
  const operations = [];
  const events = [];
  const files = [file("a"), file("b")];

  const result = await workflow.scanShareWorkflow({
    bridge: async (operation) => {
      operations.push(operation);
      assert.equal(operation, "scanShare");
      return { files, directories: [], failures: [], warnings: [] };
    },
    onEvent: (event) => events.push(event)
  });

  const state = events.reduce(reduceDownloadState, createInitialDownloadState());
  assert.deepEqual(operations, ["scanShare"]);
  assert.deepEqual(result.files, files);
  assert.equal(state.phase, "ready");
  assert.equal(state.total, 2);
  assert.equal(state.items.a.status, "pending");
  assert.equal(state.items.a.selected, true);
  assert.equal(state.items.a.copyStatus, "idle");
});

test("scan-only workflow forwards directory-refresh options to the page bridge", async () => {
  let payload;

  await workflow.scanShareWorkflow({
    bridge: async (_operation, value) => {
      payload = value;
      return { files: [], directories: [], failures: [], warnings: [] };
    },
    scanOptions: { useVisibleItems: true }
  });

  assert.equal(payload.useVisibleItems, true);
});

test("selection events control the explicit download target list", () => {
  const files = [file("a"), file("b")];
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files });

  state = reduceDownloadState(state, {
    type: "SET_FILE_SELECTED",
    fid: "b",
    selected: false
  });
  assert.deepEqual(workflow.getSelectedFiles(state).map((item) => item.fid), ["a"]);

  state = reduceDownloadState(state, { type: "SET_ALL_SELECTED", selected: false });
  assert.deepEqual(workflow.getSelectedFiles(state), []);

  state = reduceDownloadState(state, { type: "SET_ALL_SELECTED", selected: true });
  assert.deepEqual(workflow.getSelectedFiles(state).map((item) => item.fid), ["a", "b"]);
});

test("a Baidu direct-link limit is deselected and excluded from retry selection", () => {
  const target = file("blocked");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, {
    type: "FILE_FAILED",
    file: target,
    error: {
      code: "BAIDU_FILE_SIZE_LIMIT",
      message: "Baidu did not issue a direct link",
      retryable: false
    }
  });

  assert.equal(state.items.blocked.selected, false);
  assert.deepEqual(getSelectedFiles(state), []);

  state = reduceDownloadState(state, {
    type: "SET_FILE_SELECTED",
    fid: "blocked",
    selected: true
  });
  state = reduceDownloadState(state, { type: "SET_ALL_SELECTED", selected: true });

  assert.equal(state.items.blocked.selected, false);
  assert.deepEqual(getSelectedFiles(state), []);
});

test("a known Baidu direct-link limit is not resolved again by the download workflow", async () => {
  const target = {
    ...file("blocked"),
    error: {
      code: "BAIDU_FILE_SIZE_LIMIT",
      message: "Baidu did not issue a direct link",
      retryable: false
    }
  };
  const events = [];
  let resolveCalls = 0;

  const result = await workflow.downloadFilesWorkflow({
    files: [target],
    bridge: async () => {
      resolveCalls += 1;
      throw new Error("a known signing limit must not be retried");
    },
    startDownload: async () => {
      throw new Error("a known signing limit must not create a download");
    },
    onEvent: (event) => events.push(event)
  });

  assert.equal(resolveCalls, 0);
  assert.deepEqual(result, { total: 0, queued: 0, failed: 0, cancelled: false });
  assert.deepEqual(events.map((event) => event.type), [
    "DOWNLOAD_BATCH_STARTED",
    "DOWNLOAD_BATCH_FINISHED"
  ]);
});

test("explicit download workflow processes only the supplied file snapshot", async () => {
  const files = [file("a"), file("b"), file("c")];
  const operations = [];
  const queued = [];
  const events = [];
  let active = 0;
  let maxActive = 0;

  const result = await workflow.downloadFilesWorkflow({
    files,
    concurrency: 2,
    bridge: async (operation, payload) => {
      operations.push(operation);
      assert.equal(operation, "resolveFile");
      active += 1;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      if (payload.fid === "b") throw new Error("signing failed");
      return { ...payload, downloadUrl: `https://dl.drive.quark.cn/${payload.fid}` };
    },
    onEvent: (event) => events.push(event),
    startDownload: async (resolved) => {
      queued.push(resolved.fid);
      return { ok: true, downloadId: queued.length };
    }
  });

  assert.equal(maxActive, 2);
  assert.equal(operations.includes("scanShare"), false);
  assert.deepEqual(queued.sort(), ["a", "c"]);
  assert.deepEqual(result, { total: 3, queued: 2, failed: 1, cancelled: false });
  assert.equal(events[0].type, "DOWNLOAD_BATCH_STARTED");
  assert.equal(events.at(-1).type, "DOWNLOAD_BATCH_FINISHED");
});

test("a subset batch can finish while unselected files remain pending", () => {
  const files = [file("a"), file("b")];
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files });
  state = reduceDownloadState(state, { type: "DOWNLOAD_BATCH_STARTED", files: [files[0]] });
  state = reduceDownloadState(state, { type: "RESOLVE_STARTED", file: files[0] });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_QUEUED",
    file: files[0],
    downloadId: 42
  });
  state = reduceDownloadState(state, { type: "DOWNLOAD_BATCH_FINISHED" });
  assert.equal(state.phase, "downloading");

  state = reduceDownloadState(state, {
    type: "DOWNLOAD_STATUS",
    fid: "a",
    status: "complete"
  });
  assert.equal(state.phase, "complete");
  assert.equal(state.items.b.status, "pending");
});

test("download progress events update the item for the enhanced engine", () => {
  const target = file("a");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, { type: "DOWNLOAD_BATCH_STARTED", files: [target] });
  state = reduceDownloadState(state, { type: "RESOLVE_STARTED", file: target });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_QUEUED",
    file: target,
    downloadId: "task-1"
  });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_PROGRESS",
    file: target,
    bytesDownloaded: 4,
    speed: 2048,
    size: 10
  });

  assert.equal(state.items.a.status, "downloading");
  assert.deepEqual(state.items.a.progress, {
    bytesDownloaded: 4,
    size: 10,
    speed: 2048
  });
});

test("retrying clears stale enhanced progress before the next attempt", () => {
  const target = file("a");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, { type: "DOWNLOAD_BATCH_STARTED", files: [target] });
  state = reduceDownloadState(state, { type: "RESOLVE_STARTED", file: target });
  state = reduceDownloadState(state, { type: "DOWNLOAD_QUEUED", file: target, downloadId: "t" });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_PROGRESS",
    file: target,
    bytesDownloaded: 6,
    speed: 1024,
    size: 10
  });
  state = reduceDownloadState(state, { type: "RETRY_STARTED", file: target });

  assert.equal(state.items.a.progress, null);
  assert.equal(state.items.a.status, "resolving");
});

test("copying one file resolves a fresh link before writing the clipboard", async () => {
  const target = file("a");
  const calls = [];
  const events = [];

  const result = await workflow.copyFileLink({
    file: target,
    bridge: async (operation, payload) => {
      calls.push(operation);
      assert.equal(operation, "resolveFile");
      assert.equal(payload, target);
      return { ...payload, downloadUrl: "https://dl.drive.quark.cn/a" };
    },
    writeText: async (value) => {
      calls.push("writeText");
      assert.equal(value, "https://dl.drive.quark.cn/a");
    },
    onEvent: (event) => {
      calls.push(event.type);
      events.push(event);
    }
  });

  assert.deepEqual(calls, [
    "COPY_STARTED",
    "resolveFile",
    "writeText",
    "COPY_SUCCEEDED"
  ]);
  assert.deepEqual(result, { ok: true });

  let state = reduceDownloadState(createInitialDownloadState(), {
    type: "SCAN_SUCCEEDED",
    files: [target]
  });
  state = events.reduce(reduceDownloadState, state);
  assert.equal(state.items.a.copyStatus, "copied");
  assert.equal(JSON.stringify(state).includes("https://"), false);

  state = reduceDownloadState(state, { type: "COPY_RESET", file: target });
  assert.equal(state.items.a.copyStatus, "idle");
});

test("copying a Baidu-limited file does not request another direct link", async () => {
  const target = {
    ...file("blocked"),
    error: {
      code: "BAIDU_FILE_SIZE_LIMIT",
      message: "Baidu did not issue a direct link",
      retryable: false
    }
  };
  const events = [];
  let resolveCalls = 0;
  let writeCalls = 0;

  const result = await workflow.copyFileLink({
    file: target,
    bridge: async () => {
      resolveCalls += 1;
      throw new Error("a known signing limit must not be retried");
    },
    writeText: async () => {
      writeCalls += 1;
    },
    onEvent: (event) => events.push(event)
  });

  assert.deepEqual(result, {
    ok: false,
    error: {
      code: "BAIDU_FILE_SIZE_LIMIT",
      message: "Baidu did not issue a direct link",
      retryable: false
    }
  });
  assert.equal(resolveCalls, 0);
  assert.equal(writeCalls, 0);
  assert.deepEqual(events.map((event) => event.type), ["COPY_FAILED"]);
});

test("clipboard failure changes only the file copy status", async () => {
  const target = file("a");
  const events = [];
  let state = reduceDownloadState(createInitialDownloadState(), {
    type: "SCAN_SUCCEEDED",
    files: [target]
  });

  const result = await workflow.copyFileLink({
    file: target,
    bridge: async (_operation, payload) => ({
      ...payload,
      downloadUrl: "https://dl.drive.quark.cn/a"
    }),
    writeText: async () => {
      throw new Error("clipboard denied");
    },
    onEvent: (event) => {
      events.push(event);
      state = reduceDownloadState(state, event);
    }
  });

  assert.equal(result.ok, false);
  assert.equal(state.items.a.copyStatus, "failed");
  assert.equal(state.items.a.status, "pending");
  assert.equal(state.queued, 0);
  assert.equal(state.completed, 0);
  assert.equal(state.failed, 0);
  assert.equal(state.items.a.copyError.message, "写入剪贴板失败：clipboard denied");
  assert.deepEqual(events.map((event) => event.type), ["COPY_STARTED", "COPY_FAILED"]);
  assert.equal(JSON.stringify(state).includes("https://"), false);
});

test("concurrent copy commands write links in invocation order", async () => {
  let releaseFirst;
  const firstReady = new Promise((resolve) => {
    releaseFirst = resolve;
  });
  const calls = [];
  const writes = [];

  const first = workflow.copyFileLink({
    file: file("a"),
    bridge: async (_operation, payload) => {
      calls.push(payload.fid);
      await firstReady;
      return { ...payload, downloadUrl: "https://dl.drive.quark.cn/a" };
    },
    writeText: async (value) => writes.push(value)
  });
  const second = workflow.copyFileLink({
    file: file("b"),
    bridge: async (_operation, payload) => {
      calls.push(payload.fid);
      return { ...payload, downloadUrl: "https://dl.drive.quark.cn/b" };
    },
    writeText: async (value) => writes.push(value)
  });

  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(calls, ["a"]);
  releaseFirst();
  await Promise.all([first, second]);
  assert.deepEqual(calls, ["a", "b"]);
  assert.deepEqual(writes, [
    "https://dl.drive.quark.cn/a",
    "https://dl.drive.quark.cn/b"
  ]);
});

test("resolves with bounded concurrency and isolates one file failure", async () => {
  const files = [file("a"), file("b"), file("c")];
  const started = [];
  const queued = [];
  let active = 0;
  let maxActive = 0;
  const result = await runDownloadWorkflow({
    concurrency: 2,
    bridge: async (operation, payload) => {
      if (operation === "scanShare") return { files, directories: [], failures: [], warnings: [] };
      active += 1;
      maxActive = Math.max(maxActive, active);
      started.push(payload.fid);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      if (payload.fid === "b") {
        throw { code: "QUARK_FILE_SIZE_LIMIT", message: "文件过大", retryable: false };
      }
      return {
        ...payload,
        downloadUrl: `https://dl.drive.quark.cn/${payload.fid}`
      };
    },
    onEvent: () => {},
    startDownload: async (resolved) => {
      queued.push(resolved.fid);
      return { ok: true, downloadId: queued.length };
    }
  });

  assert.equal(maxActive, 2);
  assert.deepEqual(started.sort(), ["a", "b", "c"]);
  assert.deepEqual(queued.sort(), ["a", "c"]);
  assert.deepEqual(result, { total: 3, queued: 2, failed: 1, cancelled: false });
});

test("cancels files that have not been handed to Chrome", async () => {
  const controller = new AbortController();
  const queued = [];
  const result = await runDownloadWorkflow({
    concurrency: 1,
    signal: controller.signal,
    bridge: async (operation, payload) => {
      if (operation === "scanShare") {
        return { files: [file("a"), file("b")], directories: [], failures: [], warnings: [] };
      }
      return { ...payload, downloadUrl: `https://dl.drive.quark.cn/${payload.fid}` };
    },
    onEvent: (event) => {
      if (event.type === "DOWNLOAD_QUEUED") controller.abort();
    },
    startDownload: async (resolved) => {
      queued.push(resolved.fid);
      return { ok: true, downloadId: 1 };
    }
  });

  assert.deepEqual(queued, ["a"]);
  assert.deepEqual(result, { total: 2, queued: 1, failed: 0, cancelled: true });
});

test("cancelling during link resolution restores the current file", async () => {
  const controller = new AbortController();
  const target = file("a");
  let state = reduceDownloadState(createInitialDownloadState(), {
    type: "SCAN_SUCCEEDED",
    files: [target]
  });
  let downloadStarted = false;

  const result = await workflow.downloadFilesWorkflow({
    files: [target],
    concurrency: 1,
    signal: controller.signal,
    bridge: async (_operation, payload) => {
      controller.abort();
      return { ...payload, downloadUrl: "https://dl.drive.quark.cn/a" };
    },
    onEvent: (event) => {
      state = reduceDownloadState(state, event);
    },
    startDownload: async () => {
      downloadStarted = true;
      return { ok: true, downloadId: 1 };
    }
  });

  assert.equal(downloadStarted, false);
  assert.deepEqual(result, { total: 1, queued: 0, failed: 0, cancelled: true });
  assert.equal(state.items.a.status, "pending");
  assert.equal(state.items.a.selected, true);
  assert.equal(state.phase, "cancelled");
});

test("cancellation does not hide a download already handed to Chrome", () => {
  const target = file("a");
  let state = reduceDownloadState(createInitialDownloadState(), {
    type: "SCAN_SUCCEEDED",
    files: [target]
  });
  state = reduceDownloadState(state, { type: "RESOLVE_STARTED", file: target });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_QUEUED",
    file: target,
    downloadId: 1
  });
  state = reduceDownloadState(state, { type: "CANCELLED" });
  state = reduceDownloadState(state, { type: "DOWNLOAD_BATCH_FINISHED" });

  assert.equal(state.cancelled, true);
  assert.equal(state.items.a.status, "downloading");
  assert.equal(state.phase, "downloading");
});

test("Task Center cancellation restores a task that has not reached browser submission", () => {
  const target = file("a");
  let state = reduceDownloadState(createInitialDownloadState(), {
    type: "SCAN_SUCCEEDED",
    files: [target]
  });
  state = reduceDownloadState(state, { type: "RESOLVE_STARTED", file: target });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_QUEUED",
    file: target,
    downloadId: "task-a"
  });
  state = reduceDownloadState(state, { type: "FILE_CANCELLED", file: target });
  state = reduceDownloadState(state, { type: "CANCELLED" });
  state = reduceDownloadState(state, { type: "DOWNLOAD_BATCH_FINISHED" });

  assert.equal(state.items.a.status, "pending");
  assert.equal(state.items.a.selected, true);
  assert.equal(state.phase, "cancelled");
});

test("scan cancellation wins over a late bridge result", async () => {
  const controller = new AbortController();
  const events = [];
  const operations = [];
  const startedAt = Date.now();
  const operation = workflow.scanShareWorkflow({
    signal: controller.signal,
    bridge: async (bridgeOperation) => {
      operations.push(bridgeOperation);
      if (bridgeOperation === "cancelScan") return { cancelled: true };
      await new Promise((resolve) => setTimeout(resolve, 100));
      return { files: [file("a")], directories: [], failures: [], warnings: [] };
    },
    onEvent: (event) => events.push(event)
  });

  controller.abort();
  await assert.rejects(operation, (error) => error?.name === "AbortError");
  assert.equal(Date.now() - startedAt < 80, true);
  assert.deepEqual(events.map((event) => event.type), ["SCAN_STARTED", "CANCELLED"]);
  assert.deepEqual(operations, ["scanShare", "cancelScan"]);
});

test("state remains downloading until native completion arrives", () => {
  const target = file("a");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_STARTED" });
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, { type: "RESOLVE_STARTED", file: target });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_QUEUED",
    file: target,
    downloadId: 42
  });
  state = reduceDownloadState(state, { type: "WORKFLOW_FINISHED" });

  assert.equal(state.phase, "downloading");
  assert.equal(state.completed, 0);

  state = reduceDownloadState(state, {
    type: "DOWNLOAD_STATUS",
    fid: "a",
    status: "complete"
  });
  assert.equal(state.phase, "complete");
  assert.equal(state.completed, 1);
});

test("state records native size mismatch as a failure", () => {
  const target = file("a");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_QUEUED",
    file: target,
    downloadId: 42
  });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_STATUS",
    fid: "a",
    status: "size-mismatch"
  });

  assert.equal(state.phase, "partial");
  assert.equal(state.failed, 1);
  assert.equal(state.items.a.status, "failed");
});

test("retry clears the old failure without double-counting the file", () => {
  const target = file("a");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, {
    type: "FILE_FAILED",
    file: target,
    error: { message: "temporary failure" }
  });
  assert.equal(state.failed, 1);

  state = reduceDownloadState(state, { type: "RETRY_STARTED", file: target });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_QUEUED",
    file: target,
    downloadId: 43
  });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_STATUS",
    fid: "a",
    status: "complete"
  });

  assert.equal(state.failed, 0);
  assert.equal(state.queued, 1);
  assert.equal(state.completed, 1);
  assert.equal(state.phase, "complete");
});

test("scan failure is visible instead of being reported as complete", () => {
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_STARTED" });
  state = reduceDownloadState(state, {
    type: "SCAN_FAILED",
    error: { message: "分享链接已失效", retryable: true }
  });

  assert.equal(state.phase, "partial");
  assert.equal(state.globalError.message, "分享链接已失效");
});

test("an early native completion is not overwritten by the queued receipt", () => {
  const target = file("a");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, { type: "RESOLVE_STARTED", file: target });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_STATUS",
    fid: "a",
    status: "complete"
  });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_QUEUED",
    file: target,
    downloadId: "prepared-a"
  });

  assert.equal(state.queued, 1);
  assert.equal(state.completed, 1);
  assert.equal(state.items.a.status, "complete");
  assert.equal(state.phase, "complete");
});

test("state explains when Chrome blocks a page download", () => {
  const target = file("a");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_QUEUED",
    file: target,
    downloadId: "prepared-a"
  });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_STATUS",
    fid: "a",
    status: "not-started",
    error: "AUTOMATIC_DOWNLOADS_BLOCKED"
  });

  assert.equal(state.items.a.status, "failed");
  assert.equal(
    state.items.a.error.message,
    "浏览器阻止了连续下载，请在地址栏允许多个文件下载后重试"
  );
});

test("external download status can provide its own failure message", () => {
  const target = file("a");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, { type: "RESOLVE_STARTED", file: target });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_QUEUED",
    file: target,
    downloadId: "gid-a"
  });

  state = reduceDownloadState(state, {
    type: "DOWNLOAD_STATUS",
    fid: "a",
    status: "interrupted",
    message: "Aria2 下载失败（连接已断开）"
  });

  assert.equal(state.items.a.error.message, "Aria2 下载失败（连接已断开）");
});

test("workflow completion does not overwrite an early terminal result", () => {
  const target = file("a");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_STATUS",
    fid: "a",
    status: "complete"
  });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_QUEUED",
    file: target,
    downloadId: "prepared-a"
  });
  state = reduceDownloadState(state, { type: "WORKFLOW_FINISHED" });

  assert.equal(state.phase, "complete");
  assert.equal(state.completed, 1);
});

test("PC probe records availability without marking the failed file downloaded", () => {
  const target = file("video");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, {
    type: "FILE_FAILED",
    file: target,
    error: {
      code: "QUARK_FILE_SIZE_LIMIT",
      message: "夸克限制当前文件大小，未创建下载任务",
      retryable: false
    }
  });

  assert.equal(canProbePcLink(state.items.video), true);
  state = reduceDownloadState(state, { type: "PROBE_STARTED", file: target });
  assert.equal(state.items.video.probe.status, "probing");
  assert.equal(canProbePcLink(state.items.video), false);

  state = reduceDownloadState(state, {
    type: "PROBE_SUCCEEDED",
    file: target,
    result: { available: true, fid: "video", host: "download.quark.cn" }
  });

  assert.equal(state.failed, 1);
  assert.equal(state.completed, 0);
  assert.equal(state.items.video.status, "failed");
  assert.deepEqual(state.items.video.probe, {
    status: "available",
    host: "download.quark.cn",
    message: "当前登录态可签发直链，尚未开始下载"
  });
  assert.equal(canProbePcLink(state.items.video), false);
});

test("PC probe failure preserves the original 23018 result", () => {
  const target = file("video");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, {
    type: "FILE_FAILED",
    file: target,
    error: { code: "QUARK_FILE_SIZE_LIMIT", message: "文件过大", retryable: false }
  });
  state = reduceDownloadState(state, { type: "PROBE_STARTED", file: target });
  state = reduceDownloadState(state, {
    type: "PROBE_FAILED",
    file: target,
    error: { code: "QUARK_FILE_SIZE_LIMIT", message: "登录态仍被限制" }
  });

  assert.equal(state.failed, 1);
  assert.equal(state.items.video.error.code, "QUARK_FILE_SIZE_LIMIT");
  assert.deepEqual(state.items.video.probe, {
    status: "failed",
    code: "QUARK_FILE_SIZE_LIMIT",
    message: "登录态仍被限制"
  });
  assert.equal(canProbePcLink(state.items.video), true);
});

test("formats a repeated 23018 probe result as a distinct diagnosis", () => {
  assert.deepEqual(
    formatProbeError({
      code: "QUARK_FILE_SIZE_LIMIT",
      message: "夸克限制当前文件大小，未创建下载任务"
    }),
    {
      code: "QUARK_FILE_SIZE_LIMIT",
      message: "登录态探测仍返回 23018，当前登录态无法签发直链"
    }
  );
});

test("IDM acknowledgement is terminal submitted state, not download completion", () => {
  const target = file("idm-file");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, { type: "RESOLVE_STARTED", file: target });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_STATUS",
    fid: target.fid,
    status: "submitted"
  });
  state = reduceDownloadState(state, {
    type: "DOWNLOAD_QUEUED",
    file: target,
    downloadId: "idm-1"
  });
  state = reduceDownloadState(state, { type: "DOWNLOAD_BATCH_FINISHED" });

  assert.equal(state.phase, "submitted");
  assert.equal(state.queued, 1);
  assert.equal(state.completed, 0);
  assert.equal(state.failed, 0);
  assert.equal(state.items[target.fid].status, "submitted");
  assert.equal(state.items[target.fid].selected, false);
  assert.deepEqual(getSelectedFiles(state), []);
});

test("IDM acknowledgement stays submitted when cancellation wins the workflow race", async () => {
  const controller = new AbortController();
  const target = file("idm-race");
  let state = reduceDownloadState(createInitialDownloadState(), {
    type: "SCAN_SUCCEEDED",
    files: [target]
  });
  let phaseAtCancellation;

  const result = await workflow.downloadFilesWorkflow({
    files: [target],
    concurrency: 1,
    signal: controller.signal,
    bridge: async (_operation, payload) => ({
      ...payload,
      downloadUrl: "https://download.quark.cn/idm-race.mp4"
    }),
    onEvent: (event) => {
      state = reduceDownloadState(state, event);
      if (event.type === "CANCELLED") phaseAtCancellation = state.phase;
    },
    startDownload: async (resolved) => {
      state = reduceDownloadState(state, {
        type: "DOWNLOAD_STATUS",
        fid: resolved.fid,
        status: "submitted"
      });
      controller.abort();
      return { ok: true, downloadId: "idm-race-1" };
    }
  });

  assert.deepEqual(result, { total: 1, queued: 1, failed: 0, cancelled: true });
  assert.equal(phaseAtCancellation, "submitted");
  assert.equal(state.items[target.fid].status, "submitted");
  assert.equal(state.phase, "submitted");

  state = reduceDownloadState(state, { type: "WORKFLOW_FINISHED" });
  assert.equal(state.phase, "submitted");
});

test("a Baidu direct-link limit can be resolved from the personal netdisk", () => {
  const target = file("blocked");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, {
    type: "FILE_FAILED",
    file: target,
    error: { code: "BAIDU_FILE_SIZE_LIMIT", message: "limit", retryable: false }
  });

  assert.equal(workflow.canResolvePersonalDisk(state.items.blocked), true);

  state = reduceDownloadState(state, {
    type: "PERSONAL_DISK_STARTED",
    file: state.items.blocked
  });
  assert.equal(state.items.blocked.personalDisk.status, "searching");
  assert.equal(workflow.canResolvePersonalDisk(state.items.blocked), false);

  state = reduceDownloadState(state, {
    type: "PERSONAL_DISK_RESOLVED",
    file: state.items.blocked,
    result: { fsid: "p1", downloadUrl: "https://d.pcs.baidu.com/p1" }
  });

  assert.equal(state.items.blocked.status, "pending");
  assert.equal(state.items.blocked.error, null);
  assert.equal(state.items.blocked.selected, true);
  assert.equal(state.items.blocked.metadata.personalDisk.downloadUrl, "https://d.pcs.baidu.com/p1");
  assert.equal(workflow.canResolvePersonalDisk(state.items.blocked), false);
  assert.deepEqual(workflow.getSelectedFiles(state).map((item) => item.fid), ["blocked"]);
});

test("personal-disk resolution failure keeps the direct-link limit", () => {
  const target = file("blocked");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, {
    type: "FILE_FAILED",
    file: target,
    error: { code: "BAIDU_FILE_SIZE_LIMIT", message: "limit", retryable: false }
  });

  state = reduceDownloadState(state, {
    type: "PERSONAL_DISK_FAILED",
    file: state.items.blocked,
    error: {
      code: "BAIDU_PERSONAL_FILE_NOT_FOUND",
      message: "not found",
      retryable: true
    }
  });

  assert.equal(state.items.blocked.status, "failed");
  assert.equal(state.items.blocked.error.code, "BAIDU_FILE_SIZE_LIMIT");
  assert.equal(state.items.blocked.personalDisk.status, "failed");
  assert.equal(workflow.canResolvePersonalDisk(state.items.blocked), true);
});
test("a copy-limited Baidu file can still be resolved from the personal netdisk", () => {
  const target = file("blocked-copy");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, {
    type: "COPY_FAILED",
    file: target,
    error: { code: "BAIDU_FILE_SIZE_LIMIT", message: "limit", retryable: false }
  });

  assert.equal(state.items["blocked-copy"].status, "pending");
  assert.equal(workflow.canResolvePersonalDisk(state.items["blocked-copy"]), true);
});
test("a missing Baidu share file is treated as a personal-disk fallback", () => {
  const target = file("unavailable");
  let state = createInitialDownloadState();
  state = reduceDownloadState(state, { type: "SCAN_SUCCEEDED", files: [target] });
  state = reduceDownloadState(state, {
    type: "FILE_FAILED",
    file: target,
    error: {
      code: "BAIDU_SHARE_FILE_UNAVAILABLE",
      message: "百度提示该分享文件不存在或已失效",
      retryable: true
    }
  });

  assert.equal(state.items.unavailable.selected, false);
  assert.equal(workflow.isBaiduDirectLinkLimit(state.items.unavailable), true);
  assert.equal(workflow.canResolvePersonalDisk(state.items.unavailable), true);
  assert.deepEqual(workflow.getSelectedFiles(state), []);
});