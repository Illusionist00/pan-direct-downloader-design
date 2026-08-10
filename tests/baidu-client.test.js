import assert from "node:assert/strict";
import test from "node:test";

import { BaiduApiError, createBaiduClient, parseBaiduShareCode } from "../src/core/baidu-client.js";

function jsonResponse(body, { ok = true, status = 200 } = {}) {
  return { ok, status, async json() { return body; } };
}

const SHARE_URL = "https://pan.baidu.com/s/1QIwH3ZjVFbLoSP54NKcXCQ?pwd=81v5#list/path=%2F";
const REDIRECTED_SHARE_URL = "https://pan.baidu.com/share/init?surl=QIwH3ZjVFbLoSP54NKcXCQ&pwd=81v5";
const REDIRECTED_SHARE_URL_WITHOUT_PWD = "https://pan.baidu.com/share/init?surl=QIwH3ZjVFbLoSP54NKcXCQ";
const pageData = {
  bdstoken: "page-token",
  jsToken: "page-js-token",
  shareId: "15842440208",
  shareUk: "3795641812"
};

test("parses the Baidu share code from a share-page URL", () => {
  assert.equal(parseBaiduShareCode(SHARE_URL), "QIwH3ZjVFbLoSP54NKcXCQ");
  assert.equal(parseBaiduShareCode(REDIRECTED_SHARE_URL), "QIwH3ZjVFbLoSP54NKcXCQ");
  assert.throws(() => parseBaiduShareCode("https://pan.baidu.com/disk/home"), BaiduApiError);
});

test("times out hung requests with a clear error instead of hanging forever", async () => {
  const client = createBaiduClient({
    fetchImpl: async () => {
      const error = new Error("aborted by timeout");
      error.name = "AbortError";
      throw error;
    },
    shareUrl: SHARE_URL
  });

  await assert.rejects(
    client.ensureVerified(),
    (error) =>
      error instanceof BaiduApiError &&
      error.code === "BAIDU_REQUEST_TIMEOUT" &&
      /超时/.test(error.message)
  );
});

test("verifies the URL passcode and recursively lists the Baidu share", async () => {
  const requests = [];
  const client = createBaiduClient({
    fetchImpl: async (url, init) => {
      requests.push({ url: String(url), init });
      const parsed = new URL(url);
      if (parsed.pathname === "/share/verify") return jsonResponse({ errno: 0 });
      if (parsed.pathname === "/share/list") {
        const dir = parsed.searchParams.get("dir");
        if (dir === "/") {
          return jsonResponse({ errno: 0, list: [{
            fs_id: "folder-1", server_filename: "movies", path: "/movies", isdir: 1, size: 0
          }] });
        }
        return jsonResponse({ errno: 0, list: [{
          fs_id: "file-1", server_filename: "trailer.mp4", path: "/movies/trailer.mp4", isdir: 0, size: 12
        }] });
      }
      throw new Error(`unexpected URL: ${url}`);
    },
    pageData,
    shareUrl: SHARE_URL
  });

  const result = await client.scanShare({ pageSize: 100 });

  assert.equal(result.files.length, 1);
  assert.equal(result.files[0].fid, "file-1");
  assert.equal(result.files[0].relativePath, "movies/trailer.mp4");
  assert.equal(result.directories[0].relativePath, "movies");
  assert.equal(requests[0].url.includes("surl=QIwH3ZjVFbLoSP54NKcXCQ"), true);
  assert.equal(new URL(requests[1].url).pathname, "/share/list");
  assert.equal(new URL(requests[1].url).searchParams.get("shorturl"), "QIwH3ZjVFbLoSP54NKcXCQ");
  assert.equal(requests.every((request) => request.init.credentials === "include"), true);
});

test("uses the bridge-provided passcode after Baidu removes it from the redirected URL", async () => {
  const requests = [];
  const client = createBaiduClient({
    fetchImpl: async (url, init) => {
      requests.push({ url: String(url), init });
      if (String(url).includes("/share/verify")) return jsonResponse({ errno: 0 });
      return jsonResponse({ errno: 0, list: [] });
    },
    pageData,
    passcode: "81v5",
    shareUrl: REDIRECTED_SHARE_URL_WITHOUT_PWD
  });

  await client.scanShare();

  assert.match(requests[0].url, /\/share\/verify/);
  assert.equal(requests[0].init.body, "pwd=81v5");
});

test("uses page-selected Baidu files without calling the rejected list endpoint", async () => {
  const client = createBaiduClient({
    fetchImpl: async () => {
      throw new Error("share/list must not be called when a page selection exists");
    },
    pageData,
    selectedItems: () => [{
      fs_id: "file-1", server_filename: "Neon Abyss.exe", isdir: 0, size: 912_000_000
    }],
    shareUrl: SHARE_URL
  });

  const result = await client.scanShare();

  assert.deepEqual(result.files, [{
    fid: "file-1",
    name: "Neon Abyss.exe",
    isDirectory: false,
    size: 912_000_000,
    parentFid: "/",
    relativePath: "Neon Abyss.exe"
  }]);
  assert.deepEqual(result.directories, []);
  assert.deepEqual(result.failures, []);
});

test("uses the visible directory items instead of a stale selected folder after navigation", async () => {
  const client = createBaiduClient({
    fetchImpl: async () => {
      throw new Error("share/list must not be called when visible page items exist");
    },
    pageData,
    selectedItems: ({ useVisibleItems }) => useVisibleItems
      ? [{ fs_id: "file-1", server_filename: "Neon Abyss.exe", isdir: 0, size: 912_000_000 }]
      : [{ fs_id: "folder-1", server_filename: "v20260529", isdir: 1, size: 0 }],
    shareUrl: SHARE_URL
  });

  const result = await client.scanShare({ useVisibleItems: true });

  assert.deepEqual(result.files, [{
    fid: "file-1",
    name: "Neon Abyss.exe",
    isDirectory: false,
    size: 912_000_000,
    parentFid: "/",
    relativePath: "Neon Abyss.exe"
  }]);
});

test("signs one selected Baidu file with only its page-session metadata", async () => {
  const requests = [];
  const client = createBaiduClient({
    fetchImpl: async (url, init) => {
      requests.push({ url: String(url), init });
      if (String(url).includes("/share/verify")) return jsonResponse({ errno: 0 });
      if (String(url).includes("/share/tplconfig")) {
        return jsonResponse({ errno: 0, data: { sign: "page-sign", timestamp: "1700000000" } });
      }
      if (String(url).includes("/api/sharedownload")) {
        return jsonResponse({ errno: 0, list: [{ dlink: "https://d.pcs.baidu.com/file?auth=signed" }] });
      }
      throw new Error(`unexpected URL: ${url}`);
    },
    pageData: { ...pageData, baiduId: "baidu-device-id", sekey: "page-sekey" },
    shareUrl: SHARE_URL
  });

  const resolved = await client.resolveFile({ fid: "file-1", name: "trailer.mp4", size: 12 });

  assert.equal(resolved.downloadUrl, "https://d.pcs.baidu.com/file?auth=signed");
  const template = requests.find((request) => request.url.includes("/share/tplconfig"));
  const templateUrl = new URL(template.url);
  assert.equal(templateUrl.searchParams.get("surl"), "1QIwH3ZjVFbLoSP54NKcXCQ$bdstoken=page-token");
  assert.equal(templateUrl.searchParams.get("bdstoken"), null);
  assert.equal(templateUrl.searchParams.get("logid"), "YmFpZHUtZGV2aWNlLWlk");
  const signing = requests.at(-1);
  assert.equal(new URL(signing.url).pathname, "/api/sharedownload");
  assert.equal(new URL(signing.url).searchParams.get("bdstoken"), "page-token");
  assert.equal(new URL(signing.url).searchParams.get("logid"), "YmFpZHUtZGV2aWNlLWlk");
  assert.match(signing.init.body, /primaryid=15842440208/);
  assert.match(signing.init.body, /fid_list=%5B%22file-1%22%5D/);
  assert.match(signing.init.body, /extra=%7B%22sekey%22%3A%22page-sekey%22%7D/);
  assert.equal(signing.init.credentials, "include");
});

test("does not reverify a share when signing an item selected on the verified Baidu page", async () => {
  const requests = [];
  const client = createBaiduClient({
    fetchImpl: async (url, init) => {
      requests.push({ url: String(url), init });
      if (String(url).includes("/share/tplconfig")) {
        return jsonResponse({ errno: 0, data: { sign: "page-sign", timestamp: "1700000000" } });
      }
      if (String(url).includes("/api/sharedownload")) {
        return jsonResponse({ errno: 0, list: [{ dlink: "https://d.pcs.baidu.com/file?auth=signed" }] });
      }
      throw new Error(`unexpected URL: ${url}`);
    },
    pageData,
    selectedItems: () => [{
      fs_id: "file-1", server_filename: "Neon Abyss.exe", isdir: 0, size: 912_000_000
    }],
    shareUrl: SHARE_URL
  });

  const resolved = await client.resolveFile({ fid: "file-1", name: "Neon Abyss.exe", size: 912_000_000 });

  assert.equal(resolved.downloadUrl, "https://d.pcs.baidu.com/file?auth=signed");
  assert.equal(requests.some((request) => request.url.includes("/share/verify")), false);
  assert.equal(requests.some((request) => request.url.includes("/api/sharedownload")), true);
});

test("reports Baidu personal-storage limits without creating a link", async () => {
  const client = createBaiduClient({
    fetchImpl: async (url) => {
      if (String(url).includes("/share/verify")) return jsonResponse({ errno: 0 });
      if (String(url).includes("/share/tplconfig")) {
        return jsonResponse({ errno: 0, data: { sign: "page-sign", timestamp: "1700000000" } });
      }
      return jsonResponse({ errno: -20, errmsg: "Please save to your netdisk before downloading" });
    },
    pageData,
    shareUrl: SHARE_URL
  });

  await assert.rejects(
    client.resolveFile({ fid: "large", name: "large.mp4", size: 2_000_000_000 }),
    (error) =>
      error?.code === "BAIDU_FILE_SIZE_LIMIT" &&
      error?.retryable === false &&
      error.message.includes("百度服务端未为该分享文件签发直链") &&
      error.message.includes("百度官方允许的下载方式")
  );
});

test("classifies a string sharedownload list as a non-retryable direct-link limit", async () => {
  const rejectedMessage = "This file exceeds the direct download limit. Save it to your netdisk first.";
  const client = createBaiduClient({
    fetchImpl: async (url) => {
      if (String(url).includes("/share/verify")) return jsonResponse({ errno: 0 });
      if (String(url).includes("/share/tplconfig")) {
        return jsonResponse({ errno: 0, data: { sign: "page-sign", timestamp: "1700000000" } });
      }
      return jsonResponse({ errno: 0, list: rejectedMessage });
    },
    pageData,
    shareUrl: SHARE_URL
  });

  await assert.rejects(
    client.resolveFile({ fid: "large", name: "large.mp4", size: 2_000_000_000 }),
    (error) =>
      error?.code === "BAIDU_FILE_SIZE_LIMIT" &&
      error?.category === "limit" &&
      error?.retryable === false &&
      error.message.includes("百度服务端未为该分享文件签发直链") &&
      !error.message.includes(rejectedMessage) &&
      !error.message.includes("page-token")
  );
});

test("reports redacted page-session diagnostics when Baidu rejects a signed link", async () => {
  const client = createBaiduClient({
    fetchImpl: async (url) => {
      if (String(url).includes("/share/verify")) return jsonResponse({ errno: 0 });
      if (String(url).includes("/share/tplconfig")) {
        return jsonResponse({ errno: 0, data: { sign: "page-sign", timestamp: "1700000000" } });
      }
      return jsonResponse({ errno: 2 });
    },
    pageData: { ...pageData, baiduId: "baidu-device-id" },
    shareUrl: SHARE_URL
  });

  await assert.rejects(
    client.resolveFile({ fid: "file-1", name: "trailer.mp4", size: 12 }),
    (error) =>
      error?.code === "BAIDU_PASSCODE_INVALID" &&
      error.message.includes("shareId=已读取") &&
      error.message.includes("sekey=缺失") &&
      !error.message.includes("page-token")
  );
});

test("reports the template-signing stage when Baidu rejects template metadata", async () => {
  const client = createBaiduClient({
    fetchImpl: async (url) => {
      if (String(url).includes("/share/tplconfig")) return jsonResponse({ errno: 2 });
      throw new Error(`unexpected URL: ${url}`);
    },
    pageData: { ...pageData, baiduId: "baidu-device-id" },
    selectedItems: () => [{
      fs_id: "file-1", server_filename: "Neon Abyss.exe", isdir: 0, size: 912_000_000
    }],
    shareUrl: SHARE_URL
  });

  await assert.rejects(
    client.resolveFile({ fid: "file-1", name: "Neon Abyss.exe", size: 912_000_000 }),
    (error) =>
      error?.code === "BAIDU_PASSCODE_INVALID" &&
      error.message.includes("签链阶段：模板配置") &&
      error.message.includes("shareId=已读取") &&
      !error.message.includes("page-token")
  );
});


test("reports the raw errno and HTTP status for an unrecognized signing rejection", async () => {
  const client = createBaiduClient({
    fetchImpl: async (url) => {
      if (String(url).includes("/share/verify")) return jsonResponse({ errno: 0 });
      if (String(url).includes("/share/tplconfig")) {
        return jsonResponse({ errno: 0, data: { sign: "page-sign", timestamp: "1700000000" } });
      }
      return jsonResponse({ errno: -19, errmsg: "未知错误" });
    },
    pageData: { ...pageData, baiduId: "baidu-device-id" },
    shareUrl: SHARE_URL
  });

  await assert.rejects(
    client.resolveFile({ fid: "file-1", name: "trailer.mp4", size: 12 }),
    (error) =>
      error?.code === "BAIDU_REQUEST_FAILED" &&
      error?.apiCode === -19 &&
      error?.status === 200 &&
      error.message.includes("errno：-19") &&
      error.message.includes("HTTP 200") &&
      error.message.includes("签链阶段：下载链接") &&
      !error.message.includes("page-token")
  );
});

test("retries a stale -20 signing rejection once with a fresh template", async () => {
  const requests = [];
  const client = createBaiduClient({
    fetchImpl: async (url) => {
      requests.push(String(url));
      if (String(url).includes("/share/verify")) return jsonResponse({ errno: 0 });
      if (String(url).includes("/share/tplconfig")) {
        const count = requests.filter((item) => item.includes("/share/tplconfig")).length;
        return jsonResponse({
          errno: 0,
          data: {
            sign: count === 1 ? "stale-sign" : "fresh-sign",
            timestamp: count === 1 ? "1700000000" : "1700000100"
          }
        });
      }
      if (String(url).includes("/api/sharedownload")) {
        const count = requests.filter((item) => item.includes("/api/sharedownload")).length;
        if (count === 1) return jsonResponse({ errno: -20, errmsg: "文件不存在或已失效" });
        return jsonResponse({ errno: 0, list: [{ dlink: "https://d.pcs.baidu.com/file?auth=retried" }] });
      }
      throw new Error(`unexpected URL: ${url}`);
    },
    pageData: { ...pageData, baiduId: "baidu-device-id" },
    shareUrl: SHARE_URL
  });

  const resolved = await client.resolveFile({ fid: "file-1", name: "trailer.mp4", size: 12 });

  assert.equal(resolved.downloadUrl, "https://d.pcs.baidu.com/file?auth=retried");
  assert.equal(requests.filter((item) => item.includes("/share/tplconfig")).length, 2);
  assert.equal(requests.filter((item) => item.includes("/api/sharedownload")).length, 2);
});

test("maps a persistent -20 signing rejection to a personal-disk fallback error", async () => {
  const client = createBaiduClient({
    fetchImpl: async (url) => {
      if (String(url).includes("/share/verify")) return jsonResponse({ errno: 0 });
      if (String(url).includes("/share/tplconfig")) {
        return jsonResponse({ errno: 0, data: { sign: "page-sign", timestamp: "1700000000" } });
      }
      return jsonResponse({ errno: -20, errmsg: "文件不存在或已失效" });
    },
    pageData: { ...pageData, baiduId: "baidu-device-id" },
    shareUrl: SHARE_URL
  });

  await assert.rejects(
    client.resolveFile({ fid: "file-1", name: "trailer.mp4", size: 12 }),
    (error) =>
      error?.code === "BAIDU_SHARE_FILE_UNAVAILABLE" &&
      error?.category === "limit" &&
      error?.retryable === true &&
      error?.apiCode === -20 &&
      error.message.includes("从个人网盘解析") &&
      error.message.includes("签链阶段：下载链接") &&
      !error.message.includes("page-token")
  );
});

test("maps the Baidu file-size errno to a direct-link limit", async () => {
  const client = createBaiduClient({
    fetchImpl: async (url) => {
      if (String(url).includes("/share/verify")) return jsonResponse({ errno: 0 });
      if (String(url).includes("/share/tplconfig")) {
        return jsonResponse({ errno: 0, data: { sign: "page-sign", timestamp: "1700000000" } });
      }
      return jsonResponse({ errno: 105, errmsg: "The file is too large to download directly." });
    },
    pageData,
    shareUrl: SHARE_URL
  });

  await assert.rejects(
    client.resolveFile({ fid: "large", name: "large.mp4", size: 2_000_000_000 }),
    (error) =>
      error?.code === "BAIDU_FILE_SIZE_LIMIT" &&
      error?.category === "limit" &&
      error?.retryable === false &&
      error.message.includes("百度限制该文件的直链下载大小或容量")
  );
});
test("keeps the error details when one shared directory cannot be read", async () => {
  const client = createBaiduClient({
    fetchImpl: async (url) => {
      const parsed = new URL(url);
      if (parsed.pathname === "/share/verify") return jsonResponse({ errno: 0 });
      if (parsed.pathname === "/share/list" && parsed.searchParams.get("dir") === "/") {
        return jsonResponse({ errno: 0, list: [{
          fs_id: "folder-1", server_filename: "联机补丁", path: "/联机补丁", isdir: 1, size: 0
        }] });
      }
      return jsonResponse({ errno: -20, errmsg: "该目录暂不可访问" });
    },
    pageData,
    shareUrl: SHARE_URL
  });

  const result = await client.scanShare();

  assert.deepEqual(result.failures, [{
    fid: "/联机补丁",
    path: "联机补丁",
    message: "该目录暂不可访问",
    code: "BAIDU_REQUEST_FAILED",
    apiCode: -20,
    status: 200
  }]);
});

test("searches the personal netdisk by file name and size", async () => {
  const requests = [];
  const client = createBaiduClient({
    fetchImpl: async (url, init) => {
      requests.push({ url: String(url), init });
      const parsed = new URL(url);
      assert.equal(parsed.pathname, "/rest/2.0/xpan/file");
      assert.equal(parsed.searchParams.get("method"), "list");
      assert.equal(parsed.searchParams.get("dir"), "/");
      assert.equal(parsed.searchParams.get("showempty"), "1");
      assert.equal(parsed.searchParams.get("access_token"), "oauth-token");
      assert.equal(parsed.searchParams.get("bdstoken"), null);
      assert.equal(parsed.searchParams.get("logid"), null);
      assert.equal(parsed.searchParams.get("app_id"), null);
      assert.equal(parsed.searchParams.get("channel"), null);
      assert.equal(parsed.searchParams.get("clienttype"), null);
      return jsonResponse({ errno: 0, list: [
        { fs_id: "personal-1", server_filename: "Neon Abyss.exe", isdir: 0, size: 912_000_000, path: "/Neon Abyss.exe" },
        { fs_id: "personal-2", server_filename: "Neon Abyss.exe", isdir: 0, size: 100, path: "/old/Neon Abyss.exe" }
      ] });
    },
    pageData,
    shareUrl: SHARE_URL
  });

  const result = await client.searchPersonalFiles({ name: "Neon Abyss.exe", size: 912_000_000, accessToken: "oauth-token" });

  assert.equal(result.found, true);
  assert.equal(result.fsid, "personal-1");
  assert.equal(result.matchedBy, "name-size");
  assert.equal(requests[0].init.headers["User-Agent"], "pan.baidu.com");
  assert.equal(requests[0].init.headers.Referer, "https://pan.baidu.com/");
  assert.equal(requests[0].init.credentials, "include");
});

test("recurses into personal-disk directories to find a saved file", async () => {
  const requests = [];
  const client = createBaiduClient({
    fetchImpl: async (url, init) => {
      requests.push({ url: String(url), init });
      const parsed = new URL(url);
      const dir = parsed.searchParams.get("dir");
      if (dir === "/") {
        return jsonResponse({ errno: 0, list: [{
          fs_id: "folder-1", server_filename: "movies", path: "/movies", isdir: 1, size: 0
        }] });
      }
      assert.equal(dir, "/movies");
      return jsonResponse({ errno: 0, list: [{
        fs_id: "nested-1", server_filename: "Neon Abyss.exe", isdir: 0, size: 912_000_000, path: "/movies/Neon Abyss.exe"
      }] });
    },
    pageData,
    shareUrl: SHARE_URL
  });

  const result = await client.searchPersonalFiles({
    name: "Neon Abyss.exe", size: 912_000_000, accessToken: "oauth-token"
  });

  assert.equal(result.found, true);
  assert.equal(result.fsid, "nested-1");
  assert.equal(result.path, "/movies/Neon Abyss.exe");
  assert.equal(result.matchedBy, "name-size");
  assert.equal(requests.length, 2);
});

test("falls back to a name match when the saved personal file size differs", async () => {
  const client = createBaiduClient({
    fetchImpl: async () => jsonResponse({ errno: 0, list: [
      { fs_id: "personal-9", server_filename: "Neon Abyss.exe", isdir: 0, size: 900_000_000, path: "/Neon Abyss.exe" }
    ] }),
    pageData,
    shareUrl: SHARE_URL
  });

  const result = await client.searchPersonalFiles({ name: "Neon Abyss.exe", size: 912_000_000, accessToken: "oauth-token" });

  assert.equal(result.found, true);
  assert.equal(result.fsid, "personal-9");
  assert.equal(result.matchedBy, "name");
});

test("reports a missing personal-disk file without throwing", async () => {
  const client = createBaiduClient({
    fetchImpl: async () => jsonResponse({ errno: 0, list: [] }),
    pageData,
    shareUrl: SHARE_URL
  });

  const result = await client.searchPersonalFiles({ name: "missing.exe", size: 10, accessToken: "oauth-token" });

  assert.equal(result.found, false);
  assert.equal(result.fsid, "");
});

test("signs a personal-disk file through filemetas", async () => {
  const requests = [];
  const client = createBaiduClient({
    fetchImpl: async (url, init) => {
      requests.push({ url: String(url), init });
      const parsed = new URL(url);
      assert.equal(parsed.pathname, "/rest/2.0/xpan/multimedia");
      assert.equal(parsed.searchParams.get("method"), "filemetas");
      assert.equal(parsed.searchParams.get("dlink"), "1");
      assert.equal(parsed.searchParams.get("access_token"), "oauth-token");
      assert.equal(parsed.searchParams.get("bdstoken"), null);
      assert.equal(parsed.searchParams.get("logid"), null);
      assert.equal(parsed.searchParams.get("app_id"), null);
      assert.deepEqual(JSON.parse(parsed.searchParams.get("fsids")), [123456789]);
      return jsonResponse({ errno: 0, list: [{
        fs_id: 123456789,
        server_filename: "Neon Abyss.exe",
        size: 912_000_000,
        path: "/Neon Abyss.exe",
        dlink: "https://d.pcs.baidu.com/file?auth=personal"
      }] });
    },
    pageData,
    shareUrl: SHARE_URL
  });

  const result = await client.resolvePersonalFile({ fsid: "123456789", accessToken: "oauth-token" });

  assert.equal(result.fsid, "123456789");
  assert.equal(result.downloadUrl, "https://d.pcs.baidu.com/file?auth=personal");
  assert.equal(requests[0].init.headers["User-Agent"], "pan.baidu.com");
});

test("maps a missing personal-disk file to a clear not-found error", async () => {
  const client = createBaiduClient({
    fetchImpl: async () => jsonResponse({ errno: 2, errmsg: "file not found" }),
    pageData,
    shareUrl: SHARE_URL
  });

  await assert.rejects(
    client.resolvePersonalFile({ fsid: "123456789", accessToken: "oauth-token" }),
    (error) =>
      error?.code === "BAIDU_PERSONAL_FILE_NOT_FOUND" &&
      error?.retryable === true &&
      error.message.includes("个人网盘中未找到") &&
      error.message.includes("个人盘阶段：签链") &&
      !error.message.includes("提取码")
  );
});

test("keeps an out-of-range personal-disk fsid as a string for filemetas", async () => {
  let fsidsParam = null;
  const client = createBaiduClient({
    fetchImpl: async (url) => {
      fsidsParam = JSON.parse(new URL(url).searchParams.get("fsids"));
      return jsonResponse({ errno: 0, list: [] });
    },
    pageData,
    shareUrl: SHARE_URL
  });

  await assert.rejects(
    client.resolvePersonalFile({ fsid: "9007199254740993", accessToken: "oauth-token" }),
    (error) => error?.code === "BAIDU_PERSONAL_SIGN_EMPTY"
  );
  assert.deepEqual(fsidsParam, ["9007199254740993"]);
});

test("maps an expired personal-disk token to a clear login error", async () => {
  const client = createBaiduClient({
    fetchImpl: async () => jsonResponse({ errno: 9019, errmsg: "token expired" }),
    pageData,
    shareUrl: SHARE_URL
  });

  await assert.rejects(
    client.resolvePersonalFile({ fsid: "personal-1", accessToken: "oauth-token" }),
    (error) =>
      error?.code === "BAIDU_PERSONAL_SESSION_REQUIRED" &&
      error?.retryable === true &&
      error.message.includes("登录态或访问令牌已失效") &&
      error.message.includes("个人盘阶段：签链")
  );
});

test("requires an OAuth token for personal-disk operations", async () => {
  const client = createBaiduClient({
    fetchImpl: async () => jsonResponse({ errno: 0, list: [] }),
    pageData: { shareId: "1", shareUk: "2" },
    shareUrl: SHARE_URL
  });

  await assert.rejects(
    client.searchPersonalFiles({ name: "x.exe" }),
    (error) =>
      error?.code === "BAIDU_PERSONAL_TOKEN_REQUIRED" &&
      error.message.includes("尚未授权")
  );
});

test("transfers share files to the personal disk with the page session", async () => {
  const calls = [];
  const client = createBaiduClient({
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), init });
      return jsonResponse({ errno: 0 });
    },
    pageData,
    shareUrl: SHARE_URL
  });

  const result = await client.transferShareFiles({ fsIds: [111, 222] });

  assert.equal(calls.length, 1);
  const url = new URL(calls[0].url);
  assert.equal(url.pathname, "/share/transfer");
  const body = new URLSearchParams(calls[0].init.body);
  assert.equal(body.get("shareid"), "15842440208");
  assert.equal(body.get("from"), "3795641812");
  assert.equal(body.get("bdstoken"), "page-token");
  assert.equal(body.get("item_num"), "2");
  assert.deepEqual(JSON.parse(body.get("fs_id")), [111, 222]);
  assert.equal(result.errno, 0);
  assert.equal(result.transferred, 2);
});

test("renames a personal-disk file through filemanager", async () => {
  const calls = [];
  const client = createBaiduClient({
    fetchImpl: async (url, init) => {
      calls.push({ url: String(url), init });
      return jsonResponse({ errno: 0 });
    },
    pageData,
    shareUrl: SHARE_URL
  });

  const result = await client.renameFile({ path: "/movie.mp4", newname: "movie.mp4.txt" });

  assert.equal(calls.length, 1);
  const url = new URL(calls[0].url);
  assert.equal(url.pathname, "/api/filemanager");
  assert.equal(url.searchParams.get("opera"), "rename");
  const body = new URLSearchParams(calls[0].init.body);
  assert.equal(body.get("async"), "0");
  assert.deepEqual(JSON.parse(body.get("filelist")), [{ path: "/movie.mp4", newname: "movie.mp4.txt" }]);
  assert.equal(body.get("bdstoken"), "page-token");
  assert.equal(result.errno, 0);
});
