import assert from "node:assert/strict";
import test from "node:test";

import { createDownloadController } from "../src/background/service-worker.js";

function createChromeMocks({ totalBytes = 151491 } = {}) {
  const messages = [];
  let changeListener;
  let determiningListener;
  const downloads = {
    onChanged: {
      addListener(listener) {
        changeListener = listener;
      }
    },
    onDeterminingFilename: {
      addListener(listener) {
        determiningListener = listener;
      }
    },
    async search() {
      return [{ id: 42, totalBytes, filename: "C:\\Downloads\\海报.jpg" }];
    }
  };
  const tabs = {
    async sendMessage(tabId, message) {
      messages.push({ tabId, message });
    }
  };
  return {
    change: (delta) => changeListener(delta),
    determine: (item, suggest) => determiningListener(item, suggest),
    downloads,
    messages,
    tabs
  };
}

test("prepares a page-origin download and suggests the sanitized relative path", () => {
  const mocks = createChromeMocks();
  const controller = createDownloadController(mocks);
  controller.install();
  const file = {
    fid: "poster",
    name: "海报.jpg",
    relativePath: "我不是药神/CON/海报?.jpg",
    size: 151491,
    downloadUrl: "https://dl-guest-zb-u.drive.quark.cn/file?auth_key=signed"
  };

  const prepared = controller.prepareDownload(file, 7);
  let suggestion;
  mocks.determine(
    { id: 42, url: file.downloadUrl },
    (value) => {
      suggestion = value;
    }
  );

  assert.equal(prepared.ok, true);
  assert.equal(typeof prepared.jobId, "string");
  assert.deepEqual(suggestion, {
    filename: "我不是药神/CON_/海报_.jpg",
    conflictAction: "uniquify"
  });
});

test("falls back to the oldest prepared job when a dlink redirect changes the URL", () => {
  const mocks = createChromeMocks();
  const controller = createDownloadController(mocks);
  controller.install();
  const file = {
    fid: "movie",
    name: "movie.mp4",
    relativePath: "电影/movie.mp4",
    size: 1_000_000_000,
    downloadUrl: "https://d.pcs.baidu.com/file/movie?sign=abc"
  };

  const prepared = controller.prepareDownload(file, 7);
  let suggestion;
  mocks.determine(
    {
      id: 42,
      url: "https://qd.baidupcs.com/file/movie?redirected=1",
      finalUrl: "https://qd.baidupcs.com/file/movie?redirected=1"
    },
    (value) => {
      suggestion = value;
    }
  );

  assert.equal(prepared.ok, true);
  assert.deepEqual(suggestion, {
    filename: "电影/movie.mp4",
    conflictAction: "uniquify"
  });
});

test("reports completion only when total bytes match", async () => {
  const mocks = createChromeMocks({ totalBytes: 151491 });
  const controller = createDownloadController(mocks);
  controller.install();
  const file = {
    fid: "poster",
    name: "海报.jpg",
    relativePath: "我不是药神/海报.jpg",
    size: 151491,
    downloadUrl: "https://dl.drive.quark.cn/file"
  };
  const prepared = controller.prepareDownload(file, 7);
  mocks.determine({ id: 42, url: file.downloadUrl }, () => {});

  await mocks.change({ id: 42, state: { current: "complete" } });

  assert.deepEqual(mocks.messages[0], {
    tabId: 7,
    message: {
      type: "DOWNLOAD_STATUS",
      downloadId: 42,
      fid: "poster",
      jobId: prepared.jobId,
      status: "complete",
      expectedSize: 151491,
      totalBytes: 151491
    }
  });
});

test("reports size mismatch and the concrete interruption reason", async () => {
  const mismatch = createChromeMocks({ totalBytes: 150000 });
  const mismatchController = createDownloadController(mismatch);
  mismatchController.install();
  const file = {
    fid: "poster",
    relativePath: "海报.jpg",
    size: 151491,
    downloadUrl: "https://dl.drive.quark.cn/file"
  };
  const mismatchPrepared = mismatchController.prepareDownload(file, 3);
  mismatch.determine({ id: 42, url: file.downloadUrl }, () => {});
  await mismatch.change({ id: 42, state: { current: "complete" } });
  assert.equal(mismatch.messages[0].message.status, "size-mismatch");
  assert.equal(mismatch.messages[0].message.jobId, mismatchPrepared.jobId);

  const interrupted = createChromeMocks();
  const interruptedController = createDownloadController(interrupted);
  interruptedController.install();
  const interruptedPrepared = interruptedController.prepareDownload(file, 4);
  interrupted.determine({ id: 42, url: file.downloadUrl }, () => {});
  await interrupted.change({
    id: 42,
    state: { current: "interrupted" },
    error: { current: "SERVER_FAILED" }
  });
  assert.equal(interrupted.messages[0].message.status, "interrupted");
  assert.equal(interrupted.messages[0].message.error, "SERVER_FAILED");
  assert.equal(interrupted.messages[0].message.jobId, interruptedPrepared.jobId);
});

test("rejects untrusted URLs and ignores downloads that were not prepared", () => {
  const mocks = createChromeMocks();
  const controller = createDownloadController(mocks);
  controller.install();

  assert.throws(
    () => controller.prepareDownload({ relativePath: "file.txt", downloadUrl: "https://example.com/file" }, 1),
    /下载地址不属于受支持网盘（example\.com）/
  );
  let suggested = false;
  mocks.determine(
    { id: 99, url: "https://dl.drive.quark.cn/unregistered" },
    () => {
      suggested = true;
    }
  );
  assert.equal(suggested, false);
});

test("reports when Chrome never creates a prepared page download", async () => {
  const mocks = createChromeMocks();
  const timers = [];
  const controller = createDownloadController({
    downloads: mocks.downloads,
    tabs: mocks.tabs,
    clearTimer: () => {},
    setTimer: (callback) => {
      timers.push(callback);
      return callback;
    }
  });
  controller.install();
  const prepared = controller.prepareDownload(
    {
      fid: "poster",
      name: "海报.jpg",
      relativePath: "我不是药神/海报.jpg",
      size: 151491,
      downloadUrl: "https://dl.drive.quark.cn/file"
    },
    9
  );

  assert.equal(timers.length, 1);
  await timers[0]();
  assert.deepEqual(mocks.messages[0], {
    tabId: 9,
    message: {
      type: "DOWNLOAD_STATUS",
      fid: "poster",
      jobId: prepared.jobId,
      status: "not-started",
      error: "AUTOMATIC_DOWNLOADS_BLOCKED"
    }
  });
});

test("prepares a page download from another Quark subdomain", () => {
  const mocks = createChromeMocks();
  const controller = createDownloadController(mocks);
  controller.install();

  const result = controller.prepareDownload(
    {
      fid: "poster",
      relativePath: "我不是药神/海报.jpg",
      size: 151491,
      downloadUrl: "https://download.quark.cn/file?auth_key=signed"
    },
    7
  );

  assert.equal(result.ok, true);
  controller.cancelPrepared(result.jobId);
});

test("prepares a Baidu signed download and keeps its nested filename", () => {
  const mocks = createChromeMocks();
  const controller = createDownloadController(mocks);
  controller.install();

  const prepared = controller.prepareDownload({
    downloadUrl: "https://d.pcs.baidu.com/file?auth=signed",
    fid: "baidu-file",
    name: "clip.mp4",
    relativePath: "movies/clip.mp4",
    size: 12
  }, 4);
  controller.handleDeterminingFilename({
    id: 7,
    url: "https://d.pcs.baidu.com/file?auth=signed"
  }, ({ filename }) => assert.equal(filename, "movies/clip.mp4"));

  assert.equal(prepared.ok, true);
});
