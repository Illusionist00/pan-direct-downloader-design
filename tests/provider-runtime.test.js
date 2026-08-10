import assert from "node:assert/strict";
import test from "node:test";

import { createCloudItem, createDownloadError, createSignedUrl } from "../src/core/types.js";
import {
  createBridgeQuarkClient,
  createPageProviderRuntime,
  createProviderWorkflowRuntime
} from "../src/content/provider-runtime.js";

const SHARE_URL = "https://pan.quark.cn/s/dfab107b0f9c#/list/share";

function abortError() {
  const error = new Error("cancelled");
  error.name = "AbortError";
  return error;
}

test("bridge-backed Quark client cancels the matching MAIN-world scan", async () => {
  const calls = [];
  const client = createBridgeQuarkClient({
    createToken: () => "scan-token-1",
    bridge: {
      call(operation, payload) {
        calls.push({ operation, payload });
        if (operation === "scanShare") return new Promise(() => {});
        return Promise.resolve({ cancelled: true });
      }
    }
  });
  const controller = new AbortController();
  const scan = client.scanShare({ maxFiles: 20, signal: controller.signal });

  controller.abort();

  await assert.rejects(scan, (error) => error?.name === "AbortError");
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(calls, [
    {
      operation: "scanShare",
      payload: { maxFiles: 20, cancelToken: "scan-token-1" }
    },
    {
      operation: "cancelScan",
      payload: { cancelToken: "scan-token-1" }
    }
  ]);
});

test("provider runtime adapts CloudItems, signing, and the safe PC probe", async () => {
  const item = createCloudItem({
    providerId: "quark",
    id: "file-1",
    rawId: "file-1",
    name: "movie.mp4",
    size: 100,
    path: "folder/movie.mp4",
    metadata: { shareFidToken: "file-token" }
  });
  const provider = {
    id: "quark",
    async scan() {
      return { files: [item], directories: [], failures: [], warnings: [] };
    },
    async signUrl(items) {
      assert.deepEqual(items, [item]);
      return new Map([[item.id, createSignedUrl({
        url: "https://download.quark.cn/file-1?auth=signed",
        source: "pc"
      })]]);
    },
    _quark: {
      async probePcLink(probed) {
        assert.equal(probed.id, item.id);
        return { available: true, fid: item.id, host: "download.quark.cn" };
      }
    }
  };
  const runtime = createProviderWorkflowRuntime({ provider });

  const scan = await runtime.call("scanShare", { cancelToken: "scan-1" });
  const workflowFile = scan.files[0];
  const resolved = await runtime.call("resolveFile", workflowFile);
  const probe = await runtime.call("probePcLink", workflowFile);

  assert.equal(workflowFile.id, "file-1");
  assert.equal(workflowFile.fid, "file-1");
  assert.equal(workflowFile.path, "folder/movie.mp4");
  assert.equal(workflowFile.relativePath, "folder/movie.mp4");
  assert.equal(workflowFile.shareFidToken, "file-token");
  assert.equal(resolved.downloadUrl, "https://download.quark.cn/file-1?auth=signed");
  assert.equal(resolved.signedUrl.source, "pc");
  assert.deepEqual(probe, {
    available: true,
    fid: "file-1",
    host: "download.quark.cn"
  });
});

test("provider runtime preserves Provider errors and rejects unknown operations", async () => {
  const failure = createDownloadError("SIGN_LIMIT", "service limit", {
    category: "limit",
    retryable: false
  });
  const item = createCloudItem({
    providerId: "test",
    id: "blocked",
    name: "blocked.bin"
  });
  const runtime = createProviderWorkflowRuntime({
    provider: {
      id: "test",
      async signUrl() {
        return new Map([[item.id, { error: failure }]]);
      }
    }
  });

  await assert.rejects(
    runtime.call("resolveFile", item),
    (error) => error === failure
  );
  await assert.rejects(
    runtime.call("deleteEverything", {}),
    (error) => error?.code === "UNSUPPORTED_OPERATION" && error?.retryable === false
  );
});

test("provider runtime cancels only the scan identified by its token", async () => {
  const pending = new Map();
  const provider = {
    id: "test",
    scan({ signal }) {
      const marker = {};
      const promise = new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(abortError()), { once: true });
        marker.resolve = resolve;
      });
      pending.set(signal, marker);
      return promise;
    }
  };
  const runtime = createProviderWorkflowRuntime({ provider });
  const first = runtime.call("scanShare", { cancelToken: "first" });
  const second = runtime.call("scanShare", { cancelToken: "second" });

  assert.deepEqual(await runtime.call("cancelScan", { cancelToken: "first" }), {
    cancelled: true
  });
  await assert.rejects(first, (error) => error?.name === "AbortError");
  assert.equal(pending.size, 2);

  assert.deepEqual(await runtime.call("cancelScan", { cancelToken: "second" }), {
    cancelled: true
  });
  await assert.rejects(second, (error) => error?.name === "AbortError");
  assert.deepEqual(await runtime.call("cancelScan", { cancelToken: "missing" }), {
    cancelled: false
  });
});

test("page runtime selects the registered Quark Provider and uses the page bridge", async () => {
  const operations = [];
  const bridge = {
    async call(operation, payload) {
      operations.push(operation);
      if (operation === "scanShare") {
        return {
          files: [{
            fid: "live-file",
            name: "live.txt",
            isDirectory: false,
            size: 5,
            parentFid: "0",
            relativePath: "live.txt",
            shareFidToken: "live-token"
          }],
          directories: [],
          failures: [],
          warnings: []
        };
      }
      if (operation === "resolveFile") {
        return {
          ...payload,
          downloadUrl: "https://download.quark.cn/live-file?auth=signed"
        };
      }
      if (operation === "probePcLink") {
        return { available: true, fid: payload.fid, host: "download.quark.cn" };
      }
      throw new Error(`unexpected operation: ${operation}`);
    }
  };
  const runtime = createPageProviderRuntime({ url: SHARE_URL, bridge });

  const scan = await runtime.call("scanShare", { cancelToken: "live-scan" });
  const resolved = await runtime.call("resolveFile", scan.files[0]);
  const probe = await runtime.call("probePcLink", scan.files[0]);

  assert.equal(runtime.provider.id, "quark");
  assert.equal(resolved.downloadUrl.includes("auth=signed"), true);
  assert.equal(probe.available, true);
  assert.deepEqual(operations, ["scanShare", "resolveFile", "probePcLink"]);
});

test("page runtime selects the Baidu Provider and uses the same bridge operations", async () => {
  const bridge = {
    async call(operation, payload) {
      if (operation === "scanShare") {
        return {
          files: [{ fid: "baidu-file", name: "clip.mp4", size: 12, relativePath: "clip.mp4" }],
          directories: [], failures: [], warnings: []
        };
      }
      if (operation === "resolveFile") {
        return { ...payload, downloadUrl: "https://d.pcs.baidu.com/file?auth=signed" };
      }
      throw new Error(`unexpected operation: ${operation}`);
    }
  };
  const runtime = createPageProviderRuntime({
    url: "https://pan.baidu.com/share/init?surl=QIwH3ZjVFbLoSP54NKcXCQ&pwd=81v5",
    bridge
  });

  const scan = await runtime.call("scanShare", { cancelToken: "baidu-scan" });
  const resolved = await runtime.call("resolveFile", scan.files[0]);

  assert.equal(runtime.provider.id, "baidu");
  assert.equal(resolved.downloadUrl, "https://d.pcs.baidu.com/file?auth=signed");
});

test("provider runtime exposes personal-disk search and signing for Baidu", async () => {
  const runtime = createProviderWorkflowRuntime({
    provider: {
      id: "baidu",
      async searchPersonalFiles(file) {
        return { found: true, fsid: "p1", name: file.name };
      },
      async resolvePersonalFile({ fsid }) {
        return { fsid, downloadUrl: "https://d.pcs.baidu.com/p1" };
      },
      async resolvePersonalDisk(file) {
        const search = await this.searchPersonalFiles(file);
        return {
          found: true,
          fsid: search.fsid,
          downloadUrl: "https://d.pcs.baidu.com/p1"
        };
      }
    }
  });

  const search = await runtime.call("searchPersonalFiles", { name: "a.bin" });
  const resolved = await runtime.call("resolvePersonalFile", { fsid: "p1" });
  const combined = await runtime.call("resolvePersonalDisk", { name: "a.bin" });

  assert.equal(search.fsid, "p1");
  assert.equal(resolved.downloadUrl, "https://d.pcs.baidu.com/p1");
  assert.equal(combined.downloadUrl, "https://d.pcs.baidu.com/p1");
});

test("provider runtime rejects personal-disk operations when unsupported", async () => {
  const runtime = createProviderWorkflowRuntime({ provider: { id: "quark" } });

  await assert.rejects(
    runtime.call("resolvePersonalDisk", {}),
    (error) =>
      error?.code === "PERSONAL_DISK_UNSUPPORTED" &&
      error?.retryable === false
  );
});

test("bridge-backed Quark client forwards endpoint selection operations", async () => {
  const calls = [];
  const client = createBridgeQuarkClient({
    bridge: {
      call(operation, payload) {
        calls.push({ operation, payload });
        if (operation === "resolveAllEndpoints") return Promise.resolve([{ source: "web" }]);
        if (operation === "probeEndpoint") return Promise.resolve({ endpoint: "web" });
        if (operation === "probeDownloadSpeed") return Promise.resolve({ ok: true, bps: 1000 });
        return Promise.resolve({});
      }
    }
  });
  await client.resolveAllEndpoints({ fid: "f1" });
  await client.probeEndpoint({ fid: "f1" }, "web");
  await client.probeDownloadSpeed({ url: "https://download.quark.cn/x", bytes: 1024 });

  assert.deepEqual(calls.map((c) => c.operation), [
    "resolveAllEndpoints",
    "probeEndpoint",
    "probeDownloadSpeed"
  ]);
  assert.deepEqual(calls[1].payload, { file: { fid: "f1" }, endpoint: "web" });
});
