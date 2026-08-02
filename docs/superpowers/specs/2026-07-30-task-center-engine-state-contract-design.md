# Task Center Engine State Contract Design

## Goal

Make the shared Task Center distinguish an engine handoff from a verified download completion, so later production wiring cannot report a browser-queued file as complete.

## Scope

This phase changes only the shared Engine callback contract, Browser Native Engine semantics, Task Center state handling, tests, and architecture documentation. It does not route the production content UI through Task Center, change the service worker protocol, add a provider, or enable the enhanced downloader.

## Considered Approaches

### Add An Explicit Submission Callback

Extend the current callback contract with `onSubmitted(metadata)`. Browser Native invokes it after the page has accepted the download trigger and returns a submission result. Task Center records `submitted` without incrementing `completed`.

This is the selected approach because it preserves the working progress and completion callbacks used by Aria2 and the enhanced engine while making the ambiguous browser handoff explicit.

### Return All State From `start()`

Replace callbacks with a stream or a discriminated result from every Engine. This would produce a cleaner long-term interface, but it requires simultaneous changes to all engines and their runtimes before production can benefit.

### Add Engine-specific Task Center Adapters

Teach Task Center that Browser Native, Aria2, and IDM each have different meanings. This avoids changing the Engine interface but moves provider-specific branching into the scheduler and would duplicate status logic already owned by engines.

## Engine Contract

`start(task, callbacks)` accepts:

- `onSubmitted(metadata)` when an external host or browser accepted the task but completion has not been verified.
- `onProgress(bytes, speed)` for actual transfer progress.
- `onComplete(result)` only after the engine has verified completion.
- `onError(error)` for terminal failure.

Browser Native calls `onSubmitted({ jobId })` after the service worker preparation and page trigger both succeed. It must not call `onProgress` or `onComplete` at handoff time. Its returned value is `{ status: "submitted", jobId }`.

Aria2 and Enhanced retain their existing progress, completion, and error behavior. This phase does not force them to emit `onSubmitted` because their existing runtimes already track later terminal state.

## Task Center Behavior

Task Center adds `submitted` as a first-class DownloadTask state. Its Browser Native transition is:

`queued -> signing -> queued -> downloading -> submitted`

The `submitted` state means the engine accepted the task, not that bytes were downloaded. It is not counted as completed or failed. It remains eligible for a later terminal update when production Task Center wiring is added.

Task Center awaits each engine's startup promise before producing the batch summary. It therefore cannot return an empty or stale summary while a synchronous handoff or startup failure is still in flight. The summary reports `submitted` and `downloading` separately from `completed` and `failed`.

`cancelAll()` continues cancelling only work that has not reached a terminal handoff. It does not rewrite an already submitted task as cancelled because the accepted task may no longer be retractable.

## Error And Race Handling

- Preparation or page-trigger failure remains a failed task and never emits submission.
- A callback and a rejected startup promise may describe the same failure; Task Center keeps the final error shape stable.
- Submission never increments downloaded bytes or fills them from expected metadata.
- A late completion callback may move a submitted task to completed only after byte-size validation.
- Cancellation cannot overwrite submitted or completed state.

## Verification

- Unit-test Browser Native submission without completion.
- Unit-test Task Center summary counts and task state for a submitted engine.
- Unit-test Task Center waits for engine startup before returning.
- Keep existing Aria2, Enhanced, provider, workflow, and IDM tests green.
- Run `npm test`, `npm run check`, and the real Quark browser E2E to prove production behavior is unchanged.

## Deferred Work

The next phase will adapt production `DOWNLOAD_STATUS` events into Task Center updates and replace the current content-side reducer path engine by engine. A second cloud Provider remains separate from both state-contract and production-migration work.
