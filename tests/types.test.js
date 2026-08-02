import assert from "node:assert/strict";
import test from "node:test";

import {
  createCloudItem,
  createDownloadError,
  createDownloadTask,
  createSignedUrl,
  isSignedUrlExpired,
  setTaskError,
  setTaskStatus
} from "../src/core/types.js";

test("createCloudItem builds a file with all required fields", () => {
  const item = createCloudItem({
    providerId: "quark",
    id: "f1",
    name: "test.txt",
    size: 1024,
    path: "folder/test.txt",
    rawId: "f1-raw"
  });
  assert.equal(item.providerId, "quark");
  assert.equal(item.id, "f1");
  assert.equal(item.name, "test.txt");
  assert.equal(item.type, "file");
  assert.equal(item.size, 1024);
  assert.equal(item.path, "folder/test.txt");
  assert.equal(item.rawId, "f1-raw");
});

test("createCloudItem defaults type to file and size to 0", () => {
  const item = createCloudItem({ providerId: "test", name: "a" });
  assert.equal(item.type, "file");
  assert.equal(item.size, 0);
});

test("createCloudItem accepts folder type", () => {
  const item = createCloudItem({ providerId: "test", name: "dir", type: "folder" });
  assert.equal(item.type, "folder");
  assert.equal(item.size, 0);
});

test("createCloudItem requires providerId and name", () => {
  assert.throws(() => createCloudItem({ name: "x" }), /providerId/);
  assert.throws(() => createCloudItem({ providerId: "x" }), /name/);
});

test("createSignedUrl builds a valid signed URL", () => {
  const now = Date.now() + 3600_000;
  const signed = createSignedUrl({
    url: "https://example.com/file.zip",
    expiresAt: now,
    source: "pc",
    headers: { "User-Agent": "test" }
  });
  assert.equal(signed.url, "https://example.com/file.zip");
  assert.equal(signed.expiresAt, now);
  assert.equal(signed.source, "pc");
  assert.deepEqual(signed.headers, { "User-Agent": "test" });
});

test("createSignedUrl requires url", () => {
  assert.throws(() => createSignedUrl({}), /url/);
});

test("isSignedUrlExpired detects expired URLs", () => {
  const past = createSignedUrl({ url: "https://x", expiresAt: Date.now() - 1000 });
  const future = createSignedUrl({ url: "https://x", expiresAt: Date.now() + 1000_000 });
  const unknown = createSignedUrl({ url: "https://x" });
  assert.equal(isSignedUrlExpired(past), true);
  assert.equal(isSignedUrlExpired(future), false);
  assert.equal(isSignedUrlExpired(unknown), false);
});

test("createDownloadTask builds a task with item reference", () => {
  const item = createCloudItem({ providerId: "test", id: "f1", name: "a.txt", size: 100 });
  const task = createDownloadTask({
    item,
    engine: "enhanced",
    savePath: "dir/a.txt"
  });
  assert.ok(task.taskId);
  assert.equal(task.item.id, "f1");
  assert.equal(task.engine, "enhanced");
  assert.equal(task.savePath, "dir/a.txt");
  assert.equal(task.status, "queued");
  assert.equal(task.bytesDownloaded, 0);
  assert.ok(task.createdAt > 0);
});

test("createDownloadTask requires item", () => {
  assert.throws(() => createDownloadTask({}), /item/);
});

test("setTaskStatus updates status and timestamp", () => {
  const item = createCloudItem({ providerId: "test", id: "f1", name: "a.txt" });
  const task = createDownloadTask({ item });
  const before = Date.now();
  const updated = setTaskStatus(task, "downloading", { speed: 1000 });
  assert.equal(updated.status, "downloading");
  assert.equal(updated.speed, 1000);
  assert.ok(updated.updatedAt >= before);
});

test("setTaskError sets failed status with error details", () => {
  const item = createCloudItem({ providerId: "test", id: "f1", name: "a.txt" });
  const task = createDownloadTask({ item });
  const err = createDownloadError("TEST", "test error", { category: "limit", retryable: false });
  const updated = setTaskError(task, err);
  assert.equal(updated.status, "failed");
  assert.equal(updated.error.code, "TEST");
  assert.equal(updated.error.message, "test error");
  assert.equal(updated.error.category, "limit");
  assert.equal(updated.error.retryable, false);
});

test("createDownloadError has consistent shape", () => {
  const err = createDownloadError("E1", "msg", { category: "auth", retryable: false });
  assert.equal(err.name, "DownloadError");
  assert.equal(err.code, "E1");
  assert.equal(err.message, "msg");
  assert.equal(err.category, "auth");
  assert.equal(err.retryable, false);
});

test("createDownloadError defaults to network and retryable", () => {
  const err = createDownloadError("E2", "msg");
  assert.equal(err.category, "network");
  assert.equal(err.retryable, true);
});
