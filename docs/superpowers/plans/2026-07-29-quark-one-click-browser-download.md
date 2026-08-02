# Quark One-Click Browser Download Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an unpacked Chrome/Edge Manifest V3 extension that recursively reads the current Quark share, resolves each file to its authenticated temporary URL, and creates native browser downloads while preserving relative paths.

**Architecture:** A page-world bridge calls Quark's same-site APIs so token issuance and direct-link use share the browser's `.quark.cn` cookies. An isolated content script owns the Shadow DOM UI and asks the service worker to pre-register each validated URL and sanitized relative path. The page-world bridge then starts the native download through a hidden iframe so the request retains the page session; the service worker uses `chrome.downloads` events to apply the filename and report completion, interruption, or size mismatch. Pure contract, traversal, path, and result-validation functions remain importable for Node tests; esbuild produces browser bundles.

**Tech Stack:** Chrome Extension Manifest V3, JavaScript ES modules, esbuild, Node.js built-in test runner, `chrome.downloads`.

---

## File Map

- `package.json`, `package-lock.json`: reproducible scripts and esbuild dependency.
- `manifest.json`: permissions, page matches, service worker, and built bundles.
- `scripts/build.mjs`: bundle page bridge, content UI, and service worker into `dist/`.
- `src/core/quark-contract.js`: URL parsing, API request construction, response normalization, and direct-link validation.
- `src/core/share-tree.js`: paginated recursive traversal with depth/file limits and cancellation.
- `src/core/download-path.js`: safe relative path construction for `chrome.downloads`.
- `src/core/errors.js`: stable user-facing error mapping, including Quark code `23018`.
- `src/page/quark-bridge.js`: same-site Quark API calls and CustomEvent request/response bridge.
- `src/content/content.js`: one-click UI, progress state, cancellation, retry, and service-worker messages.
- `src/content/styles.css`: isolated compact status panel styling.
- `src/background/service-worker.js`: pending-download registration, native filename selection, and completion/size reporting.
- `tests/*.test.js`: unit and workflow tests with API and Chrome mocks.
- `README.md`: build, unpacked installation, usage, verification, and known limits.

### Task 1: Reproducible Project Skeleton

- [ ] Create `package.json` with `build`, `test`, and `check` scripts and pin esbuild in `devDependencies`.
- [ ] Run `npm install --package-lock-only` and then `npm ci` to prove clean installation.
- [ ] Create `scripts/build.mjs` with three explicit esbuild entry points and clean `dist/` before every build.
- [ ] Create `manifest.json` with `downloads` permission, `https://pan.quark.cn/s/*` content-script match, and `https://*.quark.cn/*` host permission.
- [ ] Run `npm run build`; expected result is three non-empty bundles in `dist/`.

### Task 2: Quark Contract With RED Tests

- [ ] Add failing tests for parsing `/s/{pwd_id}`, token/detail/download request shapes, URL normalization, and response identity validation.
- [ ] Run `node --test tests/quark-contract.test.js`; expected result is failure because core functions do not exist.
- [ ] Implement exact verified endpoints:

```text
POST /1/clouddrive/share/sharepage/token
GET  /1/clouddrive/share/sharepage/detail
POST /1/clouddrive/file/download
```

- [ ] Require `fid`, `file_name`, `size`, and `share_fid_token` from list items; require HTTPS and a host equal to or ending in `.drive.quark.cn` for direct links.
- [ ] Run the contract tests; expected result is all passing.

### Task 3: Recursive Traversal and Safe Paths With RED Tests

- [ ] Add failing traversal tests for pagination, nested folders, duplicate `fid` values, partial failures, maximum depth, maximum file count, and cancellation.
- [ ] Implement breadth-first traversal with a default page size of 100, maximum depth of 10, and maximum 500 files.
- [ ] Add failing path tests for Windows-invalid characters, trailing dots/spaces, `.`/`..`, empty segments, and reserved device names.
- [ ] Implement segment-by-segment sanitization while retaining folder hierarchy under a safe top-level share folder.
- [ ] Run `node --test tests/share-tree.test.js tests/download-path.test.js`; expected result is all passing.

### Task 4: Page-World API Bridge

- [ ] Add workflow tests with mocked `fetch` proving `credentials: "include"`, one token request, paginated recursion, and one direct-link request per file.
- [ ] Implement a request-ID CustomEvent bridge with an allowlist of operations: `scanShare` and `resolveFile`.
- [ ] Keep `stoken` inside page-world memory; return normalized file metadata and resolved-link results only.
- [ ] Convert HTTP errors and Quark JSON errors into stable error objects; map code `23018` to a service-side file-size-limit message.
- [ ] Run bridge workflow tests; expected result is all passing.

### Task 5: Native Download Registration and Tracking

- [ ] Add tests around a mocked `chrome.downloads` API for trusted-URL registration, safe filename use, `conflictAction: "uniquify"`, completion, interruption, and size mismatch.
- [ ] Implement `PREPARE_DOWNLOAD` and `CANCEL_PREPARED_DOWNLOAD` message handling; let the page-world bridge start the registered URL through a hidden iframe.
- [ ] Match the resulting native download in `onDeterminingFilename`, apply the registered relative path, and track expected byte count by download ID.
- [ ] Publish `DOWNLOAD_STATUS` messages to the originating tab; on completion, compare `totalBytes` with expected size when both are greater than zero and report mismatch rather than success.
- [ ] Expire registrations that never produce a native download event and tell the user to allow multiple downloads before retrying.
- [ ] Run service-worker tests; expected result is all passing.

### Task 6: One-Click Shadow DOM UI

- [ ] Add DOM-light tests for state transitions: idle, scanning, resolving, queued, partial failure, cancelled, and complete.
- [ ] Inject one stable fixed button labeled `下载整个分享` and a compact Shadow DOM progress panel.
- [ ] On click, scan recursively, resolve files individually, and enqueue each successful result immediately so one restricted file does not block other files.
- [ ] Limit link-resolution concurrency to two; allow cancellation of work not yet registered and triggered in the browser.
- [ ] Show per-file failure text and a retry command; never display “completed” until the service worker reports completion.
- [ ] Run UI tests; expected result is all passing.

### Task 7: Documentation and Static Verification

- [ ] Write `README.md` with `npm ci`, `npm test`, `npm run build`, Chrome/Edge unpacked installation, and removal steps.
- [ ] Document that the extension does not transfer files, bypass membership limits, or guarantee that Quark will issue a large-file URL.
- [ ] Run `npm test`, `npm run check`, and `npm run build`; all must exit zero.
- [ ] Parse `manifest.json` as JSON and confirm every referenced bundle exists.

### Task 8: Real Share Verification

- [ ] Load the unpacked extension in Chrome/Edge and open `https://pan.quark.cn/s/dfab107b0f9c#/list/share` while signed in.
- [ ] Confirm the UI reports one folder and three files with the API-reported sizes.
- [ ] Start the full-share download and confirm the 151,491-byte image creates and completes as a browser download under the `我不是药神` directory.
- [ ] Confirm the 2,571,985,844-byte video either receives a signed URL in the signed-in account or shows Quark error `23018` without claiming success.
- [ ] Inspect extension/service-worker console output for uncaught errors and verify the original Quark page remains usable.

## Self-Review

- The plan covers exact Quark endpoints, same-session cookies, recursive folders, one-click browser downloads, path preservation, per-file isolation, byte-count verification, cancellation, retry, and explicit service-limit handling.
- No transfer, cleanup, Baidu integration, RPC integration, server proxy, or membership-limit bypass is included.
- Live acceptance distinguishes a real signed-in browser result from API scaffolding and does not call the large video successful unless Chrome actually creates the download.
- Commits are intentionally omitted because the workspace is not a Git repository and the user prohibited unconfirmed commits.
