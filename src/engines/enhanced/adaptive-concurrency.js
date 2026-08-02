// Adaptive concurrency controller.
//
// Strategy:
// - Start at min concurrency.
// - After each successful chunk, consider increasing (slowly).
// - After each failed chunk, decrease (quickly).
// - Enforce min/max bounds and a cooldown between adjustments.

export function createAdaptiveConcurrency({
  min = 2,
  max = 16,
  initial = 4,
  cooldownMs = 2000,    // min time between increases
  increaseAfter = 3     // N consecutive successes before +1
} = {}) {
  let current = Math.max(min, Math.min(max, initial));
  let consecutiveSuccesses = 0;
  let lastIncreaseAt = 0;

  function currentCount() {
    return current;
  }

  function onSuccess(now = Date.now()) {
    consecutiveSuccesses += 1;
    if (current >= max) return current;
    if (consecutiveSuccesses < increaseAfter) return current;
    if (now - lastIncreaseAt < cooldownMs) return current;

    current = Math.min(max, current + 1);
    consecutiveSuccesses = 0;
    lastIncreaseAt = now;
    return current;
  }

  function onFailure() {
    consecutiveSuccesses = 0;
    if (current <= min) return current;
    // Halve, but never go below min
    current = Math.max(min, Math.floor(current / 2));
    return current;
  }

  let effectiveMax = max;
  let frozen = false;

  function freeze() {
    frozen = true;
    effectiveMax = current;
    return current;
  }

  function reset() {
    current = Math.max(min, Math.min(effectiveMax, initial));
    consecutiveSuccesses = 0;
    lastIncreaseAt = 0;
    return current;
  }

  function onSuccess(now = Date.now()) {
    consecutiveSuccesses += 1;
    if (current >= effectiveMax) return current;
    if (consecutiveSuccesses < increaseAfter) return current;
    if (now - lastIncreaseAt < cooldownMs) return current;

    current = Math.min(effectiveMax, current + 1);
    consecutiveSuccesses = 0;
    lastIncreaseAt = now;
    return current;
  }

  return {
    currentCount,
    onSuccess,
    onFailure,
    reset,
    freeze,
    get min() { return min; },
    get max() { return effectiveMax; },
    get isFrozen() { return frozen; }
  };
}
