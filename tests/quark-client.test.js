import assert from "node:assert/strict";
import test from "node:test";

import { createQuarkClient } from "../src/core/quark-client.js";
import { toUserError } from "../src/core/errors.js";

function jsonResponse(body, { ok = true, status = 200 } = {}) {
  return {
    ok,
    status,
    async json() {
      return body;
    }
  };
}

function folder(fid, name, parentFid = "0") {
  return {
    fid,
    file_name: name,
    file_type: 0,
    dir: true,
    size: 0,
    pdir_fid: parentFid,
    share_fid_token: `${fid}-token`
  };
}

function file(fid, name, parentFid, size) {
  return {
    fid,
    file_name: name,
    file_type: 1,
    dir: false,
    size,
    pdir_fid: parentFid,
    share_fid_token: `${fid}-token`
  };
}

test("uses one same-session token and recursively scans the share", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), init });
    const parsed = new URL(url);
    if (parsed.pathname.endsWith("/token")) {
      return jsonResponse({ code: 0, data: { stoken: "live-token" } });
    }
    if (parsed.pathname.endsWith("/detail")) {
      const parentFid = parsed.searchParams.get("pdir_fid");
      const page = Number(parsed.searchParams.get("_page"));
      if (parentFid === "0") {
        return jsonResponse({ code: 0, data: { list: [folder("movie", "我不是药神")] }, metadata: { _total: 1 } });
      }
      if (page === 1) {
        return jsonResponse({
          code: 0,
          data: { list: [file("video", "我不是药神.mp4", "movie", 2571985844)] },
          metadata: { _total: 2 }
        });
      }
      return jsonResponse({
        code: 0,
        data: { list: [file("poster", "海报.jpg", "movie", 151491)] },
        metadata: { _total: 2 }
      });
    }
    throw new Error(`unexpected URL: ${url}`);
  };
  const client = createQuarkClient({
    fetchImpl,
    shareUrl: "https://pan.quark.cn/s/dfab107b0f9c#/list/share"
  });

  const result = await client.scanShare({ pageSize: 1 });

  assert.equal(result.files.length, 2);
  assert.equal(calls.filter((call) => call.url.includes("/token?")).length, 1);
  assert.equal(calls.every((call) => call.init.credentials === "include"), true);
  assert.equal(result.files[0].relativePath, "我不是药神/我不是药神.mp4");
  assert.equal(result.files[1].relativePath, "我不是药神/海报.jpg");
});

test("resolves one verified direct link for one scanned file", async () => {
  const requests = [];
  const expected = {
    fid: "poster",
    name: "海报.jpg",
    isDirectory: false,
    size: 151491,
    parentFid: "movie",
    shareFidToken: "poster-token",
    relativePath: "我不是药神/海报.jpg"
  };
  const fetchImpl = async (url, init) => {
    requests.push({ url: String(url), init });
    if (String(url).includes("/token?")) {
      return jsonResponse({ code: 0, data: { stoken: "live-token" } });
    }
    return jsonResponse({
      code: 0,
      data: [
        {
          fid: "poster",
          file_name: "海报.jpg",
          size: 151491,
          md5: "3ac390e39ecb2ca0ae1926727ee865ad",
          download_url: "https://dl-guest-zb-u.drive.quark.cn/file?auth_key=signed"
        }
      ]
    });
  };
  const client = createQuarkClient({
    fetchImpl,
    shareUrl: "https://pan.quark.cn/s/dfab107b0f9c#/list/share"
  });

  await client.ensureToken();
  const resolved = await client.resolveFile(expected);

  assert.equal(requests.length, 2);
  assert.equal(resolved.fid, expected.fid);
  assert.equal(resolved.downloadUrl.includes("auth_key=signed"), true);
  assert.deepEqual(JSON.parse(requests[1].init.body).fids, ["poster"]);
});

test("maps Quark file-size error 23018 without hiding the service limit", async () => {
  const expected = {
    fid: "video",
    name: "我不是药神.mp4",
    size: 2571985844,
    shareFidToken: "video-token"
  };
  const fetchImpl = async (url) => {
    if (String(url).includes("/token?")) {
      return jsonResponse({ code: 0, data: { stoken: "live-token" } });
    }
    return jsonResponse(
      { code: 23018, message: "download file size limit[video]" },
      { ok: false, status: 400 }
    );
  };
  const client = createQuarkClient({
    fetchImpl,
    shareUrl: "https://pan.quark.cn/s/dfab107b0f9c#/list/share"
  });
  await client.ensureToken();

  await assert.rejects(async () => {
    try {
      await client.resolveFile(expected);
    } catch (error) {
      assert.deepEqual(toUserError(error), {
        code: "QUARK_FILE_SIZE_LIMIT",
        message: "夸克限制当前文件大小，未创建下载任务",
        retryable: false
      });
      throw error;
    }
  });
});

test("probes the PC signing endpoint without exposing the signed URL", async () => {
  const requests = [];
  const target = {
    fid: "video",
    name: "我不是药神.mp4",
    size: 2571985844,
    shareFidToken: "video-token"
  };
  const fetchImpl = async (url, init) => {
    requests.push({ url: String(url), init });
    if (String(url).includes("/token?")) {
      return jsonResponse({ code: 0, data: { stoken: "live-token" } });
    }
    return jsonResponse({
      code: 0,
      data: [
        {
          fid: "video",
          file_name: "我不是药神.mp4",
          size: 2571985844,
          download_url: "https://download.quark.cn/video?auth_key=secret"
        }
      ]
    });
  };
  const client = createQuarkClient({
    fetchImpl,
    shareUrl: "https://pan.quark.cn/s/dfab107b0f9c#/list/share"
  });

  const result = await client.probePcLink(target);

  assert.equal(requests.length, 2);
  assert.equal(requests[1].url.startsWith("https://drive-pc.quark.cn/"), true);
  assert.deepEqual(result, {
    available: true,
    fid: "video",
    host: "download.quark.cn"
  });
  assert.equal("downloadUrl" in result, false);
});

test("falls back to the PC signing endpoint only after web code 23018", async () => {
  const requests = [];
  const target = {
    fid: "video",
    name: "我不是药神.mp4",
    size: 2571985844,
    shareFidToken: "video-token"
  };
  const fetchImpl = async (url, init) => {
    const requestUrl = String(url);
    requests.push({ url: requestUrl, init });
    if (requestUrl.includes("/token?")) {
      return jsonResponse({ code: 0, data: { stoken: "live-token" } });
    }
    if (requestUrl.startsWith("https://drive.quark.cn/")) {
      return jsonResponse(
        { code: 23018, message: "download file size limit[video]" },
        { ok: false, status: 400 }
      );
    }
    return jsonResponse({
      code: 0,
      data: [
        {
          fid: "video",
          file_name: "我不是药神.mp4",
          size: 2571985844,
          download_url: "https://download.quark.cn/video?auth_key=pc-signed"
        }
      ]
    });
  };
  const client = createQuarkClient({
    fetchImpl,
    shareUrl: "https://pan.quark.cn/s/dfab107b0f9c#/list/share"
  });

  const resolved = await client.resolveFile(target);

  assert.equal(requests.length, 3);
  assert.equal(requests[1].url.startsWith("https://drive.quark.cn/"), true);
  assert.equal(requests[2].url.startsWith("https://drive-pc.quark.cn/"), true);
  assert.equal(resolved.downloadUrl.includes("auth_key=pc-signed"), true);
});

test("falls back to the PC signing endpoint when the web endpoint times out", async () => {
  const requests = [];
  const target = {
    fid: "video",
    name: "我不是药神.mp4",
    size: 2571985844,
    shareFidToken: "video-token"
  };
  const fetchImpl = async (url, init) => {
    const requestUrl = String(url);
    requests.push({ url: requestUrl, init });
    if (requestUrl.includes("/token?")) {
      return jsonResponse({ code: 0, data: { stoken: "live-token" } });
    }
    if (requestUrl.startsWith("https://drive.quark.cn/")) {
      const error = new Error("aborted by timeout");
      error.name = "AbortError";
      throw error;
    }
    return jsonResponse({
      code: 0,
      data: [
        {
          fid: "video",
          file_name: "我不是药神.mp4",
          size: 2571985844,
          download_url: "https://download.quark.cn/video?auth_key=pc-signed"
        }
      ]
    });
  };
  const client = createQuarkClient({
    fetchImpl,
    shareUrl: "https://pan.quark.cn/s/dfab107b0f9c#/list/share"
  });

  const resolved = await client.resolveFile(target);

  assert.equal(requests.length, 3);
  assert.equal(requests[1].url.startsWith("https://drive.quark.cn/"), true);
  assert.equal(requests[2].url.startsWith("https://drive-pc.quark.cn/"), true);
  assert.match(requests[2].init.headers["User-Agent"], /QuarkCloudDrive/);
  assert.equal(resolved.downloadUrl.includes("auth_key=pc-signed"), true);
});

test("does not use the PC endpoint for non-size web errors", async () => {
  const requests = [];
  const fetchImpl = async (url, init) => {
    requests.push({ url: String(url), init });
    if (String(url).includes("/token?")) {
      return jsonResponse({ code: 0, data: { stoken: "live-token" } });
    }
    return jsonResponse(
      { code: 31001, message: "please login" },
      { ok: false, status: 401 }
    );
  };
  const client = createQuarkClient({
    fetchImpl,
    shareUrl: "https://pan.quark.cn/s/dfab107b0f9c#/list/share"
  });

  await assert.rejects(
    client.resolveFile({
      fid: "video",
      name: "我不是药神.mp4",
      size: 2571985844,
      shareFidToken: "video-token"
    }),
    (error) => Number(error.apiCode) === 31001
  );

  assert.equal(requests.length, 2);
  assert.equal(requests.some((request) => request.url.includes("drive-pc.quark.cn")), false);
});


test("reports a passcode-protected share with QUARK_PASSCODE_REQUIRED", async () => {
  const fetchImpl = async (url) => {
    if (String(url).includes("/token?")) {
      return jsonResponse(
        { code: 32002, message: "需要提取码" },
        { ok: false, status: 401 }
      );
    }
    throw new Error(`unexpected URL: ${url}`);
  };
  const client = createQuarkClient({
    fetchImpl,
    shareUrl: "https://pan.quark.cn/s/dfab107b0f9c"
  });

  await assert.rejects(
    () => client.scanShare(),
    (error) => {
      assert.equal(error.code, "QUARK_PASSCODE_REQUIRED");
      assert.equal(error.category, "auth");
      assert.equal(error.retryable, false);
      return true;
    }
  );
});

test("sends the passcode on the token request and scans successfully", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).includes("/token?")) {
      const body = JSON.parse(init.body);
      if (body.passcode !== "1234") {
        return jsonResponse({ code: 32002, message: "需要提取码" }, { ok: false, status: 401 });
      }
      return jsonResponse({ code: 0, data: { stoken: "live-token" } });
    }
    if (String(url).includes("/detail")) {
      return jsonResponse({ code: 0, data: { list: [] }, metadata: { _total: 0 } });
    }
    throw new Error(`unexpected URL: ${url}`);
  };
  const client = createQuarkClient({
    fetchImpl,
    shareUrl: "https://pan.quark.cn/s/dfab107b0f9c"
  });

  const result = await client.scanShare({ passcode: "1234" });
  assert.equal(result.files.length, 0);
  assert.equal(JSON.parse(calls[0].init.body).passcode, "1234");
});


test("saves share files to the personal disk with pwd and stoken", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).includes("/token?")) {
      return jsonResponse({ code: 0, data: { stoken: "live-token" } });
    }
    if (String(url).includes("/sharepage/save")) {
      return jsonResponse({ code: 0, data: { task_id: "task-1" } });
    }
    throw new Error(`unexpected URL: ${url}`);
  };
  const client = createQuarkClient({ fetchImpl, shareUrl: "https://pan.quark.cn/s/dfab107b0f9c" });

  const result = await client.saveShareFiles({ fileIds: ["f1", "f2"] });

  assert.equal(result.taskId, "task-1");
  const saveCall = calls.find((c) => c.url.includes("/sharepage/save"));
  const body = JSON.parse(saveCall.init.body);
  assert.deepEqual(body.fid_list, ["f1", "f2"]);
  assert.equal(body.pwd_id, "dfab107b0f9c");
  assert.equal(body.stoken, "live-token");
  assert.equal(body.scene, "link");
  assert.equal(body.to_pdir_fid, "0");
});

test("lists personal-disk files and resolves a personal download link", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).includes("/token?")) {
      return jsonResponse({ code: 0, data: { stoken: "live-token" } });
    }
    if (String(url).includes("/file/list")) {
      return jsonResponse({
        code: 0,
        data: { list: [{ fid: "saved-1", file_name: "movie.mp4", size: 100, dir: false }] },
        metadata: { _total: 1 }
      });
    }
    if (String(url).includes("/file/download")) {
      return jsonResponse({
        code: 0,
        data: [{ fid: "saved-1", file_name: "movie.mp4", size: 100, download_url: "https://download.quark.cn/saved" }]
      });
    }
    throw new Error(`unexpected URL: ${url}`);
  };
  const client = createQuarkClient({ fetchImpl, shareUrl: "https://pan.quark.cn/s/dfab107b0f9c" });

  const list = await client.listPersonalFiles({ pdirFid: "0" });
  assert.equal(list.items[0].fid, "saved-1");
  const resolved = await client.resolvePersonalDownload({ fid: "saved-1" });
  assert.equal(resolved.downloadUrl, "https://download.quark.cn/saved");
  assert.equal(resolved.name, "movie.mp4");
});
