function createAbortError() {
  const error = new Error("操作已取消");
  error.name = "AbortError";
  error.code = "CANCELLED";
  return error;
}

function withAbort(promise, signal) {
  if (!signal) return Promise.resolve(promise);
  if (signal.aborted) return Promise.reject(createAbortError());
  return new Promise((resolve, reject) => {
    const abort = () => {
      cleanup();
      reject(createAbortError());
    };
    const cleanup = () => signal.removeEventListener("abort", abort);
    signal.addEventListener("abort", abort, { once: true });
    Promise.resolve(promise).then(
      (value) => {
        cleanup();
        resolve(value);
      },
      (error) => {
        cleanup();
        reject(error);
      }
    );
  });
}

function normalizeError(error) {
  return {
    code: String(error?.code || "EXPORT_RESOLVE_FAILED"),
    message: String(error?.message || "获取临时直链失败")
  };
}

export async function resolveFilesForExport({
  files = [],
  bridge,
  concurrency = 2,
  signal,
  onProgress = () => {}
}) {
  if (typeof bridge !== "function") throw new Error("Export bridge is required");
  const targets = Array.isArray(files) ? [...files] : [];
  if (signal?.aborted) {
    return {
      total: targets.length,
      successes: [],
      failures: [],
      cancelled: true
    };
  }

  const results = new Array(targets.length);
  let nextIndex = 0;
  let completed = 0;
  let succeeded = 0;
  let failed = 0;

  async function worker() {
    while (nextIndex < targets.length && !signal?.aborted) {
      const index = nextIndex;
      nextIndex += 1;
      const file = targets[index];
      try {
        const resolved = await withAbort(bridge("resolveFile", file), signal);
        const downloadUrl = String(resolved?.downloadUrl || "").trim();
        if (!downloadUrl) {
          const error = new Error("未获取到有效下载链接");
          error.code = "MISSING_DOWNLOAD_URL";
          throw error;
        }
        results[index] = { ok: true, file, resolved: { ...resolved, downloadUrl } };
        succeeded += 1;
      } catch (error) {
        if (signal?.aborted || error?.name === "AbortError") return;
        results[index] = { ok: false, file, error: normalizeError(error) };
        failed += 1;
      }
      completed += 1;
      onProgress({ total: targets.length, completed, succeeded, failed });
    }
  }

  const workerCount = Math.min(
    Math.max(1, Number(concurrency) || 1),
    targets.length || 1
  );
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  if (signal?.aborted) {
    return {
      total: targets.length,
      successes: [],
      failures: [],
      cancelled: true
    };
  }

  const finished = results.filter(Boolean);
  return {
    total: targets.length,
    successes: finished
      .filter((result) => result.ok)
      .map(({ file, resolved }) => ({ file, resolved })),
    failures: finished
      .filter((result) => !result.ok)
      .map(({ file, error }) => ({ file, error })),
    cancelled: false
  };
}
