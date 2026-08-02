import assert from "node:assert/strict";
import test from "node:test";

import {
  createBaiduNativeDownloadDiagnostics,
  readBaiduPageData,
  readBaiduPasscode,
  readBaiduSelectedItems
} from "../src/page/baidu-bridge.js";

function response(body, status = 200) {
  return {
    status,
    clone() { return response(body, status); },
    async json() { return body; }
  };
}

test("unwraps Baidu share metadata from the live locals store", () => {
  const pageData = readBaiduPageData({
    currentSekey: "page-sekey",
    document: { cookie: "BAIDUID=baidu-device-id; other=value" },
    locals: {
      dump() {
        return {
          bdstoken: { value: "page-token" },
          jsToken: { value: "page-js-token" },
          share_uk: { value: "3795641812" },
          shareid: { value: "15842440208" }
        };
      }
    }
  });

  assert.deepEqual(pageData, {
    bdstoken: "page-token",
    baiduId: "baidu-device-id",
    jsToken: "page-js-token",
    logid: "",
    sekey: "page-sekey",
    shareId: "15842440208",
    shareUk: "3795641812"
  });
});

test("recovers the passcode from the same-origin share URL before Baidu redirects", () => {
  const passcode = readBaiduPasscode({
    document: {
      referrer: "https://pan.baidu.com/s/1QIwH3ZjVFbLoSP54NKcXCQ?pwd=81v5"
    },
    location: {
      href: "https://pan.baidu.com/share/init?surl=QIwH3ZjVFbLoSP54NKcXCQ"
    }
  });

  assert.equal(passcode, "81v5");
});

test("does not use a passcode from another origin", () => {
  const passcode = readBaiduPasscode({
    document: { referrer: "https://example.com/?pwd=wrong" },
    location: { href: "https://pan.baidu.com/share/init?surl=QIwH3ZjVFbLoSP54NKcXCQ" }
  });

  assert.equal(passcode, "");
});

test("reads a passcode retained by the current Baidu share page", () => {
  const passcode = readBaiduPasscode({
    locals: new Map([["sharePwd", "81v5"]]),
    document: { referrer: "" },
    location: { href: "https://pan.baidu.com/share/init?surl=QIwH3ZjVFbLoSP54NKcXCQ" }
  });

  assert.equal(passcode, "81v5");
});

test("reads the verified passcode from Baidu's share local storage entry", () => {
  const passcode = readBaiduPasscode({
    localStorage: new Map([["QIwH3ZjVFbLoSP54NKcXCQ_pwd", "81v5"]]),
    document: { referrer: "" },
    location: { href: "https://pan.baidu.com/share/init?surl=QIwH3ZjVFbLoSP54NKcXCQ" }
  });

  assert.equal(passcode, "81v5");
});

test("reads the files selected in the current Baidu share page", () => {
  const selected = readBaiduSelectedItems({
    document: {
      querySelector(selector) {
        if (selector !== ".file-list") return null;
        return {
          __vue__: {
            allFileList: [
              { fs_id: "folder-1", server_filename: "联机补丁", isdir: 1, selected: true },
              { fs_id: "file-1", server_filename: "Neon Abyss.exe", isdir: 0, size: 912_000_000, selected: true },
              { fs_id: "file-2", server_filename: "未选中文件.txt", isdir: 0, selected: false }
            ]
          }
        };
      }
    }
  });

  assert.deepEqual(selected, [
    { fs_id: "folder-1", server_filename: "联机补丁", isdir: 1, size: 0, path: "" },
    { fs_id: "file-1", server_filename: "Neon Abyss.exe", isdir: 0, size: 912_000_000, path: "" }
  ]);
});

test("reads all visible files when a directory navigation refresh ignores the stale folder selection", () => {
  const visible = readBaiduSelectedItems({
    document: {
      querySelector(selector) {
        if (selector !== ".file-list") return null;
        return {
          __vue__: {
            allFileList: [
              { fs_id: "folder-1", server_filename: "old-folder", isdir: 1, selected: true },
              { fs_id: "file-1", server_filename: "Neon Abyss.exe", isdir: 0, size: 912_000_000 }
            ]
          }
        };
      }
    }
  }, { useVisibleItems: true });

  assert.deepEqual(visible, [
    { fs_id: "folder-1", server_filename: "old-folder", isdir: 1, size: 0, path: "" },
    { fs_id: "file-1", server_filename: "Neon Abyss.exe", isdir: 0, size: 912_000_000, path: "" }
  ]);
});

test("reads the current Baidu directory from the page list controller when Vue list data is absent", () => {
  const visible = readBaiduSelectedItems({
    require() {
      return {
        instanceForSystem: {
          list: {
            getList() {
              return [{ fs_id: "file-1", server_filename: "Neon Abyss.exe", isdir: 0, size: 912_000_000 }];
            }
          }
        }
      };
    },
    document: { querySelector() { return null; } }
  }, { useVisibleItems: true });

  assert.deepEqual(visible, [{
    fs_id: "file-1", server_filename: "Neon Abyss.exe", isdir: 0, size: 912_000_000, path: ""
  }]);
});

test("records only redacted metadata from Baidu native download requests", async () => {
  const target = {
    location: { href: "https://pan.baidu.com/s/1share" },
    async fetch() {
      return response({ errno: 0, list: [{ dlink: "https://d.pcs.baidu.com/file?secret=link" }] });
    }
  };
  const diagnostics = createBaiduNativeDownloadDiagnostics({ target });

  diagnostics.reset();
  await target.fetch(
    "https://pan.baidu.com/api/sharedownload?bdstoken=page-secret&logid=opaque",
    {
      method: "POST",
      body: "encrypt=0&fid_list=%5B%22file-1%22%5D&extra=%7B%22sekey%22%3A%22secret%22%7D"
    }
  );
  await Promise.resolve();

  assert.deepEqual(diagnostics.get(), [{
    bodyKeys: ["encrypt", "extra", "fid_list"],
    hasDlink: true,
    listType: "array",
    method: "POST",
    path: "/api/sharedownload",
    queryKeys: ["bdstoken", "logid"],
    source: "fetch",
    status: 200,
    errno: 0
  }]);
  assert.equal(JSON.stringify(diagnostics.get()).includes("secret"), false);
  diagnostics.reset();
  assert.deepEqual(diagnostics.get(), []);
});

test("records Baidu download resources when the page bypasses fetch and XHR wrappers", () => {
  let observerCallback;
  class FakePerformanceObserver {
    constructor(callback) {
      observerCallback = callback;
    }

    observe() {}
    disconnect() {}
  }
  const target = {
    PerformanceObserver: FakePerformanceObserver,
    location: { href: "https://pan.baidu.com/s/1share" }
  };
  const diagnostics = createBaiduNativeDownloadDiagnostics({ target });

  observerCallback({
    getEntries: () => [{
      name: "https://pan.baidu.com/api/sharedownload?sign=opaque",
      responseStatus: 200
    }]
  });

  assert.deepEqual(diagnostics.get(), [{
    bodyKeys: [],
    errno: null,
    hasDlink: false,
    listType: "missing",
    method: "GET",
    path: "/api/sharedownload",
    queryKeys: ["sign"],
    source: "resource",
    status: 200
  }]);
});

test("records redacted metadata when Baidu uses XMLHttpRequest", () => {
  class FakeXhr extends EventTarget {
    open(method, url) {
      this.method = method;
      this.url = url;
    }

    send(body) {
      this.body = body;
      this.readyState = 4;
      this.status = 200;
      this.responseText = JSON.stringify({ errno: 0, list: "save-to-disk" });
      this.dispatchEvent(new Event("loadend"));
    }
  }
  const target = {
    XMLHttpRequest: FakeXhr,
    location: { href: "https://pan.baidu.com/s/1share" }
  };
  const diagnostics = createBaiduNativeDownloadDiagnostics({ target });
  const xhr = new target.XMLHttpRequest();

  xhr.open("POST", "/share/tplconfig?surl=secret-share&logid=opaque");
  xhr.send("fields=sign%2Ctimestamp&bdstoken=page-secret");

  assert.deepEqual(diagnostics.get(), [{
    bodyKeys: ["bdstoken", "fields"],
    errno: 0,
    hasDlink: false,
    listType: "string",
    method: "POST",
    path: "/share/tplconfig",
    queryKeys: ["logid", "surl"],
    source: "xhr",
    status: 200
  }]);
});
