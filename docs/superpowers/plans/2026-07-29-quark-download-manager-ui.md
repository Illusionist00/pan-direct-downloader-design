# Quark Download Manager UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace immediate whole-share downloading with a scan-first file manager that supports selection, per-file download, download selected, and per-file link copying.

**Architecture:** Split the current combined workflow into a scan-only workflow and an explicit file-download workflow. Keep selection and clipboard status in the existing reducer so rendering remains deterministic. The content UI scans on first open, signs links only when a user command runs, and continues to use the existing bridge and native Chrome download controller.

**Tech Stack:** Chrome Manifest V3, JavaScript ES modules, Shadow DOM, Node test runner, esbuild, Chrome CDP smoke test.

---

### Task 1: Scan-only and explicit download workflows

**Files:**
- Modify: `src/content/download-workflow.js`
- Modify: `tests/download-workflow.test.js`

- [ ] **Step 1: Write failing scan and selection tests**

Add tests for `scanShareWorkflow()` and reducer selection events. The expected scan result is:

```js
{
  phase: "ready",
  total: 2,
  items: {
    a: { fid: "a", status: "pending", selected: true },
    b: { fid: "b", status: "pending", selected: true }
  }
}
```

Assert that scanning calls only `scanShare`; `resolveFile` and `startDownload` must remain untouched. Add `SET_FILE_SELECTED` and `SET_ALL_SELECTED` assertions, including `getSelectedFiles(state)` returning only checked, currently downloadable files.

- [ ] **Step 2: Run RED**

```powershell
node --test tests/download-workflow.test.js
```

Expected: failure because the scan-only workflow, selection events, and selector do not exist.

- [ ] **Step 3: Implement scan-only state**

Add `ready` as the post-scan phase. Initialize every scanned item with `selected: true` and `copyStatus: "idle"`. Implement:

```js
scanShareWorkflow({ bridge, onEvent, signal })
getSelectedFiles(state)
```

`scanShareWorkflow` may call only `bridge("scanShare", ...)` and dispatch `SCAN_STARTED`, `SCAN_SUCCEEDED`, or `SCAN_FAILED`.

- [ ] **Step 4: Write failing explicit-download tests**

Replace combined workflow expectations with `downloadFilesWorkflow({ files, bridge, startDownload, ... })`. Assert bounded concurrency, isolated file failures, cancellation, and that the function never calls `scanShare`.

- [ ] **Step 5: Run RED, implement, and run GREEN**

Implement `downloadFilesWorkflow` by moving the existing worker loop behind an explicit `files` input. Add `DOWNLOAD_BATCH_STARTED` and `DOWNLOAD_BATCH_FINISHED` reducer events so downloading a subset does not wait for every scanned file. Run the focused tests until all pass.

### Task 2: Per-file link copy

**Files:**
- Modify: `src/content/download-workflow.js`
- Modify: `tests/download-workflow.test.js`

- [ ] **Step 1: Write failing clipboard tests**

Define the desired helper API:

```js
copyFileLink({ file, bridge, writeText, onEvent })
```

Assert call order `COPY_STARTED -> resolveFile -> writeText -> COPY_SUCCEEDED`. Assert the clipboard receives the signed URL, while reducer state stores only `copyStatus: "copied"` and never stores the URL. Add a rejected clipboard test expecting `COPY_FAILED` without changing download counters or status.

- [ ] **Step 2: Run RED**

```powershell
node --test tests/download-workflow.test.js
```

Expected: failure because `copyFileLink` and copy reducer events are missing.

- [ ] **Step 3: Implement copy behavior**

Resolve through the existing bridge, require a non-empty `downloadUrl`, call the injected `writeText`, and dispatch copy events. Add `COPY_RESET` so the UI can return “已复制” to “复制链接” after 1500ms without persisting the URL.

- [ ] **Step 4: Run GREEN**

Run the focused test file and require zero failures.

### Task 3: Download manager panel

**Files:**
- Modify: `src/content/content.js`
- Modify: `src/content/styles.css`
- Modify: `tests/e2e/extension-smoke.mjs`

- [ ] **Step 1: Change the browser smoke test to require explicit commands**

After clicking the launcher, wait for three rows and assert `chrome.downloads.search({})` returns zero items. Require each row to expose a checkbox, a download button, and a copy button. Click “下载所选” only after the zero-download assertion, then retain the existing completion and byte-size checks.

- [ ] **Step 2: Run browser RED**

Build and run:

```powershell
npm run build --silent
node tests/e2e/extension-smoke.mjs
```

Expected: failure because the current launcher immediately starts downloads and the new controls do not exist.

- [ ] **Step 3: Implement scan-first UI**

Rename the launcher to “打开下载助手”. On first open call `scanShareWorkflow`; later opens show the current state. Render a checkbox and two commands per row. Wire per-file download to `downloadFilesWorkflow([file])`, selected download to a snapshot from `getSelectedFiles(state)`, and copy to `copyFileLink` with `navigator.clipboard.writeText.bind(navigator.clipboard)`.

Use an operation-level `AbortController`. Disable duplicate download commands for resolving, downloading, or completed files. Disable “下载所选” when the selection is empty or an operation is active.

- [ ] **Step 4: Implement responsive layout**

Use a desktop width constrained by `min(640px, calc(100vw - 48px))`. Rows use checkbox, flexible file information, compact state, and two stable action columns. At 480px or below, move file actions to a two-column row and keep the footer visible. Do not add nested cards or decorative gradients.

- [ ] **Step 5: Run browser GREEN**

Run the browser smoke test. Require zero downloads before the explicit command, matching small-file bytes after it, no page exceptions, and desktop/mobile bounds within the viewport.

### Task 4: Documentation and final verification

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Update usage instructions**

Document the scan-first behavior, default selection, per-file download, per-file copy, and “下载所选”. Remove instructions implying that the launcher immediately downloads the share.

- [ ] **Step 2: Run complete verification**

```powershell
npm test
npm run check
node tests/e2e/extension-smoke.mjs
```

Expected: all tests pass, bundles and ruleset validate, opening the assistant creates zero download tasks, explicit download creates the expected tasks, and screenshots show no desktop or 390px overflow.

- [ ] **Step 3: User acceptance**

Reload the unpacked extension and refresh the logged-in share page. Opening the assistant must show files without downloading. Verify one copied URL, one single-file download, and one selected batch. The 2.4GB file must start only after an explicit download command.

No commit, push, publication, dependency upgrade, or production configuration change is authorized.
