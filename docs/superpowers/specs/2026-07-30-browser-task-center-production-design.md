# Browser Task Center Production Design

## Goal

Move the production Browser Native download path from the legacy resolved-file workflow into the existing Task Center, without changing the UI reducer's visible states or the Aria2 and IDM paths.

## Scope

- Browser Native only: selected Quark `CloudItem` values go directly to `TaskCenter.signAndDownload`.
- The production Task Center uses `providerRuntime.provider`, which already implements `signUrl()` and preserves share-token metadata.
- A production Browser Native Engine receives page bridge operations and service-worker terminal events.
- A content-side adapter translates Task Center task updates to the existing reducer events.
- Aria2, IDM, export, copy, scan, and PC-link probe remain unchanged.

## Data Flow

1. The user selects Browser Native and requests files.
2. Content dispatches the existing batch-start event, then calls `browserTaskCenter.signAndDownload(selectedFiles, { signal })`.
3. Task Center signs each `CloudItem` through the live Quark Provider and starts Browser Native Engine with the generated `DownloadTask`.
4. Task updates are mapped to current reducer events: `signing` to resolving, `downloading` to queued, terminal outcomes to `DOWNLOAD_STATUS`, signing errors to `FILE_FAILED`, and cancellation to `FILE_CANCELLED`. Internal `submitted` is intentionally not emitted to the legacy reducer, because that reducer would otherwise ignore the later real terminal event.
5. Service-worker `DOWNLOAD_STATUS` events pass only to Browser Native Engine. Its `jobId` map rejects stale or duplicate events before callbacks reach Task Center.

## Cancellation And Truthfulness

The visible Cancel action aborts the Task Center batch and invokes its engine cancellation for work that has not reached Browser submission. Submitted tasks remain submitted unless a real browser terminal event arrives. Completion remains dependent on the service worker's reported byte count.

## Verification

- Unit-test the content-side task event mapper and the Browser Task Center execution wrapper with fake Provider and Engine implementations.
- Add an E2E runtime marker for the production Task Center path.
- Run focused tests, full `npm test`, `npm run check`, and the real Quark smoke test.

## Deferred Work

The Task Center UI itself is not redesigned in this phase. Aria2 and IDM retain their existing workflow adapters; their Engine migration is a separate compatibility task. A second Provider is also out of scope.
