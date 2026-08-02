import assert from "node:assert/strict";
import test from "node:test";

import { createAdaptiveConcurrency } from "../src/engines/enhanced/adaptive-concurrency.js";

test("starts at initial concurrency", () => {
  const ac = createAdaptiveConcurrency({ initial: 4, min: 2, max: 16 });
  assert.equal(ac.currentCount(), 4);
});

test("clamps initial to min/max", () => {
  const low = createAdaptiveConcurrency({ initial: 1, min: 2, max: 16 });
  assert.equal(low.currentCount(), 2);
  const high = createAdaptiveConcurrency({ initial: 100, min: 2, max: 16 });
  assert.equal(high.currentCount(), 16);
});

test("increases slowly on successive successes", () => {
  const ac = createAdaptiveConcurrency({
    initial: 2, min: 2, max: 8, increaseAfter: 2, cooldownMs: 0
  });
  assert.equal(ac.currentCount(), 2);
  ac.onSuccess(1000); // 1
  assert.equal(ac.currentCount(), 2);
  ac.onSuccess(2000); // 2 → +1
  assert.equal(ac.currentCount(), 3);
  ac.onSuccess(3000); // 1
  assert.equal(ac.currentCount(), 3);
  ac.onSuccess(4000); // 2 → +1
  assert.equal(ac.currentCount(), 4);
});

test("respects max bound", () => {
  const ac = createAdaptiveConcurrency({
    initial: 6, min: 2, max: 6, increaseAfter: 1, cooldownMs: 0
  });
  ac.onSuccess(1000);
  ac.onSuccess(2000);
  ac.onSuccess(3000);
  assert.equal(ac.currentCount(), 6);
});

test("decreases quickly on failure (halves)", () => {
  const ac = createAdaptiveConcurrency({ initial: 16, min: 2, max: 16 });
  ac.onFailure();
  assert.equal(ac.currentCount(), 8);
  ac.onFailure();
  assert.equal(ac.currentCount(), 4);
  ac.onFailure();
  assert.equal(ac.currentCount(), 2);
  ac.onFailure();
  assert.equal(ac.currentCount(), 2); // floor at min
});

test("failure resets success streak", () => {
  const ac = createAdaptiveConcurrency({
    initial: 2, min: 2, max: 8, increaseAfter: 3, cooldownMs: 0
  });
  ac.onSuccess(1000);
  ac.onSuccess(2000);
  // streak = 2, no increase yet
  ac.onFailure();
  // streak reset
  ac.onSuccess(3000);
  ac.onSuccess(4000);
  // streak = 2 again, not enough
  assert.equal(ac.currentCount(), 2);
});

test("cooldown prevents rapid increases", () => {
  const ac = createAdaptiveConcurrency({
    initial: 2, min: 2, max: 8, increaseAfter: 1, cooldownMs: 1000
  });
  const t0 = 1_000_000;
  ac.onSuccess(t0); // first increase at streak=1, but from initial it should trigger
  // Actually let's think: initial=2, increaseAfter=1
  // First success: streak=1 >= increaseAfter, and cooldown from 0
  assert.equal(ac.currentCount(), 3);
  ac.onSuccess(t0 + 100); // within cooldown
  assert.equal(ac.currentCount(), 3);
  ac.onSuccess(t0 + 2000); // after cooldown
  assert.equal(ac.currentCount(), 4);
});

test("reset returns to initial", () => {
  const ac = createAdaptiveConcurrency({ initial: 4, min: 2, max: 16 });
  // Two failures: 4 → 2 (floor at min)
  ac.onFailure();
  ac.onFailure();
  assert.equal(ac.currentCount(), 2);
  ac.reset();
  assert.equal(ac.currentCount(), 4);
});

test("exposes min and max", () => {
  const ac = createAdaptiveConcurrency({ min: 3, max: 20 });
  assert.equal(ac.min, 3);
  assert.equal(ac.max, 20);
});

test("freeze caps concurrency at the current level and stops growth", () => {
  const ac = createAdaptiveConcurrency({
    initial: 4, min: 2, max: 16,
    cooldownMs: 0, increaseAfter: 1
  });
  ac.freeze();
  assert.equal(ac.isFrozen, true);
  for (let i = 0; i < 20; i++) ac.onSuccess();
  assert.equal(ac.currentCount(), 4);
});

test("failure after freeze can recover up to the frozen cap but not beyond", () => {
  const ac = createAdaptiveConcurrency({
    initial: 8, min: 2, max: 16,
    cooldownMs: 0, increaseAfter: 1
  });
  ac.freeze(); // cap at 8
  ac.onFailure(); // 8 → 4
  assert.equal(ac.currentCount(), 4);
  // Can recover back to the frozen cap...
  for (let i = 0; i < 10; i++) ac.onSuccess();
  assert.equal(ac.currentCount(), 8);
  // ...but never above it.
  for (let i = 0; i < 20; i++) ac.onSuccess();
  assert.equal(ac.currentCount(), 8);
});

test("freeze reduces effective max to current concurrency", () => {
  const ac = createAdaptiveConcurrency({
    initial: 5, min: 2, max: 16,
    cooldownMs: 0, increaseAfter: 1
  });
  ac.freeze();
  assert.equal(ac.max, 5);
});

