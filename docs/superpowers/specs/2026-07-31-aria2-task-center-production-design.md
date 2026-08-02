# Aria2 Task Center Production Design

## Goal

Run the production Aria2/Motrix path through the same Task Center lifecycle used by Browser Native, while retaining profile selection, permission checks, RPC relay, path preservation, byte verification, and cancellation.

## Architecture

`task-center-runtime.js` gains a generic runtime that owns Task Center subscription, reducer event mapping, batch start/finish, and cancellation. Browser Native becomes a small wrapper that adds `jobId` terminal routing. Aria2 creates a fresh `Aria2Engine` from the selected saved profile for each batch and passes it to the generic runtime.

The Aria2 Provider wrapper delegates signing to the live Provider Runtime Provider and merges the existing default Quark desktop User-Agent into each non-error `SignedUrl`. It does not retain, display, or emit URLs or headers.

## Cancellation And Completion

Task Center calls `Aria2Engine.cancel()` for active tasks, which removes the RPC task and stops polling. Poll completion reaches Task Center only after Aria2 reports real `complete`; Task Center retains its existing byte comparison before the reducer receives `complete`. No `submitted` state is emitted for Aria2.

## Scope

This phase changes only the Aria2 production download branch. IDM remains on its acknowledgement-only workflow because its protocol cannot report verified byte completion. Browser Native behavior, Provider scanning, copy, export, and PC probe remain unchanged.
