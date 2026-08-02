import assert from "node:assert/strict";
import test from "node:test";

import {
  buildAria2Url,
  createAria2Client,
  createAria2ClientFromProfile
} from "../src/engines/aria2-rpc.js";

function makeMockFetch(responsesByMethod) {
  const calls = [];
  async function mockFetch(url, options) {
    calls.push({ url, options });
    const body = JSON.parse(options.body);
    const method = body.method.replace("aria2.", "");
    const handler = responsesByMethod[method] || responsesByMethod["*"];
    if (!handler) {
      return {
        ok: true, status: 200,
        async json() { return { jsonrpc: "2.0", id: body.id, result: null }; }
      };
    }
    if (typeof handler === "function") {
      const result = handler(body);
      return {
        ok: true, status: 200,
        async json() { return { jsonrpc: "2.0", id: body.id, result }; }
      };
    }
    return {
      ok: true, status: 200,
      async json() { return { jsonrpc: "2.0", id: body.id, result: handler }; }
    };
  }
  return { mockFetch, calls };
}

test("buildAria2Url constructs URL from parts", () => {
  const url = buildAria2Url({
    domain: "http://localhost",
    port: "6800",
    path: "/jsonrpc"
  });
  assert.equal(url, "http://localhost:6800/jsonrpc");
});

test("buildAria2Url handles Motrix default port", () => {
  const url = buildAria2Url({
    domain: "http://localhost",
    port: "16800"
  });
  assert.equal(url, "http://localhost:16800/jsonrpc");
});

test("buildAria2Url strips trailing slash from domain", () => {
  const url = buildAria2Url({
    domain: "http://example.com/",
    port: "6800",
    path: "/rpc"
  });
  assert.equal(url, "http://example.com:6800/rpc");
});

test("createAria2Client requires url", () => {
  assert.throws(() => createAria2Client({}), /URL/);
});

test("addUri sends correct JSON-RPC payload", async () => {
  const { mockFetch, calls } = makeMockFetch({
    addUri: "abc123def"
  });
  const client = createAria2Client({
    url: "http://localhost:6800/jsonrpc",
    token: "secret",
    fetchImpl: mockFetch
  });
  const gid = await client.addUri(["https://example.com/file.zip"], {
    dir: "/downloads",
    out: "file.zip"
  });
  assert.equal(gid, "abc123def");
  assert.equal(calls.length, 1);
  const body = JSON.parse(calls[0].options.body);
  assert.equal(body.jsonrpc, "2.0");
  assert.equal(body.method, "aria2.addUri");
  // First param should be token
  assert.equal(body.params[0], "token:secret");
  // Second param is the URL list
  assert.deepEqual(body.params[1], ["https://example.com/file.zip"]);
  // Third param is options
  assert.equal(body.params[2].dir, "/downloads");
  assert.equal(body.params[2].out, "file.zip");
});

test("addUri works without token", async () => {
  const { mockFetch, calls } = makeMockFetch({ addUri: "gid1" });
  const client = createAria2Client({
    url: "http://localhost:6800/jsonrpc",
    fetchImpl: mockFetch
  });
  await client.addUri("https://example.com/file.zip");
  const body = JSON.parse(calls[0].options.body);
  assert.equal(body.params.length, 1);
  assert.deepEqual(body.params[0], ["https://example.com/file.zip"]);
});

test("tellStatus returns task status", async () => {
  const { mockFetch, calls } = makeMockFetch({
    tellStatus: {
      status: "active",
      totalLength: "1048576",
      completedLength: "524288",
      downloadSpeed: "100000"
    }
  });
  const client = createAria2Client({
    url: "http://localhost:6800/jsonrpc",
    token: "abc",
    fetchImpl: mockFetch
  });
  const status = await client.tellStatus("gid123", ["status", "totalLength"]);
  assert.equal(status.status, "active");
  assert.equal(status.totalLength, "1048576");
  const body = JSON.parse(calls[0].options.body);
  assert.equal(body.method, "aria2.tellStatus");
  assert.equal(body.params[0], "token:abc");
  assert.equal(body.params[1], "gid123");
  assert.deepEqual(body.params[2], ["status", "totalLength"]);
});

test("getVersion returns version info", async () => {
  const { mockFetch } = makeMockFetch({
    getVersion: { version: "1.36.0", enabledFeatures: ["HTTP", "BitTorrent"] }
  });
  const client = createAria2Client({
    url: "http://localhost:6800/jsonrpc",
    fetchImpl: mockFetch
  });
  const result = await client.getVersion();
  assert.equal(result.version, "1.36.0");
  assert.deepEqual(result.enabledFeatures, ["HTTP", "BitTorrent"]);
});

test("remove calls aria2.remove", async () => {
  let removedGid = null;
  const { mockFetch } = makeMockFetch({
    remove: (body) => { removedGid = body.params[1]; return "OK"; }
  });
  const client = createAria2Client({
    url: "http://localhost:6800/jsonrpc",
    token: "t",
    fetchImpl: mockFetch
  });
  await client.remove("abc123");
  assert.equal(removedGid, "abc123");
});

test("RPC errors are thrown with proper shape", async () => {
  const mockFetch = async () => ({
    ok: true, status: 200,
    async json() {
      return {
        jsonrpc: "2.0",
        id: "test",
        error: { code: 1, message: "No such download" }
      };
    }
  });
  const client = createAria2Client({
    url: "http://localhost:6800/jsonrpc",
    fetchImpl: mockFetch
  });
  try {
    await client.getVersion();
    assert.fail("should have thrown");
  } catch (err) {
    assert.equal(err.code, "ARIA2_RPC_ERROR");
    assert.equal(err.rpcCode, 1);
    assert.ok(/No such download/.test(err.message));
  }
});

test("connection failure throws proper error", async () => {
  const mockFetch = async () => {
    throw new Error("network error");
  };
  const client = createAria2Client({
    url: "http://localhost:6800/jsonrpc",
    fetchImpl: mockFetch
  });
  try {
    await client.getVersion();
    assert.fail("should have thrown");
  } catch (err) {
    assert.equal(err.code, "ARIA2_CONNECTION_FAILED");
    assert.equal(err.category, "network");
  }
});

test("createAria2ClientFromProfile builds client from profile", async () => {
  let calledUrl = null;
  const mockFetch = async (url) => {
    calledUrl = url;
    return { ok: true, status: 200, async json() { return { jsonrpc: "2.0", id: "x", result: null }; } };
  };
  const profile = {
    id: "home",
    name: "家里的",
    domain: "http://192.168.1.100",
    port: "6800",
    path: "/jsonrpc",
    token: "mytoken",
    dir: "/data/downloads",
    default: true
  };
  const client = createAria2ClientFromProfile(profile, mockFetch);
  await client.getVersion();
  assert.equal(calledUrl, "http://192.168.1.100:6800/jsonrpc");
});
