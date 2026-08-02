// Base Provider interface.
//
// Every cloud-storage provider implements the same four operations:
//   matches(url)        → boolean
//   scan(options)       → Promise<CloudItem[]>  (flat file list, folders expanded)
//   signUrl(items, opts)→ Promise<Map<itemId, SignedUrl | { error }>>
//   cancel()            → void
//
// Providers are instantiated per-page and own their own auth/session state.

import { createDownloadError } from "./types.js";

export function createProviderRegistry() {
  const providers = [];

  function register(providerFactory) {
    providers.push(providerFactory);
  }

  function match(url, context = {}) {
    for (const factory of providers) {
      if (factory.matches?.(url)) {
        return factory.create({ url, ...context });
      }
    }
    return null;
  }

  function list() {
    return providers.map((p) => ({ id: p.id, name: p.displayName || p.name, domains: p.domains || [] }));
  }

  return { register, match, list };
}

// Helper: batch-sign items with limited concurrency.
// Each provider can use this or implement its own batching strategy.
export async function batchSign(items, signOne, { concurrency = 2, signal } = {}) {
  const results = new Map();
  const queue = [...items];
  let index = 0;

  async function worker() {
    while (index < queue.length) {
      if (signal?.aborted) break;
      const i = index;
      index += 1;
      const item = queue[i];
      try {
        const signed = await signOne(item, { signal });
        results.set(item.id, signed);
      } catch (error) {
        results.set(item.id, {
          error: createDownloadError(
            error?.code || "SIGN_FAILED",
            error?.message || "签链失败",
            {
              category: error?.category || "network",
              retryable: error?.retryable !== false,
              cause: error
            }
          )
        });
      }
    }
  }

  const workerCount = Math.min(
    Math.max(1, Number(concurrency) || 1),
    Math.max(1, queue.length)
  );
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
}

