# Browser Native Production Runtime Design

## Goal

Run the production browser-download path through `BrowserNativeEngine` while preserving the existing UI reducer, cancellation races, service-worker size verification, and real Quark behavior.

## Scope

This phase migrates only Browser Native. Aria2, IDM, Provider Runtime, export, and the production reducer remain unchanged. Task Center production wiring and a second cloud Provider remain later phases.

## Considered Approaches

### Migrate Browser Native Behind A Compatibility Starter

Add stable `jobId` correlation to service-worker status events, make `BrowserNativeEngine` own page-trigger cancellation and terminal status handling, and expose it to the existing workflow through a small starter adapter.

This is the selected approach. It makes the real Engine production-ready without coupling the change to a full UI state rewrite.

### Migrate The Entire Production Reducer To Task Center

Replace scan, signing, engine dispatch, retry, cancellation, and terminal state handling in one phase. This reaches the target architecture sooner but combines several independently risky state machines and makes regressions harder to localize.

### Correlate Terminal Events By File ID Only

Keep the current `fid` status messages and route them to the newest matching task. This is smaller but incorrect when the same file is retried or two attempts overlap: a late event from an older attempt can overwrite the newer task.

## Status Correlation

The service worker already assigns a unique `jobId` when a download is prepared. Every `DOWNLOAD_STATUS` notification will include that same `jobId`, including:

- `not-started` after the automatic-download timeout,
- `interrupted` from `chrome.downloads.onChanged`,
- `size-mismatch` after final byte comparison,
- `complete` after final byte comparison.

The existing `fid` remains for UI compatibility. No signed URL, Cookie, token, or header is added to a status message.

## Browser Native Engine

`BrowserNativeEngine` owns one active entry per Task Center `taskId`. Each entry stores only `jobId`, the callbacks, and non-sensitive expected metadata.

`start(task, callbacks)` will:

1. prepare the service-worker job,
2. register the active entry before triggering the page download,
3. trigger the page download with `jobId` as its cancellation token,
4. report `onSubmitted({ jobId })` after a successful handoff,
5. retain the entry until a correlated terminal event arrives.

The callback options accept `signal`. If cancellation occurs before the page trigger is irrevocable, the engine cancels both the queued page trigger and the prepared service-worker job and rejects with `CANCELLED`. If the page trigger already won the race, the engine preserves the submitted task and continues accepting its later terminal status.

`handleStatus(message)` accepts only a known `jobId`. Unknown or stale events return `false` and cannot update callbacks. Known terminal states map to:

- `complete`: report final progress, then `onComplete`;
- `size-mismatch`: `onError` with `SIZE_MISMATCH`;
- `not-started`: `onError` with `AUTOMATIC_DOWNLOADS_BLOCKED`;
- `interrupted`: `onError` with `DOWNLOAD_INTERRUPTED`.

Every terminal path removes the active entry exactly once.

## Compatibility Starter

`createBrowserNativeDownloadStarter` in `src/content/engine-runtime.js` adapts the workflow's resolved Quark file to `CloudItem`, `DownloadTask`, and `SignedUrl`, then calls one shared Browser Native Engine.

Its public surface is:

```js
{
  start(file, { signal }),
  handleStatus(message),
  cancelAll()
}
```

The starter maps Engine callbacks back to the reducer's existing `DOWNLOAD_STATUS` values, so the UI and all user-visible text remain unchanged. It returns `{ ok: true, downloadId: jobId }` after submission.

## Content Integration

The production content script creates the starter once. Browser downloads use `starter.start`; runtime `DOWNLOAD_STATUS` messages go to `starter.handleStatus`. The direct `startNativeDownload` implementation is removed after its cancellation and error behavior is covered by starter tests.

Provider signing still runs through Provider Runtime. `startPageDownload` and `cancelPageDownload` remain page-bridge operations because they are Engine concerns.

## Verification

- Unit-test `jobId` on every service-worker terminal message.
- Unit-test Browser Engine status correlation, exact error mapping, cleanup, and cancellation races.
- Unit-test the compatibility starter's task conversion and reducer-compatible events.
- Add a production E2E marker proving the selected Browser Native runtime is active without exposing sensitive data.
- Run all unit tests, static build checks, and the real Quark browser E2E.

## Deferred Work

After this phase, production Task Center migration can consume the same Browser Native Engine without rebuilding its service-worker or page-bridge behavior. Aria2 and IDM will be migrated separately, followed by the second Provider.
