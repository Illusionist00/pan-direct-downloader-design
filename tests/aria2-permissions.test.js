import assert from "node:assert/strict";
import test from "node:test";

import { createAria2PermissionHandler } from "../src/background/aria2-permissions.js";

const trustedSender = {
  tab: { url: "https://pan.quark.cn/s/test-share#/list/share" }
};

test("permission handler checks one validated RPC origin", async () => {
  const calls = [];
  const handler = createAria2PermissionHandler({
    permissions: {
      async contains(request) {
        calls.push(request);
        return true;
      },
      async request() {
        assert.fail("request must not run");
      }
    }
  });

  const result = await handler.handle({
    type: "ARIA2_PERMISSION_CONTAINS",
    origins: ["http://localhost:6800/*"]
  }, trustedSender);

  assert.deepEqual(result, { ok: true, granted: true });
  assert.deepEqual(calls, [{ origins: ["http://localhost:6800/*"] }]);
});

test("permission handler requests one validated RPC origin", async () => {
  const calls = [];
  const handler = createAria2PermissionHandler({
    permissions: {
      async contains() { return false; },
      async request(request) {
        calls.push(request);
        return true;
      }
    }
  });

  const result = await handler.handle({
    type: "ARIA2_PERMISSION_REQUEST",
    origins: ["https://aria2.example.com:7443/*"]
  }, trustedSender);

  assert.deepEqual(result, { ok: true, granted: true });
  assert.deepEqual(calls, [{ origins: ["https://aria2.example.com:7443/*"] }]);
});

test("permission handler rejects untrusted tabs and broad origins", async () => {
  const handler = createAria2PermissionHandler({
    permissions: {
      async contains() { return true; },
      async request() { return true; }
    }
  });

  const untrusted = await handler.handle({
    type: "ARIA2_PERMISSION_CONTAINS",
    origins: ["http://localhost:6800/*"]
  }, { tab: { url: "https://example.com/" } });
  const broad = await handler.handle({
    type: "ARIA2_PERMISSION_REQUEST",
    origins: ["http://*/*"]
  }, trustedSender);

  assert.equal(untrusted.ok, false);
  assert.equal(untrusted.code, "ARIA2_PERMISSION_FORBIDDEN");
  assert.equal(broad.ok, false);
  assert.equal(broad.code, "ARIA2_PERMISSION_INVALID_ORIGIN");
});
