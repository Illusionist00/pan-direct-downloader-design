# IDM Local Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a restricted IDM loopback integration that pushes freshly resolved Quark share links and reports them as submitted, not completed.

**Architecture:** Pure protocol formatting lives in `src/engines/idm-protocol.js`; a fixed-destination service-worker relay validates and serializes requests; the content runtime supplies the saved client id and approved Quark headers. The current panel gains an IDM selector and compact settings section while preserving the existing browser and Aria2 flows.

**Tech Stack:** Chrome/Edge Manifest V3, JavaScript ES modules, `chrome.runtime`, `chrome.storage.local`, Node test runner, esbuild, CDP browser smoke test.

---

### Task 1: IDM Wire Protocol

**Files:**
- Create: `src/engines/idm-protocol.js`
- Create: `tests/idm-protocol.test.js`

- [x] **Step 1: Write failing protocol tests**

Cover positive decimal client identifiers, uppercase extension extraction, UTF-8 byte length for Chinese filenames, the mandatory trailing header newline, exact field order, CR/LF rejection, and matching acknowledgement parsing.

- [x] **Step 2: Run the focused test and verify RED**

Run: `node --test tests/idm-protocol.test.js`

Expected: FAIL because `src/engines/idm-protocol.js` does not exist.

- [x] **Step 3: Implement the minimal pure protocol module**

Export `normalizeIdmClientId`, `buildIdmMessage`, and `isIdmAcknowledgement`. Build this exact shape:

```text
MSG#{seq}#13#1#10241:{seq+1000}:0:{timestamp}:0:1:2:{filesize}:0,4=...,6=...,7=...,11=...,100=...,122=1:4;
```

- [x] **Step 4: Run the focused test and verify GREEN**

Run: `node --test tests/idm-protocol.test.js`

Expected: all IDM protocol tests pass.

### Task 2: Restricted IDM Relay

**Files:**
- Create: `src/background/idm-relay.js`
- Create: `tests/idm-relay.test.js`
- Modify: `src/background/service-worker.js`

- [x] **Step 1: Write failing relay tests**

Cover trusted Quark sender enforcement, fixed endpoint construction, Quark-only URL validation, approved header allowlist, no secret leakage in errors, 15-second abort behavior, acknowledgement parsing, and two concurrent calls arriving at the mock fetch in sequence order.

- [x] **Step 2: Run the focused test and verify RED**

Run: `node --test tests/idm-relay.test.js`

Expected: FAIL because the relay module does not exist.

- [x] **Step 3: Implement the relay and register `IDM_PUSH_REQUEST`**

Keep the endpoint fixed to `http://127.0.0.1:1001`. Construct the wire body inside the service worker, POST as `text/plain;charset=UTF-8`, and return only `{ ok, requestId }` or a serializable `{ ok: false, code, error }`.

- [x] **Step 4: Run relay and service-worker tests**

Run: `node --test tests/idm-relay.test.js tests/manifest.test.js`

Expected: all focused tests pass.

### Task 3: Runtime And Submitted State

**Files:**
- Modify: `src/content/engine-runtime.js`
- Modify: `src/content/download-workflow.js`
- Modify: `tests/engine-runtime.test.js`
- Modify: `tests/download-workflow.test.js`

- [x] **Step 1: Write failing runtime and reducer tests**

Assert that the starter requires a client id, sends one `IDM_PUSH_REQUEST` with the allowed headers, maps relay errors, and emits `submitted`. Assert that submitted files are terminal, are not counted as completed, cannot be selected again, and do not leave the phase stuck at downloading.

- [x] **Step 2: Run the focused tests and verify RED**

Run: `node --test tests/engine-runtime.test.js tests/download-workflow.test.js`

Expected: FAIL on missing IDM runtime and submitted-state behavior.

- [x] **Step 3: Implement the minimal starter and state transition**

Add `createIdmDownloadStarter`. Extend the reducer and selection helpers with `submitted` while leaving browser-native and Aria2 semantics unchanged.

- [x] **Step 4: Run the focused tests and verify GREEN**

Run: `node --test tests/engine-runtime.test.js tests/download-workflow.test.js`

Expected: all focused tests pass.

### Task 4: IDM Settings And Engine Selection UI

**Files:**
- Modify: `src/content/content.js`
- Modify: `src/content/styles.css`
- Modify: `tests/e2e/extension-smoke.mjs`

- [x] **Step 1: Add failing browser assertions**

Assert that the engine selector exposes IDM, selecting it shows only the IDM settings section, the numeric client id persists, a successful push renders `已推送`, no Chrome download is created, and the settings layout fits desktop and 390px viewports.

- [x] **Step 2: Run the smoke test and verify RED**

Run: `$env:NODE_PATH='C:\Users\23705\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules'; node tests\e2e\extension-smoke.mjs`

Expected: FAIL because the IDM option and mock endpoint behavior do not exist.

- [x] **Step 3: Implement the compact IDM settings UI**

Add the IDM option, one client-id field, save action, status line, engine-specific settings visibility, single-concurrency push selection, and `已推送` row/phase labels. Keep signed URLs and Cookie data out of DOM text and attributes.

- [x] **Step 4: Implement the fixed-port mock IDM server in the smoke test**

Listen on `127.0.0.1:1001`, record only sanitized assertions needed by the test, return the matching acknowledgement, and close the server in `finally`.

- [x] **Step 5: Run the smoke test and verify GREEN**

Run the same smoke command.

Expected: Quark browser, Aria2 mock, export, IDM mock, desktop, and mobile checks all pass.

### Task 5: Documentation And Full Verification

**Files:**
- Modify: `README.md`
- Modify: `manifest.json` only if verification proves the existing loopback permission is insufficient

- [x] **Step 1: Document setup and boundaries**

Explain how to obtain the IDM extension `client` value, that pushes are acknowledgements rather than completion verification, that page-readable Cookie data is sent only to local IDM and never stored, and that Quark policy still controls link issuance and speed.

- [x] **Step 2: Run all unit tests**

Run: `npm test`

Expected: zero failures.

- [x] **Step 3: Run build and static checks**

Run: `npm run check`

Expected: exit code `0`; all source files, bundles, and the ruleset pass.

- [x] **Step 4: Run the real Quark browser smoke test**

Run the CDP command from Task 4.

Expected: real share scan and link resolution succeed, browser small-file downloads retain matching byte counts, the large MP4 truthfully reports Quark `23018`, Aria2 mock flow passes, IDM mock receives valid serialized tasks, and no page errors or layout overflows are reported.

- [x] **Step 5: Report real-IDM coverage honestly**

Check whether IDM and its browser extension are installed. If unavailable, state that the wire protocol is mock-verified but a real installed IDM handoff remains a manual acceptance step.

### Task 6: Review Follow-up

- [x] Disable redirect following for loopback IDM requests.
- [x] Reject non-2xx IDM responses even when the body contains a matching acknowledgement.
- [x] Preserve `submitted` when cancellation races with an acknowledged IDM handoff.
