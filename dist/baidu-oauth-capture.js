(() => {
  // src/page/baidu-oauth-capture.js
  (function() {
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
})();
