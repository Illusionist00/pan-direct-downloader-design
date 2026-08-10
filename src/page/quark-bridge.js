import { createQuarkClient } from "../core/quark-client.js";
import { normalizeDownloadUrl } from "../core/quark-contract.js";
import {
  BRIDGE_REQUEST_EVENT,
  BRIDGE_RESPONSE_EVENT,
  installProviderBridge
} from "./provider-bridge.js";

export { BRIDGE_REQUEST_EVENT, BRIDGE_RESPONSE_EVENT };

function triggerQuarkPageDownload({ downloadUrl }) {
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.src = normalizeDownloadUrl(downloadUrl);
  document.documentElement.appendChild(frame);
  setTimeout(() => frame.remove(), 60000);
  return new Promise((resolve) => setTimeout(() => resolve({ started: true }), 500));
}

function readUrlPasscode(href) {
  try {
    return new URL(href).searchParams.get("pwd") || "";
  } catch {
    return "";
  }
}

function createBridgeQuarkClient(fetchImpl, shareUrl) {
  const client = createQuarkClient({ fetchImpl, shareUrl });
  const originalScanShare = client.scanShare.bind(client);
  client.scanShare = async (options = {}) => {
    const passcode = String(options.passcode || readUrlPasscode(shareUrl) || "");
    return originalScanShare({ ...options, passcode });
  };
  return client;
}

export function installQuarkBridge(options) {
  return installProviderBridge({ ...options, triggerDownload: options?.triggerDownload || triggerQuarkPageDownload });
}

if (typeof window !== "undefined") {
  const client = createBridgeQuarkClient(window.fetch.bind(window), window.location.href);
  installQuarkBridge({
    target: window,
    client,
    extraOperations: {
      saveShareFiles: (payload) => client.saveShareFiles(payload || {}),
      listPersonalFiles: (payload) => client.listPersonalFiles(payload || {}),
      resolvePersonalDownload: (payload) => client.resolvePersonalDownload(payload || {})
    }
  });
}
