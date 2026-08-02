import assert from "node:assert/strict";
import test from "node:test";

import createAria2Engine, { testAria2Connection } from "../src/engines/aria2-engine.js";
import { createCloudItem, createDownloadTask, createSignedUrl } from "../src/core/types.js";

function makeTask(url = "https://example.com/file.zip") {
  const item = createCloudItem({
    providerId: "quark", id: "f1", name: "file.zip", size: 1048576, path: "subdir/file.zip"
  });
  const task = createDownloadTask({ item, engine: "aria2", savePath: "subdir/file.zip" });
  task.signedUrl = createSignedUrl({ url });
  return task;
}

async function waitFor(predicate, { timeoutMs = 1500, intervalMs = 10 } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (!predicate()) {
    if (Date.now() >= deadline) {
      throw new Error(`Condition was not met within ${timeoutMs}ms`);
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}

function makeMockFetch({ initialGid = "abc123", statusResponse = null, failOnAdd = false } = {}) {
  const calls = [];
  let tellCount = 0;
  async function mockFetch(url, options) {
    const body = JSON.parse(options.body);
    calls.push({ method: body.method, params: body.params });
    const method = body.method.replace("aria2.", "");

    if (method === "addUri") {
      if (failOnAdd) {
        return {
          ok: false, status: 500,
          async json() { return { jsonrpc: "2.0", id: body.id, error: { code: 1, message: "fail" } }; }
        };
      }
      return {
        ok: true, status: 200,
        async json() { return { jsonrpc: "2.0", id: body.id, result: initialGid }; }
      };
    }

    if (method === "tellStatus") {
      tellCount += 1;
      if (statusResponse) {
        const resp = typeof statusResponse === "function" ? statusResponse(tellCount) : statusResponse;
        return {
          ok: true, status: 200,
          async json() { return { jsonrpc: "2.0", id: body.id, result: resp }; }
        };
      }
      return {
        ok: true, status: 200,
        async json() {
          return { jsonrpc: "2.0", id: body.id, result: {
            status: "active", totalLength: "1048576", completedLength: "0", downloadSpeed: "0"
          } };
        }
      };
    }

    if (method === "remove") {
      return {
        ok: true, status: 200,
        async json() { return { jsonrpc: "2.0", id: body.id, result: initialGid }; }
      };
    }

    if (method === "getVersion") {
      return {
        ok: true, status: 200,
        async json() { return { jsonrpc: "2.0", id: body.id, result: { version: "1.36.0" } }; }
      };
    }

    return {
      ok: true, status: 200,
      async json() { return { jsonrpc: "2.0", id: body.id, result: null }; }
    };
  }
  return { mockFetch, calls, get tellCount() { return tellCount; } };
}

test("engine has correct id, name, and type", () => {
  const engine = createAria2Engine({
    profile: { domain: "http://localhost", port: "6800" }
  });
  assert.equal(engine.id, "aria2");
  assert.equal(engine.name, "Aria2 / Motrix");
  assert.equal(engine.type, "external-rpc");
});

test("start submits download with correct options", async (t) => {
  const { mockFetch, calls } = makeMockFetch({ initialGid: "gid001" });
  const engine = createAria2Engine({
    profile: { domain: "http://localhost", port: "6800", token: "tok", dir: "/dl" },
    fetchImpl: mockFetch
  });
  const task = makeTask();
  t.after(() => engine.cancel(task.taskId));
  const result = await engine.start(task);
  assert.equal(result.gid, "gid001");
  // Find the addUri call
  const addCall = calls.find((c) => c.method === "aria2.addUri");
  assert.ok(addCall);
  // params[0] = token, params[1] = [url], params[2] = options
  assert.equal(addCall.params[0], "token:tok");
  assert.deepEqual(addCall.params[1], ["https://example.com/file.zip"]);
  // Should preserve directory structure
  const opts = addCall.params[2];
  assert.equal(opts.out, "file.zip");
  assert.equal(opts.dir, "/dl/subdir");
});

test("start without profile dir uses subdir as dir", async (t) => {
  const { mockFetch, calls } = makeMockFetch();
  const engine = createAria2Engine({
    profile: { domain: "http://localhost", port: "6800" },
    fetchImpl: mockFetch
  });
  const task = makeTask();
  t.after(() => engine.cancel(task.taskId));
  await engine.start(task);
  const addCall = calls.find((c) => c.method === "aria2.addUri");
  assert.equal(addCall.params[1].dir, "subdir");
  assert.equal(addCall.params[1].out, "file.zip");
});

test("start passes custom headers from signedUrl", async (t) => {
  const { mockFetch, calls } = makeMockFetch();
  const engine = createAria2Engine({
    profile: { domain: "http://localhost", port: "6800" },
    fetchImpl: mockFetch
  });
  const task = makeTask();
  task.signedUrl = createSignedUrl({
    url: "https://example.com/file.zip",
    headers: { "User-Agent": "QuarkPC/3.0" }
  });
  t.after(() => engine.cancel(task.taskId));
  await engine.start(task);
  const addCall = calls.find((c) => c.method === "aria2.addUri");
  assert.deepEqual(addCall.params[1].header, ["User-Agent: QuarkPC/3.0"]);
});

test("start throws when addUri fails", async () => {
  const { mockFetch } = makeMockFetch({ failOnAdd: true });
  const engine = createAria2Engine({
    profile: { domain: "http://localhost", port: "6800" },
    fetchImpl: mockFetch
  });
  const task = makeTask();
  try {
    await engine.start(task);
    assert.fail("should have thrown");
  } catch (err) {
    assert.equal(err.code, "ARIA2_RPC_1");
  }
});

test("start throws when no signed URL", async () => {
  const engine = createAria2Engine({
    profile: { domain: "http://localhost", port: "6800" }
  });
  const item = createCloudItem({ providerId: "q", id: "1", name: "a.zip", size: 100 });
  const task = createDownloadTask({ item });
  try {
    await engine.start(task);
    assert.fail("should have thrown");
  } catch (err) {
    assert.equal(err.code, "NO_SIGNED_URL");
  }
});

test("cancel calls aria2.remove", async () => {
  const { mockFetch, calls } = makeMockFetch({ initialGid: "gid001" });
  const engine = createAria2Engine({
    profile: { domain: "http://localhost", port: "6800" },
    fetchImpl: mockFetch
  });
  const task = makeTask();
  await engine.start(task);
  await engine.cancel(task.taskId);
  const removeCall = calls.find((c) => c.method === "aria2.remove");
  assert.ok(removeCall);
  assert.equal(removeCall.params[0], "gid001");
});

test("completion reports progress and triggers onComplete", async () => {
  let completed = false;
  let progressBytes = 0;
  const statuses = [
    { status: "active", totalLength: "1048576", completedLength: "0", downloadSpeed: "100000" },
    { status: "active", totalLength: "1048576", completedLength: "524288", downloadSpeed: "50000" },
    { status: "complete", totalLength: "1048576", completedLength: "1048576", downloadSpeed: "0" }
  ];
  let idx = 0;
  const mockFetch = async (url, options) => {
    const body = JSON.parse(options.body);
    const method = body.method.replace("aria2.", "");
    if (method === "addUri") {
      return { ok: true, status: 200, async json() { return { jsonrpc: "2.0", id: body.id, result: "gid1" }; } };
    }
    if (method === "tellStatus") {
      const s = statuses[idx] || statuses[statuses.length - 1];
      idx += 1;
      return { ok: true, status: 200, async json() { return { jsonrpc: "2.0", id: body.id, result: s }; } };
    }
    return { ok: true, status: 200, async json() { return { jsonrpc: "2.0", id: body.id, result: null }; } };
  };

  const engine = createAria2Engine({
    profile: { domain: "http://localhost", port: "6800" },
    fetchImpl: mockFetch,
    pollIntervalMs: 100
  });
  const task = makeTask();

  await engine.start(task, {
    onProgress: (bytes) => { progressBytes = bytes; },
    onComplete: () => { completed = true; }
  });

  await waitFor(() => completed);

  assert.equal(idx, 3);
  assert.equal(progressBytes, 1048576);
});

test("testAria2Connection returns ok=true when reachable", async () => {
  const mockFetch = async () => ({
    ok: true, status: 200,
    async json() { return { jsonrpc: "2.0", id: "t", result: { version: "1.36.0", enabledFeatures: ["HTTP"] } }; }
  });
  const result = await testAria2Connection(
    { domain: "http://localhost", port: "6800", token: "" },
    { fetchImpl: mockFetch }
  );
  assert.equal(result.ok, true);
  assert.equal(result.version, "1.36.0");
  assert.ok(typeof result.latency === "number");
});

test("testAria2Connection returns ok=false when unreachable", async () => {
  const mockFetch = async () => { throw new Error("nope"); };
  const result = await testAria2Connection(
    { domain: "http://localhost", port: "6800" },
    { fetchImpl: mockFetch }
  );
  assert.equal(result.ok, false);
  assert.ok(result.error);
});

test("engine requires a profile", () => {
  assert.throws(() => createAria2Engine({}), /profile/);
});

