// Quark Provider — adapts the existing createQuarkClient to the Provider interface.
// The original quark-client module is untouched so existing tests keep passing.

import { createQuarkClient } from "../core/quark-client.js";
import { QuarkApiError, toUserError } from "../core/errors.js";
import {
  createCloudItem,
  createDownloadError,
  createSignedUrl
} from "../core/types.js";
import { batchSign } from "../core/provider.js";
import { PC_USER_AGENT, UC_PC_USER_AGENT } from "../core/quark-contract.js";

const PROVIDER_ID = "quark";
const PROVIDER_NAME = "夸克网盘";
const DOMAINS = ["pan.quark.cn", "drive.quark.cn", "drive-pc.quark.cn", "pc-api.uc.cn"];

// Map endpoint keys → download-side User-Agent. The web endpoint uses the
// browser's default UA; desktop-class endpoints need their client UA so the
// CDN doesn't treat them as browser traffic.
const ENDPOINT_USER_AGENTS = {
  pc: PC_USER_AGENT,
  ucpc: UC_PC_USER_AGENT
};

// Speed probe: download a tiny chunk from each candidate to find the fastest
// endpoint. Done in parallel, ~2-3s overhead, but often worth it because the
// UC or PC endpoint can be 2-10x faster than the web endpoint on non-member
// accounts.
const SPEED_PROBE_SIZE = 64 * 1024;
const SPEED_PROBE_TIMEOUT_MS = 5000;

async function probeEndpointSpeed(signedUrl, { fetchImpl, signal }) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), SPEED_PROBE_TIMEOUT_MS);
  const onOuterAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onOuterAbort, { once: true });
  }
  const startTs = Date.now();
  try {
    const headers = {
      ...(signedUrl.headers || {}),
      Range: `bytes=0-${SPEED_PROBE_SIZE - 1}`
    };
    const response = await fetchImpl(signedUrl.url, {
      method: "GET",
      headers,
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const buffer = await response.arrayBuffer();
    const durationMs = Math.max(1, Date.now() - startTs);
    return {
      source: signedUrl.source || "unknown",
      bps: (buffer.byteLength * 1000) / durationMs,
      bytes: buffer.byteLength,
      durationMs,
      ok: true
    };
  } catch {
    return {
      source: signedUrl.source || "unknown",
      bps: 0,
      bytes: 0,
      durationMs: Math.max(1, Date.now() - startTs),
      ok: false
    };
  } finally {
    clearTimeout(timeoutId);
    if (signal) signal.removeEventListener("abort", onOuterAbort);
  }
}

function quarkItemToCloudItem(raw) {
  return createCloudItem({
    providerId: PROVIDER_ID,
    id: raw.fid,
    rawId: raw.fid,
    name: raw.name,
    type: raw.isDirectory ? "folder" : "file",
    size: raw.size,
    parentId: raw.parentFid || "0",
    path: raw.relativePath || raw.name,
    metadata: {
      shareFidToken: raw.shareFidToken
    }
  });
}

function quarkErrorToDownloadError(error) {
  const user = error?.code
    ? {
        code: String(error.code),
        message: String(error.message || error.code),
        retryable: error.retryable !== false
      }
    : toUserError(error);
  let category = error?.category || "network";
  if (!error?.category && user.code === "QUARK_FILE_SIZE_LIMIT") category = "limit";
  else if (!error?.category && user.code === "QUARK_SESSION_EXPIRED") category = "auth";
  else if (!error?.category && user.code === "QUARK_PASSCODE_REQUIRED") category = "auth";
  else if (!error?.category && user.code === "CANCELLED") category = "user";
  return createDownloadError(user.code, user.message, {
    category,
    retryable: user.retryable,
    cause: error
  });
}

export function createQuarkProvider({ fetchImpl, shareUrl, client: injectedClient } = {}) {
  const client = injectedClient || createQuarkClient({ fetchImpl, shareUrl });
  let cancelled = false;

  function matches(url) {
    try {
      const u = new URL(url);
      return (
        u.protocol === "https:" &&
        (u.hostname === "pan.quark.cn" || u.hostname.endsWith(".quark.cn")) &&
        /^\/s\//.test(u.pathname)
      );
    } catch {
      return false;
    }
  }

  async function scan(options = {}) {
    if (cancelled) {
      throw createDownloadError("CANCELLED", "操作已取消", {
        category: "user", retryable: false
      });
    }
    try {
      const result = await client.scanShare({
        pageSize: options.pageSize,
        maxDepth: options.maxDepth,
        maxFiles: options.maxFiles,
        signal: options.signal,
        passcode: String(options.passcode || "")
      });
      const files = (result.files || []).map(quarkItemToCloudItem);
      return {
        files,
        directories: (result.directories || []).map(quarkItemToCloudItem),
        failures: result.failures || [],
        warnings: result.warnings || []
      };
    } catch (error) {
      if (error?.name === "AbortError" || error?.code === "CANCELLED") {
        throw createDownloadError("CANCELLED", "操作已取消", {
          category: "user", retryable: false
        });
      }
      throw quarkErrorToDownloadError(error);
    }
  }

  async function signOne(item, { signal, speedProbe = true } = {}) {
    if (cancelled || signal?.aborted) {
      throw createDownloadError("CANCELLED", "操作已取消", {
        category: "user", retryable: false
      });
    }
    // Build a quark-client compatible file object from the CloudItem metadata.
    const quarkFile = {
      fid: item.rawId || item.id,
      name: item.name,
      size: item.size,
      shareFidToken: item.metadata?.shareFidToken || ""
    };
    try {
      const canProbe =
        speedProbe &&
        typeof client.resolveAllEndpoints === "function" &&
        item.size > SPEED_PROBE_SIZE * 2;

      if (!canProbe) {
        // File too small, probe disabled, or client doesn't support
        // multi-endpoint — fall back to the first working endpoint
        // (web → pc → ucpc fallback chain).
        const resolved = await client.resolveFile(quarkFile);
        return signedFromResolved(resolved);
      }
      // Try every endpoint in parallel, then measure the download speed of
      // each one and pick the fastest. Usually adds 2-3 seconds but can
      // dramatically improve speed on non-member accounts when the UC or PC
      // endpoint has a looser rate limit.
      const candidates = await client.resolveAllEndpoints(quarkFile);
      if (candidates.length === 0) {
        // Fall back to the classic resolveFile path so the correct error
        // (e.g. 23018 size limit) still surfaces.
        const resolved = await client.resolveFile(quarkFile);
        return signedFromResolved(resolved);
      }
      if (candidates.length === 1) {
        return signedFromResolved(candidates[0]);
      }
      const signedCandidates = candidates.map(signedFromResolved);
      // In tests or environments without fetch, just return the first one.
      const fetchImpl = (typeof fetch !== "undefined") ? fetch : null;
      if (!fetchImpl) return signedCandidates[0];
      const probeResults = await Promise.all(
        signedCandidates.map((s) =>
          probeEndpointSpeed(s, { fetchImpl, signal })
        )
      );
      const best = probeResults
        .filter((r) => r.ok && r.bps > 0)
        .sort((a, b) => b.bps - a.bps)[0];
      if (!best) {
        // All probes failed — use the first candidate and let the real
        // download decide whether to report an error.
        return signedCandidates[0];
      }
      const winner = signedCandidates.find((c) => c.source === best.source)
        || signedCandidates[0];
      return winner;
    } catch (error) {
      if (error?.name === "AbortError") {
        throw createDownloadError("CANCELLED", "操作已取消", {
          category: "user", retryable: false
        });
      }
      throw quarkErrorToDownloadError(error);
    }
  }

  function signedFromResolved(resolved) {
    const source = String(resolved?.source || "web");
    const headers = {};
    const ua = ENDPOINT_USER_AGENTS[source];
    if (ua) headers["User-Agent"] = ua;
    return createSignedUrl({
      url: resolved.downloadUrl,
      expiresAt: 0,
      headers: Object.keys(headers).length > 0 ? headers : null,
      source
    });
  }

  async function signUrl(items, options = {}) {
    const speedProbe = options.speedProbe !== false;
    return batchSign(items, (item, opts) => signOne(item, { ...opts, speedProbe }), {
      concurrency: options.concurrency ?? 2,
      signal: options.signal
    });
  }

  function cancel() {
    cancelled = true;
  }

  function probePcLink(item) {
    const quarkFile = {
      fid: item.rawId || item.id,
      name: item.name,
      size: item.size,
      shareFidToken: item.metadata?.shareFidToken || ""
    };
    return client.probePcLink(quarkFile);
  }

  return {
    id: PROVIDER_ID,
    name: PROVIDER_NAME,
    matches,
    scan,
    signUrl,
    cancel,
    // Quark-specific extras — prefixed so generic code can ignore them.
    _quark: { probePcLink, pwdId: client.pwdId }
  };
}

// Factory descriptor for the registry.
// (We use Object.defineProperty because function.name is read-only in strict mode.)
createQuarkProvider.id = PROVIDER_ID;
Object.defineProperty(createQuarkProvider, "displayName", { value: PROVIDER_NAME, writable: false });
createQuarkProvider.domains = DOMAINS;
createQuarkProvider.matches = function (url) {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      (u.hostname === "pan.quark.cn" || u.hostname.endsWith(".quark.cn")) &&
      /^\/s\//.test(u.pathname)
    );
  } catch {
    return false;
  }
};
createQuarkProvider.create = function (opts) {
  return createQuarkProvider(opts);
};

export default createQuarkProvider;

