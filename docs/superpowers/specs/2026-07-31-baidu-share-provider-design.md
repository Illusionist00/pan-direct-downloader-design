# Baidu Share Provider Design

## Goal

Add Baidu Netdisk share-page support to the extension without changing the
existing task center or download engines.

## Scope

The provider runs only on `https://pan.baidu.com/s/*` share pages. It reads
the logged-in page session in the MAIN world, lists shared files recursively,
and requests a temporary URL for each explicitly selected file. The returned
URL is passed unchanged to Browser Native, Enhanced Download, Aria2, or IDM.

The extension does not save files to the user's Baidu disk, use OAuth, proxy
traffic through a server, or bypass account, file-size, verification, or
bandwidth limits. A server response requiring a transfer to personal storage
is reported as a non-retryable limitation.

## Design

`BaiduClient` owns Baidu request construction, page-session metadata, page
listing, and download-link responses. `BaiduProvider` adapts those results to
the existing `CloudItem` and `SignedUrl` interfaces.

The MAIN-world bridge is extracted into a provider-neutral installer. The old
Quark entry point remains as a small compatible wrapper, while a Baidu entry
point creates `BaiduClient` with the current page URL. The isolated content
script chooses the matching provider from the registry and continues to call
the same scan and resolve operations.

## Errors and Validation

- Invalid or rejected extraction codes report `BAIDU_PASSCODE_INVALID`.
- Missing page login/session data reports `BAIDU_SESSION_REQUIRED`.
- Expired or rejected share state reports `BAIDU_SESSION_EXPIRED`.
- A Baidu response that requires saving the file to personal storage reports
  `BAIDU_FILE_SIZE_LIMIT` and never starts a download task.
- The Quark-only login-state probe is unavailable for Baidu and is not shown
  in the Baidu UI.

## Verification

Node tests cover URL parsing, request construction, recursive listing,
provider error mapping, provider selection, generic bridge operations, and
the manifest. `npm test` and `npm run check` remain required. Final manual
acceptance uses a logged-in Chrome page, scans the supplied share without
downloading, then signs a small file through each supported engine.
