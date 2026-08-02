// File writer abstraction.
//
// Two backends:
//   1. File System Access API — direct writes to user-chosen file on disk,
//      supports seek/offset writes via FileSystemWritableFileStream.
//   2. In-memory Blob writer — accumulates chunks, final blob is returned
//      for the caller to trigger a browser download.
//
// Common interface:
//   write(offset, data: ArrayBuffer) → Promise<void>
//   close() → Promise<{ size: number, path?: string, blob?: Blob }>
//   abort() → Promise<void>

// --- In-memory Blob writer (always available) ---

export function createBlobWriter({ mimeType = "application/octet-stream" } = {}) {
  const chunks = new Map(); // offset → ArrayBuffer
  let totalSize = 0;
  let closed = false;

  async function write(offset, data) {
    if (closed) throw new Error("Writer is closed");
    chunks.set(Number(offset), data);
    totalSize = Math.max(totalSize, offset + data.byteLength);
  }

  async function close() {
    if (closed) return { size: totalSize };
    closed = true;
    // Assemble chunks in order
    const sortedOffsets = Array.from(chunks.keys()).sort((a, b) => a - b);
    const parts = [];
    let expected = 0;
    for (const offset of sortedOffsets) {
      if (offset !== expected) {
        throw new Error(`Gap in blob: expected offset ${expected}, got ${offset}`);
      }
      parts.push(chunks.get(offset));
      expected += chunks.get(offset).byteLength;
    }
    const blob = new Blob(parts, { type: mimeType });
    chunks.clear();
    return { size: blob.size, blob };
  }

  async function abort() {
    closed = true;
    chunks.clear();
    totalSize = 0;
  }

  return { write, close, abort, get totalSize() { return totalSize; } };
}

// --- File System Access API writer (if available in browser) ---

export async function createFsaWriter({ fileName, suggestedSize }) {
  if (typeof window === "undefined" || !window.showSaveFilePicker) {
    throw new Error("File System Access API not available");
  }

  const handle = await window.showSaveFilePicker({
    suggestedName: fileName,
    ...(suggestedSize ? { _suggestedSize: suggestedSize } : {})
  });

  const writable = await handle.createWritable({ keepExistingData: false });
  let closed = false;
  let totalWritten = 0;

  async function write(offset, data) {
    if (closed) throw new Error("Writer is closed");
    await writable.seek(offset);
    await writable.write(data);
    totalWritten = Math.max(totalWritten, offset + data.byteLength);
  }

  async function close() {
    if (closed) return { size: totalWritten };
    closed = true;
    await writable.close();
    return { size: totalWritten, path: handle.name, handle };
  }

  async function abort() {
    if (closed) return;
    closed = true;
    try { await writable.close(); } catch { /* ignore */ }
  }

  return { write, close, abort, get totalSize() { return totalWritten; } };
}

export async function createDirectoryWriter({ directoryHandle, relativePath } = {}) {
  if (!directoryHandle?.getDirectoryHandle || !directoryHandle?.getFileHandle) {
    throw new Error("A writable directory handle is required");
  }
  const parts = String(relativePath || "").split("/").filter(Boolean);
  const fileName = parts.pop();
  if (!fileName || fileName === "." || fileName === "..") {
    throw new Error("A safe relative file path is required");
  }

  let parent = directoryHandle;
  for (const segment of parts) {
    if (segment === "." || segment === "..") {
      throw new Error("A safe relative file path is required");
    }
    parent = await parent.getDirectoryHandle(segment, { create: true });
  }
  const handle = await parent.getFileHandle(fileName, { create: true });
  const writable = await handle.createWritable({ keepExistingData: false });
  let closed = false;
  let totalWritten = 0;

  async function write(offset, data) {
    if (closed) throw new Error("Writer is closed");
    await writable.seek(offset);
    await writable.write(data);
    totalWritten = Math.max(totalWritten, offset + data.byteLength);
  }

  async function close() {
    if (closed) return { size: totalWritten, path: handle.name, handle };
    closed = true;
    await writable.close();
    return { size: totalWritten, path: handle.name, handle };
  }

  async function abort() {
    if (closed) return;
    closed = true;
    try { await writable.close(); } catch { /* ignore */ }
  }

  return { write, close, abort, get totalSize() { return totalWritten; } };
}

// --- Factory: pick the best available writer ---

export async function createFileWriter({
  fileName,
  fileSize,
  useFsa = true,  // set to false to force blob mode (for testing)
  mimeType
} = {}) {
  if (useFsa && typeof window !== "undefined" && window.showSaveFilePicker) {
    try {
      return await createFsaWriter({ fileName, suggestedSize: fileSize });
    } catch {
      // User cancelled the save dialog or FSA failed — fall through to blob
    }
  }
  return createBlobWriter({ mimeType });
}

