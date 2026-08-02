import assert from "node:assert/strict";
import test from "node:test";

import { sanitizeDownloadPath } from "../src/core/download-path.js";

test("preserves safe nested paths", () => {
  assert.equal(
    sanitizeDownloadPath("我不是药神/海报/封面.jpg"),
    "我不是药神/海报/封面.jpg"
  );
});

test("replaces Windows-invalid characters and trims trailing dots and spaces", () => {
  assert.equal(
    sanitizeDownloadPath('电影:合集 /A<B>"C".mp4. '),
    "电影_合集/A_B__C_.mp4"
  );
});

test("neutralizes traversal and Windows reserved names", () => {
  assert.equal(
    sanitizeDownloadPath("../CON/aux.txt/.. /正常.txt"),
    "_/CON_/aux_.txt/_/正常.txt"
  );
});

test("drops empty separators and supplies an unnamed fallback", () => {
  assert.equal(sanitizeDownloadPath("///folder///file.txt"), "folder/file.txt");
  assert.equal(sanitizeDownloadPath("///"), "未命名");
});
