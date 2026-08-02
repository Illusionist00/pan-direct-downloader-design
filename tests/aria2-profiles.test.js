import assert from "node:assert/strict";
import test from "node:test";

import { createAria2ProfileStore } from "../src/engines/aria2-profiles.js";

function createMemoryStorage(initial = {}) {
  const values = structuredClone(initial);
  return {
    async get(key) {
      return structuredClone(values[key]);
    },
    async set(key, value) {
      values[key] = structuredClone(value);
    }
  };
}

function createIdFactory(...ids) {
  let index = 0;
  return () => ids[index++] || `profile-${index}`;
}

test("first profile becomes the only default and persists", async () => {
  const storage = createMemoryStorage();
  const store = createAria2ProfileStore({
    storage,
    idFactory: createIdFactory("home")
  });

  const created = await store.create({
    name: " Home ",
    domain: "http://localhost",
    port: 6800
  });

  assert.deepEqual(created, {
    id: "home",
    name: "Home",
    domain: "http://localhost",
    port: "6800",
    path: "/jsonrpc",
    token: "",
    dir: "",
    default: true
  });

  const reloaded = createAria2ProfileStore({ storage });
  assert.deepEqual(await reloaded.list(), [created]);
  assert.deepEqual(await reloaded.getDefault(), created);
});

test("creating a new default unsets the previous default", async () => {
  const store = createAria2ProfileStore({
    storage: createMemoryStorage(),
    idFactory: createIdFactory("first", "second")
  });

  await store.create({ name: "First", domain: "http://localhost" });
  await store.create({
    name: "Second",
    domain: "http://127.0.0.1",
    port: "16800",
    default: true
  });

  const profiles = await store.list();
  assert.equal(profiles.filter((profile) => profile.default).length, 1);
  assert.equal((await store.getDefault()).id, "second");
});

test("update changes one profile without losing its id", async () => {
  const store = createAria2ProfileStore({
    storage: createMemoryStorage(),
    idFactory: createIdFactory("motrix")
  });
  await store.create({ name: "Motrix", domain: "http://localhost" });

  const updated = await store.update("motrix", {
    port: "16800",
    dir: "D:/Downloads"
  });

  assert.equal(updated.id, "motrix");
  assert.equal(updated.port, "16800");
  assert.equal(updated.dir, "D:/Downloads");
  assert.equal(updated.default, true);
});

test("removing the default elects the next profile", async () => {
  const store = createAria2ProfileStore({
    storage: createMemoryStorage(),
    idFactory: createIdFactory("first", "second")
  });
  await store.create({ name: "First", domain: "http://localhost" });
  await store.create({ name: "Second", domain: "http://127.0.0.1" });

  assert.equal(await store.remove("first"), true);
  assert.equal((await store.getDefault()).id, "second");
  assert.equal(await store.remove("missing"), false);
});

test("setDefault keeps exactly one default profile", async () => {
  const store = createAria2ProfileStore({
    storage: createMemoryStorage(),
    idFactory: createIdFactory("first", "second")
  });
  await store.create({ name: "First", domain: "http://localhost" });
  await store.create({ name: "Second", domain: "http://127.0.0.1" });

  await store.setDefault("second");

  const profiles = await store.list();
  assert.deepEqual(
    profiles.map(({ id, default: isDefault }) => [id, isDefault]),
    [["first", false], ["second", true]]
  );
  await assert.rejects(() => store.setDefault("missing"), /not found/);
});

test("testConnection uses the persisted profile", async () => {
  let received = null;
  const store = createAria2ProfileStore({
    storage: createMemoryStorage(),
    idFactory: createIdFactory("home"),
    connectionTester: async (profile) => {
      received = profile;
      return { ok: true, version: "1.36.0" };
    }
  });
  await store.create({ name: "Home", domain: "http://localhost" });

  const result = await store.testConnection("home");

  assert.equal(received.id, "home");
  assert.deepEqual(result, { ok: true, version: "1.36.0" });
});

test("profile validation rejects incomplete or unsafe RPC addresses", async () => {
  const store = createAria2ProfileStore({ storage: createMemoryStorage() });

  await assert.rejects(
    () => store.create({ name: "", domain: "http://localhost" }),
    /name/
  );
  await assert.rejects(
    () => store.create({ name: "Bad", domain: "file:///tmp/rpc" }),
    /http/
  );
  await assert.rejects(
    () => store.create({ name: "Bad", domain: "http://localhost/custom" }),
    /origin/
  );
  await assert.rejects(
    () => store.create({ name: "Bad", domain: "http://localhost:6800" }),
    /port field/
  );
});
