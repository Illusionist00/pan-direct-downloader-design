import assert from "node:assert/strict";
import test from "node:test";

import { createBaiduDirectorySync } from "../src/content/baidu-directory-sync.js";

function createObserverHarness() {
  let callback = null;
  return {
    factory(next) {
      callback = next;
      return { disconnect() {} };
    },
    notify() { callback?.([{ type: "childList" }]); }
  };
}

test("rescans once when the Baidu page reports a new visible directory", async () => {
  const observer = createObserverHarness();
  const keys = ["root:folder", "v20260529:Neon Abyss.exe"];
  const changes = [];
  const sync = createBaiduDirectorySync({
    createObserver: observer.factory,
    readKey: async () => keys.shift(),
    schedule: (callback) => callback(),
    onChange: (key) => changes.push(key),
    target: {}
  });

  await sync.start();
  observer.notify();
  await Promise.resolve();

  assert.deepEqual(changes, ["v20260529:Neon Abyss.exe"]);
  sync.stop();
});

test("does not rescan when mutations leave the visible Baidu directory unchanged", async () => {
  const observer = createObserverHarness();
  const changes = [];
  const sync = createBaiduDirectorySync({
    createObserver: observer.factory,
    readKey: async () => "v20260529:Neon Abyss.exe",
    schedule: (callback) => callback(),
    onChange: (key) => changes.push(key),
    target: {}
  });

  await sync.start();
  observer.notify();
  await Promise.resolve();

  assert.deepEqual(changes, []);
  sync.stop();
});
