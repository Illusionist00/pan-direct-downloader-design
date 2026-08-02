import { normalizeShareItem } from "./quark-contract.js";

function throwIfAborted(signal) {
  if (!signal?.aborted) return;
  const error = new Error("操作已取消");
  error.name = "AbortError";
  throw error;
}

export async function scanShareTree({
  fetchPage,
  rootFid = "0",
  rootPath = "",
  pageSize = 100,
  maxDepth = 10,
  maxFiles = 500,
  signal
}) {
  if (typeof fetchPage !== "function") {
    throw new TypeError("fetchPage 必须是函数");
  }

  const files = [];
  const directories = [];
  const failures = [];
  const warnings = [];
  const seenFids = new Set();
  const queue = [{ fid: String(rootFid), path: String(rootPath), depth: 0 }];

  while (queue.length > 0) {
    throwIfAborted(signal);
    const current = queue.shift();
    let page = 1;

    try {
      while (true) {
        throwIfAborted(signal);
        const response = await fetchPage({
          parentFid: current.fid,
          page,
          pageSize,
          signal
        });
        throwIfAborted(signal);
        const rawItems = Array.isArray(response?.items) ? response.items : [];

        for (const rawItem of rawItems) {
          throwIfAborted(signal);
          const item = normalizeShareItem(rawItem, current.path);
          if (seenFids.has(item.fid)) continue;
          seenFids.add(item.fid);

          if (item.isDirectory) {
            directories.push(item);
            if (current.depth < maxDepth) {
              queue.push({
                fid: item.fid,
                path: item.relativePath,
                depth: current.depth + 1
              });
            } else if (!warnings.includes("depth-limit")) {
              warnings.push("depth-limit");
            }
            continue;
          }

          if (files.length >= maxFiles) {
            if (!warnings.includes("file-limit")) warnings.push("file-limit");
            return { files, directories, failures, warnings };
          }
          files.push(item);
        }

        const total = Number(response?.total ?? rawItems.length);
        if (page * pageSize >= total || rawItems.length === 0) break;
        page += 1;
      }
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      failures.push({
        fid: current.fid,
        path: current.path || "根目录",
        message: String(error?.message || error)
      });
    }
  }

  return { files, directories, failures, warnings };
}
