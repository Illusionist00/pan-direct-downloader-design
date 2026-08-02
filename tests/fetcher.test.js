import assert from "node:assert/strict";
import test from "node:test";

import { fetchChunk } from "../src/engines/enhanced/fetcher.js";

function makeMockFetch({
  status = 206,
  body = null,
  totalChunks,
  failNTimes = 0,
  delayMs = 0
} = {}) {
  let callCount = 0;
  async function mockFetch(url, options) {
    callCount += 1;
    if (delayMs > 0) {
      await new Promise((r) => setTimeout(r, delayMs));
    }
    if (options?.signal?.aborted) {
      const err = new Error("aborted");
      err.name = "AbortError";
      throw err;
    }
    if (failNTimes > 0 && callCount <= failNTimes) {
      return {
        ok: false,
        status: 500,
        async text() { return "server error"; },
        async json() { return { error: "server error" }; }
      };
    }
    const rangeHeader = options?.headers?.["Range"] || "";
    const match = rangeHeader.match(/bytes=(\d+)-(\d+)/);
    let chunkData;
    if (match) {
      const start = Number(match[1]);
      const end = Number(match[2]);
      const len = end - start + 1;
      chunkData = new ArrayBuffer(len);
      // Fill with a pattern so we can verify
      const view = new Uint8Array(chunkData);
      for (let i = 0; i < len; i++) view[i] = (start + i) % 256;
    } else {
      chunkData = body || new ArrayBuffer(0);
    }

    return {
      ok: status >= 200 && status < 300,
      status,
      async arrayBuffer() { return chunkData; },
      get body() {
        // Return a mock ReadableStream
        if (typeof ReadableStream === "undefined") return null;
        let offset = 0;
        const view = new Uint8Array(chunkData);
        return new ReadableStream({
          pull(controller) {
            if (offset >= view.length) {
              controller.close();
              return;
            }
            // Send in small chunks for realism
            const chunkSize = Math.min(50, view.length - offset);
            const chunk = view.slice(offset, offset + chunkSize);
            offset += chunkSize;
            controller.enqueue(chunk);
          }
        });
      }
    };
  }
  return { mockFetch, get callCount() { return callCount; } };
}

test("fetches a complete chunk with correct size", async () => {
  const { mockFetch } = makeMockFetch({ status: 206 });
  const result = await fetchChunk("https://example.com/file", {
    start: 0,
    end: 999,
    fetchImpl: mockFetch
  });
  assert.equal(result.byteLength, 1000);
  // Verify first byte matches pattern
  const view = new Uint8Array(result);
  assert.equal(view[0], 0);
  assert.equal(view[999], 999 % 256);
});

test("retries on server errors", async () => {
  const fetcher = makeMockFetch({ status: 206, failNTimes: 2 });
  const result = await fetchChunk("https://example.com/file", {
    start: 0,
    end: 99,
    fetchImpl: fetcher.mockFetch,
    retries: 3
  });
  assert.equal(result.byteLength, 100);
  assert.equal(fetcher.callCount, 3); // 2 fails + 1 success
});

test("throws after exhausting retries", async () => {
  const { mockFetch } = makeMockFetch({ status: 206, failNTimes: 10 });
  await assert.rejects(
    () => fetchChunk("https://example.com/file", {
      start: 0, end: 99, fetchImpl: mockFetch, retries: 2
    }),
    /HTTP 500/
  );
});

test("does not retry on 4xx errors", async () => {
  const mockFetch = async () => ({
    ok: false, status: 404, async arrayBuffer() { return new ArrayBuffer(0); }
  });
  await assert.rejects(
    () => fetchChunk("https://example.com/file", {
      start: 0, end: 99, fetchImpl: mockFetch, retries: 3
    }),
    /HTTP 404/
  );
});

test("supports abort signal", async () => {
  const controller = new AbortController();
  const mockFetch = async (url, opts) => {
    // Wait a bit then check signal
    await new Promise((r) => setTimeout(r, 50));
    if (opts?.signal?.aborted) {
      const e = new Error("aborted");
      e.name = "AbortError";
      throw e;
    }
    return { ok: true, status: 206, async arrayBuffer() { return new ArrayBuffer(10); } };
  };
  setTimeout(() => controller.abort(), 10);
  await assert.rejects(
    () => fetchChunk("https://example.com/file", {
      start: 0, end: 99, fetchImpl: mockFetch, signal: controller.signal
    }),
    { name: "AbortError" }
  );
});

test("reports progress via callback", async () => {
  // Skip if ReadableStream not available (Node < 18)
  if (typeof ReadableStream === "undefined") return;
  const { mockFetch } = makeMockFetch({ status: 206 });
  const progressCalls = [];
  await fetchChunk("https://example.com/file", {
    start: 0, end: 199, fetchImpl: mockFetch,
    onProgress: (bytes) => progressCalls.push(bytes)
  });
  assert.ok(progressCalls.length > 0);
  assert.equal(progressCalls[progressCalls.length - 1], 200);
});

test("throws on size mismatch", async () => {
  // Skip if ReadableStream not available
  if (typeof ReadableStream === "undefined") return;
  const mockFetch = async () => ({
    ok: true, status: 206,
    get body() {
      return new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array([1, 2, 3]));
          controller.close();
        }
      });
    }
  });
  try {
    await fetchChunk("https://example.com/file", {
      start: 0, end: 99, fetchImpl: mockFetch, retries: 0
    });
    assert.fail("should have thrown");
  } catch (err) {
    assert.equal(err.code, "SIZE_MISMATCH");
  }
});


