import assert from "node:assert/strict";
import test from "node:test";

import createBaiduProvider from "../src/providers/baidu-provider.js";

const SHARE_URL = "https://pan.baidu.com/s/1QIwH3ZjVFbLoSP54NKcXCQ?pwd=81v5";
const REDIRECTED_SHARE_URL = "https://pan.baidu.com/share/init?surl=QIwH3ZjVFbLoSP54NKcXCQ&pwd=81v5";

test("BaiduProvider matches a Baidu share and adapts scanned files", async () => {
  const provider = createBaiduProvider({
    client: {
      async scanShare() {
        return {
          files: [{ fid: "f1", name: "clip.mp4", size: 12, parentFid: "/", relativePath: "clips/clip.mp4" }],
          directories: [{ fid: "d1", name: "clips", isDirectory: true, relativePath: "clips" }],
          failures: [], warnings: []
        };
      },
      async resolveFile() {
        return { downloadUrl: "https://d.pcs.baidu.com/file?auth=signed" };
      }
    }
  });

  const scan = await provider.scan();
  const signed = await provider.signUrl(scan.files);

  assert.equal(createBaiduProvider.matches(SHARE_URL), true);
  assert.equal(createBaiduProvider.matches(REDIRECTED_SHARE_URL), true);
  assert.equal(createBaiduProvider.matches("https://pan.baidu.com/disk/home"), false);
  assert.equal(scan.files[0].providerId, "baidu");
  assert.equal(scan.files[0].path, "clips/clip.mp4");
  assert.equal(scan.directories[0].type, "folder");
  assert.equal(signed.get("f1").url, "https://d.pcs.baidu.com/file?auth=signed");
});

test("BaiduProvider preserves a personal-storage limit as a non-retryable error", async () => {
  const provider = createBaiduProvider({
    client: {
      async resolveFile() {
        throw Object.assign(new Error("save to netdisk"), {
          code: "BAIDU_FILE_SIZE_LIMIT", category: "limit", retryable: false
        });
      }
    }
  });
  const signed = await provider.signUrl([{
    id: "large", rawId: "large", name: "large.mp4", size: 2_000_000_000
  }]);

  assert.equal(signed.get("large").error.code, "BAIDU_FILE_SIZE_LIMIT");
  assert.equal(signed.get("large").error.category, "limit");
  assert.equal(signed.get("large").error.retryable, false);
});

test("BaiduProvider signs an already-resolved personal-disk file without another resolve", async () => {
  let resolveCalls = 0;
  const provider = createBaiduProvider({
    client: {
      async resolveFile() {
        resolveCalls += 1;
        throw new Error("must not resolve");
      }
    }
  });
  const item = {
    id: "p1",
    rawId: "p1",
    name: "large.bin",
    size: 2_000_000_000,
    metadata: {
      personalDisk: {
        fsid: "p1",
        downloadUrl: "https://d.pcs.baidu.com/file?auth=personal"
      }
    }
  };

  const signed = await provider.signUrl([item]);

  assert.equal(resolveCalls, 0);
  assert.equal(signed.get("p1").url, "https://d.pcs.baidu.com/file?auth=personal");
  assert.equal(signed.get("p1").headers["User-Agent"], "pan.baidu.com");
  assert.equal(signed.get("p1").headers.Referer, "https://pan.baidu.com/");
  assert.equal(signed.get("p1").source, "personal-disk");
});

test("BaiduProvider combines personal-disk search and signing", async () => {
  let searchInput = null;
  let resolveInput = null;
  const provider = createBaiduProvider({
    client: {
      async searchPersonalFiles(file) {
        searchInput = file;
        return { found: true, fsid: "p1", name: file.name, size: file.size, path: "/p1" };
      },
      async resolvePersonalFile(input) {
        resolveInput = input;
        return { fsid: input.fsid, downloadUrl: "https://d.pcs.baidu.com/file?auth=personal" };
      }
    }
  });

  const result = await provider.resolvePersonalDisk({
    name: "large.bin", size: 2_000_000_000, accessToken: "oauth-token"
  });

  assert.equal(searchInput.accessToken, "oauth-token");
  assert.equal(resolveInput.fsid, "p1");
  assert.equal(resolveInput.accessToken, "oauth-token");
  assert.equal(
    result.downloadUrl,
    "https://d.pcs.baidu.com/file?auth=personal&access_token=oauth-token"
  );
  assert.deepEqual(result, {
    found: true,
    fsid: "p1",
    downloadUrl: "https://d.pcs.baidu.com/file?auth=personal&access_token=oauth-token"
  });
});

test("BaiduProvider reports a missing personal-disk file", async () => {
  const provider = createBaiduProvider({
    client: {
      async searchPersonalFiles() {
        return { found: false, fsid: "" };
      }
    }
  });

  const result = await provider.resolvePersonalDisk({ name: "large.bin", size: 2_000_000_000 });

  assert.equal(result.found, false);
  assert.match(result.message, /保存/);
});

test("txt accelerate transfers, renames, signs, and restores the name", async () => {
  const calls = [];
  const client = {
    async transferShareFiles(payload) {
      calls.push({ op: "transferShareFiles", payload });
      return { errno: 0 };
    },
    async searchPersonalFiles(payload) {
      calls.push({ op: "searchPersonalFiles", payload });
      return { found: true, fsid: "fs-1", path: "/movie.mp4", name: payload.name, size: payload.size };
    },
    async renameFile(payload) {
      calls.push({ op: "renameFile", payload });
      return { errno: 0 };
    },
    async resolvePersonalFile(payload) {
      calls.push({ op: "resolvePersonalFile", payload });
      return { fsid: payload.fsid, downloadUrl: "https://d.pcs.baidu.com/movie.mp4.txt?auth=1" };
    }
  };
  const provider = createBaiduProvider({ client });
  provider._baidu.setTxtAccelerate(true);
  provider._baidu.setAccessToken("access-token");

  const results = await provider.signUrl([{
    id: "share-1", rawId: "share-1", name: "movie.mp4", size: 50 * 1024 * 1024
  }], { concurrency: 1 });
  const signed = results.get("share-1");

  assert.equal(signed.source, "txt-accelerated");
  assert.equal(signed.url, "https://d.pcs.baidu.com/movie.mp4.txt?auth=1");
  assert.deepEqual(signed.restore, { path: "/movie.mp4", newname: "movie.mp4" });
  assert.deepEqual(calls.map((c) => c.op), [
    "transferShareFiles", "searchPersonalFiles", "renameFile", "resolvePersonalFile"
  ]);

  await provider.finalizeTask({ signedUrl: signed });
  const restore = calls.filter((c) => c.op === "renameFile").at(-1);
  assert.deepEqual(restore.payload, { path: "/movie.mp4", newname: "movie.mp4" });
});

test("txt accelerate is off by default and skips files over 300MB", async () => {
  const calls = [];
  const client = {
    async resolveFile(file) {
      calls.push({ op: "resolveFile", file });
      return { fid: file.fid, file_name: file.name, size: file.size, downloadUrl: "https://d.pcs.baidu.com/normal" };
    }
  };
  const provider = createBaiduProvider({ client });
  provider._baidu.setAccessToken("access-token");

  const small = await provider.signUrl([{ id: "s1", rawId: "s1", name: "a.txt", size: 100 }], { concurrency: 1 });
  assert.equal(small.get("s1").source, "web");

  provider._baidu.setTxtAccelerate(true);
  const big = await provider.signUrl([{ id: "b1", rawId: "b1", name: "big.mp4", size: 500 * 1024 * 1024 }], { concurrency: 1 });
  assert.equal(big.get("b1").source, "web");
  assert.equal(calls.every((c) => c.op === "resolveFile"), true);
});
