# Quark LinkSwift Login Probe Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a non-downloading probe that verifies whether the current Quark browser login can sign a large share-file URL through LinkSwift's PC endpoint.

**Architecture:** Keep directory scanning and normal downloads unchanged. A new page-bridge operation calls the PC download endpoint with the existing same-site browser session; a narrowly scoped Manifest V3 ruleset changes only that endpoint's XMLHttpRequest User-Agent to Quark's PC client value. The bridge returns a sanitized availability result and never hands the signed URL to Chrome.

**Tech Stack:** Chrome Manifest V3, declarativeNetRequest, JavaScript ES modules, Node test runner, esbuild.

---

### Task 1: PC signing request contract

**Files:**
- Modify: `src/core/quark-contract.js`
- Modify: `src/core/quark-client.js`
- Test: `tests/quark-contract.test.js`
- Test: `tests/quark-client.test.js`

- [ ] **Step 1: Write failing contract and client tests**

Add assertions that `buildPcDownloadRequest()` targets:

```text
https://drive-pc.quark.cn/1/clouddrive/file/download?entry=ft&fr=pc&pr=ucpro
```

The request must use `credentials: "include"` and the existing `fids`, `fids_token`, `pwd_id`, and `stoken` body. Add a client test proving `probePcLink()` validates the returned file identity but returns only `{ available, fid, host }`, without `downloadUrl`.

- [ ] **Step 2: Run focused tests and confirm RED**

Run:

```powershell
node --test tests/quark-contract.test.js tests/quark-client.test.js
```

Expected: failure because `buildPcDownloadRequest` and `probePcLink` do not exist.

- [ ] **Step 3: Implement the minimal PC request and sanitized probe**

Add `buildPcDownloadRequest()` beside the existing web request builder. Add `probePcLink()` to `createQuarkClient()`; it must call the PC request, reuse `requestJson()`, validate with `validateResolvedFile()`, extract only the hostname, and discard the signed URL before returning across the bridge.

- [ ] **Step 4: Run focused tests and confirm GREEN**

Run the focused command again and require zero failures.

### Task 2: Bridge and UI probe state

**Files:**
- Modify: `src/page/quark-bridge.js`
- Modify: `src/content/download-workflow.js`
- Modify: `src/content/content.js`
- Modify: `src/content/styles.css`
- Test: `tests/page-bridge.test.js`
- Test: `tests/download-workflow.test.js`

- [ ] **Step 1: Write failing bridge and reducer tests**

Require the bridge to allow `probePcLink`. Require reducer events `PROBE_STARTED`, `PROBE_SUCCEEDED`, and `PROBE_FAILED` to preserve the failed download count while recording a per-file probe state.

- [ ] **Step 2: Run focused tests and confirm RED**

```powershell
node --test tests/page-bridge.test.js tests/download-workflow.test.js
```

Expected: failure because the operation and reducer events are missing.

- [ ] **Step 3: Implement probe interaction**

Show `登录态探测` only for `QUARK_FILE_SIZE_LIMIT`. While running, disable it and show `探测中`; on success show `当前登录态可签发直链，尚未开始下载`; on failure retain the original `23018` result and show the probe error. The handler may call only `bridge.call("probePcLink", file)` and must never call `startNativeDownload()`.

- [ ] **Step 4: Run focused tests and confirm GREEN**

Run the focused command again and require zero failures.

### Task 3: Narrow PC User-Agent rule

**Files:**
- Create: `rules/quark-pc-headers.json`
- Modify: `manifest.json`
- Modify: `scripts/check.mjs`
- Create: `tests/manifest.test.js`

- [ ] **Step 1: Write a failing manifest test**

Require `declarativeNetRequestWithHostAccess`, an enabled static ruleset, and one `modifyHeaders` rule restricted to the PC download endpoint, `pan.quark.cn` initiator, and `xmlhttprequest` resource type. Reject Cookie header changes.

- [ ] **Step 2: Run the manifest test and confirm RED**

```powershell
node --test tests/manifest.test.js
```

Expected: failure because the permission and ruleset do not exist.

- [ ] **Step 3: Add the scoped rule and build validation**

Set only the `User-Agent` header to the client string observed in LinkSwift. Extend `scripts/check.mjs` to verify the ruleset file exists and parses as non-empty JSON. Do not add `cookies`, debugger, native messaging, or broad response-header rules.

- [ ] **Step 4: Run the manifest test and confirm GREEN**

Run the focused command again and require zero failures.

### Task 4: Documentation and full verification

**Files:**
- Modify: `README.md`
- Modify: `docs/superpowers/specs/2026-07-29-quark-range-benchmark-design.md`

- [ ] **Step 1: Document the probe and phase gate**

Explain that the probe requests and validates a temporary URL without downloading it, requires the user to be logged in, and does not prove higher speed. Mark the transfer-and-Range experiment as deferred until the direct PC signing probe fails in a real logged-in browser.

- [ ] **Step 2: Run complete verification**

```powershell
npm test
npm run check
```

Expected: every test passes, build exits 0, source syntax checks pass, bundles exist, and the DNR ruleset validates.

- [ ] **Step 3: Perform manual acceptance**

Reload the unpacked extension, refresh the supplied share page, run the normal workflow, and click `登录态探测` on the 2.57 GB file. Acceptance requires either a sanitized `可签发直链` result or the exact Quark error code; no browser download task may be created by the probe.

No commit, push, publication, or production configuration change is authorized by this plan.
