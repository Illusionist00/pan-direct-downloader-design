import assert from "node:assert/strict";
import test from "node:test";

import { createBlobWriter, createDirectoryWriter } from "../src/engines/enhanced/file-writer.js";

test("blob writer writes chunks and assembles in order", async () => {
  const writer = createBlobWriter();
  await writer.write(0, new Uint8Array([1, 2, 3]).buffer);
  await writer.write(3, new Uint8Array([4, 5]).buffer);
  const result = await writer.close();
  assert.equal(result.size, 5);
  assert.ok(result.blob);
  // Check content by reading the blob as array
  const buf = await result.blob.arrayBuffer();
  const view = new Uint8Array(buf);
  assert.deepEqual(Array.from(view), [1, 2, 3, 4, 5]);
});

test("blob writer handles out-of-order writes on close", async () => {
  const writer = createBlobWriter();
  // Write chunk 1 first, then chunk 0
  await writer.write(100, new Uint8Array(50).fill(0xaa).buffer);
  await writer.write(0, new Uint8Array(100).fill(0xbb).buffer);
  // And chunk 2 to complete
  await writer.write(150, new Uint8Array(50).fill(0xcc).buffer);
  const result = await writer.close();
  assert.equal(result.size, 200);
  const buf = await result.blob.arrayBuffer();
  const view = new Uint8Array(buf);
  assert.equal(view[0], 0xbb);
  assert.equal(view[99], 0xbb);
  assert.equal(view[100], 0xaa);
  assert.equal(view[149], 0xaa);
  assert.equal(view[150], 0xcc);
  assert.equal(view[199], 0xcc);
});

test("blob writer throws on gap when closing", async () => {
  const writer = createBlobWriter();
  await writer.write(0, new Uint8Array(10).buffer);
  // Skip bytes 10-19
  await writer.write(20, new Uint8Array(10).buffer);
  await assert.rejects(() => writer.close(), /Gap/);
});

test("blob writer abort clears everything", async () => {
  const writer = createBlobWriter();
  await writer.write(0, new Uint8Array(100).buffer);
  await writer.abort();
  assert.equal(writer.totalSize, 0);
});

test("blob writer tracks total size", async () => {
  const writer = createBlobWriter();
  assert.equal(writer.totalSize, 0);
  await writer.write(0, new Uint8Array(10).buffer);
  assert.equal(writer.totalSize, 10);
  await writer.write(10, new Uint8Array(5).buffer);
  assert.equal(writer.totalSize, 15);
});

test("blob writer sets MIME type", async () => {
  const writer = createBlobWriter({ mimeType: "video/mp4" });
  await writer.write(0, new Uint8Array([1, 2, 3]).buffer);
  const result = await writer.close();
  assert.equal(result.blob.type, "video/mp4");
});

test("directory writer creates nested folders and writes to the selected directory", async () => {
  const operations = [];
  const writable = {
    async seek(offset) { operations.push(["seek", offset]); },
    async write(data) { operations.push(["write", data.byteLength]); },
    async close() { operations.push(["close"]); }
  };
  const fileHandle = {
    name: "movie.mp4",
    async createWritable() { return writable; }
  };
  const series = {
    async getDirectoryHandle(name, options) {
      operations.push(["directory", name, options]);
      return movieDirectory;
    },
    async getFileHandle(name, options) {
      operations.push(["file", name, options]);
      return fileHandle;
    }
  };
  const movieDirectory = {
    async getDirectoryHandle(name, options) {
      operations.push(["directory", name, options]);
      return movieDirectory;
    },
    async getFileHandle(name, options) {
      operations.push(["file", name, options]);
      return fileHandle;
    }
  };

  const writer = await createDirectoryWriter({
    directoryHandle: series,
    relativePath: "Series/Season 1/movie.mp4"
  });
  await writer.write(4, new Uint8Array([1, 2, 3]).buffer);
  const result = await writer.close();

  assert.deepEqual(operations, [
    ["directory", "Series", { create: true }],
    ["directory", "Season 1", { create: true }],
    ["file", "movie.mp4", { create: true }],
    ["seek", 4],
    ["write", 3],
    ["close"]
  ]);
  assert.deepEqual(result, { size: 7, path: "movie.mp4", handle: fileHandle });
});
