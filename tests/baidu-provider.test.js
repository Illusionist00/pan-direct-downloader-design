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