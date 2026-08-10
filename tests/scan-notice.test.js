import assert from "node:assert/strict";
import test from "node:test";

import { getFolderFailureNotice, getScanNotice } from "../src/content/scan-notice.js";

test("shows a login instruction when scanning requires a cloud-drive session", () => {
  const notice = getScanNotice({ code: "BAIDU_SESSION_REQUIRED" });

  assert.deepEqual(notice, {
    title: "扫描文件列表失败",
    message: "未检测到有效的网盘登录状态。请先在当前页面登录网盘账号，完成后刷新页面，再重新扫描。",
    retry: true
  });
});

test("shows the original reason for scan failures unrelated to login", () => {
  const notice = getScanNotice({
    code: "BAIDU_PASSCODE_INVALID",
    message: "百度分享提取码错误或已失效"
  });

  assert.deepEqual(notice, {
    title: "扫描文件列表失败",
    message: "百度分享提取码错误或已失效",
    retry: true
  });
});

test("identifies failed directories with their Baidu error code", () => {
  const notice = getFolderFailureNotice([{
    path: "联机补丁",
    message: "该目录暂不可访问",
    apiCode: -20
  }]);

  assert.deepEqual(notice, {
    title: "1 个目录读取失败",
    message: "联机补丁：该目录暂不可访问（百度错误码 -20）"
  });
});


test("offers a passcode input for passcode-protected Quark shares", () => {
  const notice = getScanNotice({ code: "QUARK_PASSCODE_REQUIRED" });

  assert.equal(notice.passcodeRequired, true);
  assert.equal(notice.retry, true);
  assert.match(notice.message, /提取码/);
});
