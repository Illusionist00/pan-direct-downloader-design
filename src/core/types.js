// Unified data types shared across providers and engines.
// All values are plain objects — no classes, no inheritance.

let idCounter = 0;
function nextId(prefix) {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

// A CloudItem represents a single file or folder from any provider.
// Provider-specific identifiers live in `rawId` and `metadata`.
export function createCloudItem({
  id,
  providerId,
  name,
  type = "file",           // "file" | "folder"
  size = 0,
  parentId = "0",
  path = "",
  rawId = "",
  metadata = null
}) {
  if (!providerId) throw new Error("CloudItem.providerId is required");
  if (!name) throw new Error("CloudItem.name is required");
  const resolvedId = id || rawId || nextId("item");
  const resolvedPath = path || name;
  return {
    id: String(resolvedId),
    providerId: String(providerId),
    name: String(name),
    type: type === "folder" ? "folder" : "file",
    size: Number(size || 0),
    parentId: String(parentId),
    path: String(resolvedPath),
    rawId: String(rawId),
    metadata
  };
}

// A SignedUrl is a temporary download link with optional headers.
export function createSignedUrl({
  url,
  expiresAt = 0,   // timestamp ms, 0 = unknown
  headers = null,
  source = "web"   // "web" | "pc" | provider-specific
}) {
  if (!url) throw new Error("SignedUrl.url is required");
  return {
    url: String(url),
    expiresAt: Number(expiresAt || 0),
    headers: headers ? { ...headers } : null,
    source: String(source)
  };
}

export function isSignedUrlExpired(signedUrl, now = Date.now()) {
  if (!signedUrl?.expiresAt) return false;
  return now >= signedUrl.expiresAt;
}

// A DownloadTask represents one file being downloaded through one engine.
// Statuses: queued → signing → downloading → submitted / paused / completed / failed / cancelled
export function createDownloadTask({
  taskId,
  item,
  engine = "browser-native",
  engineProfile = null,
  savePath = ""
}) {
  if (!item) throw new Error("DownloadTask.item is required");
  return {
    taskId: taskId || nextId("task"),
    item,
    signedUrl: null,
    engine: String(engine),
    engineProfile: engineProfile ? String(engineProfile) : null,
    savePath: String(savePath || item.path || item.name || ""),
    status: "queued",
    bytesDownloaded: 0,
    speed: 0,
    error: null,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
}

export function setTaskStatus(task, status, extra = {}) {
  return {
    ...task,
    status,
    ...extra,
    updatedAt: Date.now()
  };
}

export function setTaskError(task, error) {
  return {
    ...task,
    status: "failed",
    error: {
      code: String(error?.code || "DOWNLOAD_FAILED"),
      message: String(error?.message || "下载失败"),
      category: String(error?.category || "network"),
      retryable: error?.retryable !== false
    },
    updatedAt: Date.now()
  };
}

// DownloadError factory — consistent shape across providers and engines.
export function createDownloadError(code, message, {
  category = "network",
  retryable = true,
  cause = null
} = {}) {
  const error = new Error(String(message || code));
  error.name = "DownloadError";
  error.code = String(code);
  error.category = String(category);
  error.retryable = Boolean(retryable);
  if (cause) error.cause = cause;
  return error;
}
