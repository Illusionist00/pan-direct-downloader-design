import assert from "node:assert/strict";
import test from "node:test";

import { createIdmRelay } from "../src/background/idm-relay.js";

const trustedSender = {
  tab: { url: "https://pan.quark.cn/s/test-share#/list/share" }
};
const baiduSender = {
  tab: { url: "https://pan.baidu.com/s/1QIwH3ZjVFbLoSP54NKcXCQ?pwd=81v5" }
};

function pushMessage(overrides = {}) {
  return {
    type: "IDM_PUSH_REQUEST",
    clientId: "18423",
    file: {
      downloadUrl: "https://download.quark.cn/movie.mp4?auth=secret",
      name: "我不是药神.mp4",
      size: 2_571_985_844
    },
    headers: {
      "User-Agent": "QuarkCloudDrive/3.31.0",
      Referer: "https://pan.quark.cn/",
      Cookie: "session=private"
    },
    ...overrides
  };
}

function response(text, status = 200) {
  return {
    status,
    async text() {
      return text;
    }
  };
}

test("posts one validated Quark task to the fixed IDM loopback endpoint", async () => {
  const requests = [];
  const relay = createIdmRelay({
    now: () => 1_700_000_000_123,
    fetchImpl: async (url, init) => {
      requests.push({ url, init });
      return response("MSG#1:3;");
    }
  });

  const result = await relay.handle(pushMessage(), trustedSender);

  assert.deepEqual(result, { ok: true, requestId: "1" });
  assert.equal(requests[0].url, "http://127.0.0.1:1001/client/18423?seq=1");
  assert.equal(requests[0].init.method, "POST");
  assert.equal(requests[0].init.headers["Content-Type"], "text/plain;charset=UTF-8");
  assert.match(requests[0].init.body, /^MSG#1#13#1#10241:1001:/);
  assert.match(requests[0].init.body, /6=\d+:https:\/\/download\.quark\.cn\/movie\.mp4\?auth=secret/);
  assert.match(requests[0].init.body, /Cookie: session=private\n,100=/);
});

test("disables redirects when posting a task to the IDM loopback endpoint", async () => {
  let requestInit;
  const relay = createIdmRelay({
    fetchImpl: async (_url, init) => {
      requestInit = init;
      return response("MSG#1:3;");
    }
  });

  const result = await relay.handle(pushMessage(), trustedSender);

  assert.equal(result.ok, true);
  assert.equal(requestInit.redirect, "error");
});

test("rejects non-success HTTP responses even with a matching acknowledgement", async () => {
  const relay = createIdmRelay({
    fetchImpl: async () => response("MSG#1:3;", 500)
  });

  const result = await relay.handle(pushMessage(), trustedSender);

  assert.equal(result.ok, false);
  assert.equal(result.code, "IDM_REJECTED");
});

test("rejects callers outside Quark share tabs and non-Quark download URLs", async () => {
  const relay = createIdmRelay({
    fetchImpl: async () => assert.fail("fetch must not run")
  });

  const untrusted = await relay.handle(pushMessage(), {
    tab: { url: "https://example.com/" }
  });
  assert.equal(untrusted.ok, false);
  assert.equal(untrusted.code, "IDM_FORBIDDEN");

  const invalidUrl = await relay.handle(pushMessage({
    file: {
      downloadUrl: "https://example.com/movie.mp4",
      name: "movie.mp4",
      size: 10
    }
  }), trustedSender);
  assert.equal(invalidUrl.ok, false);
  assert.equal(invalidUrl.code, "IDM_URL_FORBIDDEN");
});

test("rejects invalid client identifiers and headers outside the allowlist", async () => {
  const relay = createIdmRelay({
    fetchImpl: async () => assert.fail("fetch must not run")
  });

  const invalidClient = await relay.handle(pushMessage({ clientId: "1/../../admin" }), trustedSender);
  assert.equal(invalidClient.ok, false);
  assert.equal(invalidClient.code, "IDM_CLIENT_ID_INVALID");

  const invalidHeader = await relay.handle(pushMessage({
    headers: { Authorization: "Bearer secret" }
  }), trustedSender);
  assert.equal(invalidHeader.ok, false);
  assert.equal(invalidHeader.code, "IDM_REQUEST_INVALID");
});

test("serializes concurrent pushes and increments the sequence after acknowledgement", async () => {
  const requests = [];
  let releaseFirst;
  const firstResponse = new Promise((resolve) => {
    releaseFirst = resolve;
  });
  const relay = createIdmRelay({
    fetchImpl: async (url) => {
      requests.push(url);
      if (requests.length === 1) return firstResponse;
      return response("MSG#2:3;");
    }
  });

  const first = relay.handle(pushMessage(), trustedSender);
  const second = relay.handle(pushMessage({
    file: {
      downloadUrl: "https://download.quark.cn/second.mp4?auth=two",
      name: "second.mp4",
      size: 20
    }
  }), trustedSender);

  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(requests.length, 1);
  releaseFirst(response("MSG#1:3;"));
  assert.equal((await first).ok, true);
  assert.equal((await second).ok, true);
  assert.deepEqual(requests, [
    "http://127.0.0.1:1001/client/18423?seq=1",
    "http://127.0.0.1:1001/client/18423?seq=2"
  ]);
});

test("does not advance the sequence when IDM rejects a request", async () => {
  const requests = [];
  const relay = createIdmRelay({
    fetchImpl: async (url) => {
      requests.push(url);
      return requests.length === 1
        ? response("MSG#1:2;")
        : response("MSG#1:3;");
    }
  });

  const rejected = await relay.handle(pushMessage(), trustedSender);
  const retried = await relay.handle(pushMessage(), trustedSender);

  assert.equal(rejected.code, "IDM_REJECTED");
  assert.equal(retried.ok, true);
  assert.equal(new URL(requests[0]).searchParams.get("seq"), "1");
  assert.equal(new URL(requests[1]).searchParams.get("seq"), "1");
});

test("connection failures never expose the signed URL, Cookie, or wire body", async () => {
  const relay = createIdmRelay({
    fetchImpl: async (_url, init) => {
      throw new Error(`failed ${init.body}`);
    }
  });

  const result = await relay.handle(pushMessage(), trustedSender);
  const serialized = JSON.stringify(result);

  assert.equal(result.code, "IDM_CONNECTION_FAILED");
  assert.doesNotMatch(serialized, /auth=secret/);
  assert.doesNotMatch(serialized, /session=private/);
  assert.doesNotMatch(serialized, /MSG#/);
});

test("aborts a loopback request after the configured timeout", async () => {
  const relay = createIdmRelay({
    timeoutMs: 5,
    fetchImpl: async (_url, init) => new Promise((_, reject) => {
      init.signal.addEventListener("abort", () => {
        const error = new Error("aborted");
        error.name = "AbortError";
        reject(error);
      }, { once: true });
    })
  });

  const result = await relay.handle(pushMessage(), trustedSender);

  assert.equal(result.ok, false);
  assert.equal(result.code, "IDM_TIMEOUT");
});

test("pushes a Baidu signed URL from a Baidu share page with the matching origin", async () => {
  const requests = [];
  const relay = createIdmRelay({
    fetchImpl: async (_url, init) => {
      requests.push(init);
      return response("MSG#1:3;");
    }
  });
  const result = await relay.handle(pushMessage({
    file: { downloadUrl: "https://d.pcs.baidu.com/file?auth=signed", name: "clip.mp4", size: 12 },
    headers: { Referer: "https://pan.baidu.com/" }
  }), baiduSender);

  assert.equal(result.ok, true);
  assert.match(requests[0].body, /6=\d+:https:\/\/d\.pcs\.baidu\.com\/file\?auth=signed/);
  assert.match(requests[0].body, /7=\d+:https:\/\/pan\.baidu\.com/);
});
