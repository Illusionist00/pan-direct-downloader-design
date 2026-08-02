# Batch Direct-Link and Command Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add batch clipboard export for real Quark direct links, Windows/POSIX cURL commands, and aria2c commands without creating download tasks.

**Architecture:** A pure formatter module owns command syntax and quoting. A separate content workflow resolves an explicit file snapshot with bounded concurrency and ordered, isolated results; the UI owns only the export menu, one clipboard write, cancellation, and sanitized status text.

**Tech Stack:** JavaScript ES modules, Node `node:test`, Chrome Manifest V3 content scripts, existing esbuild and CDP browser smoke test.

---

### Task 1: Pure command formatters

**Files:**
- Create: `src/engines/command-export.js`
- Create: `tests/command-export.test.js`
- Modify: `scripts/check.mjs`

- [ ] **Step 1: Write failing formatter tests**

Define tests around this API:

```js
formatDirectLinks(entries)
formatCurlCommands(entries, { platform: "windows" | "posix" })
formatAria2cCommands(entries)
```

Each entry has `{ downloadUrl, relativePath, name, headers }`. Assert one output line per entry, stable input order, `curl.exe` versus `curl`, `-L -C - --create-dirs`, aria2c `--dir`/`--out`, repeated header options, sanitized nested paths, and correct quoting of spaces, `"`, and `'`.

- [ ] **Step 2: Run RED**

```powershell
node --test tests/command-export.test.js
```

Expected: fail because `src/engines/command-export.js` does not exist.

- [ ] **Step 3: Implement minimal pure formatters**

Use `sanitizeDownloadPath` for output paths. Reject entries without an HTTPS URL. Use double-quoted Windows arguments with escaped quotes and POSIX single-quoted arguments with the standard `'"'"'` sequence. Keep headers in `Object.entries` order.

- [ ] **Step 4: Run GREEN**

Run the focused test and require zero failures. Add the new source file to `scripts/check.mjs` so syntax validation covers it.

### Task 2: Ordered batch resolve workflow

**Files:**
- Create: `src/content/export-workflow.js`
- Create: `tests/export-workflow.test.js`
- Modify: `scripts/check.mjs`

- [ ] **Step 1: Write failing workflow tests**

Define `resolveFilesForExport({ files, bridge, concurrency, signal, onProgress })`. Test that it calls only `bridge("resolveFile", file)`, never receives or invokes a download starter, runs at most two calls concurrently, preserves source order even when responses finish out of order, and returns individual failures without exposing them as successful entries.

- [ ] **Step 2: Add cancellation and validation tests**

Abort while one resolve is pending. Assert no later file is started and the final result is `{ cancelled: true }` with no copy-ready success list. Return an empty URL for one file and assert `MISSING_DOWNLOAD_URL` is isolated as that file's failure.

- [ ] **Step 3: Run RED**

```powershell
node --test tests/export-workflow.test.js
```

Expected: fail because the workflow module does not exist.

- [ ] **Step 4: Implement and run GREEN**

Implement a shared index with `Math.min(concurrency, files.length)` workers, indexed result slots, abort-aware bridge promises, normalized errors, and progress callbacks containing counts only. Run the focused tests and require zero failures. Add the source file to `scripts/check.mjs`.

### Task 3: Export menu and clipboard integration

**Files:**
- Modify: `src/content/content.js`
- Modify: `src/content/styles.css`
- Modify: `tests/e2e/extension-smoke.mjs`

- [ ] **Step 1: Extend browser smoke assertions before UI implementation**

Require a footer export button with `aria-expanded`, four menu actions, and no horizontal overflow at desktop or 390px. Export one selected resolvable image, read the clipboard, and assert the text includes an HTTPS Quark URL plus the selected command syntax. Compare Chrome download counts before and after every export.

- [ ] **Step 2: Run browser RED**

```powershell
npm run build --silent
$env:NODE_PATH='C:\Users\23705\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules'
node tests\e2e\extension-smoke.mjs
```

Expected: fail because `.export-toggle`, `.export-menu`, and export actions do not exist.

- [ ] **Step 3: Implement menu state and accessibility**

Add a footer “导出” button and popover menu. Close it after a choice, on outside click, and on Escape. Disable it while another operation is active or no files are selected. Keep the footer action container positioned so the menu opens upward inside the panel.

- [ ] **Step 4: Implement one-write export flow**

Snapshot `getSelectedFiles(state)`, run `resolveFilesForExport` at concurrency 2, attach `QUARK_PC_USER_AGENT`, pass successes to the selected formatter, and call `navigator.clipboard.writeText` exactly once. Keep an `exportRunning` flag and a status object containing only counts, format label, failure file names, and error messages.

- [ ] **Step 5: Integrate cancel and render states**

Show the existing cancel button while exporting. On cancellation, suppress clipboard writes. Do not dispatch reducer events, mutate selection, or change queued/completed/failed counters. Render an `aria-live` status without full URLs.

- [ ] **Step 6: Run browser GREEN**

Rebuild and run the smoke test. Require real resolved clipboard content, unchanged download counts, zero page errors, and no desktop/mobile overflow.

### Task 4: Documentation and complete verification

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Document usage and limits**

Add the four export choices, selection semantics, partial-failure behavior, transient-link warning, Quark User-Agent handling, and the guarantee that export does not create a download task. Keep the statement that exported links remain subject to Quark account and server policy.

- [ ] **Step 2: Run all automated checks**

```powershell
npm test
npm run check
$env:NODE_PATH='C:\Users\23705\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules'
node tests\e2e\extension-smoke.mjs
```

Expected: all unit tests pass, all source/bundle/ruleset checks pass, and the browser smoke prints unchanged download counts for export operations.

- [ ] **Step 3: Review artifacts**

Inspect `artifacts/quark-extension-smoke.png` and `artifacts/quark-extension-smoke-mobile.png`. The footer menu must fit within the panel, preserve access to the download button, and avoid text overlap.

No commit, push, publication, dependency upgrade, or production configuration change is authorized.
