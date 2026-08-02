import assert from "node:assert/strict";
import test from "node:test";

import { batchSign, createProviderRegistry } from "../src/core/provider.js";
import { createCloudItem, createSignedUrl } from "../src/core/types.js";

test("registry matches a registered provider to a URL", () => {
  const registry = createProviderRegistry();
  const fakeFactory = {
    id: "test",
    name: "Test",
    domains: ["example.com"],
    matches(url) { return url.includes("example.com"); },
    create(opts) { return { id: "test", ...opts }; }
  };
  registry.register(fakeFactory);
  const provider = registry.match("https://example.com/s/abc");
  assert.ok(provider);
  assert.equal(provider.id, "test");
});

test("registry returns null when no provider matches", () => {
  const registry = createProviderRegistry();
  const provider = registry.match("https://nope.com/");
  assert.equal(provider, null);
});

test("registry lists all registered providers", () => {
  const registry = createProviderRegistry();
  registry.register({ id: "a", name: "A", domains: ["a.com"] });
  registry.register({ id: "b", name: "B", domains: ["b.com"] });
  const list = registry.list();
  assert.equal(list.length, 2);
  assert.equal(list[0].id, "a");
  assert.equal(list[1].id, "b");
});

test("batchSign processes items with limited concurrency", async () => {
  const items = [
    createCloudItem({ providerId: "test", id: "a", name: "a.txt" }),
    createCloudItem({ providerId: "test", id: "b", name: "b.txt" }),
    createCloudItem({ providerId: "test", id: "c", name: "c.txt" })
  ];
  let active = 0;
  let maxActive = 0;
  const signOne = async (item) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((r) => setTimeout(r, 10));
    active -= 1;
    return createSignedUrl({ url: `https://example.com/${item.id}` });
  };
  const results = await batchSign(items, signOne, { concurrency: 2 });
  assert.equal(results.size, 3);
  assert.ok(results.get("a").url);
  assert.ok(results.get("b").url);
  assert.ok(results.get("c").url);
  assert.ok(maxActive <= 2, `max concurrency should be <= 2, got ${maxActive}`);
});

test("batchSign captures errors per-item without blocking others", async () => {
  const items = [
    createCloudItem({ providerId: "test", id: "good", name: "g.txt" }),
    createCloudItem({ providerId: "test", id: "bad", name: "b.txt" })
  ];
  const signOne = async (item) => {
    if (item.id === "bad") {
      const e = new Error("nope");
      e.code = "BOOM";
      throw e;
    }
    return createSignedUrl({ url: "https://example.com/good" });
  };
  const results = await batchSign(items, signOne, { concurrency: 1 });
  assert.equal(results.size, 2);
  assert.ok(results.get("good").url);
  assert.ok(results.get("bad").error);
  assert.equal(results.get("bad").error.code, "BOOM");
});
