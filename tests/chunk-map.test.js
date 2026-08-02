import assert from "node:assert/strict";
import test from "node:test";

import {
  CHUNK_STATE,
  applyResumeData,
  countByState,
  createChunkMap,
  getNextPendingChunk,
  isComplete,
  markDownloaded,
  markDownloading,
  markFailed,
  resetFailed,
  serializeForResume,
  totalBytesDownloaded
} from "../src/engines/enhanced/chunk-map.js";

test("creates correct number of chunks for exact multiple", () => {
  const map = createChunkMap(12 * 1024 * 1024, 4 * 1024 * 1024);
  assert.equal(map.count, 3);
  assert.equal(map.fileSize, 12 * 1024 * 1024);
  assert.equal(map.chunks[0].start, 0);
  assert.equal(map.chunks[0].end, 4 * 1024 * 1024 - 1);
  assert.equal(map.chunks[2].start, 8 * 1024 * 1024);
  assert.equal(map.chunks[2].end, 12 * 1024 * 1024 - 1);
});

test("last chunk is smaller when file size is not a multiple", () => {
  const map = createChunkMap(10 * 1024 * 1024 + 100, 4 * 1024 * 1024);
  assert.equal(map.count, 3);
  assert.equal(map.chunks[2].size, 2 * 1024 * 1024 + 100);
});

test("zero-size file gets one chunk", () => {
  const map = createChunkMap(0, 4 * 1024 * 1024);
  assert.equal(map.count, 1);
  assert.equal(map.chunks[0].size, 0);
});

test("default chunk size is 4MB", () => {
  const map = createChunkMap(10_000_000);
  assert.equal(map.chunkSize, 4 * 1024 * 1024);
});

test("all chunks start as pending", () => {
  const map = createChunkMap(10 * 1024 * 1024, 4 * 1024 * 1024);
  assert.equal(countByState(map, CHUNK_STATE.PENDING), 3);
  assert.equal(countByState(map, CHUNK_STATE.DOWNLOADED), 0);
});

test("getNextPendingChunk returns first pending", () => {
  const map = createChunkMap(12 * 1024 * 1024, 4 * 1024 * 1024);
  const first = getNextPendingChunk(map);
  assert.equal(first.index, 0);
  markDownloading(map, 0);
  const second = getNextPendingChunk(map);
  assert.equal(second.index, 1);
});

test("markDownloaded sets state and full size", () => {
  const map = createChunkMap(8 * 1024 * 1024, 4 * 1024 * 1024);
  markDownloaded(map, 0);
  assert.equal(map.chunks[0].state, CHUNK_STATE.DOWNLOADED);
  assert.equal(map.chunks[0].bytesDownloaded, map.chunks[0].size);
  assert.equal(countByState(map, CHUNK_STATE.DOWNLOADED), 1);
});

test("markFailed increments retries", () => {
  const map = createChunkMap(8 * 1024 * 1024, 4 * 1024 * 1024);
  markFailed(map, 0);
  assert.equal(map.chunks[0].state, CHUNK_STATE.FAILED);
  assert.equal(map.chunks[0].retries, 1);
  markFailed(map, 0);
  assert.equal(map.chunks[0].retries, 2);
});

test("totalBytesDownloaded counts downloaded + partial downloading", () => {
  const map = createChunkMap(12 * 100, 100); // 12 chunks of 100 bytes
  markDownloaded(map, 0);
  markDownloading(map, 1);
  map.chunks[1].bytesDownloaded = 50;
  assert.equal(totalBytesDownloaded(map), 150);
});

test("isComplete returns true only when all are downloaded", () => {
  const map = createChunkMap(300, 100);
  assert.equal(isComplete(map), false);
  markDownloaded(map, 0);
  markDownloaded(map, 1);
  assert.equal(isComplete(map), false);
  markDownloaded(map, 2);
  assert.equal(isComplete(map), true);
});

test("resetFailed brings failed chunks back to pending up to maxRetries", () => {
  const map = createChunkMap(500, 100);
  markFailed(map, 0); // retries=1
  markFailed(map, 0); // retries=2
  markFailed(map, 1); // retries=1
  markDownloaded(map, 2);
  const reset = resetFailed(map, 2); // maxRetries=2 means retries < 2 gets reset
  // chunk 0 has 2 retries → not reset
  // chunk 1 has 1 retry → reset
  assert.equal(reset, 1);
  assert.equal(map.chunks[0].state, CHUNK_STATE.FAILED);
  assert.equal(map.chunks[1].state, CHUNK_STATE.PENDING);
});

test("serialize and resume round-trip preserves states", () => {
  const map = createChunkMap(500, 100);
  markDownloaded(map, 0);
  markDownloading(map, 1);
  map.chunks[1].bytesDownloaded = 30;
  markFailed(map, 2);

  const data = serializeForResume(map);

  const newMap = createChunkMap(500, 100);
  applyResumeData(newMap, data);

  assert.equal(newMap.chunks[0].state, CHUNK_STATE.DOWNLOADED);
  assert.equal(newMap.chunks[1].state, CHUNK_STATE.DOWNLOADING);
  assert.equal(newMap.chunks[1].bytesDownloaded, 30);
  assert.equal(newMap.chunks[2].state, CHUNK_STATE.FAILED);
  assert.equal(newMap.chunks[2].retries, 1);
  assert.equal(newMap.chunks[3].state, CHUNK_STATE.PENDING);
});

test("applyResumeData skips if fileSize or chunkSize mismatch", () => {
  const map = createChunkMap(500, 100);
  markDownloaded(map, 0);
  const data = serializeForResume(map);

  // Different file size
  const otherSize = createChunkMap(600, 100);
  applyResumeData(otherSize, data);
  assert.equal(otherSize.chunks[0].state, CHUNK_STATE.PENDING);

  // Different chunk size
  const otherChunk = createChunkMap(500, 50);
  applyResumeData(otherChunk, data);
  assert.equal(otherChunk.chunks[0].state, CHUNK_STATE.PENDING);
});
