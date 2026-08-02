# Baidu Share Provider Implementation Plan

> **For agentic workers:** Execute each task with RED-GREEN verification. Do not commit, push, or publish.

**Goal:** Add Baidu share-page scanning and temporary-link signing to the existing MV3 extension.

**Architecture:** `BaiduClient` maps Baidu's page-session APIs to a small client interface. `BaiduProvider` maps the client to the existing provider contract. A generic MAIN-world bridge is used by both Quark and Baidu; the content-side task center and engines remain shared.

**Tech Stack:** Manifest V3, JavaScript ES modules, browser fetch in MAIN world, Node test runner, esbuild.

---

### Task 1: Contract tests for Baidu requests and errors

**Files:**
- Create: `tests/baidu-client.test.js`
- Create: `tests/baidu-provider.test.js`
- Create: `src/core/baidu-client.js`
- Create: `src/providers/baidu-provider.js`

- [ ] Write tests for share-code parsing, passcode verification, recursive page listing, single-file signing, and the personal-storage limit response.
- [ ] Run `node --test tests/baidu-client.test.js tests/baidu-provider.test.js` and confirm RED.
- [ ] Implement the minimum client and provider behavior.
- [ ] Re-run the same command and confirm GREEN.

### Task 2: Make the page bridge provider-neutral

**Files:**
- Create: `src/page/provider-bridge.js`
- Create: `src/page/baidu-bridge.js`
- Modify: `src/page/quark-bridge.js`
- Modify: `src/content/provider-runtime.js`
- Modify: `src/content/content.js`
- Test: `tests/page-bridge.test.js`
- Test: `tests/provider-runtime.test.js`

- [ ] Add tests which invoke the same bridge protocol with Baidu client methods and choose the Baidu Provider by URL.
- [ ] Run the focused tests and confirm RED.
- [ ] Extract the generic bridge and register the Baidu factory without changing the download-engine interface.
- [ ] Re-run the focused tests and confirm GREEN.

### Task 3: Bundle and permissions

**Files:**
- Modify: `manifest.json`
- Modify: `scripts/build.mjs`
- Modify: `tests/manifest.test.js`

- [ ] Add manifest tests for narrowly scoped Baidu page and host permissions and the MAIN-world bridge bundle.
- [ ] Run `node --test tests/manifest.test.js` and confirm RED.
- [ ] Add only the required Baidu script match, host permission, and build output.
- [ ] Run `node --test tests/manifest.test.js` and confirm GREEN.

### Task 4: Documentation and full verification

**Files:**
- Modify: `README.md`
- Modify: `SPEC.md`

- [ ] Document the supported Baidu share-page scope and server-side limits.
- [ ] Run `npm test`.
- [ ] Run `npm run check`.
- [ ] Manually verify a logged-in Baidu share page: scan first, then explicitly download one small file through each configured engine.
