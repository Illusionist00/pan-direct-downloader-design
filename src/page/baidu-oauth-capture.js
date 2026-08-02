// Captures the Baidu OAuth access_token from the official authorization
// redirect and hands it to the service worker for local storage.
(function () {
  const TOKEN_MESSAGE_TYPE = "BAIDU_OAUTH_TOKEN";

  function extractToken(url) {
    const match = String(url).match(/[?&#]access_token=([^&]+)/);
    return match?.[1] ? decodeURIComponent(match[1]) : "";
  }

  async function capture() {
    const token = extractToken(window.location.href);
    if (!token) return;
    try {
      await chrome.runtime.sendMessage({ type: TOKEN_MESSAGE_TYPE, token });
    } catch {
      // The service worker may be restarting; retry once shortly.
      setTimeout(capture, 500);
    }
  }

  if (typeof chrome === "undefined" || !chrome.runtime?.id) return;
  if (document.readyState === "complete") {
    capture();
  } else {
    window.addEventListener("load", capture, { once: true });
  }
})();