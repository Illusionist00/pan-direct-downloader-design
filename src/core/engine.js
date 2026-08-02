// DownloadEngine interface + registry.
//
// Every engine implements:
//   id, name, type
//   start(task, { onSubmitted, onProgress, onComplete, onError }) → Promise<any>
//   cancel(taskId) → Promise<void>
//
// Optional:
//   pause(taskId), resume(taskId)
//   testConnection(config)  (for external downloaders)
//
// Engine types:
//   "builtin"   — runs inside the extension (e.g. enhanced downloader)
//   "external-rpc"  — talks to external process via HTTP/RPC
//   "external-cmd"  — launches external command/process
//   "copy"      — copies link/command to clipboard, no actual download

export const ENGINE_TYPES = {
  BUILTIN: "builtin",
  EXTERNAL_RPC: "external-rpc",
  EXTERNAL_CMD: "external-cmd",
  COPY: "copy"
};

export function createEngineRegistry() {
  const engines = new Map();

  function register(engineFactory) {
    if (!engineFactory?.id) throw new Error("Engine factory must have an id");
    engines.set(engineFactory.id, engineFactory);
  }

  function get(id, config = {}) {
    const factory = engines.get(id);
    if (!factory) throw new Error(`Unknown engine: ${id}`);
    return factory.create(config);
  }

  function list() {
    return Array.from(engines.values()).map((e) => ({
      id: e.id,
      name: e.displayName || e.name,
      type: e.type
    }));
  }

  return { register, get, list };
}

