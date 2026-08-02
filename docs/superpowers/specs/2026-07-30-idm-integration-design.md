# IDM Local Integration Design

## Goal

Add Internet Download Manager (IDM) as a third download destination for resolved Quark share links. A successful operation means IDM acknowledged and captured the task; it does not mean the file finished downloading.

## Reference And Licensing Boundary

Behavior was researched from LinkSwift `dev` commit `7744ac5945e7787d58f634b7bb3d53f8bbdb35e7` on 2026-07-30. The implementation in this project will be independently written against the observed local protocol and will not copy LinkSwift source, UI markup, or project-specific abstractions.

Observed protocol facts:

- Endpoint: `http://127.0.0.1:1001/client/{clientId}?seq={seq}`.
- Requests are serialized and start with sequence number `1`.
- The body is a text message beginning with `MSG#`.
- Field lengths are UTF-8 byte lengths, not JavaScript string lengths.
- The header field ends with a newline.
- A successful response ends with `{seq}:3;`.
- The client identifier is the numeric `client` value stored by the IDM browser extension.

## Chosen Architecture

The content script resolves a fresh Quark temporary URL, then sends a structured `IDM_PUSH_REQUEST` message to the MV3 service worker. The service worker validates the sender and every field, constructs the IDM wire message itself, serializes requests, and POSTs only to the fixed IDM loopback endpoint.

This is preferred over a direct page request because the page must not become a general-purpose loopback caller. A custom native-messaging host was rejected because it adds an installer and local executable without improving the IDM protocol itself.

## Components

### Protocol Module

`src/engines/idm-protocol.js` is a pure module that:

- validates a positive decimal client identifier;
- extracts an uppercase filename extension;
- computes UTF-8 byte lengths;
- rejects CR/LF injection in header names and values;
- builds fields `4`, `6`, `7`, `11`, `100`, and `122` in the observed order;
- builds the complete `MSG#...` request body;
- recognizes only a response ending in the matching `{seq}:3;` marker.

### Restricted Background Relay

`src/background/idm-relay.js` owns the sequence counter and promise lock. It accepts calls only from `https://pan.quark.cn/s/*`, permits only HTTPS Quark download URLs, fixes the destination host and port to `127.0.0.1:1001`, applies a 15-second timeout, and returns serializable error codes.

The relay accepts only these download headers: `User-Agent`, `Referer`, and `Cookie`. Header values containing CR or LF are rejected. It never accepts an arbitrary endpoint or arbitrary HTTP method.

### Content Runtime

`createIdmDownloadStarter` reads the saved client identifier and sends one structured request through `chrome.runtime.sendMessage`. It includes:

- Quark desktop-client User-Agent;
- `https://pan.quark.cn/` as Referer;
- the current page-readable Quark Cookie when non-empty.

The Cookie is used only in the in-memory request to the local IDM service. It is never persisted, logged, displayed, copied to the clipboard, or sent to a remote service.

IDM pushes run with concurrency `1`. Cancellation stops files that have not yet been handed to IDM; a task already acknowledged by IDM cannot be cancelled through this protocol.

## UI And State

The download selector adds `IDM`. The settings button opens an IDM-specific compact panel when IDM is selected. The panel stores one numeric client identifier; it does not expose a configurable host or port.

There is no connection-test button because the observed IDM protocol has no side-effect-free health operation. A test request could create a real IDM task, so failures are reported when the user explicitly pushes a file.

After a successful acknowledgement, the file state is `submitted` and the visible label is `已推送`. It is terminal for this extension but does not increment the completed-download counter. The phase text tells the user to view actual progress in IDM. Failed acknowledgements remain retryable.

## Error Handling

- Missing configuration: `IDM_CONFIG_REQUIRED`.
- Invalid client identifier: `IDM_CLIENT_ID_INVALID`.
- Untrusted calling tab: `IDM_FORBIDDEN`.
- Non-Quark or non-HTTPS URL: `IDM_URL_FORBIDDEN`.
- Invalid filename, size, or headers: `IDM_REQUEST_INVALID`.
- Loopback timeout: `IDM_TIMEOUT`.
- Connection failure: `IDM_CONNECTION_FAILED`.
- Response without the matching acknowledgement: `IDM_REJECTED`.

No error message may contain the signed URL, Cookie, or complete wire body.

## Permissions

The existing `http://127.0.0.1/*` host permission covers the fixed IDM endpoint. No `cookies`, `clipboardRead`, native-messaging, or broad new host permission is added.

## Verification

- Unit-test byte lengths with non-ASCII filenames.
- Unit-test exact body field order and trailing header newline.
- Unit-test sender, URL, client-id, header, timeout, response, and sequence validation.
- Unit-test sequential delivery and successful `submitted` state.
- Run the full unit suite and build checks.
- Extend the browser smoke test with a mock server on `127.0.0.1:1001`; verify a real Quark signed URL is submitted, the body contains expected metadata, two pushes are sequential, no Chrome download is created, and desktop/mobile UI remains inside the viewport.
- If IDM is installed, perform an additional manual push and confirm the task appears in IDM. Absence of a locally installed IDM is reported explicitly and does not invalidate the mock-protocol verification.

