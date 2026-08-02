# Browser Native Production Runtime Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Run production browser downloads through Browser Native Engine with job-scoped terminal events and truthful completion.

**Architecture:** Carry the service worker's `jobId` through every terminal event, let Browser Native Engine correlate and normalize those events, and adapt the engine to the existing reducer through a content-side starter. Keep Task Center production wiring, Aria2, IDM, and Provider behavior unchanged.

**Tech Stack:** Chrome/Edge Manifest V3, JavaScript ES modules, Node test runner, esbuild, CDP browser smoke test.

---

### Task 1: Service Worker Job Correlation

**Files:**
- Modify: `src/background/service-worker.js`
- Modify: `tests/download-controller.test.js`

- [x] **Step 1: Add failing job-correlation assertions**

In the timeout, interrupted, and complete controller tests, capture `prepared.jobId` and require the emitted `DOWNLOAD_STATUS` message to contain that exact value. Exercise size mismatch through the same terminal path.

- [x] **Step 2: Run the controller test and verify RED**

Run: `node --test tests/download-controller.test.js`

Expected: FAIL because current terminal messages contain `fid` and optional `downloadId`, but not `jobId`.

- [x] **Step 3: Add `jobId` to every status message**

Add only this non-sensitive field to the timeout, interrupted, and completed notification objects:

```js
jobId: job.jobId
```

Do not add URL, Cookie, headers, or tokens.

- [x] **Step 4: Run the controller test and verify GREEN**

Run: `node --test tests/download-controller.test.js`

Expected: all controller tests pass and every terminal status is job-scoped.

### Task 2: Browser Native Terminal Runtime

**Files:**
- Modify: `src/engines/browser-native-engine.js`
- Modify: `tests/browser-native-engine.test.js`

- [x] **Step 1: Add failing terminal-correlation tests**

After `start()` returns `jobId`, assert:

```js
assert.equal(engine.handleStatus({ jobId: "unknown", status: "complete" }), false);
assert.equal(engine.handleStatus({
  jobId: "job-1",
  status: "complete",
  totalBytes: 100,
  downloadId: 42
}), true);
assert.deepEqual(progress, [[100, 0]]);
assert.equal(completed, 1);
```

Add separate assertions that `size-mismatch`, `not-started`, and `interrupted` emit `SIZE_MISMATCH`, `AUTOMATIC_DOWNLOADS_BLOCKED`, and `DOWNLOAD_INTERRUPTED`, then ignore duplicate terminal events.

- [x] **Step 2: Add failing cancellation-race tests**

Inject `cancelPageDownload`. Assert that an aborted queued trigger cancels the page token and prepared job and rejects with `CANCELLED`; when `cancelPageDownload` returns `{ cancelled: false }`, a completed page trigger still reports submitted.

- [x] **Step 3: Run the Browser Native test and verify RED**

Run: `node --test tests/browser-native-engine.test.js`

Expected: FAIL because the engine has no `handleStatus`, does not retain callbacks, and does not own page-trigger cancellation.

- [x] **Step 4: Implement active job state and terminal mapping**

Store entries in both task and job maps. Add `handleStatus(message)` with a fixed status switch, cleanup before invoking terminal callbacks, and `createDownloadError` mappings from the design. Return `false` for unknown jobs or unsupported statuses.

- [x] **Step 5: Implement signal-aware page cancellation**

Pass `{ downloadUrl, cancelToken: jobId }` to `triggerPageDownload`. On abort call `cancelPageDownload({ cancelToken: jobId })`; cancel the prepared service-worker job only when the page call reports `cancelled: true`. Preserve submission when the page trigger wins the race.

- [x] **Step 6: Run the Browser Native test and verify GREEN**

Run: `node --test tests/browser-native-engine.test.js`

Expected: all Browser Native tests pass, including exact terminal correlation and both cancellation outcomes.

### Task 3: Workflow Compatibility Starter

**Files:**
- Modify: `src/content/engine-runtime.js`
- Modify: `tests/engine-runtime.test.js`

- [x] **Step 1: Write failing starter tests**

Call `createBrowserNativeDownloadStarter` with injected Engine, message, and page-bridge functions. Assert it converts `fid`, `relativePath`, size, URL, and headers into one `DownloadTask`; returns `{ ok: true, downloadId: jobId }`; forwards `DOWNLOAD_STATUS` to the shared Engine; and maps terminal callbacks to the existing reducer statuses.

Assert errors before submission are thrown to the workflow without a duplicate terminal event. Assert `cancelAll()` cancels every retained task once.

- [x] **Step 2: Run the runtime test and verify RED**

Run: `node --test tests/engine-runtime.test.js`

Expected: FAIL because `createBrowserNativeDownloadStarter` does not exist.

- [x] **Step 3: Implement the minimal starter**

Create one shared Browser Native Engine and expose:

```js
return { start, handleStatus, cancelAll };
```

Use `createCloudItem`, `createDownloadTask`, and `createSignedUrl`. Track task IDs only until a terminal callback or explicit cancellation. Map Engine errors to `size-mismatch`, `not-started`, or `interrupted` without copying signed URLs into events.

- [x] **Step 4: Run Engine and runtime tests**

Run: `node --test tests/browser-native-engine.test.js tests/engine-runtime.test.js tests/download-workflow.test.js`

Expected: all focused tests pass and existing reducer race behavior remains green.

### Task 4: Production Content Wiring

**Files:**
- Modify: `src/content/content.js`
- Modify: `tests/e2e/extension-smoke.mjs`

- [x] **Step 1: Add a failing production marker assertion**

Expose `panel.dataset.browserEngineRuntime = "browser-native"` and assert it in E2E beside the existing Provider marker. Do not expose task IDs, job IDs, signed URLs, headers, or Cookie data.

- [x] **Step 2: Run the browser smoke test and verify RED**

Run: `$env:NODE_PATH='C:\Users\23705\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules'; node tests\e2e\extension-smoke.mjs`

Expected: FAIL because production content still uses the direct `startNativeDownload` function.

- [x] **Step 3: Wire the starter into production content**

Create the Browser Native starter once with `sendRuntimeMessage` and page-bridge `startPageDownload` / `cancelPageDownload` callbacks. Replace the direct browser starter in `downloadFilesWorkflow`; route runtime `DOWNLOAD_STATUS` messages through `browserStarter.handleStatus`; remove the superseded direct function.

- [x] **Step 4: Run the browser smoke test and verify GREEN**

Run the same smoke command.

Expected: Browser Native runtime marker is present; two small files finish with correct bytes; the large MP4 reports the real `23018`; copy, export, Aria2, IDM, desktop, and mobile assertions pass.

### Task 5: Documentation And Full Verification

**Files:**
- Modify: `README.md`
- Modify: `SPEC.md`

- [x] **Step 1: Document the production Engine boundary**

State that Browser Native now runs through the shared Engine with job-scoped service-worker status, while Aria2/IDM Task Center migration and the second Provider remain separate phases.

- [x] **Step 2: Run all unit tests**

Run: `npm test`

Expected: zero failures.

- [x] **Step 3: Run build and static checks**

Run: `npm run check`

Expected: exit code `0`; all source files, bundles, and rules pass.

- [x] **Step 4: Run the final real Quark smoke test**

Run the CDP command from Task 4.

Expected: no production regression and no false success for the large MP4.
