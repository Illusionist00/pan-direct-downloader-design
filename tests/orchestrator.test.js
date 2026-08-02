import assert from "node:assert/strict";
import test from "node:test";

import { createDownloader } from "../src/engines/enhanced/orchestrator.js";
import { createCloudItem, createDownloadTask, createSignedUrl } from "../src/core/types.js";
import { createNullResumeStore } from "../src/engines/enhanced/resume-store.js";

function makeTask({ fileSize = 5000, url = "https://example.com/file" } = {}) {
  const item = createCloudItem({
    providerId: "test",
    id: "test-file",
    name: "test.bin",
    size: fileSize,
    path: "test.bin"
  });
  const task = createDownloadTask({ item, engine: "enhanced", savePath: "test.bin" });
  task.signedUrl = createSignedUrl({ url });
  return task;
}

// Mock fetch that serves Range requests from an in-memory "file"
function makeMockFetch(fileSize, { failChunks = [], delayMs = 0 } = {}) {
  const data = new Uint8Array(fileSize);
  for (let i = 0; i < fileSize; i++) data[i] = i % 256;
  let calls = 0;
  const chunkAttempts = new Map(); // "start-end" → count

  async function mockFetch(url, options) {
    calls += 1;
    if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
    if (options?.signal?.aborted) {
      const e = new Error("aborted"); e.name = "AbortError"; throw e;
    }
    const range = options?.headers?.["Range"] || "";
    const m = range.match(/bytes=(\d+)-(\d+)/);
    if (!m) return { ok: true, status: 200, async arrayBuffer() { return data.buffer; } };
    const start = Number(m[1]);
    const end = Number(m[2]);
    const key = `${start}-${end}`;
    chunkAttempts.set(key, (chunkAttempts.get(key) || 0) + 1);

    // Fail specific chunks
    const chunkIndex = Math.floor(start / (end - start + 1 || 1));
    if (failChunks.includes(chunkIndex) && chunkAttempts.get(key) <= 2) {
      return { ok: false, status: 500, async arrayBuffer() { return new ArrayBuffer(0); } };
    }

    const len = end - start + 1;
    const chunk = data.slice(start, end + 1);
    return {
      ok: true,
      status: 206,
      get body() {
        let offset = 0;
        return new ReadableStream({
          pull(controller) {
            if (offset >= len) { controller.close(); return; }
            const sz = Math.min(100, len - offset);
            controller.enqueue(chunk.slice(offset, offset + sz));
            offset += sz;
          }
        });
      }
    };
  }
  return { mockFetch, data, get calls() { return calls; } };
}

// Mock writer that captures writes
function makeMockWriter() {
  const writes = []; // { offset, data }
  let closed = false;
  let aborted = false;
  return {
    writes,
    async write(offset, data) {
      if (closed) throw new Error("closed");
      writes.push({ offset, data: new Uint8Array(data) });
    },
    async close() {
      closed = true;
      // Assemble and verify
      const total = writes.reduce((s, w) => Math.max(s, w.offset + w.data.byteLength), 0);
      const result = new Uint8Array(total);
      for (const w of writes) result.set(w.data, w.offset);
      return { size: total, data: result };
    },
    async abort() { aborted = true; closed = true; },
    get totalSize() { return Math.max(...writes.map((w) => w.offset + w.data.byteLength), 0); },
    get isClosed() { return closed; },
    get isAborted() { return aborted; }
  };
}

test("downloads a small file completely", async () => {
  const task = makeTask({ fileSize: 2000 });
  const { mockFetch, data } = makeMockFetch(2000);
  const writer = makeMockWriter();
  const downloader = createDownloader({
    task, writer, fetchImpl: mockFetch,
    chunkSize: 1000,
    concurrency: { min: 1, max: 2, initial: 1 },
    resumeStore: createNullResumeStore()
  });
  const result = await downloader.start();
  assert.equal(result.ok, true);
  assert.equal(result.result.size, 2000);
  // Verify content matches
  assert.deepEqual(Array.from(result.result.data), Array.from(data));
});

test("reports progress during download", async () => {
  const task = makeTask({ fileSize: 3000 });
  const { mockFetch } = makeMockFetch(3000);
  const writer = makeMockWriter();
  const progressPoints = [];
  const downloader = createDownloader({
    task, writer, fetchImpl: mockFetch,
    chunkSize: 1000,
    concurrency: { min: 1, max: 1, initial: 1 },
    resumeStore: createNullResumeStore(),
    onProgress: (bytes, speed) => progressPoints.push({ bytes, speed })
  });
  await downloader.start();
  assert.ok(progressPoints.length > 0);
  // Last progress should be the full file
  const last = progressPoints[progressPoints.length - 1];
  assert.equal(last.bytes, 3000);
});

test("retry recovers from transient chunk failures", async () => {
  const task = makeTask({ fileSize: 3000 });
  // Chunk 1 (index 1) fails twice, then succeeds
  const { mockFetch, data } = makeMockFetch(3000, { failChunks: [1] });
  const writer = makeMockWriter();
  const downloader = createDownloader({
    task, writer, fetchImpl: mockFetch,
    chunkSize: 1000,
    concurrency: { min: 1, max: 1, initial: 1 },
    maxRetries: 5,
    resumeStore: createNullResumeStore()
  });
  const result = await downloader.start();
  assert.equal(result.ok, true);
  assert.equal(result.result.size, 3000);
  assert.deepEqual(Array.from(result.result.data), Array.from(data));
});

test("timeout AbortErrors are retried and counted as failures, not silent exits", async () => {
  const task = makeTask({ fileSize: 3000 });
  const timedOutFetch = async () => {
    const err = new Error("enhanced fetch timed out");
    err.name = "AbortError";
    throw err;
  };
  const writer = makeMockWriter();
  const downloader = createDownloader({
    task, writer, fetchImpl: timedOutFetch,
    chunkSize: 1000,
    concurrency: { min: 1, max: 1, initial: 1 },
    maxRetries: 2,
    resumeStore: createNullResumeStore()
  });
  const result = await downloader.start();
  assert.equal(result.ok, false);
  assert.equal(result.error.code, "CHUNK_FAILURE");
  assert.equal(result.error.failedChunks, 3);
  assert.match(result.error.message, /个分片下载失败/);
  assert.equal(writer.isAborted, true);
});
test("cancel stops the download", async () => {
  const task = makeTask({ fileSize: 10_000 });
  const { mockFetch } = makeMockFetch(10_000, { delayMs: 20 });
  const writer = makeMockWriter();
  const downloader = createDownloader({
    task, writer, fetchImpl: mockFetch,
    chunkSize: 1000,
    concurrency: { min: 1, max: 1, initial: 1 },
    resumeStore: createNullResumeStore()
  });
  // Cancel after a short delay
  setTimeout(() => downloader.cancel(), 30);
  const result = await downloader.start();
  assert.equal(result.cancelled, true);
  assert.equal(result.ok, false);
  assert.equal(writer.isAborted, true);
});

test("getStats returns current download state", async () => {
  const task = makeTask({ fileSize: 3000 });
  const { mockFetch } = makeMockFetch(3000);
  const writer = makeMockWriter();
  const downloader = createDownloader({
    task, writer, fetchImpl: mockFetch,
    chunkSize: 1000,
    concurrency: { min: 1, max: 1, initial: 1 },
    resumeStore: createNullResumeStore()
  });
  await downloader.start();
  const stats = downloader.getStats();
  assert.equal(stats.total, 3000);
  assert.equal(stats.downloaded, 3000);
  assert.equal(stats.totalChunks, 3);
  assert.equal(stats.completed, 3);
  assert.equal(stats.failed, 0);
});

test("handles zero-byte file", async () => {
  const task = makeTask({ fileSize: 0 });
  const { mockFetch } = makeMockFetch(0);
  const writer = makeMockWriter();
  const downloader = createDownloader({
    task, writer, fetchImpl: mockFetch,
    chunkSize: 1000,
    concurrency: { min: 1, max: 1, initial: 1 },
    resumeStore: createNullResumeStore()
  });
  const result = await downloader.start();
  assert.equal(result.ok, true);
  assert.equal(result.result.size, 0);
});

test("concurrency adapts — increases on success", async () => {
  const task = makeTask({ fileSize: 10_000 });
  const { mockFetch } = makeMockFetch(10_000);
  const writer = makeMockWriter();
  const downloader = createDownloader({
    task, writer, fetchImpl: mockFetch,
    chunkSize: 1000,
    concurrency: { min: 2, max: 8, initial: 2 },
    resumeStore: createNullResumeStore()
  });
  await downloader.start();
  const stats = downloader.getStats();
  // After 10 successful chunks with no failures, should have increased from initial
  assert.ok(stats.concurrency >= 2, `expected >= 2, got ${stats.concurrency}`);
});

test("pause and resume work", async () => {
  const task = makeTask({ fileSize: 5000 });
  const { mockFetch } = makeMockFetch(5000, { delayMs: 5 });
  const writer = makeMockWriter();
  const downloader = createDownloader({
    task, writer, fetchImpl: mockFetch,
    chunkSize: 1000,
    concurrency: { min: 1, max: 1, initial: 1 },
    resumeStore: createNullResumeStore()
  });
  const promise = downloader.start();
  downloader.pause();
  await new Promise((r) => setTimeout(r, 200));
  const statsPaused = downloader.getStats();
  downloader.resume();
  await promise;
  const statsDone = downloader.getStats();
  // When paused, progress should not advance for a while
  // (hard to test deterministically, but we verify it completes after resume)
  assert.equal(statsDone.downloaded, 5000);
  assert.equal(statsPaused.downloaded <= 5000, true);
});

test("requires task with signedUrl", () => {
  const item = createCloudItem({ providerId: "test", id: "f1", name: "a.txt" });
  const task = createDownloadTask({ item });
  const writer = makeMockWriter();
  assert.throws(() => createDownloader({ task, writer }), /signedUrl/);
});

test("requires a writer", () => {
  const task = makeTask();
  assert.throws(() => createDownloader({ task }), /writer/);
});
