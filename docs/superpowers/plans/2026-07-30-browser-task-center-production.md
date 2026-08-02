# Browser Task Center Production Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Run the production Browser Native path through Task Center while preserving the existing reducer UI and truthful terminal events.

**Architecture:** Content creates one Browser Native Engine and one Task Center using the live Provider Runtime Provider. A small event adapter maps core task states to the existing reducer events; service-worker statuses go only to the Engine for `jobId` correlation. Aria2 and IDM stay on their existing starters.

**Tech Stack:** Chrome/Edge Manifest V3, JavaScript ES modules, Node test runner, esbuild, CDP browser smoke test.

---

### Task 1: Reducer Event Adapter

**Files:**
- Create: `src/content/task-center-runtime.js`
- Create: `tests/task-center-runtime.test.js`

- [x] **Step 1: Write failing mapper tests**

Cover a Browser task update for `signing`, `downloading`, `submitted`, `completed`, `failed`, and `cancelled`. Assert the mapper emits only reducer-compatible events with the original `fid`; errors include code/message but not signed URL headers.

- [x] **Step 2: Run the mapper test and verify RED**

Run: `node --test tests/task-center-runtime.test.js`

Expected: FAIL because the module does not exist.

- [x] **Step 3: Implement the minimal event mapper**

Export `createTaskCenterReducerAdapter({ dispatch })`. It maps `TASK_UPDATED` events by `task.item.rawId || task.item.id`, ignores unrelated events, and uses the task ID only as the reducer's queued download ID.

- [x] **Step 4: Run the mapper test and verify GREEN**

Run: `node --test tests/task-center-runtime.test.js`

Expected: all mapper tests pass.

### Task 2: Browser Task Center Runtime

**Files:**
- Modify: `src/content/task-center-runtime.js`
- Modify: `tests/task-center-runtime.test.js`

- [x] **Step 1: Write failing runtime tests**

Inject a fake Provider, Engine, and Task Center. Assert `start(files, { signal })` dispatches one batch start, supplies the selected `CloudItem` list and signal to `signAndDownload`, then dispatches batch finish. Assert `cancelAll()` calls Task Center cancellation and that engine status forwarding delegates exactly once.

- [x] **Step 2: Run the runtime test and verify RED**

Run: `node --test tests/task-center-runtime.test.js`

Expected: FAIL because the Browser Task Center runtime does not exist.

- [x] **Step 3: Implement the Browser runtime wrapper**

Export `createBrowserTaskCenterRuntime({ provider, engine, taskCenterFactory, dispatch })` returning `{ start, handleStatus, cancelAll }`. Subscribe the mapper to `TaskCenter.on`; use the supplied Browser Engine for status forwarding; do not retain or emit signed URLs.

- [x] **Step 4: Run focused core tests**

Run: `node --test tests/task-center-runtime.test.js tests/task-center.test.js tests/browser-native-engine.test.js tests/download-workflow.test.js`

Expected: all focused tests pass.

### Task 3: Production Content Migration

**Files:**
- Modify: `src/content/content.js`
- Modify: `tests/e2e/extension-smoke.mjs`

- [x] **Step 1: Add a failing Task Center runtime E2E assertion**

Expose `panel.dataset.browserTaskRuntime = "task-center"`; add it beside the Browser Native marker without exposing task IDs, job IDs, URLs, headers, or Cookies.

- [x] **Step 2: Run the smoke test and verify RED**

Run: `$env:NODE_PATH='C:\Users\23705\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules'; node tests\e2e\extension-smoke.mjs`

Expected: FAIL because production still calls `browserStarter.start`.

- [x] **Step 3: Wire Task Center into Browser Native selection**

Create Browser Native Engine once using `sendRuntimeMessage` and page bridge functions. Create Browser Task Center Runtime with `providerRuntime.provider` and `dispatch`. Replace only the Browser branch in `downloadFiles`; route `DOWNLOAD_STATUS` through `browserTaskRuntime.handleStatus`; send Browser cancellation to `browserTaskRuntime.cancelAll`. Keep Aria2 and IDM starters unchanged.

- [x] **Step 4: Run the smoke test and verify GREEN**

Run the same smoke command after `npm run build`.

Expected: runtime marker is present; small files complete with exact bytes; the large MP4 remains a truthful `23018` failure; existing Aria2, IDM, export, copy, desktop, and mobile checks pass.

### Task 4: Documentation And Final Verification

**Files:**
- Modify: `README.md`
- Modify: `SPEC.md`

- [x] **Step 1: Document the Task Center production boundary**

State that Browser Native signing and task lifecycle now run through Task Center, while the visible reducer stays compatible and Aria2/IDM Engine migration remains deferred.

- [x] **Step 2: Run full verification**

Run:

```powershell
npm test
npm run check
$env:NODE_PATH='C:\Users\23705\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules'
node tests\e2e\extension-smoke.mjs
```

Expected: zero test failures, a clean static check, and no false success for the large Quark MP4.
