import assert from "node:assert/strict";
import test from "node:test";

import {
  BRIDGE_REQUEST_EVENT,
  BRIDGE_RESPONSE_EVENT,
  installQuarkBridge
} from "../src/page/quark-bridge.js";
import { installProviderBridge } from "../src/page/provider-bridge.js";
import { createBridgeClient } from "../src/content/bridge-client.js";

function request(target, operation, payload = {}, requestId = `${operation}-request`) {
  return new Promise((resolve) => {
    const listener = (event) => {
      const detail = JSON.parse(event.detail);
      if (detail.requestId !== requestId) return;
      target.removeEventListener(BRIDGE_RESPONSE_EVENT, listener);
      resolve(detail);
    };
    target.addEventListener(BRIDGE_RESPONSE_EVENT, listener);
    target.dispatchEvent(
      new CustomEvent(BRIDGE_REQUEST_EVENT, {
        detail: JSON.stringify({ requestId, operation, payload })
      })
    );
  });
}

test("allows scan, resolve, PC probe, and page download bridge operations", async () => {
  const target = new EventTarget();
  const triggered = [];
  const client = {
    scanShare: async (payload) => ({ operation: "scan", payload }),
    resolveFile: async (payload) => ({ operation: "resolve", payload }),
    probePcLink: async (payload) => ({ available: true, fid: payload.fid })
  };
  const uninstall = installQuarkBridge({
    target,
    client,
    triggerDownload: (payload) => {
      triggered.push(payload.downloadUrl);
      return { started: true };
    }
  });

  const scan = await request(target, "scanShare", { pageSize: 100 });
  const resolve = await request(target, "resolveFile", { fid: "file" });
  const probe = await request(target, "probePcLink", { fid: "video" });
  const started = await request(target, "startPageDownload", {
    downloadUrl: "https://dl.drive.quark.cn/file"
  });
  const rejected = await request(target, "deleteFile", { fid: "file" });
  uninstall();

  assert.equal(scan.ok, true);
  assert.equal(scan.result.operation, "scan");
  assert.equal(resolve.ok, true);
  assert.equal(resolve.result.operation, "resolve");
  assert.deepEqual(probe.result, { available: true, fid: "video" });
  assert.equal(started.ok, true);
  assert.deepEqual(triggered, ["https://dl.drive.quark.cn/file"]);
  assert.equal(rejected.ok, false);
  assert.match(rejected.error.message, /不支持的操作/);
});

test("isolated bridge client correlates results and structured errors", async () => {
  const target = new EventTarget();
  const uninstall = installQuarkBridge({
    target,
    client: {
      scanShare: async () => ({ files: [{ fid: "one" }] }),
      resolveFile: async () => {
        throw Object.assign(new Error("download file size limit"), { apiCode: 23018 });
      }
    }
  });
  const bridge = createBridgeClient({ target, timeoutMs: 100 });
  let serializedRequestSeen = false;
  target.addEventListener(BRIDGE_REQUEST_EVENT, (event) => {
    serializedRequestSeen = typeof event.detail === "string";
  });

  const scan = await bridge.call("scanShare");
  assert.equal(scan.files[0].fid, "one");
  assert.equal(serializedRequestSeen, true);
  await assert.rejects(
    bridge.call("resolveFile", { fid: "video" }),
    (error) => error.code === "QUARK_FILE_SIZE_LIMIT" && error.retryable === false
  );

  bridge.dispose();
  uninstall();
});

test("cancels the matching page scan through a serializable token", async () => {
  const target = new EventTarget();
  let receivedSignal;
  const uninstall = installQuarkBridge({
    target,
    client: {
      scanShare: ({ signal }) => {
        receivedSignal = signal;
        return new Promise((resolve, reject) => {
          signal.addEventListener(
            "abort",
            () => {
              const error = new Error("scan cancelled");
              error.name = "AbortError";
              reject(error);
            },
            { once: true }
          );
        });
      },
      resolveFile: async (payload) => payload
    }
  });

  const scan = request(
    target,
    "scanShare",
    { cancelToken: "scan-token", pageSize: 100 },
    "scan-request"
  );
  await Promise.resolve();
  const cancelled = await request(
    target,
    "cancelScan",
    { cancelToken: "scan-token" },
    "cancel-request"
  );

  assert.equal(cancelled.ok, true);
  assert.deepEqual(cancelled.result, { cancelled: true });
  assert.equal(receivedSignal.aborted, true);
  assert.equal((await scan).ok, false);
  uninstall();
});

test("serializes page download triggers", async () => {
  const target = new EventTarget();
  const triggered = [];
  let releaseFirst;
  const firstStarted = new Promise((resolve) => {
    releaseFirst = resolve;
  });
  const uninstall = installQuarkBridge({
    target,
    client: {
      scanShare: async () => ({ files: [] }),
      resolveFile: async (payload) => payload
    },
    triggerDownload: async ({ downloadUrl }) => {
      triggered.push(downloadUrl);
      if (triggered.length === 1) await firstStarted;
      return { started: true };
    }
  });

  const first = request(
    target,
    "startPageDownload",
    { downloadUrl: "https://first.drive.quark.cn/file" },
    "first-download"
  );
  await Promise.resolve();
  const second = request(
    target,
    "startPageDownload",
    { downloadUrl: "https://second.drive.quark.cn/file" },
    "second-download"
  );
  await Promise.resolve();

  assert.deepEqual(triggered, ["https://first.drive.quark.cn/file"]);
  releaseFirst();
  await Promise.all([first, second]);
  assert.deepEqual(triggered, [
    "https://first.drive.quark.cn/file",
    "https://second.drive.quark.cn/file"
  ]);
  uninstall();
});

test("cancels a page download that is still waiting in the trigger queue", async () => {
  const target = new EventTarget();
  const triggered = [];
  let releaseFirst;
  const firstStarted = new Promise((resolve) => {
    releaseFirst = resolve;
  });
  const uninstall = installQuarkBridge({
    target,
    client: {
      scanShare: async () => ({ files: [] }),
      resolveFile: async (payload) => payload
    },
    triggerDownload: async ({ downloadUrl }) => {
      triggered.push(downloadUrl);
      if (triggered.length === 1) await firstStarted;
      return { started: true };
    }
  });

  const first = request(
    target,
    "startPageDownload",
    { cancelToken: "first", downloadUrl: "https://first.drive.quark.cn/file" },
    "first-download"
  );
  await Promise.resolve();
  const second = request(
    target,
    "startPageDownload",
    { cancelToken: "second", downloadUrl: "https://second.drive.quark.cn/file" },
    "second-download"
  );
  await Promise.resolve();
  const cancelled = await request(
    target,
    "cancelPageDownload",
    { cancelToken: "second" },
    "cancel-download"
  );

  assert.equal(cancelled.ok, true);
  assert.deepEqual(cancelled.result, { cancelled: true });
  releaseFirst();
  assert.equal((await first).ok, true);
  assert.equal((await second).ok, false);
  assert.deepEqual(triggered, ["https://first.drive.quark.cn/file"]);
  uninstall();
});

test("generic page bridge exposes the same scan and resolve operations for Baidu", async () => {
  const target = new EventTarget();
  const uninstall = installProviderBridge({
    target,
    client: {
      scanShare: async () => ({ files: [{ fid: "baidu-file" }] }),
      resolveFile: async () => ({ downloadUrl: "https://d.pcs.baidu.com/file?auth=signed" })
    }
  });

  const scan = await request(target, "scanShare", {}, "baidu-scan");
  const resolved = await request(target, "resolveFile", { fid: "baidu-file" }, "baidu-resolve");
  uninstall();

  assert.deepEqual(scan.result.files, [{ fid: "baidu-file" }]);
  assert.equal(resolved.result.downloadUrl, "https://d.pcs.baidu.com/file?auth=signed");
});

test("generic page bridge can expose a read-only native request diagnostic", async () => {
  const target = new EventTarget();
  const uninstall = installProviderBridge({
    target,
    client: {
      scanShare: async () => ({ files: [] }),
      resolveFile: async () => ({ downloadUrl: "https://d.pcs.baidu.com/file" })
    },
    extraOperations: {
      getBaiduNativeDownloadDiagnostics: () => [{
        method: "POST",
        path: "/api/sharedownload",
        hasDlink: false
      }]
    }
  });

  const result = await request(
    target,
    "getBaiduNativeDownloadDiagnostics",
    {},
    "baidu-native-diagnostics"
  );
  uninstall();

  assert.equal(result.ok, true);
  assert.deepEqual(result.result, [{
    method: "POST",
    path: "/api/sharedownload",
    hasDlink: false
  }]);
});

test("generic page bridge can expose personal-disk search and signing for Baidu", async () => {
  const target = new EventTarget();
  const uninstall = installProviderBridge({
    target,
    client: {
      scanShare: async () => ({ files: [] }),
      resolveFile: async () => ({ downloadUrl: "https://d.pcs.baidu.com/file" })
    },
    extraOperations: {
      searchPersonalFiles: async (file) => ({ found: true, fsid: "p1", name: file.name }),
      resolvePersonalFile: async ({ fsid }) => ({
        fsid,
        downloadUrl: "https://d.pcs.baidu.com/p1"
      })
    }
  });

  const search = await request(
    target,
    "searchPersonalFiles",
    { name: "a.bin" },
    "baidu-personal-search"
  );
  const resolved = await request(
    target,
    "resolvePersonalFile",
    { fsid: "p1" },
    "baidu-personal-resolve"
  );
  uninstall();

  assert.equal(search.ok, true);
  assert.equal(search.result.fsid, "p1");
  assert.equal(resolved.ok, true);
  assert.equal(resolved.result.downloadUrl, "https://d.pcs.baidu.com/p1");
});

test("exposes Quark endpoint selection and speed probe operations", async () => {
  const target = new EventTarget();
  const client = {
    resolveAllEndpoints: async (file) => [
      { source: "pc", download_url: "https://download.quark.cn/pc", fid: file.fid }
    ],
    probeEndpoint: async (file, endpoint) => ({
      endpoint,
      source: endpoint,
      downloadUrl: "https://download.quark.cn/pc?signed=1"
    })
  };
  const uninstall = installQuarkBridge({
    target,
    client,
    fetchImpl: async () => ({
      ok: true,
      async arrayBuffer() {
        return new ArrayBuffer(1024);
      }
    })
  });
  const all = await request(target, "resolveAllEndpoints", { fid: "f1" });
  const single = await request(target, "probeEndpoint", { file: { fid: "f1" }, endpoint: "pc" });
  const speed = await request(target, "probeDownloadSpeed", { url: "https://download.quark.cn/pc", bytes: 1024 });
  uninstall();

  assert.equal(all.ok, true);
  assert.equal(all.result[0].source, "pc");
  assert.equal(single.ok, true);
  assert.equal(single.result.endpoint, "pc");
  assert.equal(speed.ok, true);
  assert.ok(speed.result.bps > 0);
});
