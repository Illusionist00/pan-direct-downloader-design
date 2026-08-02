# Provider Runtime Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Route the production Quark page through the Provider Registry and Provider interface while preserving the current workflow and UI behavior.

**Architecture:** Inject a bridge-backed client into `createQuarkProvider`, select it through `createProviderRegistry`, and expose a narrow compatibility runtime to the existing workflows. Keep page-download triggering and the tested reducer unchanged.

**Tech Stack:** Chrome/Edge Manifest V3, JavaScript ES modules, Node test runner, esbuild, CDP browser smoke test.

---

### Task 1: Quark Provider Client Injection

**Files:**
- Modify: `src/providers/quark-provider.js`
- Modify: `tests/quark-provider.test.js`

- [x] **Step 1: Write a failing injected-client test**

Assert that an injected client supplies scan, signing, and probe behavior without invoking a direct fetch implementation.

- [x] **Step 2: Run the focused test and verify RED**

Run: `node --test tests/quark-provider.test.js`

Expected: FAIL because the provider always creates its own Quark client.

- [x] **Step 3: Add the optional client dependency**

Use the injected client when supplied and preserve the existing `fetchImpl` plus `shareUrl` path otherwise.

- [x] **Step 4: Run the focused test and verify GREEN**

Run: `node --test tests/quark-provider.test.js`

Expected: all Quark Provider tests pass.

### Task 2: Bridge-backed Provider Runtime

**Files:**
- Create: `src/content/provider-runtime.js`
- Create: `tests/provider-runtime.test.js`

- [x] **Step 1: Write failing runtime tests**

Cover registry selection, workflow-compatible CloudItem aliases, one-file signing, Provider error propagation, unsupported operations, scan cancellation token isolation, and the safe Quark PC probe.

- [x] **Step 2: Run the focused test and verify RED**

Run: `node --test tests/provider-runtime.test.js`

Expected: FAIL because `src/content/provider-runtime.js` does not exist.

- [x] **Step 3: Implement the minimal runtime**

Export `createBridgeQuarkClient`, `createProviderWorkflowRuntime`, and `createPageProviderRuntime`. Keep the operation allowlist fixed and keep temporary URLs in return values only.

- [x] **Step 4: Run provider and runtime tests**

Run: `node --test tests/quark-provider.test.js tests/provider-runtime.test.js`

Expected: all focused tests pass.

### Task 3: Production Content Wiring

**Files:**
- Modify: `src/content/content.js`
- Modify: `tests/e2e/extension-smoke.mjs`

- [x] **Step 1: Add a failing production-wiring assertion**

Expose only a non-sensitive provider id marker on the panel root and assert in E2E that the selected live provider is `quark`. Do not expose signed URLs, tokens, or Cookie data.

- [x] **Step 2: Run the smoke test and verify RED**

Run: `$env:NODE_PATH='C:\Users\23705\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules'; node tests\e2e\extension-smoke.mjs`

Expected: FAIL because the production content script does not create a Provider runtime or provider marker.

- [x] **Step 3: Route provider operations through the runtime**

Create the page Provider runtime once after the bridge client is created. Use its fixed `call` method for scan, resolve, export, copy, and probe operations. Keep `startPageDownload` on the original page bridge.

- [x] **Step 4: Run the smoke test and verify GREEN**

Run the same smoke command.

Expected: all existing Quark, browser, export, Aria2, IDM, desktop, and mobile assertions pass, and the panel reports provider id `quark`.

### Task 4: Documentation And Full Verification

**Files:**
- Modify: `README.md`
- Modify: `SPEC.md`

- [x] **Step 1: Document the runtime boundary**

State that the live Quark page now runs through Provider Registry selection while the next provider and Task Center engine-state migration remain separate phases.

- [x] **Step 2: Run all unit tests**

Run: `npm test`

Expected: zero failures.

- [x] **Step 3: Run build and static checks**

Run: `npm run check`

Expected: exit code `0`; all source files, bundles, and the ruleset pass.

- [x] **Step 4: Run the real Quark browser smoke test**

Run the CDP command from Task 3.

Expected: no behavioral regression; the large MP4 continues to report the real Quark `23018` result rather than a false success.
