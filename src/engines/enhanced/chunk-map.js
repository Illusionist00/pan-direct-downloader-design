// Chunk map — tracks the state of every chunk in a file.
// Pure data + logic, no IO. Easy to test.
//
// Each chunk: { index, start, end, size, state, bytesDownloaded, retries }
// States: pending → downloading → downloaded / failed

export const CHUNK_STATE = {
  PENDING: "pending",
  DOWNLOADING: "downloading",
  DOWNLOADED: "downloaded",
  FAILED: "failed"
};

export function createChunkMap(fileSize, chunkSize) {
  const size = Math.max(1, Number(chunkSize) || 4 * 1024 * 1024);
  const total = Math.max(0, Number(fileSize) || 0);
  const chunks = [];

  if (total === 0) {
    chunks.push({
      index: 0, start: 0, end: 0, size: 0,
      state: CHUNK_STATE.PENDING,
      bytesDownloaded: 0, retries: 0
    });
  } else {
    let index = 0;
    for (let start = 0; start < total; start += size) {
      const end = Math.min(start + size, total) - 1;
      const chunkSizeBytes = end - start + 1;
      chunks.push({
        index,
        start,
        end,
        size: chunkSizeBytes,
        state: CHUNK_STATE.PENDING,
        bytesDownloaded: 0,
        retries: 0
      });
      index += 1;
    }
  }

  return {
    chunks,
    fileSize: total,
    chunkSize: size,
    count: chunks.length
  };
}

export function getNextPendingChunk(map) {
  for (const chunk of map.chunks) {
    if (chunk.state === CHUNK_STATE.PENDING) return chunk;
  }
  return null;
}

export function countByState(map, state) {
  let n = 0;
  for (const chunk of map.chunks) {
    if (chunk.state === state) n += 1;
  }
  return n;
}

export function totalBytesDownloaded(map) {
  let total = 0;
  for (const chunk of map.chunks) {
    if (chunk.state === CHUNK_STATE.DOWNLOADED) {
      total += chunk.size;
    } else if (chunk.state === CHUNK_STATE.DOWNLOADING) {
      total += chunk.bytesDownloaded;
    }
  }
  return total;
}

export function isComplete(map) {
  return countByState(map, CHUNK_STATE.DOWNLOADED) === map.count;
}

export function setChunkState(map, index, state, extra = {}) {
  const chunk = map.chunks[index];
  if (!chunk) return null;
  Object.assign(chunk, { state, ...extra });
  return chunk;
}

export function markDownloading(map, index) {
  return setChunkState(map, index, CHUNK_STATE.DOWNLOADING, { bytesDownloaded: 0 });
}

export function markDownloaded(map, index) {
  const chunk = map.chunks[index];
  if (!chunk) return null;
  chunk.state = CHUNK_STATE.DOWNLOADED;
  chunk.bytesDownloaded = chunk.size;
  return chunk;
}

export function markFailed(map, index) {
  const chunk = map.chunks[index];
  if (!chunk) return null;
  chunk.state = CHUNK_STATE.FAILED;
  chunk.retries += 1;
  return chunk;
}

export function resetFailed(map, maxRetries = 5) {
  let reset = 0;
  for (const chunk of map.chunks) {
    if (chunk.state === CHUNK_STATE.FAILED && chunk.retries < maxRetries) {
      chunk.state = CHUNK_STATE.PENDING;
      reset += 1;
    }
  }
  return reset;
}

// Serialize just the state we need to persist for resume.
export function serializeForResume(map) {
  return {
    fileSize: map.fileSize,
    chunkSize: map.chunkSize,
    count: map.count,
    states: map.chunks.map((c) => ({
      index: c.index,
      state: c.state,
      bytesDownloaded: c.bytesDownloaded,
      retries: c.retries
    }))
  };
}

// Restore state into an existing chunk map (from resume data).
export function applyResumeData(map, resumeData) {
  if (!resumeData?.states) return;
  if (resumeData.fileSize !== map.fileSize) return; // file changed, don't apply
  if (resumeData.chunkSize !== map.chunkSize) return; // chunk size changed
  for (const s of resumeData.states) {
    const chunk = map.chunks[s.index];
    if (chunk) {
      chunk.state = s.state;
      chunk.bytesDownloaded = s.bytesDownloaded || 0;
      chunk.retries = s.retries || 0;
    }
  }
}
