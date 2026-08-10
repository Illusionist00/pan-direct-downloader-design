import assert from "node:assert/strict";
import test from "node:test";

import createQuarkProvider from "../src/providers/quark-provider.js";
import { QuarkApiError } from "../src/core/errors.js";

function jsonResponse(body, { ok = true, status = 200 } = {}) {
  return {
    ok, status,
    async json() { return body; }
  };
}

function rawFile(fid, name, parentFid, size = 1) {
  return {
    fid, file_name: name, file_type: 1, dir: false,
    size, pdir_fid: parentFid, share_fid_token: `${fid}-token`
  };
}

function rawFolder(fid, name, parentFid) {
  return {
    fid, file_name: name, file_type: 0, dir: true,
    size: 0, pdir_fid: parentFid, share_fid_token: `${fid}-token`
  };
}

function createMockFetch({ files = [], withSigning = true } = {}) {
  const pages = [
    { code: 0, data: { list: files }, metadata: { _total: files.length } }
  ];
  let callCount = 0;
  const calls = [];
  return {
    async fetch(url, init) {
      calls.push({ url, method: init?.method || "GET" });
      callCount += 1;
      if (url.includes("sharepage/token")) {
        return jsonResponse({ code: 0, data: { stoken: "test-stoken" } });
      }
      if (url.includes("sharepage/detail")) {
        return jsonResponse(pages[0]);
      }
      if (url.includes("file/download") && withSigning) {
        return jsonResponse({
          code: 0,
          data: [{
            fid: files[0]?.fid || "f1",
            file_name: files[0]?.file_name || "test.txt",
            size: files[0]?.size || 0,
            download_url: `https://download.quark.cn/${files[0]?.fid || "f1"}`,
            md5: "abc"
          }]
        });
      }
      if (url.includes("file/download")) {
        return jsonResponse({ code: 23018, message: "size limit" }, { ok: false, status: 200 });
      }
      return jsonResponse({ code: -1, message: "unknown" }, { ok: false, status: 500 });
    },
    get calls() { return calls; }
  };
}

const SHARE_URL = "https://pan.quark.cn/s/dfab107b0f9c";

test("QuarkProvider.matches recognizes share pages", () => {
  assert.equal(createQuarkProvider.matches?.(SHARE_URL), true);
  assert.equal(createQuarkProvider.matches?.("https://example.com/"), false);
  assert.equal(createQuarkProvider.matches?.("https://pan.quark.cn/"), false);
});

test("scan returns CloudItem array with providerId quark", async () => {
  const mock = createMockFetch({ files: [rawFile("f1", "a.txt", "0", 100)] });
  const provider = createQuarkProvider({
    fetchImpl: mock.fetch,
    shareUrl: SHARE_URL
  });
  const result = await provider.scan({ maxFiles: 100 });
  assert.equal(result.files.length, 1);
  const item = result.files[0];
  assert.equal(item.providerId, "quark");
  assert.equal(item.type, "file");
  assert.equal(item.name, "a.txt");
  assert.equal(item.size, 100);
  assert.equal(item.path, "a.txt");
  assert.ok(item.metadata?.shareFidToken);
});

test("signUrl returns a SignedUrl for each file", async () => {
  const mock = createMockFetch({ files: [rawFile("f1", "a.txt", "0", 100)] });
  const provider = createQuarkProvider({
    fetchImpl: mock.fetch,
    shareUrl: SHARE_URL
  });
  const scan = await provider.scan({ maxFiles: 100 });
  const results = await provider.signUrl(scan.files);
  assert.equal(results.size, 1);
  const signed = results.get(scan.files[0].id);
  assert.ok(signed.url);
  assert.ok(signed.url.includes("quark.cn"));
  assert.equal(signed.source, "web");
});

test("signUrl maps 23018 to a limit error", async () => {
  const mock = createMockFetch({ files: [rawFile("f1", "big.mp4", "0", 2_000_000_000)], withSigning: false });
  const provider = createQuarkProvider({
    fetchImpl: mock.fetch,
    shareUrl: SHARE_URL
  });
  const scan = await provider.scan({ maxFiles: 100 });
  const results = await provider.signUrl(scan.files);
  const result = results.get(scan.files[0].id);
  assert.ok(result.error);
  assert.equal(result.error.category, "limit");
  assert.equal(result.error.code, "QUARK_FILE_SIZE_LIMIT");
  assert.equal(result.error.retryable, false);
});

test("signUrl preserves a structured size-limit error from an injected client", async () => {
  const provider = createQuarkProvider({
    client: {
      async resolveFile() {
        throw {
          code: "QUARK_FILE_SIZE_LIMIT",
          message: "download file size limit",
          retryable: false
        };
      }
    }
  });
  const results = await provider.signUrl([{
    id: "big-video",
    rawId: "big-video",
    name: "big.mp4",
    size: 2_000_000_000,
    metadata: { shareFidToken: "big-video-token" }
  }]);
  const error = results.get("big-video").error;

  assert.equal(error.code, "QUARK_FILE_SIZE_LIMIT");
  assert.equal(error.category, "limit");
  assert.equal(error.retryable, false);
});

test("cancel marks provider as cancelled", async () => {
  const mock = createMockFetch({ files: [rawFile("f1", "a.txt")] });
  const provider = createQuarkProvider({
    fetchImpl: mock.fetch,
    shareUrl: SHARE_URL
  });
  provider.cancel();
  // After cancel, scan should throw with CANCELLED code
  try {
    await provider.scan();
    assert.fail("should have thrown");
  } catch (err) {
    assert.equal(err.code, "CANCELLED");
  }
});

test("provider has correct id and name", () => {
  const mock = createMockFetch();
  const provider = createQuarkProvider({
    fetchImpl: mock.fetch,
    shareUrl: SHARE_URL
  });
  assert.equal(provider.id, "quark");
  assert.equal(provider.name, "夸克网盘");
});

test("uses an injected Quark client for scan, signing, and PC probing", async () => {
  const calls = [];
  const client = {
    pwdId: "injected-share",
    async scanShare(options) {
      calls.push({ operation: "scanShare", options });
      return {
        files: [{
          fid: "injected-file",
          name: "injected.txt",
          isDirectory: false,
          size: 12,
          parentFid: "0",
          relativePath: "folder/injected.txt",
          shareFidToken: "injected-token"
        }],
        directories: [],
        failures: [],
        warnings: []
      };
    },
    async resolveFile(file) {
      calls.push({ operation: "resolveFile", file });
      return {
        ...file,
        downloadUrl: "https://download.quark.cn/injected-file?auth=signed"
      };
    },
    async probePcLink(file) {
      calls.push({ operation: "probePcLink", file });
      return { available: true, fid: file.fid, host: "download.quark.cn" };
    }
  };
  const provider = createQuarkProvider({
    client,
    fetchImpl: async () => assert.fail("direct fetch must not run"),
    shareUrl: SHARE_URL
  });

  const scan = await provider.scan({ maxFiles: 20 });
  const signed = await provider.signUrl(scan.files, { concurrency: 1 });
  const probe = await provider._quark.probePcLink(scan.files[0]);

  assert.equal(scan.files[0].providerId, "quark");
  assert.equal(scan.files[0].path, "folder/injected.txt");
  assert.equal(
    signed.get("injected-file").url,
    "https://download.quark.cn/injected-file?auth=signed"
  );
  assert.deepEqual(probe, {
    available: true,
    fid: "injected-file",
    host: "download.quark.cn"
  });
  assert.deepEqual(calls.map((call) => call.operation), [
    "scanShare",
    "resolveFile",
    "probePcLink"
  ]);
});



test("scan forwards the passcode to the Quark client", async () => {
  const calls = [];
  const client = {
    async scanShare(options) {
      calls.push(options);
      return { files: [], directories: [], failures: [], warnings: [] };
    }
  };
  const provider = createQuarkProvider({ client });
  await provider.scan({ passcode: "abcd" });
  assert.equal(calls[0].passcode, "abcd");
});

test("maps a passcode-required error to an auth failure", async () => {
  const provider = createQuarkProvider({
    client: {
      async scanShare() {
        throw {
          code: "QUARK_PASSCODE_REQUIRED",
          message: "该分享需要提取码，请输入提取码后重试",
          retryable: false
        };
      }
    }
  });
  await assert.rejects(
    () => provider.scan(),
    (error) => {
      assert.equal(error.code, "QUARK_PASSCODE_REQUIRED");
      assert.equal(error.category, "auth");
      assert.equal(error.retryable, false);
      return true;
    }
  );
});


test("reuses the session's fastest endpoint for later files", async () => {
  const calls = [];
  const client = {
    async resolveAllEndpoints(file) {
      calls.push({ op: "resolveAllEndpoints", file });
      return [{
        fid: file.fid,
        file_name: file.name,
        size: file.size,
        downloadUrl: "https://download.quark.cn/a?auth=1",
        source: "web",
        ok: true
      }];
    },
    async probeEndpoint(file, endpoint) {
      calls.push({ op: "probeEndpoint", endpoint, file });
      return {
        endpoint,
        source: endpoint,
        fid: file.fid,
        host: "download.quark.cn",
        downloadUrl: "https://download.quark.cn/b?auth=1"
      };
    },
    async resolveFile(file) {
      calls.push({ op: "resolveFile", file });
      return {
        fid: file.fid,
        file_name: file.name,
        size: file.size,
        downloadUrl: "https://download.quark.cn/c?auth=1"
      };
    }
  };
  const provider = createQuarkProvider({ client });
  const items = [
    { id: "f1", rawId: "f1", name: "a.mp4", size: 10 * 1024 * 1024, metadata: { shareFidToken: "t1" } },
    { id: "f2", rawId: "f2", name: "b.mp4", size: 10 * 1024 * 1024, metadata: { shareFidToken: "t2" } }
  ];
  const first = await provider.signUrl([items[0]], { concurrency: 1 });
  const second = await provider.signUrl([items[1]], { concurrency: 1 });

  assert.equal(first.get("f1").url, "https://download.quark.cn/a?auth=1");
  assert.equal(second.get("f2").url, "https://download.quark.cn/b?auth=1");
  assert.deepEqual(calls.map((c) => c.op), ["resolveAllEndpoints", "probeEndpoint"]);
  assert.equal(calls[1].endpoint, "web");
});

test("re-probes after the cached endpoint stops signing", async () => {
  const calls = [];
  const client = {
    async resolveAllEndpoints(file) {
      calls.push({ op: "resolveAllEndpoints", file });
      return [{
        fid: file.fid,
        file_name: file.name,
        size: file.size,
        downloadUrl: "https://download.quark.cn/a?auth=1",
        source: "web",
        ok: true
      }];
    },
    async probeEndpoint(file, endpoint) {
      calls.push({ op: "probeEndpoint", endpoint, file });
      throw new Error("sign failed");
    },
    async resolveFile(file) {
      calls.push({ op: "resolveFile", file });
      return {
        fid: file.fid,
        file_name: file.name,
        size: file.size,
        downloadUrl: "https://download.quark.cn/c?auth=1"
      };
    }
  };
  const provider = createQuarkProvider({ client });
  const items = [
    { id: "f1", rawId: "f1", name: "a.mp4", size: 10 * 1024 * 1024, metadata: { shareFidToken: "t1" } },
    { id: "f2", rawId: "f2", name: "b.mp4", size: 10 * 1024 * 1024, metadata: { shareFidToken: "t2" } }
  ];
  await provider.signUrl([items[0]], { concurrency: 1 });
  const second = await provider.signUrl([items[1]], { concurrency: 1 });

  assert.equal(second.get("f2").url, "https://download.quark.cn/a?auth=1");
  assert.deepEqual(calls.map((c) => c.op), [
    "resolveAllEndpoints",
    "probeEndpoint",
    "resolveAllEndpoints"
  ]);
});


test("save-then-download transfers to the personal disk and signs via saved file", async () => {
  const calls = [];
  const client = {
    async saveShareFiles(payload) {
      calls.push({ op: "saveShareFiles", payload });
      return { taskId: "task-1" };
    },
    async listPersonalFiles(payload) {
      calls.push({ op: "listPersonalFiles", payload });
      return { items: [{ fid: "saved-1", file_name: "movie.mp4", size: 100, dir: false }] };
    },
    async resolvePersonalDownload(payload) {
      calls.push({ op: "resolvePersonalDownload", payload });
      return { fid: "saved-1", name: "movie.mp4", downloadUrl: "https://download.quark.cn/saved" };
    }
  };
  const provider = createQuarkProvider({ client });
  provider._quark.setSaveThenDownload(true);

  const results = await provider.signUrl([{
    id: "share-1", rawId: "share-1", name: "movie.mp4", size: 1024 * 1024
  }], { concurrency: 1 });
  const signed = results.get("share-1");

  assert.equal(signed.source, "saved");
  assert.equal(signed.url, "https://download.quark.cn/saved");
  assert.deepEqual(calls.map((c) => c.op), ["saveShareFiles", "listPersonalFiles", "resolvePersonalDownload"]);
  assert.deepEqual(calls[0].payload.fileIds, ["share-1"]);
});

test("save-then-download is off by default", async () => {
  const calls = [];
  const client = {
    async resolveFile(file) {
      calls.push({ op: "resolveFile", file });
      return { fid: file.fid, file_name: file.name, size: file.size, downloadUrl: "https://download.quark.cn/normal" };
    }
  };
  const provider = createQuarkProvider({ client });
  const results = await provider.signUrl([{ id: "f1", rawId: "f1", name: "a.mp4", size: 1024 * 1024 }], { concurrency: 1 });
  assert.equal(results.get("f1").source, "web");
  assert.deepEqual(calls.map((c) => c.op), ["resolveFile"]);
});
