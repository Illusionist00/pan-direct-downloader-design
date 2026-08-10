import { createProviderRegistry } from "../core/provider.js";
import { createCloudItem, createDownloadError } from "../core/types.js";
import createBaiduProvider from "../providers/baidu-provider.js";
import createQuarkProvider from "../providers/quark-provider.js";

function createToken() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createAbortError() {
  const error = new Error("操作已取消");
  error.name = "AbortError";
  error.code = "CANCELLED";
  return error;
}

function bridgeCall(bridge, operation, payload) {
  if (typeof bridge === "function") return bridge(operation, payload);
  if (typeof bridge?.call === "function") return bridge.call(operation, payload);
  throw new Error("Page bridge is required");
}

function withAbort(promise, signal, onAbort) {
  if (!signal) return Promise.resolve(promise);
  if (signal.aborted) {
    onAbort?.();
    return Promise.reject(createAbortError());
  }
  return new Promise((resolve, reject) => {
    const abort = () => {
      onAbort?.();
      reject(createAbortError());
    };
    signal.addEventListener("abort", abort, { once: true });
    Promise.resolve(promise).then(
      (value) => {
        signal.removeEventListener("abort", abort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", abort);
        reject(error);
      }
    );
  });
}

function toProviderItem(file, providerId) {
  return createCloudItem({
    providerId: file?.providerId || providerId,
    id: file?.id || file?.fid,
    rawId: file?.rawId || file?.fid,
    name: file?.name,
    type: file?.type || (file?.isDirectory ? "folder" : "file"),
    size: file?.size,
    parentId: file?.parentId || file?.parentFid || "0",
    path: file?.path || file?.relativePath || file?.name,
    metadata: file?.metadata || {
      shareFidToken: file?.shareFidToken || ""
    }
  });
}

function toWorkflowItem(item) {
  return {
    ...item,
    fid: item.rawId || item.id,
    relativePath: item.path || item.name,
    shareFidToken: item.metadata?.shareFidToken || "",
    isDirectory: item.type === "folder"
  };
}

export function createBridgeProviderClient({
  bridge,
  createToken: makeToken = createToken
} = {}) {
  return {
    pwdId: "",
    scanShare(options = {}) {
      const { signal, ...requestOptions } = options;
      const cancelToken = String(makeToken());
      const request = bridgeCall(bridge, "scanShare", {
        ...requestOptions,
        cancelToken
      });
      return withAbort(request, signal, () => {
        void Promise.resolve(
          bridgeCall(bridge, "cancelScan", { cancelToken })
        ).catch(() => {});
      });
    },
    resolveFile(file) {
      return bridgeCall(bridge, "resolveFile", file);
    },
    searchPersonalFiles(file) {
      return bridgeCall(bridge, "searchPersonalFiles", file);
    },
    resolvePersonalFile(payload) {
      return bridgeCall(bridge, "resolvePersonalFile", payload);
    },
    probePcLink(file) {
      return bridgeCall(bridge, "probePcLink", file);
    },
    resolveAllEndpoints(file) {
      return bridgeCall(bridge, "resolveAllEndpoints", file);
    },
    probeEndpoint(file, endpoint) {
      return bridgeCall(bridge, "probeEndpoint", { file, endpoint });
    },
    probeDownloadSpeed(payload) {
      return bridgeCall(bridge, "probeDownloadSpeed", payload);
    },
    transferShareFiles(payload) {
      return bridgeCall(bridge, "transferShareFiles", payload);
    },
    renameFile(payload) {
      return bridgeCall(bridge, "renameFile", payload);
    },
    saveShareFiles(payload) {
      return bridgeCall(bridge, "saveShareFiles", payload);
    },
    listPersonalFiles(payload) {
      return bridgeCall(bridge, "listPersonalFiles", payload);
    },
    resolvePersonalDownload(payload) {
      return bridgeCall(bridge, "resolvePersonalDownload", payload);
    }
  };
}

export const createBridgeQuarkClient = createBridgeProviderClient;

export function createProviderWorkflowRuntime({ provider } = {}) {
  if (!provider?.id) throw new Error("Provider is required");
  const scanControllers = new Map();

  async function scanShare(payload = {}) {
    const cancelToken = String(payload.cancelToken || createToken());
    if (scanControllers.has(cancelToken)) {
      throw createDownloadError("SCAN_TOKEN_CONFLICT", "扫描标识重复", {
        category: "user",
        retryable: false
      });
    }
    const controller = new AbortController();
    scanControllers.set(cancelToken, controller);
    const { cancelToken: _cancelToken, ...options } = payload;
    try {
      const result = await provider.scan({ ...options, signal: controller.signal });
      return {
        files: (result?.files || []).map(toWorkflowItem),
        directories: (result?.directories || []).map(toWorkflowItem),
        failures: result?.failures || [],
        warnings: result?.warnings || []
      };
    } finally {
      if (scanControllers.get(cancelToken) === controller) {
        scanControllers.delete(cancelToken);
      }
    }
  }

  function cancelScan(payload = {}) {
    const controller = scanControllers.get(String(payload.cancelToken || ""));
    controller?.abort();
    return { cancelled: Boolean(controller) };
  }

  async function resolveFile(file) {
    const item = toProviderItem(file, provider.id);
    const results = await provider.signUrl([item], { concurrency: 1 });
    const signed = results?.get(item.id);
    if (!signed) {
      throw createDownloadError("SIGN_EMPTY", "签链未返回结果", {
        category: "network",
        retryable: true
      });
    }
    if (signed.error) throw signed.error;
    return {
      ...toWorkflowItem(item),
      downloadUrl: signed.url,
      signedUrl: signed
    };
  }

  function probePcLink(file) {
    const probe = provider._quark?.probePcLink;
    if (typeof probe !== "function") {
      throw createDownloadError("PROBE_UNSUPPORTED", "当前网盘不支持登录态探测", {
        category: "user",
        retryable: false
      });
    }
    return probe(toProviderItem(file, provider.id));
  }

  function providerCapability(name) {
    const operation = provider[name];
    if (typeof operation !== "function") {
      throw createDownloadError("PERSONAL_DISK_UNSUPPORTED", "当前网盘不支持从个人网盘解析直链", {
        category: "user",
        retryable: false
      });
    }
    return (payload) => operation.call(provider, payload);
  }

  function searchPersonalFiles(payload) {
    return providerCapability("searchPersonalFiles")(payload);
  }

  function resolvePersonalFile(payload) {
    return providerCapability("resolvePersonalFile")(payload);
  }

  async function resolvePersonalDisk(file) {
    return providerCapability("resolvePersonalDisk")(file);
  }

  function call(operation, payload = {}) {
    switch (operation) {
      case "scanShare":
        return scanShare(payload);
      case "cancelScan":
        return Promise.resolve(cancelScan(payload));
      case "resolveFile":
        return resolveFile(payload);
      case "probePcLink":
        return Promise.resolve(probePcLink(payload));
      case "searchPersonalFiles":
        return Promise.resolve(searchPersonalFiles(payload));
      case "resolvePersonalFile":
        return Promise.resolve(resolvePersonalFile(payload));
      case "resolvePersonalDisk":
        return resolvePersonalDisk(payload);
      default:
        return Promise.reject(createDownloadError(
          "UNSUPPORTED_OPERATION",
          `不支持的 Provider 操作：${String(operation || "")}`,
          { category: "user", retryable: false }
        ));
    }
  }

  return { call, provider };
}

export function createPageProviderRuntime({
  url,
  bridge,
  providerFactories = [createQuarkProvider, createBaiduProvider]
} = {}) {
  const registry = createProviderRegistry();
  for (const factory of providerFactories) registry.register(factory);
  const provider = registry.match(url, {
    shareUrl: url,
    client: createBridgeProviderClient({ bridge })
  });
  if (!provider) {
    throw createDownloadError("NO_PROVIDER", "当前页面没有可用的网盘 Provider", {
      category: "user",
      retryable: false
    });
  }
  const runtime = createProviderWorkflowRuntime({ provider });
  return { ...runtime, registry };
}
