# Provider Runtime Integration Design

## Goal

Route the live Quark content-script workflow through the existing Provider interface and Provider Registry without changing visible scan, signing, download, cancellation, export, or error semantics.

## Scope

This is Phase 1A of the architecture roadmap. It connects the existing abstraction to production runtime while deliberately retaining the proven `download-workflow.js` reducer and engine starters.

It does not add another cloud provider, change permissions, enable the enhanced multipart engine, or replace the current task state machine.

## Decision

Add a content-side provider runtime with three layers:

1. A bridge-backed Quark client translates the Quark Provider's client calls into the existing MAIN-world page bridge operations.
2. The Provider Registry selects and creates the Quark Provider for the current page URL.
3. A compatibility runtime exposes the existing workflow operation names while internally calling `provider.scan()`, `provider.signUrl()`, and the optional Quark PC probe.

The compatibility runtime preserves the current `fid`, `relativePath`, and `downloadUrl` fields at the workflow boundary. The underlying objects also retain their provider-neutral `id`, `path`, `providerId`, `metadata`, and `SignedUrl` data. This keeps the change narrow and lets later provider work migrate UI field access independently.

## Why Not Task Center Yet

The current Task Center starts engine work without awaiting it and the current Browser Native Engine reports handoff through its completion callback. Wiring those modules into the live UI now would incorrectly turn a queued browser task into a completed file. That contract must be corrected in a separate phase with its own state-transition tests.

## Components

### Quark Provider Injection

`createQuarkProvider` accepts either its current `fetchImpl` and `shareUrl` inputs or an injected Quark client. Existing direct tests remain valid; production content runtime supplies the bridge-backed client.

### Bridge-backed Client

The adapter exposes `scanShare`, `resolveFile`, and `probePcLink`. Scan cancellation uses a per-operation token and abort listener so the MAIN-world fetch is cancelled, not merely ignored by the isolated content script.

### Provider Runtime

The runtime accepts only known workflow operations:

- `scanShare` calls `provider.scan()` and returns workflow-compatible CloudItems.
- `resolveFile` calls `provider.signUrl()` for exactly one file and returns its validated temporary URL.
- `probePcLink` calls the Quark-specific safe probe without exposing a signed URL.
- `cancelScan` aborts only the matching active scan.

Unknown operations fail with a non-retryable `UNSUPPORTED_OPERATION` error.

Page-download triggering remains a bridge operation because it is an Engine concern rather than a Provider concern.

## Error And Security Boundaries

- Provider errors retain their code, message, category, and retryability.
- Signed URLs remain in memory and are not logged, rendered, or persisted.
- No new host, Cookie, or storage permission is introduced.
- A cancellation token identifies one scan and cannot cancel unrelated work.
- The registry refuses pages that do not match a registered provider.

## Verification

- Unit-test bridge-backed scan cancellation and operation routing.
- Unit-test CloudItem compatibility aliases and SignedUrl conversion.
- Unit-test Provider error propagation and unsupported operations.
- Unit-test Quark Provider client injection.
- Run the full unit suite and static build checks.
- Run the real Quark E2E and require the same scan, small-file download, 23018 reporting, export, Aria2, IDM, desktop, and mobile results as before.

