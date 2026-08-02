# Enhanced Download Task Center Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expose the existing multipart downloader as a production download mode while preserving authorization boundaries and accurately reporting completion.

**Architecture:** The content script creates one enhanced engine and wraps it in the same Task Center runtime used by Browser Native, Aria2, and IDM. Before starting a multipart transfer, the engine validates that the signed URL returns a matching `206 Content-Range`; unsupported or rejected links fail as `RANGE_UNSUPPORTED` without starting a full download. The engine writes through File System Access when available, falls back only for safe in-memory files, and reports progress through Task Center.

**Tech Stack:** Manifest V3, JavaScript ES modules, Fetch/HTTP Range, File System Access API, IndexedDB resume state, Node test runner, esbuild, Chrome CDP smoke test.

---

### Task 1: Validate resumable multipart prerequisites

**Files:**
- Modify: `src/engines/enhanced-engine.js`
- Modify: `src/engines/enhanced/fetcher.js`
- Test: `tests/enhanced-engine.test.js`
- Test: `tests/fetcher.test.js`

- [ ] **Step 1: Write failing preflight tests**

Add tests that call `engine.start()` with an injected `fetchImpl`. A valid request must use `Range: bytes=0-0`, receive `206`, and include `Content-Range: bytes 0-0/<expected-size>`. Assert a `200`, malformed `Content-Range`, `403`, or mismatched total invokes `onError` with `code === "RANGE_UNSUPPORTED"` and never creates a writer.

- [ ] **Step 2: Run RED**

Run: `node --test tests/enhanced-engine.test.js tests/fetcher.test.js`

Expected: FAIL because no preflight exists and `createEnhancedEngine` cannot accept the injected fetch function.

- [ ] **Step 3: Implement the minimum preflight boundary**

Add `probeRange(url, { size, headers, signal, fetchImpl })` to `src/engines/enhanced/fetcher.js`. It must send the exact one-byte Range request, parse `Content-Range`, and return only after exact validation. Pass `fetchImpl` into `createDownloader`; call the probe before creating the file writer. Map all non-abort probe failures to a non-retryable `DownloadError` with `RANGE_UNSUPPORTED`.

- [ ] **Step 4: Run GREEN**

Run: `node --test tests/enhanced-engine.test.js tests/fetcher.test.js`

Expected: every probe case passes and writer creation is skipped for invalid links.

### Task 2: Make the enhanced engine Task Center compatible

**Files:**
- Modify: `src/content/task-center-runtime.js`
- Modify: `src/content/engine-runtime.js`
- Modify: `tests/task-center-runtime.test.js`
- Test: `tests/engine-runtime.test.js`

- [ ] **Step 1: Write failing runtime integration tests**

Add a Task Center fixture with an enhanced engine that emits `signing`, `downloading`, byte progress, `completed`, and `failed`. Assert `completed` only maps after the enhanced engine calls `onComplete`; assert cancellation calls the same engine instance and maps the selected file to `cancelled`.

- [ ] **Step 2: Run RED**

Run: `node --test tests/task-center-runtime.test.js tests/engine-runtime.test.js`

Expected: FAIL because no enhanced runtime factory exists.

- [ ] **Step 3: Add the enhanced runtime factory**

Export `createEnhancedTaskCenterRuntime(options)` from `src/content/task-center-runtime.js`. It must validate `options.engine.id === "enhanced"`, then reuse `createTaskCenterRuntime(options)` without submission-state special handling. Do not expose signed URLs, cookies, or headers in reducer events.

- [ ] **Step 4: Run GREEN**

Run: `node --test tests/task-center-runtime.test.js tests/engine-runtime.test.js`

Expected: the new runtime uses exactly one engine instance per selected batch and cancellation reaches that instance.

### Task 3: Expose the mode in the Quark UI

**Files:**
- Modify: `src/content/content.js`
- Modify: `src/content/styles.css`
- Test: `tests/e2e/extension-smoke.mjs`

- [ ] **Step 1: Extend the smoke assertions first**

Require the download-mode selector to contain `enhanced` with the visible label `增强下载（分段并发）`. On a small file, selecting it must create no browser-native download item before explicit confirmation. If File System Access cannot be used in the CDP test environment, the UI must report an actionable fallback instead of reporting completion.

- [ ] **Step 2: Run RED**

Run: `npm run build --silent; $env:NODE_PATH='C:\Users\23705\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules'; node tests\e2e\extension-smoke.mjs`

Expected: FAIL because the selector lacks the enhanced mode.

- [ ] **Step 3: Wire the production engine**

Import `createEnhancedEngine` and `createEnhancedTaskCenterRuntime`. Add the selector option, a concise summary stating that speed depends on Range support and account/server bandwidth, and an enhanced branch in `downloadFiles()`. Use signed headers provided by the Quark provider plus the existing Quark desktop User-Agent. Store `activeEnhancedTaskRuntime` so Cancel always targets the engine that started the active batch, independent of a later default-mode selection.

- [ ] **Step 4: Preserve task ownership while switching default mode**

Allow the selector to change only the default for future batches; do not migrate an active task. Change cancel routing to use the stored active runtime(s), never `selectedEngine`, so changing the default cannot cancel an unrelated engine or leave the active one running.

- [ ] **Step 5: Run GREEN**

Run: `npm run build --silent; $env:NODE_PATH='C:\Users\23705\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules'; node tests\e2e\extension-smoke.mjs`

Expected: the option is visible, no automatic download is created, and the unsupported-environment path is explicit and non-successful.

### Task 4: Document real performance behavior and verify the complete extension

**Files:**
- Modify: `README.md`
- Modify: `SPEC.md`

- [ ] **Step 1: Document operational limits**

State that enhanced mode requires an authorized signed URL with HTTP Range support; it can improve throughput only when the remote endpoint does not apply a shared account, token, or IP bandwidth cap. State that it does not bypass account permissions, membership entitlements, risk controls, or source-side limits.

- [ ] **Step 2: Run complete verification**

Run: `npm test`

Expected: all Node tests pass.

Run: `npm run check`

Expected: the bundle builds and manifest/ruleset checks pass.

Run: `$env:NODE_PATH='C:\Users\23705\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules'; node tests\e2e\extension-smoke.mjs`

Expected: existing Quark Browser Native, Aria2, IDM, desktop, and mobile smoke coverage remains green. A real signed URL must be tested only with a user-selected file and must not be represented as a speed guarantee.

No commit, push, publication, dependency upgrade, or production configuration change is authorized.
