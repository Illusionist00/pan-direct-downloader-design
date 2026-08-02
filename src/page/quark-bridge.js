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

export function installQuarkBridge(options) {
  return installProviderBridge({ ...options, triggerDownload: options?.triggerDownload || triggerQuarkPageDownload });
}

if (typeof window !== "undefined") {
  const client = createQuarkClient({ fetchImpl: window.fetch.bind(window), shareUrl: window.location.href });
  installQuarkBridge({ target: window, client });
}
