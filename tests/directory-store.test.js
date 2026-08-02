import assert from "node:assert/strict";
import test from "node:test";

import {
  createEnhancedDirectoryStore,
  createNullEnhancedDirectoryStore
} from "../src/engines/enhanced/directory-store.js";

test("null store keeps the selected directory handle", async () => {
  const store = createNullEnhancedDirectoryStore();
  const handle = { name: "Downloads", kind: "directory" };

  assert.equal(await store.get("enhanced"), null);
  await store.set("enhanced", handle);
  assert.equal(await store.get("enhanced"), handle);
});

test("null store removes the saved directory handle", async () => {
  const store = createNullEnhancedDirectoryStore();
  await store.set("enhanced", { name: "Downloads" });
  await store.remove("enhanced");
  assert.equal(await store.get("enhanced"), null);
});

test("null store treats keys as strings", async () => {
  const store = createNullEnhancedDirectoryStore();
  await store.set(123, { name: "Downloads" });
  assert.equal((await store.get("123")).name, "Downloads");
});

test("real store reports when IndexedDB is unavailable", async () => {
  const store = createEnhancedDirectoryStore();
  await assert.rejects(
    () => store.get("enhanced"),
    (error) => error?.message === "IndexedDB not available"
  );
});