import assert from "node:assert/strict";
import test from "node:test";

import * as quarkContract from "../src/core/quark-contract.js";
import {
  buildDetailRequest,
  buildDownloadRequest,
  buildTokenRequest,
  normalizeShareItem,
  parseShareId,
  validateResolvedFile
} from "../src/core/quark-contract.js";

test("parses a Quark share id from the live share URL", () => {
  assert.equal(
    parseShareId("https://pan.quark.cn/s/dfab107b0f9c#/list/share"),
    "dfab107b0f9c"
  );
});

test("rejects URLs that are not Quark share pages", () => {
  assert.throws(() => parseShareId("https://example.com/s/abc"), /夸克分享链接/);
});

test("builds the verified token request", () => {
  assert.deepEqual(buildTokenRequest("dfab107b0f9c"), {
    url: "https://drive.quark.cn/1/clouddrive/share/sharepage/token?pr=ucpro&fr=pc",
    init: {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json;charset=UTF-8" },
      body: JSON.stringify({
        pwd_id: "dfab107b0f9c",
        passcode: "",
        support_visit_limit_private_share: true
      })
    }
  });
});

test("builds a paginated detail request", () => {
  const request = buildDetailRequest({
    pwdId: "dfab107b0f9c",
    stoken: "share-token",
    parentFid: "folder-fid",
    page: 2,
    pageSize: 100
  });
  const url = new URL(request.url);

  assert.equal(request.init.method, "GET");
  assert.equal(request.init.credentials, "include");
  assert.equal(url.pathname, "/1/clouddrive/share/sharepage/detail");
  assert.equal(url.searchParams.get("pwd_id"), "dfab107b0f9c");
  assert.equal(url.searchParams.get("stoken"), "share-token");
  assert.equal(url.searchParams.get("pdir_fid"), "folder-fid");
  assert.equal(url.searchParams.get("_page"), "2");
  assert.equal(url.searchParams.get("_size"), "100");
});

test("builds one direct-link request for one share file", () => {
  const file = {
    fid: "file-fid",
    shareFidToken: "file-token"
  };
  const request = buildDownloadRequest({
    pwdId: "dfab107b0f9c",
    stoken: "share-token",
    file
  });

  assert.equal(
    request.url,
    "https://drive.quark.cn/1/clouddrive/file/download?pr=ucpro&fr=pc"
  );
  assert.deepEqual(JSON.parse(request.init.body), {
    fids: ["file-fid"],
    pwd_id: "dfab107b0f9c",
    stoken: "share-token",
    fids_token: ["file-token"]
  });
});

test("builds a LinkSwift-compatible PC signing request", () => {
  const request = quarkContract.buildPcDownloadRequest({
    pwdId: "dfab107b0f9c",
    stoken: "share-token",
    file: {
      fid: "video-fid",
      shareFidToken: "video-token"
    }
  });

  assert.equal(
    request.url,
    "https://drive-pc.quark.cn/1/clouddrive/file/download?entry=ft&fr=pc&pr=ucpro"
  );
  assert.equal(request.init.method, "POST");
  assert.equal(request.init.credentials, "include");
  assert.match(request.init.headers["User-Agent"], /QuarkCloudDrive\/3\.31\.0/);
  assert.deepEqual(JSON.parse(request.init.body), {
    fids: ["video-fid"],
    fids_token: ["video-token"],
    pwd_id: "dfab107b0f9c",
    stoken: "share-token"
  });
});

test("normalizes a share-list file without losing its identity", () => {
  assert.deepEqual(
    normalizeShareItem(
      {
        fid: "image-fid",
        file_name: "海报.jpg",
        file_type: 1,
        dir: false,
        size: 151491,
        pdir_fid: "folder-fid",
        share_fid_token: "image-token"
      },
      "我不是药神"
    ),
    {
      fid: "image-fid",
      name: "海报.jpg",
      isDirectory: false,
      size: 151491,
      parentFid: "folder-fid",
      shareFidToken: "image-token",
      relativePath: "我不是药神/海报.jpg"
    }
  );
});

test("validates a signed direct link against the requested file", () => {
  const expected = {
    fid: "image-fid",
    name: "海报.jpg",
    size: 151491,
    relativePath: "我不是药神/海报.jpg"
  };
  const resolved = validateResolvedFile(expected, {
    fid: "image-fid",
    file_name: "海报.jpg",
    size: 151491,
    md5: "3ac390e39ecb2ca0ae1926727ee865ad",
    download_url:
      "https://dl-guest-zb-u.drive.quark.cn/path?auth_key=signed-value"
  });

  assert.deepEqual(resolved, {
    ...expected,
    md5: "3ac390e39ecb2ca0ae1926727ee865ad",
    downloadUrl:
      "https://dl-guest-zb-u.drive.quark.cn/path?auth_key=signed-value"
  });
});

test("accepts a signed direct link on another Quark subdomain", () => {
  const expected = {
    fid: "image-fid",
    name: "海报.jpg",
    size: 151491,
    relativePath: "我不是药神/海报.jpg"
  };

  const resolved = validateResolvedFile(expected, {
    fid: "image-fid",
    file_name: "海报.jpg",
    size: 151491,
    download_url: "https://download.quark.cn/path?auth_key=signed-value"
  });

  assert.equal(
    resolved.downloadUrl,
    "https://download.quark.cn/path?auth_key=signed-value"
  );
});

test("rejects a direct link whose identity or host does not match", () => {
  const expected = { fid: "file-fid", name: "video.mp4", size: 100 };

  assert.throws(
    () =>
      validateResolvedFile(expected, {
        fid: "other-fid",
        file_name: "video.mp4",
        size: 100,
        download_url: "https://dl.drive.quark.cn/file"
      }),
    /文件标识不一致/
  );
  assert.throws(
    () =>
      validateResolvedFile(expected, {
        fid: "file-fid",
        file_name: "video.mp4",
        size: 100,
        download_url: "https://example.com/file"
      }),
    /下载地址不属于夸克（example\.com）/
  );
});
