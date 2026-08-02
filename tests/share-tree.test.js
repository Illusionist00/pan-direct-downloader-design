import assert from "node:assert/strict";
import test from "node:test";

import { scanShareTree } from "../src/core/share-tree.js";

function rawFile(fid, name, parentFid, size = 1) {
  return {
    fid,
    file_name: name,
    file_type: 1,
    dir: false,
    size,
    pdir_fid: parentFid,
    share_fid_token: `${fid}-token`
  };
}

function rawFolder(fid, name, parentFid) {
  return {
    fid,
    file_name: name,
    file_type: 0,
    dir: true,
    size: 0,
    pdir_fid: parentFid,
    share_fid_token: `${fid}-token`
  };
}

test("scans paginated folders and preserves nested relative paths", async () => {
  const pages = new Map([
    ["0:1", { items: [rawFolder("movie", "我不是药神", "0")], total: 1 }],
    [
      "movie:1",
      {
        items: [
          rawFile("video", "我不是药神.mp4", "movie", 2571985844),
          rawFolder("art", "海报", "movie")
        ],
        total: 3
      }
    ],
    ["movie:2", { items: [rawFile("note", "说明.txt", "movie", 0)], total: 3 }],
    ["art:1", { items: [rawFile("poster", "封面.jpg", "art", 151491)], total: 1 }]
  ]);
  const calls = [];

  const result = await scanShareTree({
    pageSize: 2,
    fetchPage: async ({ parentFid, page }) => {
      calls.push(`${parentFid}:${page}`);
      return pages.get(`${parentFid}:${page}`) || { items: [], total: 0 };
    }
  });

  assert.deepEqual(calls, ["0:1", "movie:1", "movie:2", "art:1"]);
  assert.deepEqual(
    result.files.map((file) => file.relativePath),
    ["我不是药神/我不是药神.mp4", "我不是药神/说明.txt", "我不是药神/海报/封面.jpg"]
  );
  assert.equal(result.directories.length, 2);
  assert.deepEqual(result.failures, []);
});

test("deduplicates repeated file ids and continues after one folder fails", async () => {
  const result = await scanShareTree({
    fetchPage: async ({ parentFid }) => {
      if (parentFid === "0") {
        return {
          items: [rawFolder("bad", "损坏目录", "0"), rawFolder("good", "正常目录", "0")],
          total: 2
        };
      }
      if (parentFid === "bad") throw new Error("network down");
      return {
        items: [rawFile("same", "文件.txt", "good"), rawFile("same", "文件.txt", "good")],
        total: 2
      };
    }
  });

  assert.equal(result.files.length, 1);
  assert.equal(result.files[0].relativePath, "正常目录/文件.txt");
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0].path, "损坏目录");
});

test("stops descending past the configured depth", async () => {
  const result = await scanShareTree({
    maxDepth: 1,
    fetchPage: async ({ parentFid }) => {
      if (parentFid === "0") return { items: [rawFolder("one", "一级", "0")], total: 1 };
      if (parentFid === "one") return { items: [rawFolder("two", "二级", "one")], total: 1 };
      throw new Error("should not fetch level two");
    }
  });

  assert.equal(result.warnings.includes("depth-limit"), true);
  assert.deepEqual(result.directories.map((item) => item.relativePath), ["一级", "一级/二级"]);
});

test("stops after the configured file limit", async () => {
  const result = await scanShareTree({
    maxFiles: 2,
    fetchPage: async () => ({
      items: [rawFile("1", "1.txt", "0"), rawFile("2", "2.txt", "0"), rawFile("3", "3.txt", "0")],
      total: 3
    })
  });

  assert.equal(result.files.length, 2);
  assert.equal(result.warnings.includes("file-limit"), true);
});

test("honors cancellation before requesting another page", async () => {
  const controller = new AbortController();
  let calls = 0;

  await assert.rejects(
    scanShareTree({
      pageSize: 1,
      signal: controller.signal,
      fetchPage: async () => {
        calls += 1;
        controller.abort();
        return { items: [rawFile("1", "1.txt", "0")], total: 2 };
      }
    }),
    { name: "AbortError" }
  );
  assert.equal(calls, 1);
});
