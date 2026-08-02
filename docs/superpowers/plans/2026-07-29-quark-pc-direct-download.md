# Quark PC Direct Download Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Automatically fall back from Quark's web signing endpoint to its PC endpoint on `23018`, then start a native Chrome download with the PC User-Agent.

**Architecture:** Keep the current web endpoint as the first attempt. The core client catches only `QuarkApiError` code `23018`, retries through the existing PC request contract, validates the returned file, and returns it to the unchanged native-download workflow. A second static DNR rule applies the PC User-Agent only to Quark sub-frame requests initiated by the Quark share page.

**Tech Stack:** Chrome Manifest V3, declarativeNetRequest, JavaScript ES modules, Node test runner, esbuild, Chrome CDP smoke test.

---

### Task 1: Automatic PC fallback

**Files:**
- Modify: `src/core/quark-client.js`
- Modify: `tests/quark-client.test.js`

- [ ] **Step 1: Write failing fallback tests**

Add one test where the web request returns HTTP 400 / code `23018` and the PC request returns a valid signed URL. Assert the client performs token, web, and PC requests in order and returns the validated file. Add one test where the web request returns another code and assert no PC request occurs.

- [ ] **Step 2: Run RED**

```powershell
node --test tests/quark-client.test.js
```

Expected: the `23018` case rejects before making the PC request.

- [ ] **Step 3: Implement the minimal fallback**

Factor the existing response validation into one internal helper. In `resolveFile()`, catch only errors whose numeric `apiCode` is `23018`, then call `buildPcDownloadRequest()` and validate its first response item. Preserve every other error.

- [ ] **Step 4: Run GREEN**

Run the focused command again and require zero failures.

### Task 2: Native-download PC User-Agent rule

**Files:**
- Modify: `rules/quark-pc-headers.json`
- Modify: `tests/manifest.test.js`

- [ ] **Step 1: Write a failing rule test**

Require exactly one additional `modifyHeaders` rule with `initiatorDomains: ["pan.quark.cn"]`, `requestDomains: ["quark.cn"]`, and `resourceTypes: ["sub_frame"]`. Assert it modifies only `User-Agent`.

- [ ] **Step 2: Run RED**

```powershell
node --test tests/manifest.test.js
```

Expected: failure because only the signing rule exists.

- [ ] **Step 3: Add the download rule**

Add rule ID 2 with the same PC User-Agent value as the signing rule. Do not add Cookie changes, broad XHR matching, or a new permission.

- [ ] **Step 4: Run GREEN**

Run the focused command again and require zero failures.

### Task 3: Browser acceptance and documentation

**Files:**
- Modify: `tests/e2e/extension-smoke.mjs`
- Modify: `README.md`

- [ ] **Step 1: Extend browser evidence**

Record final request headers for Quark download sub-frame requests and assert at least one actual small-file download leaves Chrome with `quark-cloud-drive/3.20.0`. Keep the existing assertions that downloaded bytes match and the 2.4GB guest request does not create a task.

- [ ] **Step 2: Update usage documentation**

Document automatic `23018` PC fallback, native Chrome disk streaming, and the requirement to reload the extension after the Manifest ruleset change. State that speed remains unproven until the user's large download test.

- [ ] **Step 3: Run full verification**

```powershell
npm test
npm run check
node tests/e2e/extension-smoke.mjs
```

Expected: all tests pass, build and ruleset checks pass, browser errors are empty, small downloads complete with matching sizes, and final network headers include the PC User-Agent.

- [ ] **Step 4: User acceptance**

Reload the unpacked extension, refresh the logged-in share page, and click “下载整个分享”. Acceptance requires the 2.4GB file to enter Chrome's download list automatically. Record observed speed separately; do not claim acceleration from task creation alone.

No commit, push, publication, dependency upgrade, or production configuration change is authorized.
