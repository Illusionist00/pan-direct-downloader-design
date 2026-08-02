// Single-chunk fetcher with retry and streaming progress.
// Uses fetch + Range header. Returns ArrayBuffer of the chunk data.

const DEFAULT_RETRIES = 3;
const DEFAULT_TIMEOUT_MS = 30_000;
const BASE_BACKOFF_MS = 1000;

function createRangeUnsupportedError(message, status) {
  const error = new Error(message);
  error.code = "RANGE_UNSUPPORTED";
  error.retryable = false;
  if (status) error.status = status;
  return error;
}

export async function probeRange(url, {
  size,
  signal,
  headers = null,
  fetchImpl = (typeof fetch !== "undefined" ? fetch : null)
} = {}) {
  if (!fetchImpl) throw new Error("No fetch implementation available");
  if (!Number.isSafeInteger(size) || size <= 0) {
    throw createRangeUnsupportedError("File size is not eligible for multipart download");
  }

  const response = await fetchImpl(url, {
    method: "GET",
    headers: { ...(headers || {}), Range: "bytes=0-0" },
    signal
  });
  if (response.status !== 206) {
    throw createRangeUnsupportedError(
      `Server did not honor the range request (HTTP ${response.status})`,
      response.status
    );
  }

  const contentRange = response.headers?.get?.("Content-Range") || "";
  const match = /^bytes\s+0-0\/(\d+)$/i.exec(contentRange.trim());
  if (!match || Number(match[1]) !== size) {
    throw createRangeUnsupportedError("Server returned an invalid Content-Range response");
  }
  return { total: size };
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function fetchChunk(url, {
  start,
  end,
  signal,
  headers = null,
  onProgress,      // (bytesReceived) => void — cumulative for this chunk
  retries = DEFAULT_RETRIES,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  fetchImpl = (typeof fetch !== "undefined" ? fetch : null)
} = {}) {
  if (!fetchImpl) throw new Error("No fetch implementation available");

  let lastError = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (signal?.aborted) {
      const err = new Error("Cancelled");
      err.name = "AbortError";
      throw err;
    }

    try {
      const result = await fetchOneChunk(url, {
        start, end, signal, headers, onProgress, timeoutMs, fetchImpl
      });
      return result;
    } catch (error) {
      lastError = error;
      // Don't retry on abort
      if (error?.name === "AbortError" || signal?.aborted) throw error;
      // Don't retry on non-retryable HTTP errors (4xx except 408/429)
      if (error?.status && error.status >= 400 && error.status < 500
          && error.status !== 408 && error.status !== 429) {
        throw error;
      }
      // Exponential backoff before retry
      if (attempt < retries) {
        const backoff = BASE_BACKOFF_MS * Math.pow(2, attempt);
        await sleep(backoff);
      }
    }
  }

  throw lastError;
}

async function fetchOneChunk(url, {
  start, end, signal, headers, onProgress, timeoutMs, fetchImpl
}) {
  // Combine user-provided headers with Range
  const requestHeaders = { ...(headers || {}) };
  requestHeaders["Range"] = `bytes=${start}-${end}`;

  // Timeout via AbortController
  let timeoutId;
  let timeoutSignal = null;
  if (timeoutMs > 0) {
    const controller = new AbortController();
    timeoutSignal = controller.signal;
    timeoutId = setTimeout(() => {
      controller.abort();
    }, timeoutMs);
  }

  // Combine user signal + timeout signal
  let combinedSignal = timeoutSignal;
  if (signal && timeoutSignal) {
    const combined = new AbortController();
    const onAbort = () => combined.abort();
    signal.addEventListener("abort", onAbort, { once: true });
    timeoutSignal.addEventListener("abort", onAbort, { once: true });
    combinedSignal = combined.signal;
  } else if (signal) {
    combinedSignal = signal;
  }

  try {
    const response = await fetchImpl(url, {
      method: "GET",
      headers: requestHeaders,
      signal: combinedSignal
    });

    if (!response.ok) {
      const err = new Error(`HTTP ${response.status}`);
      err.status = response.status;
      throw err;
    }

    // Expect partial content (206) for Range requests
    const expectedSize = end - start + 1;

    if (!response.body) {
      // Fallback: no streaming, just get the full arrayBuffer
      const buffer = await response.arrayBuffer();
      if (buffer.byteLength !== expectedSize) {
        const err = new Error(
          `Chunk size mismatch: expected ${expectedSize}, got ${buffer.byteLength}`
        );
        err.code = "SIZE_MISMATCH";
        throw err;
      }
      onProgress?.(buffer.byteLength);
      return buffer;
    }

    // Stream the response body for progress reporting
    const reader = response.body.getReader();
    const chunks = [];
    let received = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      onProgress?.(received);
    }

    if (received !== expectedSize) {
      const err = new Error(
        `Chunk size mismatch: expected ${expectedSize}, got ${received}`
      );
      err.code = "SIZE_MISMATCH";
      throw err;
    }

    // Concatenate all chunks into one ArrayBuffer
    const result = new ArrayBuffer(received);
    const view = new Uint8Array(result);
    let offset = 0;
    for (const c of chunks) {
      view.set(new Uint8Array(c), offset);
      offset += c.byteLength;
    }
    return result;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}
