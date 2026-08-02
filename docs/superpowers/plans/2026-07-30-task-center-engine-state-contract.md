# Task Center Engine State Contract Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Browser Native handoff a truthful `submitted` Task Center state instead of a false verified completion.

**Architecture:** Extend the existing Engine callback interface with `onSubmitted`, have Browser Native emit it after a successful page trigger, and teach Task Center to await startup and count submitted/downloading/completed/failed separately. Keep production content wiring and all other engine behavior unchanged.

**Tech Stack:** JavaScript ES modules, Chrome/Edge Manifest V3, Node test runner, esbuild, CDP browser smoke test.

---

### Task 1: Browser Native Submission Contract

**Files:**
- Modify: `src/core/engine.js`
- Modify: `src/core/types.js`
- Modify: `src/engines/browser-native-engine.js`
- Modify: `tests/browser-native-engine.test.js`

- [x] **Step 1: Write the failing Browser Native contract test**

Replace the expectation that browser handoff calls `onComplete`. Assert that a successful start calls `onSubmitted` exactly once with `jobId`, never calls `onProgress` or `onComplete`, and returns `{ status: "submitted", jobId }`.

- [x] **Step 2: Run the focused test and verify RED**

Run: `node --test tests/browser-native-engine.test.js`

Expected: FAIL because Browser Native currently invokes `onProgress` and `onComplete` and returns `undefined`.

- [x] **Step 3: Implement the minimal callback change**

Document `onSubmitted` in the Engine interface, add `submitted` to the DownloadTask status comment, and change Browser Native to:

```js
onSubmitted?.({ jobId: prepareResult.jobId });
return { status: "submitted", jobId: prepareResult.jobId };
```

Do not change Aria2, Enhanced, service-worker, or content runtime behavior.

- [x] **Step 4: Run the focused test and verify GREEN**

Run: `node --test tests/browser-native-engine.test.js`

Expected: all Browser Native tests pass and no test treats handoff as completion.

### Task 2: Task Center Submitted State

**Files:**
- Modify: `src/core/task-center.js`
- Modify: `tests/task-center.test.js`

- [x] **Step 1: Write failing Task Center state tests**

Add one fake engine that resolves after a controlled startup delay and invokes `onSubmitted({ jobId: "job-a" })`. Assert after `await signAndDownload()` that:

```js
assert.equal(result.submitted, 1);
assert.equal(result.completed, 0);
assert.equal(result.downloading, 0);
assert.equal(tc.getAllTasks()[0].status, "submitted");
assert.equal(startupFinished, true);
```

Also assert that `cancelAll()` does not overwrite an already submitted task.

- [x] **Step 2: Run the focused test and verify RED**

Run: `node --test tests/task-center.test.js`

Expected: FAIL because Task Center has no `onSubmitted` transition, does not await `startTaskDownload`, and does not return submitted/downloading counts.

- [x] **Step 3: Implement the minimal Task Center transition**

Make `signWorker` await `startTaskDownload`. In the engine callbacks, add:

```js
onSubmitted: () => {
  updateTask(taskId, (task) => setTaskStatus(task, "submitted"));
}
```

Return batch counts scoped to the current `taskIds`, including `submitted` and `downloading`. Preserve completed byte-size validation and existing failure mapping.

- [x] **Step 4: Run Task Center and Engine tests**

Run: `node --test tests/task-center.test.js tests/browser-native-engine.test.js tests/aria2-engine.test.js tests/engine-runtime.test.js`

Expected: all focused tests pass; Browser Native is submitted, while tracked engines still complete only through `onComplete`.

### Task 3: Documentation And Full Verification

**Files:**
- Modify: `README.md`
- Modify: `SPEC.md`

- [x] **Step 1: Document the truthful state contract**

State that Task Center now distinguishes accepted handoff from verified completion, but the production UI migration remains a later phase.

- [x] **Step 2: Run all unit tests**

Run: `npm test`

Expected: zero failures.

- [x] **Step 3: Run build and static checks**

Run: `npm run check`

Expected: exit code `0`; all source files, bundles, and rules pass.

- [x] **Step 4: Run the real Quark browser smoke test**

Run: `$env:NODE_PATH='C:\Users\23705\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules'; node tests\e2e\extension-smoke.mjs`

Expected: production behavior remains unchanged; two small files complete, the large MP4 reports the real Quark `23018`, and browser, export, Aria2, IDM, desktop, and mobile assertions pass.
