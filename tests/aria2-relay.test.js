import assert from "node:assert/strict";
import test from "node:test";

import { createAria2RpcRelay } from "../src/background/aria2-rpc-relay.js";

const profile = {
  id: "local",
  domain: "http://localhost",
  port: "6800",
  path: "/jsonrpc"
};

const trustedSender = {
  tab: { url: "https://pan.quark.cn/s/test-share#/list/share" }
};
const baiduSender = {
  tab: { url: "https://pan.baidu.com/s/1QIwH3ZjVFbLoSP54NKcXCQ?pwd=81v5" }
};

function rpcMessage(method, params = []) {
  return {
    type: "ARIA2_RPC_REQUEST",
    profileId: "local",
    url: "http://localhost:6800/jsonrpc",
    body: JSON.stringify({ jsonrpc: "2.0", id: "request-1", method, params })
  };
}

test("relay forwards an allowed RPC call to the saved profile URL", async () => {
  const requests = [];
  const relay = createAria2RpcRelay({
    getProfiles: async () => [profile],
    fetchImpl: async (url, init) => {
      requests.push({ url, init });
      return {
        status: 200,
        async json() {
          return { jsonrpc: "2.0", id: "request-1", result: { version: "1.36.0" } };
        }
      };
    }
  });

  const result = await relay.handle(rpcMessage("aria2.getVersion"), trustedSender);

  assert.equal(result.ok, true);
  assert.equal(result.status, 200);
  assert.equal(requests[0].url, "http://localhost:6800/jsonrpc");
  assert.equal(requests[0].init.method, "POST");
});

test("relay rejects requests outside a Quark share tab", async () => {
  const relay = createAria2RpcRelay({
    getProfiles: async () => [profile],
    fetchImpl: async () => assert.fail("fetch must not run")
  });

  const result = await relay.handle(rpcMessage("aria2.getVersion"), {
    tab: { url: "https://example.com/" }
  });

  assert.equal(result.ok, false);
  assert.equal(result.code, "ARIA2_RPC_FORBIDDEN");
});

test("relay rejects a URL that does not match the saved profile", async () => {
  const relay = createAria2RpcRelay({
    getProfiles: async () => [profile],
    fetchImpl: async () => assert.fail("fetch must not run")
  });
  const message = rpcMessage("aria2.getVersion");
  message.url = "http://127.0.0.1:6800/jsonrpc";

  const result = await relay.handle(message, trustedSender);

  assert.equal(result.ok, false);
  assert.equal(result.code, "ARIA2_PROFILE_MISMATCH");
});

test("relay rejects RPC methods outside the downloader allowlist", async () => {
  const relay = createAria2RpcRelay({
    getProfiles: async () => [profile],
    fetchImpl: async () => assert.fail("fetch must not run")
  });

  const result = await relay.handle(
    rpcMessage("aria2.changeGlobalOption", [{ "rpc-secret": "changed" }]),
    trustedSender
  );

  assert.equal(result.ok, false);
  assert.equal(result.code, "ARIA2_METHOD_FORBIDDEN");
});

test("relay only allows Quark HTTPS URLs in addUri", async () => {
  const relay = createAria2RpcRelay({
    getProfiles: async () => [profile],
    fetchImpl: async () => assert.fail("fetch must not run")
  });

  const result = await relay.handle(
    rpcMessage("aria2.addUri", [["http://example.com/file.zip"], {}]),
    trustedSender
  );

  assert.equal(result.ok, false);
  assert.equal(result.code, "ARIA2_URI_FORBIDDEN");
});

test("relay converts transport failures into serializable errors", async () => {
  const relay = createAria2RpcRelay({
    getProfiles: async () => [profile],
    fetchImpl: async () => {
      throw new Error("connection refused");
    }
  });

  const result = await relay.handle(rpcMessage("aria2.getVersion"), trustedSender);

  assert.equal(result.ok, false);
  assert.equal(result.code, "ARIA2_CONNECTION_FAILED");
  assert.match(result.error, /connection refused/);
});

test("relay converts profile storage failures into serializable errors", async () => {
  const relay = createAria2RpcRelay({
    getProfiles: async () => {
      throw new Error("storage unavailable");
    },
    fetchImpl: async () => assert.fail("fetch must not run")
  });

  const result = await relay.handle(rpcMessage("aria2.getVersion"), trustedSender);

  assert.equal(result.ok, false);
  assert.equal(result.code, "ARIA2_PROFILE_READ_FAILED");
  assert.match(result.error, /storage unavailable/);
});

test("relay accepts a Baidu signed URL only from a Baidu share page", async () => {
  const relay = createAria2RpcRelay({
    getProfiles: async () => [profile],
    fetchImpl: async () => ({ status: 200, async json() { return { result: "baidu-gid" }; } })
  });
  const result = await relay.handle(
    rpcMessage("aria2.addUri", [["https://d.pcs.baidu.com/file?auth=signed"], {}]),
    baiduSender
  );

  assert.equal(result.ok, true);
  assert.equal(result.data.result, "baidu-gid");
});
