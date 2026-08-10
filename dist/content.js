(() => {
  // src/content/styles.css
  var styles_default = ':host {\n  all: initial;\n  color: #202124;\n  font-family: "Segoe UI", "Microsoft YaHei", Arial, sans-serif;\n  font-size: 14px;\n  letter-spacing: 0;\n}\n\n* {\n  box-sizing: border-box;\n}\n\nbutton,\ninput,\nselect {\n  font: inherit;\n  letter-spacing: 0;\n}\n\nbutton:focus-visible,\ninput:focus-visible,\nselect:focus-visible {\n  outline: 2px solid #111827;\n  outline-offset: 2px;\n}\n\n.launcher {\n  align-items: center;\n  background: #1769e0;\n  border: 1px solid #0e5ac9;\n  border-radius: 6px;\n  bottom: 24px;\n  box-shadow: 0 6px 18px rgba(32, 33, 36, 0.22);\n  color: #fff;\n  cursor: pointer;\n  display: flex;\n  gap: 8px;\n  height: 42px;\n  justify-content: center;\n  min-width: 154px;\n  padding: 0 16px;\n  position: fixed;\n  right: 24px;\n  z-index: 2147483646;\n}\n\n.launcher:hover {\n  background: #0f5fcf;\n}\n\n.launcher-icon {\n  font-size: 19px;\n  line-height: 1;\n}\n\n.panel {\n  background: #fff;\n  border: 1px solid #d9dde5;\n  border-radius: 8px;\n  bottom: 76px;\n  box-shadow: 0 12px 32px rgba(32, 33, 36, 0.2);\n  display: flex;\n  flex-direction: column;\n  max-height: min(680px, calc(100vh - 112px));\n  overflow: hidden;\n  position: fixed;\n  right: 24px;\n  width: min(640px, calc(100vw - 48px));\n  z-index: 2147483647;\n}\n\n.panel[hidden],\n.export-menu[hidden],\n.export-status[hidden],\n.command[hidden] {\n  display: none;\n}\n\n.panel-header,\n.panel-footer {\n  align-items: center;\n  display: flex;\n  flex: 0 0 auto;\n  justify-content: space-between;\n  padding: 12px 14px;\n}\n\n.panel-header {\n  border-bottom: 1px solid #e7e9ee;\n  cursor: grab;\n  touch-action: none;\n  user-select: none;\n}\n\n.panel-header:active {\n  cursor: grabbing;\n}\n\n.panel-footer {\n  border-top: 1px solid #e7e9ee;\n  gap: 12px;\n}\n\n.panel-title {\n  font-size: 15px;\n  font-weight: 650;\n  margin: 0;\n}\n\n.header-actions {\n  align-items: center;\n  display: flex;\n  gap: 2px;\n}\n\n.icon-button {\n  align-items: center;\n  background: transparent;\n  border: 0;\n  border-radius: 4px;\n  color: #5f6368;\n  cursor: pointer;\n  display: inline-flex;\n  font-size: 20px;\n  height: 30px;\n  justify-content: center;\n  padding: 0;\n  width: 30px;\n}\n\n.icon-button:hover {\n  background: #f1f3f4;\n  color: #202124;\n}\n\n.panel-body {\n  min-height: 0;\n  overflow: auto;\n  padding: 14px;\n}\n\n.engine-toolbar {\n  align-items: center;\n  border-bottom: 1px solid #e7e9ee;\n  display: flex;\n  gap: 12px;\n  justify-content: space-between;\n  margin: 0 0 12px;\n  min-height: 48px;\n  padding: 0 0 10px;\n}\n\n.native-diagnostic {\n  background: #f7f8fa;\n  border-left: 3px solid #1769e0;\n  color: #3f4752;\n  font-size: 12px;\n  line-height: 18px;\n  margin: 0 0 12px;\n  padding: 8px 10px;\n}\n\n.native-diagnostic[hidden] {\n  display: none;\n}\n\n.native-diagnostic-heading,\n.native-diagnostic-actions {\n  align-items: center;\n  display: flex;\n}\n\n.native-diagnostic-heading {\n  font-weight: 650;\n  gap: 10px;\n  justify-content: space-between;\n}\n\n.native-diagnostic-actions {\n  flex: 0 0 auto;\n  gap: 10px;\n}\n\n.native-diagnostic-status {\n  color: #59616d;\n  margin: 5px 0 0;\n  overflow-wrap: anywhere;\n}\n\n.engine-field {\n  align-items: center;\n  color: #555d68;\n  display: flex;\n  font-size: 12px;\n  gap: 8px;\n  min-width: 0;\n}\n\n.engine-select,\n.profile-select,\n.settings-field input {\n  background: #fff;\n  border: 1px solid #c9cdd4;\n  border-radius: 5px;\n  color: #202124;\n  height: 32px;\n  min-width: 0;\n  padding: 0 9px;\n}\n\n.engine-select {\n  width: 168px;\n}\n\n.engine-summary {\n  color: #6b7280;\n  font-size: 12px;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.engine-settings {\n  background: #f7f8fa;\n  border-bottom: 1px solid #e1e4e9;\n  margin: -12px 0 12px;\n  padding: 12px 10px 10px;\n}\n\n.engine-settings[hidden] {\n  display: none;\n}\n\n.settings-heading {\n  align-items: center;\n  display: flex;\n  justify-content: space-between;\n  margin-bottom: 10px;\n}\n\n.settings-heading h3 {\n  font-size: 13px;\n  font-weight: 650;\n  margin: 0;\n}\n\n.text-button {\n  background: transparent;\n  border: 0;\n  color: #1769e0;\n  cursor: pointer;\n  font-size: 12px;\n  padding: 2px 0;\n}\n\n.settings-grid {\n  display: grid;\n  gap: 9px 10px;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  margin-top: 9px;\n}\n\n.settings-field {\n  color: #555d68;\n  display: grid;\n  font-size: 11px;\n  gap: 4px;\n  min-width: 0;\n}\n\n.settings-field.full-width {\n  grid-column: 1 / -1;\n}\n\n.profile-select,\n.settings-field input {\n  width: 100%;\n}\n\n.default-control {\n  align-items: center;\n  color: #34383f;\n  display: inline-flex;\n  font-size: 12px;\n  gap: 7px;\n  margin-top: 10px;\n}\n\n.default-control input {\n  accent-color: #1769e0;\n  height: 16px;\n  margin: 0;\n  width: 16px;\n}\n\n.settings-actions {\n  display: flex;\n  gap: 8px;\n  justify-content: flex-end;\n  margin-top: 10px;\n}\n\n.profile-status {\n  color: #6b7280;\n  font-size: 11px;\n  line-height: 18px;\n  margin: 6px 0 0;\n  min-height: 18px;\n}\n\n.profile-status[data-status="success"] {\n  color: #18794e;\n}\n\n.profile-status[data-status="error"] {\n  color: #b3261e;\n}\n\n.status-line {\n  color: #34383f;\n  font-size: 13px;\n  line-height: 20px;\n  margin: 0 0 10px;\n}\n\n.progress-track {\n  background: #e7e9ee;\n  border-radius: 3px;\n  height: 6px;\n  overflow: hidden;\n  width: 100%;\n}\n\n.progress-value {\n  background: #1769e0;\n  height: 100%;\n  transition: width 160ms ease;\n  width: 0;\n}\n\n.metrics {\n  display: grid;\n  gap: 8px;\n  grid-template-columns: repeat(5, minmax(0, 1fr));\n  margin: 12px 0;\n}\n\n.metric {\n  min-width: 0;\n}\n\n.metric-value,\n.metric-label {\n  display: block;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n.metric-value {\n  color: #202124;\n  font-size: 17px;\n  font-weight: 650;\n  line-height: 22px;\n}\n\n.metric-label {\n  color: #6b7280;\n  font-size: 11px;\n  line-height: 16px;\n}\n\n.export-status {\n  background: #eef5ff;\n  border-left: 3px solid #1769e0;\n  color: #344054;\n  font-size: 12px;\n  line-height: 18px;\n  margin: 0 0 10px;\n  overflow-wrap: anywhere;\n  padding: 7px 9px;\n}\n\n.export-status[data-status="success"] {\n  background: #edf8f2;\n  border-color: #18794e;\n  color: #12613e;\n}\n\n.export-status[data-status="warning"] {\n  background: #fff7e8;\n  border-color: #b7791f;\n  color: #7a4d0b;\n}\n\n.export-status[data-status="error"] {\n  background: #fff1f0;\n  border-color: #b3261e;\n  color: #8b1e18;\n}\n\n.notice {\n  align-items: flex-start;\n  background: #fff7e6;\n  border-left: 3px solid #d97706;\n  color: #714b12;\n  display: flex;\n  font-size: 12px;\n  gap: 8px;\n  justify-content: space-between;\n  line-height: 18px;\n  margin: 10px 0;\n  padding: 8px 10px;\n}\n\n.notice.error {\n  background: #fff1f0;\n  border-left-color: #c9362b;\n  color: #8b1e18;\n}\n\n.notice-content {\n  display: grid;\n  gap: 2px;\n  min-width: 0;\n}\n\n.notice-title {\n  font-weight: 650;\n}\n\n.notice-message {\n  overflow-wrap: anywhere;\n}\n\n.notice-action {\n  background: transparent;\n  border: 0;\n  color: #1769e0;\n  cursor: pointer;\n  flex: 0 0 auto;\n  font-size: 12px;\n  line-height: 18px;\n  padding: 0;\n}\n\n.file-list {\n  list-style: none;\n  margin: 0;\n  padding: 0;\n}\n\n.file-row {\n  align-items: center;\n  border-top: 1px solid #eef0f3;\n  display: grid;\n  gap: 6px 10px;\n  grid-template-columns: 22px minmax(0, 1fr) 58px 180px;\n  padding: 10px 0;\n}\n\n.file-select,\n.select-all {\n  accent-color: #1769e0;\n  height: 16px;\n  margin: 0;\n  width: 16px;\n}\n\n.file-info {\n  min-width: 0;\n}\n\n.file-name,\n.file-meta {\n  display: block;\n}\n\n.file-name {\n  color: #30343a;\n  font-size: 12px;\n  line-height: 18px;\n  overflow-wrap: anywhere;\n}\n\n.file-meta {\n  color: #737982;\n  font-size: 11px;\n  line-height: 16px;\n  margin-top: 1px;\n}\n\n.file-progress {\n  background: #e7e9ee;\n  border-radius: 3px;\n  height: 5px;\n  margin-top: 5px;\n  overflow: hidden;\n}\n\n.file-progress-value {\n  background: #1769e0;\n  height: 100%;\n  transition: width 160ms ease;\n  width: 0;\n}\n\n.file-state {\n  color: #1769e0;\n  font-size: 11px;\n  line-height: 18px;\n  text-align: center;\n  white-space: nowrap;\n}\n\n.file-state.complete,\n.file-probe.available {\n  color: #18794e;\n}\n\n.file-state.submitted {\n  color: #5f6368;\n}\n\n.file-state.failed,\n.file-error,\n.copy-error {\n  color: #b3261e;\n}\n\n.file-actions {\n  display: grid;\n  gap: 6px;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  width: 180px;\n}\n\n.row-action,\n.probe {\n  background: #fff;\n  border: 1px solid #c9cdd4;\n  border-radius: 5px;\n  color: #34383f;\n  cursor: pointer;\n  font-size: 11px;\n  height: 30px;\n  min-width: 0;\n  padding: 0 8px;\n  white-space: nowrap;\n}\n\n.row-action:hover:not(:disabled),\n.probe:hover:not(:disabled) {\n  background: #f5f6f8;\n  border-color: #aeb4bd;\n}\n\n.download-one {\n  border-color: #a9bfe2;\n  color: #1769e0;\n}\n\n.row-action:disabled,\n.probe:disabled,\n.command:disabled,\n.notice-action:disabled {\n  color: #8a9099;\n  cursor: not-allowed;\n  opacity: 0.72;\n}\n\n.checkbox-field {\n  align-items: center;\n  display: flex;\n  gap: 6px;\n}\n\n.notice-passcode {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 6px;\n  margin-top: 6px;\n  max-width: 260px;\n}\n\n.notice-passcode-input {\n  background: #ffffff;\n  border: 1px solid #d9dce1;\n  border-radius: 4px;\n  color: #1f2329;\n  flex: 1 1 110px;\n  font-size: 12px;\n  min-width: 0;\n  padding: 3px 6px;\n}\n\n.notice-passcode-input:focus {\n  border-color: #1769e0;\n  outline: none;\n}\n\n.file-message {\n  font-size: 11px;\n  grid-column: 2 / -1;\n  line-height: 17px;\n  overflow-wrap: anywhere;\n}\n\n.file-probe {\n  color: #555d68;\n}\n\n.file-probe.failed {\n  color: #8a5a12;\n}\n\n.probe {\n  grid-column: 2;\n  justify-self: start;\n}\n\n.empty-state {\n  border-top: 1px solid #eef0f3;\n  color: #6b7280;\n  font-size: 12px;\n  line-height: 20px;\n  padding: 24px 0;\n  text-align: center;\n}\n\n.select-all-control {\n  align-items: center;\n  color: #34383f;\n  cursor: pointer;\n  display: inline-flex;\n  flex: 0 0 auto;\n  gap: 7px;\n  min-height: 34px;\n}\n\n.footer-actions {\n  display: flex;\n  gap: 8px;\n  justify-content: flex-end;\n  min-width: 0;\n}\n\n.export-control {\n  flex: 0 0 auto;\n  position: relative;\n}\n\n.export-toggle {\n  gap: 6px;\n}\n\n.export-chevron {\n  font-size: 12px;\n  line-height: 1;\n}\n\n.export-menu {\n  background: #fff;\n  border: 1px solid #c9cdd4;\n  border-radius: 6px;\n  bottom: calc(100% + 7px);\n  box-shadow: 0 8px 22px rgba(32, 33, 36, 0.2);\n  display: grid;\n  min-width: 224px;\n  padding: 5px;\n  position: absolute;\n  right: 0;\n  z-index: 2;\n}\n\n.export-menu button {\n  background: transparent;\n  border: 0;\n  border-radius: 4px;\n  color: #30343a;\n  cursor: pointer;\n  font-size: 12px;\n  line-height: 18px;\n  min-height: 34px;\n  padding: 7px 9px;\n  text-align: left;\n  white-space: nowrap;\n}\n\n.export-menu button:hover:not(:disabled),\n.export-menu button:focus-visible {\n  background: #f1f3f4;\n}\n\n.export-menu button:disabled {\n  color: #8a9099;\n  cursor: not-allowed;\n}\n\n.command {\n  align-items: center;\n  background: #fff;\n  border: 1px solid #c9cdd4;\n  border-radius: 6px;\n  color: #34383f;\n  cursor: pointer;\n  display: inline-flex;\n  height: 34px;\n  justify-content: center;\n  min-width: 72px;\n  padding: 0 12px;\n  white-space: nowrap;\n}\n\n.command:hover:not(:disabled) {\n  background: #f5f6f8;\n}\n\n.command.primary {\n  background: #1769e0;\n  border-color: #0e5ac9;\n  color: #fff;\n  min-width: 128px;\n}\n\n.command.primary:hover:not(:disabled) {\n  background: #0f5fcf;\n}\n\n.command.primary:disabled {\n  background: #d9dde5;\n  border-color: #c9cdd4;\n  color: #737982;\n}\n\n.command.danger {\n  border-color: #d5a09c;\n  color: #a52a23;\n}\n\n@media (max-width: 560px) {\n  .engine-toolbar {\n    align-items: flex-start;\n    flex-direction: column;\n    gap: 5px;\n  }\n\n  .engine-field,\n  .engine-select {\n    width: 100%;\n  }\n\n  .engine-field {\n    display: grid;\n    grid-template-columns: auto minmax(0, 1fr);\n  }\n\n  .settings-grid {\n    grid-template-columns: minmax(0, 1fr);\n  }\n\n  .settings-field.full-width {\n    grid-column: 1;\n  }\n\n  .settings-actions {\n    flex-wrap: wrap;\n  }\n\n  .file-row {\n    align-items: start;\n    grid-template-columns: 22px minmax(0, 1fr);\n  }\n\n  .file-select {\n    grid-column: 1;\n    grid-row: 1;\n    margin-top: 2px;\n  }\n\n  .file-info,\n  .file-state,\n  .file-actions,\n  .file-message,\n  .probe {\n    grid-column: 2;\n  }\n\n  .file-info {\n    grid-row: 1;\n  }\n\n  .file-state {\n    grid-row: 2;\n    justify-self: start;\n    text-align: left;\n  }\n\n  .file-actions {\n    grid-row: 3;\n    width: 100%;\n  }\n}\n\n@media (max-width: 480px) {\n  .launcher {\n    bottom: 14px;\n    min-width: 146px;\n    right: 14px;\n  }\n\n  .panel {\n    bottom: 66px;\n    max-height: calc(100vh - 90px);\n    right: 12px;\n    width: min(640px, calc(100vw - 24px));\n  }\n\n  .panel-body,\n  .panel-footer,\n  .panel-header {\n    padding-left: 12px;\n    padding-right: 12px;\n  }\n\n  .panel-footer {\n    align-items: flex-end;\n  }\n\n  .footer-actions {\n    flex-wrap: wrap;\n  }\n\n  .export-menu {\n    max-width: calc(100vw - 48px);\n  }\n\n  .command.primary {\n    min-width: 122px;\n  }\n}\n';

  // src/content/bridge-client.js
  var REQUEST_EVENT = "quark-direct:request";
  var RESPONSE_EVENT = "quark-direct:response";
  function createRequestId() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
  function createBridgeError(value) {
    const error = new Error(String(value?.message || "页面请求失败"));
    error.name = "BridgeError";
    error.code = String(value?.code || "BRIDGE_ERROR");
    error.retryable = value?.retryable !== false;
    return error;
  }
  function createBridgeClient({ target, timeoutMs = 3e4 }) {
    const pending = /* @__PURE__ */ new Map();
    const listener = (event) => {
      let detail = {};
      try {
        detail = JSON.parse(event?.detail || "{}");
      } catch {
        return;
      }
      const entry = pending.get(detail.requestId);
      if (!entry) return;
      clearTimeout(entry.timeoutId);
      pending.delete(detail.requestId);
      if (detail.ok) entry.resolve(detail.result);
      else entry.reject(createBridgeError(detail.error));
    };
    target.addEventListener(RESPONSE_EVENT, listener);
    function call(operation, payload = {}) {
      const requestId = createRequestId();
      return new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
          pending.delete(requestId);
          reject(createBridgeError({ code: "BRIDGE_TIMEOUT", message: "夸克页面请求超时" }));
        }, timeoutMs);
        pending.set(requestId, { reject, resolve, timeoutId });
        target.dispatchEvent(
          new CustomEvent(REQUEST_EVENT, {
            detail: JSON.stringify({ requestId, operation, payload })
          })
        );
      });
    }
    function dispose() {
      target.removeEventListener(RESPONSE_EVENT, listener);
      for (const entry of pending.values()) {
        clearTimeout(entry.timeoutId);
        entry.reject(createBridgeError({ code: "BRIDGE_DISPOSED", message: "页面连接已关闭" }));
      }
      pending.clear();
    }
    return { call, dispose };
  }

  // src/content/baidu-directory-sync.js
  function createBaiduDirectorySync({
    target = window,
    readKey,
    onChange = () => {
    },
    createObserver = (callback) => new MutationObserver(callback),
    schedule = (callback) => setTimeout(callback, 120)
  } = {}) {
    let currentKey = "";
    let stopped = false;
    let scheduled = false;
    let reading = false;
    let observer = null;
    async function checkForChange() {
      if (stopped || reading) return;
      reading = true;
      try {
        const nextKey = String(await readKey?.() || "");
        if (!nextKey || nextKey === currentKey) return;
        currentKey = nextKey;
        onChange(nextKey);
      } finally {
        reading = false;
      }
    }
    function queueCheck() {
      if (stopped || scheduled) return;
      scheduled = true;
      schedule(() => {
        scheduled = false;
        void checkForChange();
      });
    }
    return {
      async start() {
        if (observer || stopped) return;
        currentKey = String(await readKey?.() || "");
        observer = createObserver(queueCheck);
        observer?.observe?.(target.documentElement || target, { childList: true, subtree: true });
      },
      stop() {
        stopped = true;
        observer?.disconnect?.();
        observer = null;
      }
    };
  }

  // src/content/floating-panel.js
  var VIEWPORT_GAP = 8;
  function clamp(value, minimum, maximum) {
    return Math.min(Math.max(value, minimum), maximum);
  }
  function positionBounds(panel, viewport) {
    const rect = panel.getBoundingClientRect();
    const availableWidth = Math.max(0, Number(viewport.width || 0) - rect.width);
    const availableHeight = Math.max(0, Number(viewport.height || 0) - rect.height);
    const minimumLeft = Math.min(VIEWPORT_GAP, availableWidth);
    const minimumTop = Math.min(VIEWPORT_GAP, availableHeight);
    return {
      maxLeft: Math.max(minimumLeft, availableWidth - VIEWPORT_GAP),
      maxTop: Math.max(minimumTop, availableHeight - VIEWPORT_GAP),
      minimumLeft,
      minimumTop
    };
  }
  function isInteractiveHeaderTarget(target) {
    return Boolean(target?.closest?.("button, input, select, textarea, a, label"));
  }
  function createFloatingPanelController({
    header,
    launcher,
    onClose = () => {
    },
    onOpen = () => {
    },
    onVisibilityChange = () => {
    },
    page = window,
    panel,
    viewport = () => ({ height: page.innerHeight, width: page.innerWidth })
  } = {}) {
    let drag = null;
    let position = null;
    function applyPosition(left, top) {
      panel.style.bottom = "auto";
      panel.style.left = `${Math.round(left)}px`;
      panel.style.right = "auto";
      panel.style.top = `${Math.round(top)}px`;
      position = { left: Math.round(left), top: Math.round(top) };
    }
    function clampPosition(left, top) {
      const bounds = positionBounds(panel, viewport());
      return {
        left: clamp(left, bounds.minimumLeft, bounds.maxLeft),
        top: clamp(top, bounds.minimumTop, bounds.maxTop)
      };
    }
    function open() {
      if (!panel.hidden) return false;
      panel.hidden = false;
      onVisibilityChange(true);
      onOpen();
      return true;
    }
    function close() {
      if (panel.hidden) return false;
      drag = null;
      panel.hidden = true;
      onVisibilityChange(false);
      onClose();
      return true;
    }
    function toggle() {
      return panel.hidden ? open() : close();
    }
    function onPointerDown(event) {
      if (event.button !== 0 || isInteractiveHeaderTarget(event.target)) return;
      const rect = panel.getBoundingClientRect();
      drag = {
        offsetX: event.clientX - rect.left,
        offsetY: event.clientY - rect.top,
        pointerId: event.pointerId
      };
      event.preventDefault?.();
      try {
        header.setPointerCapture?.(event.pointerId);
      } catch {
      }
    }
    function onPointerMove(event) {
      if (!drag || event.pointerId !== drag.pointerId) return;
      const next = clampPosition(event.clientX - drag.offsetX, event.clientY - drag.offsetY);
      applyPosition(next.left, next.top);
    }
    function finishDrag(event) {
      if (!drag || event?.pointerId !== void 0 && event.pointerId !== drag.pointerId) return;
      try {
        header.releasePointerCapture?.(drag.pointerId);
      } catch {
      }
      drag = null;
    }
    function onResize() {
      if (!position || panel.hidden) return;
      const next = clampPosition(position.left, position.top);
      applyPosition(next.left, next.top);
    }
    launcher.addEventListener("click", toggle);
    header.addEventListener("pointerdown", onPointerDown);
    page.addEventListener("pointermove", onPointerMove);
    page.addEventListener("pointerup", finishDrag);
    page.addEventListener("pointercancel", finishDrag);
    page.addEventListener("resize", onResize);
    onVisibilityChange(!panel.hidden);
    return {
      close,
      get position() {
        return position ? { ...position } : null;
      },
      open,
      toggle
    };
  }

  // src/core/types.js
  var idCounter = 0;
  function nextId(prefix) {
    idCounter += 1;
    return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
  }
  function createCloudItem({
    id,
    providerId,
    name,
    type = "file",
    // "file" | "folder"
    size = 0,
    parentId = "0",
    path = "",
    rawId = "",
    metadata = null
  }) {
    if (!providerId) throw new Error("CloudItem.providerId is required");
    if (!name) throw new Error("CloudItem.name is required");
    const resolvedId = id || rawId || nextId("item");
    const resolvedPath = path || name;
    return {
      id: String(resolvedId),
      providerId: String(providerId),
      name: String(name),
      type: type === "folder" ? "folder" : "file",
      size: Number(size || 0),
      parentId: String(parentId),
      path: String(resolvedPath),
      rawId: String(rawId),
      metadata
    };
  }
  function createSignedUrl({
    url,
    expiresAt = 0,
    // timestamp ms, 0 = unknown
    headers = null,
    source = "web"
    // "web" | "pc" | provider-specific
  }) {
    if (!url) throw new Error("SignedUrl.url is required");
    return {
      url: String(url),
      expiresAt: Number(expiresAt || 0),
      headers: headers ? { ...headers } : null,
      source: String(source)
    };
  }
  function createDownloadTask({
    taskId,
    item,
    engine = "browser-native",
    engineProfile = null,
    savePath = ""
  }) {
    if (!item) throw new Error("DownloadTask.item is required");
    return {
      taskId: taskId || nextId("task"),
      item,
      signedUrl: null,
      engine: String(engine),
      engineProfile: engineProfile ? String(engineProfile) : null,
      savePath: String(savePath || item.path || item.name || ""),
      status: "queued",
      bytesDownloaded: 0,
      speed: 0,
      error: null,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
  }
  function setTaskStatus(task, status, extra = {}) {
    return {
      ...task,
      status,
      ...extra,
      updatedAt: Date.now()
    };
  }
  function setTaskError(task, error) {
    return {
      ...task,
      status: "failed",
      error: {
        code: String(error?.code || "DOWNLOAD_FAILED"),
        message: String(error?.message || "下载失败"),
        category: String(error?.category || "network"),
        retryable: error?.retryable !== false
      },
      updatedAt: Date.now()
    };
  }
  function createDownloadError(code, message, {
    category = "network",
    retryable = true,
    cause = null
  } = {}) {
    const error = new Error(String(message || code));
    error.name = "DownloadError";
    error.code = String(code);
    error.category = String(category);
    error.retryable = Boolean(retryable);
    if (cause) error.cause = cause;
    return error;
  }

  // src/core/provider.js
  function createProviderRegistry() {
    const providers = [];
    function register(providerFactory) {
      providers.push(providerFactory);
    }
    function match(url, context = {}) {
      for (const factory of providers) {
        if (factory.matches?.(url)) {
          return factory.create({ url, ...context });
        }
      }
      return null;
    }
    function list() {
      return providers.map((p) => ({ id: p.id, name: p.displayName || p.name, domains: p.domains || [] }));
    }
    return { register, match, list };
  }
  async function batchSign(items, signOne, { concurrency = 2, signal } = {}) {
    const results = /* @__PURE__ */ new Map();
    const queue = [...items];
    let index = 0;
    async function worker() {
      while (index < queue.length) {
        if (signal?.aborted) break;
        const i = index;
        index += 1;
        const item = queue[i];
        try {
          const signed = await signOne(item, { signal });
          results.set(item.id, signed);
        } catch (error) {
          results.set(item.id, {
            error: createDownloadError(
              error?.code || "SIGN_FAILED",
              error?.message || "签链失败",
              {
                category: error?.category || "network",
                retryable: error?.retryable !== false,
                cause: error
              }
            )
          });
        }
      }
    }
    const workerCount = Math.min(
      Math.max(1, Number(concurrency) || 1),
      Math.max(1, queue.length)
    );
    await Promise.all(Array.from({ length: workerCount }, () => worker()));
    return results;
  }

  // src/core/baidu-client.js
  var BAIDU_BASE_URL = "https://pan.baidu.com";
  var BAIDU_COMMON_PARAMS = {
    app_id: "250528",
    channel: "chunlei",
    clienttype: "0",
    web: "1"
  };
  var BaiduApiError = class extends Error {
    constructor(message, {
      code = "BAIDU_REQUEST_FAILED",
      category = "network",
      retryable = true,
      status = 0,
      apiCode = 0,
      cause
    } = {}) {
      super(message, { cause });
      this.name = "BaiduApiError";
      this.code = code;
      this.category = category;
      this.retryable = retryable;
      this.status = Number(status || 0);
      this.apiCode = Number(apiCode || 0);
    }
  };
  function createUrl(path, params = {}) {
    const url = new URL(path, BAIDU_BASE_URL);
    for (const [key, value] of Object.entries({ ...BAIDU_COMMON_PARAMS, ...params })) {
      if (value !== void 0 && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }
  function createPersonalUrl(path, params = {}) {
    const url = new URL(path, BAIDU_BASE_URL);
    for (const [key, value] of Object.entries(params)) {
      if (value !== void 0 && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }
  function throwIfAborted(signal) {
    if (!signal?.aborted) return;
    const error = new Error("operation cancelled");
    error.name = "AbortError";
    throw error;
  }
  function toPageData(source) {
    const value = typeof source === "function" ? source() : source;
    return value && typeof value === "object" ? value : {};
  }
  function pageValue(data, ...keys) {
    for (const key of keys) {
      const value = data[key];
      if (value !== void 0 && value !== null && value !== "") return String(value);
    }
    return "";
  }
  function encodeBaiduLogId(value) {
    const text = String(value || "");
    if (!text || typeof btoa !== "function") return "";
    try {
      return btoa(text);
    } catch {
      return "";
    }
  }
  function sessionDiagnostic(context) {
    const fields = [
      ["shareId", context.shareId],
      ["shareUk", context.shareUk],
      ["bdstoken", context.bdstoken],
      ["jsToken", context.jsToken],
      ["sekey", context.sekey],
      ["logid", context.logid]
    ];
    return fields.map(([name, value]) => `${name}=${value ? "已读取" : "缺失"}`).join("，");
  }
  function addSigningDiagnostic(error, phase, context) {
    if (error instanceof BaiduApiError && (error.apiCode !== 0 || error.status !== 0)) {
      const details = [`签链阶段：${phase}`];
      if (error.apiCode !== 0) details.push(`errno：${error.apiCode}`);
      if (error.status) details.push(`HTTP ${error.status}`);
      details.push(`会话：${sessionDiagnostic(context)}`);
      error.message = `${error.message}（${details.join("；")}）`;
    }
    return error;
  }
  function responseMessage(body, fallback) {
    return String(body?.errmsg || body?.message || body?.error_msg || fallback);
  }
  function isPersonalStorageLimit(body) {
    const message = responseMessage(body, "").toLowerCase();
    return /save.+(netdisk|baidu)|transfer.+netdisk|personal.+disk|转存|保存到.*网盘/.test(message);
  }
  function toBaiduError(body, { status = 0, fallback = "Baidu request failed" } = {}) {
    if (isPersonalStorageLimit(body)) {
      return new BaiduApiError("百度服务端未为该分享文件签发直链；切换下载方式或重复重试无效，请使用百度官方允许的下载方式", {
        code: "BAIDU_FILE_SIZE_LIMIT",
        category: "limit",
        retryable: false,
        status,
        apiCode: body?.errno
      });
    }
    const errno = Number(body?.errno ?? body?.error_code ?? 0);
    if (errno === 105 || errno === -130 || errno === -131) {
      return new BaiduApiError("百度限制该文件的直链下载大小或容量，未创建下载任务；切换下载方式或重复重试无效，请使用百度官方允许的下载方式", {
        code: "BAIDU_FILE_SIZE_LIMIT",
        category: "limit",
        retryable: false,
        status,
        apiCode: errno
      });
    }
    if (errno === -9 || errno === -12 || errno === 2) {
      return new BaiduApiError("百度分享提取码错误或已失效", {
        code: "BAIDU_PASSCODE_INVALID",
        category: "auth",
        retryable: false,
        status,
        apiCode: errno
      });
    }
    if (status === 401 || status === 403 || errno === -6 || errno === -7) {
      return new BaiduApiError("百度登录态或分享会话已失效，请刷新页面后重试", {
        code: "BAIDU_SESSION_EXPIRED",
        category: "auth",
        retryable: true,
        status,
        apiCode: errno
      });
    }
    return new BaiduApiError(responseMessage(body, fallback), {
      status,
      apiCode: errno
    });
  }
  function toShareDownloadError(error) {
    if (error instanceof BaiduApiError && error.apiCode === -20 && error.code !== "BAIDU_FILE_SIZE_LIMIT") {
      return new BaiduApiError(
        "百度提示该分享文件不存在或已失效，请刷新分享页后重试；仍失败时可保存到个人网盘后用「从个人网盘解析」下载",
        {
          code: "BAIDU_SHARE_FILE_UNAVAILABLE",
          category: "limit",
          retryable: true,
          apiCode: error.apiCode,
          status: error.status,
          cause: error
        }
      );
    }
    return error;
  }
  function toPersonalApiError(error, phase) {
    if (error instanceof BaiduApiError) {
      if (error.apiCode === 2 || error.apiCode === -16 || error.apiCode === -17) {
        return new BaiduApiError(
          `个人网盘中未找到对应文件或目录，可能已被移动或删除；请确认文件仍在个人网盘后重试（个人盘阶段：${phase}）`,
          {
            code: "BAIDU_PERSONAL_FILE_NOT_FOUND",
            retryable: true,
            status: error.status,
            apiCode: error.apiCode,
            cause: error
          }
        );
      }
      if (error.apiCode === 9019 || error.apiCode === 112 || error.apiCode === 31030 || error.apiCode === -6 || error.apiCode === -7 || error.code === "BAIDU_SESSION_EXPIRED") {
        return new BaiduApiError(
          `百度个人网盘登录态或访问令牌已失效，请刷新页面并确认已登录后重试（个人盘阶段：${phase}）`,
          {
            code: "BAIDU_PERSONAL_SESSION_REQUIRED",
            category: "auth",
            retryable: true,
            status: error.status,
            apiCode: error.apiCode,
            cause: error
          }
        );
      }
      if (error.apiCode !== 0 || error.status !== 0) {
        const details = [`个人盘阶段：${phase}`];
        if (error.apiCode !== 0) details.push(`errno：${error.apiCode}`);
        if (error.status) details.push(`HTTP ${error.status}`);
        error.message = `${error.message}（${details.join("；")}）`;
      }
    }
    return error;
  }
  var REQUEST_TIMEOUT_MS = 2e4;
  async function requestJson(fetchImpl, url, init = {}) {
    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => timeoutController.abort(), REQUEST_TIMEOUT_MS);
    const externalSignal = init.signal;
    if (externalSignal?.aborted) {
      clearTimeout(timeoutId);
      const cancelled = new Error("operation cancelled");
      cancelled.name = "AbortError";
      throw cancelled;
    }
    const onExternalAbort = () => timeoutController.abort();
    externalSignal?.addEventListener("abort", onExternalAbort, { once: true });
    let response;
    try {
      response = await fetchImpl(url, { ...init, signal: timeoutController.signal });
    } catch (cause) {
      if (externalSignal?.aborted) throw cause;
      if (cause?.name === "AbortError") {
        throw new BaiduApiError("百度请求超时，请检查网络后重试", {
          code: "BAIDU_REQUEST_TIMEOUT",
          retryable: true
        });
      }
      throw new BaiduApiError("百度请求失败", { cause });
    } finally {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    }
    let body = {};
    try {
      body = await response.json();
    } catch (cause) {
      throw new BaiduApiError("百度返回了无效数据", { status: response.status, cause });
    }
    if (!response.ok || Number(body?.errno || 0) !== 0) {
      throw toBaiduError(body, { status: response.status });
    }
    return body;
  }
  function relativePath(raw, parentPath) {
    const source = String(raw?.path || raw?.server_filename || raw?.name || "").replace(/^\/+/, "");
    if (raw?.path) return source;
    return [parentPath, source].filter(Boolean).join("/");
  }
  function normalizeItem(raw, parentPath) {
    const isDirectory = Number(raw?.isdir || raw?.is_dir || 0) === 1;
    const path = relativePath(raw, parentPath);
    return {
      fid: String(raw?.fs_id || raw?.fid || raw?.id || path),
      name: String(raw?.server_filename || raw?.name || path.split("/").at(-1) || "unnamed"),
      isDirectory,
      size: Number(raw?.size || 0),
      parentFid: String(parentPath || "/"),
      relativePath: path
    };
  }
  function parseBaiduShareCode(shareUrl) {
    let url;
    try {
      url = new URL(shareUrl);
    } catch {
      throw new BaiduApiError("无效的百度分享链接", { code: "BAIDU_SHARE_URL_INVALID", category: "user", retryable: false });
    }
    const directMatch = url.pathname.match(/^\/s\/1([^/?#]+)/);
    const redirectedShareCode = url.pathname === "/share/init" ? url.searchParams.get("surl") : "";
    const shareCode = directMatch?.[1] || redirectedShareCode;
    if (url.protocol !== "https:" || !/(^|\.)pan\.baidu\.com$/.test(url.hostname) || !shareCode) {
      throw new BaiduApiError("不是百度分享链接", { code: "BAIDU_SHARE_URL_INVALID", category: "user", retryable: false });
    }
    return shareCode;
  }
  function createBaiduClient({ fetchImpl = fetch, pageData, passcode: providedPasscode, selectedItems, shareUrl } = {}) {
    const shareCode = parseBaiduShareCode(shareUrl);
    const passcode = String(providedPasscode || new URL(shareUrl).searchParams.get("pwd") || "");
    let verified = false;
    let template = null;
    function pageSelection(options = {}) {
      const selection = typeof selectedItems === "function" ? selectedItems(options) : selectedItems;
      return Array.isArray(selection) ? selection : [];
    }
    function shareContext() {
      const data = toPageData(pageData);
      const shareId = pageValue(data, "shareId", "shareid", "primaryid");
      const shareUk = pageValue(data, "shareUk", "share_uk", "uk");
      const bdstoken = pageValue(data, "bdstoken", "bdstoken");
      const jsToken = pageValue(data, "jsToken", "jstoken", "js_token");
      if (!shareId || !shareUk || !bdstoken) {
        throw new BaiduApiError("未读取到百度分享页登录会话，请登录并刷新页面后重试", {
          code: "BAIDU_SESSION_REQUIRED",
          category: "auth",
          retryable: true
        });
      }
      const logid = pageValue(data, "logid", "logId") || encodeBaiduLogId(
        pageValue(data, "baiduId", "baiduid")
      );
      return {
        bdstoken,
        jsToken,
        shareId,
        shareUk,
        logid,
        sekey: pageValue(data, "sekey", "currentSekey")
      };
    }
    function personalContext({ accessToken = "" } = {}) {
      const data = toPageData(pageData);
      const token = String(accessToken || pageValue(data, "accessToken", "access_token") || "");
      if (!token) {
        throw new BaiduApiError("尚未授权百度网盘访问令牌，请先完成一次授权后重试", {
          code: "BAIDU_PERSONAL_TOKEN_REQUIRED",
          category: "auth",
          retryable: true
        });
      }
      return { accessToken: token };
    }
    async function ensureVerified(signal) {
      throwIfAborted(signal);
      if (verified || !passcode) return;
      const body = new URLSearchParams({ pwd: passcode }).toString();
      await requestJson(fetchImpl, createUrl("/share/verify", { surl: shareCode }), {
        method: "POST",
        body,
        credentials: "include",
        headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
        signal
      });
      verified = true;
    }
    async function ensureTemplate(signal, { force = false } = {}) {
      if (template && !force) return template;
      const context = shareContext();
      let body;
      try {
        body = await requestJson(fetchImpl, createUrl("/share/tplconfig", {
          fields: "sign,timestamp",
          view_mode: 1,
          surl: `1${shareCode}$bdstoken=${context.bdstoken}`,
          logid: context.logid
        }), { credentials: "include", signal });
      } catch (error) {
        throw addSigningDiagnostic(error, "模板配置", context);
      }
      const data = body?.data || body;
      if (!data?.sign || !data?.timestamp) {
        throw new BaiduApiError("百度未返回下载签名", { code: "BAIDU_SIGN_CONTEXT_MISSING", retryable: true });
      }
      template = { sign: String(data.sign), timestamp: String(data.timestamp) };
      return template;
    }
    async function fetchPage({ dir, page, pageSize, signal }) {
      const context = shareContext();
      const body = await requestJson(fetchImpl, createUrl("/share/list", {
        dir,
        page,
        num: pageSize,
        order: "time",
        desc: 1,
        showempty: 0,
        shareid: context.shareId,
        uk: context.shareUk,
        surl: shareCode,
        shorturl: shareCode
      }), { credentials: "include", signal });
      return {
        items: Array.isArray(body?.list) ? body.list : [],
        hasMore: Number(body?.has_more || 0) === 1
      };
    }
    async function scanShare({ pageSize = 100, maxDepth = 10, maxFiles = 500, signal, useVisibleItems = false } = {}) {
      const selection = pageSelection({ useVisibleItems });
      if (selection.length > 0) {
        const items = selection.map((item) => normalizeItem(item, ""));
        return {
          files: items.filter((item) => !item.isDirectory),
          directories: items.filter((item) => item.isDirectory),
          failures: [],
          warnings: []
        };
      }
      await ensureVerified(signal);
      const files = [];
      const directories = [];
      const failures = [];
      const warnings = [];
      const seen = /* @__PURE__ */ new Set();
      const queue = [{ dir: "/", path: "", depth: 0 }];
      while (queue.length > 0) {
        throwIfAborted(signal);
        const current = queue.shift();
        let page = 1;
        try {
          while (true) {
            const response = await fetchPage({ dir: current.dir, page, pageSize, signal });
            for (const raw of response.items) {
              const item = normalizeItem(raw, current.path);
              if (seen.has(item.fid)) continue;
              seen.add(item.fid);
              if (item.isDirectory) {
                directories.push(item);
                if (current.depth < maxDepth) {
                  queue.push({ dir: String(raw?.path || `/${item.relativePath}`), path: item.relativePath, depth: current.depth + 1 });
                } else if (!warnings.includes("depth-limit")) {
                  warnings.push("depth-limit");
                }
                continue;
              }
              if (files.length >= maxFiles) {
                if (!warnings.includes("file-limit")) warnings.push("file-limit");
                return { files, directories, failures, warnings };
              }
              files.push(item);
            }
            if (!response.hasMore || response.items.length === 0) break;
            page += 1;
          }
        } catch (error) {
          if (error?.name === "AbortError") throw error;
          failures.push({ fid: current.dir, path: current.path || "根目录", message: String(error?.message || error) });
          const failure = failures.at(-1);
          if (failure) {
            failure.code = String(error?.code || "BAIDU_REQUEST_FAILED");
            failure.apiCode = Number(error?.apiCode || 0);
            failure.status = Number(error?.status || 0);
          }
        }
      }
      return { files, directories, failures, warnings };
    }
    async function resolveFile(file, { signal } = {}) {
      if (pageSelection().length === 0) await ensureVerified(signal);
      const context = shareContext();
      let freshRetried = false;
      while (true) {
        const signing = await ensureTemplate(signal, { force: freshRetried });
        const body = new URLSearchParams({
          encrypt: "0",
          product: "share",
          uk: context.shareUk,
          primaryid: context.shareId,
          fid_list: JSON.stringify([String(file?.fid || file?.rawId || file?.id)])
        });
        if (context.sekey) body.set("extra", JSON.stringify({ sekey: context.sekey }));
        let result;
        try {
          result = await requestJson(fetchImpl, createUrl("/api/sharedownload", {
            sign: signing.sign,
            timestamp: signing.timestamp,
            bdstoken: context.bdstoken,
            logid: context.logid,
            jsToken: context.jsToken
          }), {
            method: "POST",
            body: body.toString(),
            credentials: "include",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
              "User-Agent": "netdisk;",
              Origin: "https://pan.baidu.com",
              Referer: "https://pan.baidu.com/"
            },
            signal
          });
        } catch (error) {
          const remapped = toShareDownloadError(error);
          if (!freshRetried && remapped.code === "BAIDU_SHARE_FILE_UNAVAILABLE") {
            freshRetried = true;
            template = null;
            continue;
          }
          throw addSigningDiagnostic(remapped, "下载链接", context);
        }
        if (typeof result?.list === "string") {
          throw new BaiduApiError("百度服务端未为该分享文件签发直链；切换下载方式或重复重试无效，请使用百度官方允许的下载方式", {
            code: "BAIDU_FILE_SIZE_LIMIT",
            category: "limit",
            retryable: false
          });
        }
        const downloadUrl = result?.dlink || result?.list?.[0]?.dlink;
        if (!downloadUrl) {
          throw new BaiduApiError("百度未返回下载链接", { code: "BAIDU_SIGN_EMPTY", retryable: true });
        }
        return { ...file, downloadUrl: String(downloadUrl) };
      }
    }
    async function searchPersonalFiles({
      name,
      size,
      accessToken,
      limit = 100,
      maxPages = 5,
      maxDepth = 8,
      signal
    } = {}) {
      const context = personalContext({ accessToken });
      const fileName = String(name || "").trim();
      if (!fileName) {
        throw new BaiduApiError("缺少文件名，无法在个人网盘中查找", {
          code: "BAIDU_PERSONAL_QUERY_MISSING",
          category: "user",
          retryable: false
        });
      }
      const wantSize = Number(size || 0);
      const matches = [];
      const pageLimit = Math.min(Math.max(1, Number(limit) || 100), 1e3);
      const pagesPerDir = Math.min(Math.max(1, Number(maxPages) || 1), 10);
      const depthLimit = Math.max(1, Number(maxDepth) || 8);
      const queue = [{ dir: "/", depth: 0 }];
      const visited = /* @__PURE__ */ new Set(["/"]);
      let requests = 0;
      while (queue.length > 0 && requests < 100) {
        const { dir, depth } = queue.shift();
        if (depth > depthLimit) continue;
        let cursor = 0;
        for (let page = 0; page < pagesPerDir; page += 1) {
          throwIfAborted(signal);
          requests += 1;
          let body;
          try {
            body = await requestJson(fetchImpl, createPersonalUrl("/rest/2.0/xpan/file", {
              method: "list",
              dir,
              start: cursor,
              limit: pageLimit,
              showempty: 1,
              access_token: context.accessToken
            }), {
              credentials: "include",
              headers: {
                "User-Agent": "pan.baidu.com",
                Referer: "https://pan.baidu.com/"
              },
              signal
            });
          } catch (error) {
            throw toPersonalApiError(error, "文件列表");
          }
          const items = Array.isArray(body?.list) ? body.list : [];
          for (const raw of items) {
            if (Number(raw?.isdir || raw?.is_dir || 0) === 1) {
              const subPath = String(raw?.path || "");
              if (subPath && !visited.has(subPath) && depth < depthLimit) {
                visited.add(subPath);
                queue.push({ dir: subPath, depth: depth + 1 });
              }
              continue;
            }
            const itemName = String(raw?.server_filename || raw?.name || "");
            if (itemName !== fileName) continue;
            const itemSize = Number(raw?.size || 0);
            const entry = {
              fsid: String(raw?.fs_id || raw?.fid || ""),
              name: itemName,
              size: itemSize,
              path: String(raw?.path || `${dir === "/" ? "" : dir}/${itemName}`),
              matchedBy: wantSize > 0 && itemSize === wantSize ? "name-size" : "name"
            };
            if (!entry.fsid) continue;
            if (wantSize > 0 && itemSize === wantSize) {
              return { found: true, ...entry, matches: [...matches, entry] };
            }
            matches.push(entry);
          }
          const hasMore = Number(body?.has_more || 0) === 1 || items.length >= pageLimit;
          if (!hasMore || items.length === 0) break;
          cursor += items.length;
        }
      }
      if (matches.length > 0) {
        return { found: true, ...matches[0], matches };
      }
      return {
        found: false,
        fsid: "",
        name: fileName,
        size: wantSize,
        path: "",
        matchedBy: "",
        matches: []
      };
    }
    async function resolvePersonalFile({ fsid, accessToken, signal } = {}) {
      const context = personalContext({ accessToken });
      const fsId = String(fsid || "").trim();
      if (!fsId) {
        throw new BaiduApiError("缺少个人网盘文件标识", {
          code: "BAIDU_PERSONAL_QUERY_MISSING",
          category: "user",
          retryable: false
        });
      }
      const numericFsId = /^\d+$/.test(fsId) ? Number(fsId) : fsId;
      const requestFsId = Number.isSafeInteger(numericFsId) ? numericFsId : fsId;
      let body;
      try {
        body = await requestJson(fetchImpl, createPersonalUrl("/rest/2.0/xpan/multimedia", {
          method: "filemetas",
          dlink: 1,
          fsids: JSON.stringify([requestFsId]),
          access_token: context.accessToken
        }), {
          credentials: "include",
          headers: {
            "User-Agent": "pan.baidu.com",
            Referer: "https://pan.baidu.com/"
          },
          signal
        });
      } catch (error) {
        throw toPersonalApiError(error, "签链");
      }
      const entry = Array.isArray(body?.list) ? body.list.find((item) => String(item?.fs_id || "") === fsId) : null;
      const downloadUrl = entry?.dlink || body?.dlink;
      if (!downloadUrl) {
        throw new BaiduApiError("百度个人网盘未返回下载链接", {
          code: "BAIDU_PERSONAL_SIGN_EMPTY",
          retryable: true
        });
      }
      return {
        fsid: fsId,
        downloadUrl: String(downloadUrl),
        name: String(entry?.server_filename || ""),
        size: Number(entry?.size || 0),
        path: String(entry?.path || "")
      };
    }
    async function transferShareFiles({ fsIds = [], signal } = {}) {
      const context = shareContext();
      const ids = (Array.isArray(fsIds) ? fsIds : []).filter((id) => id !== void 0 && id !== null && id !== "").map(String);
      if (ids.length === 0) {
        throw new BaiduApiError("缺少要转存的文件标识", {
          code: "BAIDU_TRANSFER_EMPTY",
          category: "user",
          retryable: false
        });
      }
      const body = new URLSearchParams();
      body.set("shareid", context.shareId);
      body.set("from", context.shareUk);
      body.set("bdstoken", context.bdstoken);
      body.set("fs_id", JSON.stringify(ids.map(Number)));
      body.set("item_num", String(ids.length));
      if (context.sekey) body.set("randsk", context.sekey);
      let result;
      try {
        result = await requestJson(fetchImpl, createUrl("/share/transfer", { logid: context.logid }), {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
          body: body.toString(),
          credentials: "include",
          signal
        });
      } catch (error) {
        throw addSigningDiagnostic(error, "转存", context);
      }
      return { errno: Number(result?.errno || 0), transferred: ids.length };
    }
    async function renameFile({ path, newname, signal } = {}) {
      const context = shareContext();
      const filePath = String(path || "");
      const newName = String(newname || "");
      if (!filePath || !newName) {
        throw new BaiduApiError("缺少重命名参数", {
          code: "BAIDU_RENAME_PARAMS_MISSING",
          category: "user",
          retryable: false
        });
      }
      const body = new URLSearchParams();
      body.set("async", "0");
      body.set("filelist", JSON.stringify([{ path: filePath, newname: newName }]));
      body.set("bdstoken", context.bdstoken);
      let result;
      try {
        result = await requestJson(fetchImpl, createUrl("/api/filemanager", { opera: "rename", logid: context.logid }), {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
          body: body.toString(),
          credentials: "include",
          signal
        });
      } catch (error) {
        throw addSigningDiagnostic(error, "重命名", context);
      }
      return { errno: Number(result?.errno || 0) };
    }
    return {
      ensureVerified,
      fetchPage,
      resolveFile,
      scanShare,
      shareCode,
      searchPersonalFiles,
      resolvePersonalFile,
      transferShareFiles,
      renameFile
    };
  }

  // src/providers/baidu-provider.js
  var PROVIDER_ID = "baidu";
  var PROVIDER_NAME = "百度网盘";
  var DOMAINS = ["pan.baidu.com"];
  function toCloudItem(raw) {
    return createCloudItem({
      providerId: PROVIDER_ID,
      id: raw.fid,
      rawId: raw.fid,
      name: raw.name,
      type: raw.isDirectory ? "folder" : "file",
      size: raw.size,
      parentId: raw.parentFid || "/",
      path: raw.relativePath || raw.name,
      metadata: null
    });
  }
  function toDownloadError(error) {
    return createDownloadError(error?.code || "BAIDU_REQUEST_FAILED", error?.message || "百度请求失败", {
      category: error?.category || "network",
      retryable: error?.retryable !== false,
      cause: error
    });
  }
  var TXT_ACCELERATE_MAX_SIZE = 300 * 1024 * 1024;
  function createBaiduProvider({ fetchImpl, pageData, shareUrl, url, client: injectedClient } = {}) {
    const client = injectedClient || createBaiduClient({ fetchImpl, pageData, shareUrl: shareUrl || url });
    let cancelled = false;
    let txtAccelerate = false;
    let accessToken = "";
    function canTxtAccelerate(item) {
      if (item?.type === "folder" || item?.isDirectory) return false;
      const size = Number(item?.size || 0);
      return size > 0 && size <= TXT_ACCELERATE_MAX_SIZE;
    }
    async function prepareTxt(item, { signal } = {}) {
      const token = accessToken;
      if (!token) {
        throw toDownloadError({
          code: "BAIDU_PERSONAL_TOKEN_REQUIRED",
          message: "txt 改名加速需要先授权百度网盘访问令牌",
          category: "auth",
          retryable: true
        });
      }
      const fileId = item?.rawId || item?.id;
      const name = String(item?.name || "");
      if (!fileId || !name) {
        throw toDownloadError({
          code: "BAIDU_TXT_PARAMS_MISSING",
          message: "缺少文件信息，无法执行 txt 改名加速",
          category: "user",
          retryable: false
        });
      }
      await client.transferShareFiles({ fsIds: [fileId], signal });
      const search = await client.searchPersonalFiles({
        name,
        size: item.size,
        accessToken: token,
        signal
      });
      if (!search?.found || !search?.fsid || !search?.path) {
        throw toDownloadError({
          code: "BAIDU_TXT_SAVED_NOT_FOUND",
          message: "转存后未在个人网盘找到该文件，请重试",
          category: "network",
          retryable: true
        });
      }
      await client.renameFile({ path: search.path, newname: `${name}.txt`, signal });
      const resolved = await client.resolvePersonalFile({
        fsid: search.fsid,
        accessToken: token,
        signal
      });
      if (!resolved?.downloadUrl) {
        throw toDownloadError({
          code: "BAIDU_TXT_SIGN_EMPTY",
          message: "未获取到改名文件的下载直链",
          category: "network",
          retryable: true
        });
      }
      return {
        downloadUrl: resolved.downloadUrl,
        restore: { path: search.path, newname: name }
      };
    }
    async function restoreTxt(payload = {}) {
      if (!payload?.path || !payload?.newname) return { restored: false };
      await client.renameFile({ path: payload.path, newname: payload.newname });
      return { restored: true };
    }
    async function finalizeTask(task = {}) {
      const restore = task?.signedUrl?.restore;
      if (!restore) return;
      try {
        await restoreTxt(restore);
      } catch {
      }
    }
    async function scan(options = {}) {
      if (cancelled) throw toDownloadError({ code: "CANCELLED", message: "操作已取消", category: "user", retryable: false });
      try {
        const result = await client.scanShare(options);
        return {
          files: (result.files || []).map(toCloudItem),
          directories: (result.directories || []).map(toCloudItem),
          failures: result.failures || [],
          warnings: result.warnings || []
        };
      } catch (error) {
        if (error?.name === "AbortError") {
          throw toDownloadError({ code: "CANCELLED", message: "操作已取消", category: "user", retryable: false });
        }
        throw toDownloadError(error);
      }
    }
    async function signOne(item, { signal } = {}) {
      if (cancelled || signal?.aborted) {
        throw toDownloadError({ code: "CANCELLED", message: "操作已取消", category: "user", retryable: false });
      }
      if (txtAccelerate && canTxtAccelerate(item) && typeof client.transferShareFiles === "function") {
        try {
          const prepared = await prepareTxt(item, { signal });
          return {
            url: prepared.downloadUrl,
            expiresAt: 0,
            headers: { Referer: "https://pan.baidu.com/" },
            source: "txt-accelerated",
            restore: prepared.restore
          };
        } catch (error) {
          if (error?.name === "AbortError") {
            throw toDownloadError({ code: "CANCELLED", message: "操作已取消", category: "user", retryable: false });
          }
          throw toDownloadError(error);
        }
      }
      const personal = item?.metadata?.personalDisk;
      if (personal?.downloadUrl) {
        return createSignedUrl({
          url: String(personal.downloadUrl),
          headers: {
            Referer: "https://pan.baidu.com/",
            "User-Agent": "pan.baidu.com"
          },
          source: "personal-disk"
        });
      }
      try {
        const resolved = await client.resolveFile({
          fid: item.rawId || item.id,
          name: item.name,
          size: item.size
        }, { signal });
        return createSignedUrl({
          url: resolved.downloadUrl,
          headers: { Referer: "https://pan.baidu.com/" },
          source: "web"
        });
      } catch (error) {
        if (error?.name === "AbortError") {
          throw toDownloadError({ code: "CANCELLED", message: "操作已取消", category: "user", retryable: false });
        }
        throw toDownloadError(error);
      }
    }
    async function searchPersonalFiles(file) {
      return client.searchPersonalFiles({
        name: file?.name,
        size: file?.size,
        accessToken: file?.accessToken
      });
    }
    async function resolvePersonalFile(payload) {
      return client.resolvePersonalFile({
        fsid: payload?.fsid,
        accessToken: payload?.accessToken
      });
    }
    async function resolvePersonalDisk(file) {
      const search = await client.searchPersonalFiles({
        name: file?.name,
        size: file?.size,
        accessToken: file?.accessToken
      });
      if (!search?.found || !search?.fsid) {
        return {
          found: false,
          name: file?.name,
          size: file?.size,
          message: "个人网盘中未找到同名文件，请先在个人网盘保存该分享文件后重试"
        };
      }
      const resolved = await client.resolvePersonalFile({
        fsid: search.fsid,
        accessToken: file?.accessToken
      });
      let downloadUrl = String(resolved?.downloadUrl || "");
      if (downloadUrl && file?.accessToken) {
        try {
          const url2 = new URL(downloadUrl);
          url2.searchParams.set("access_token", String(file.accessToken));
          downloadUrl = url2.toString();
        } catch {
        }
      }
      return { found: true, fsid: search.fsid, ...resolved, downloadUrl };
    }
    return {
      id: PROVIDER_ID,
      name: PROVIDER_NAME,
      matches: createBaiduProvider.matches,
      scan,
      signUrl: (items, options = {}) => batchSign(items, signOne, {
        concurrency: options.concurrency ?? 2,
        signal: options.signal
      }),
      searchPersonalFiles,
      resolvePersonalFile,
      resolvePersonalDisk,
      finalizeTask,
      cancel() {
        cancelled = true;
      },
      _baidu: {
        setTxtAccelerate(value) {
          txtAccelerate = Boolean(value);
        },
        setAccessToken(token) {
          accessToken = String(token || "");
        },
        prepareTxt,
        restoreTxt,
        get enabled() {
          return txtAccelerate;
        }
      }
    };
  }
  createBaiduProvider.id = PROVIDER_ID;
  Object.defineProperty(createBaiduProvider, "displayName", { value: PROVIDER_NAME, writable: false });
  createBaiduProvider.domains = DOMAINS;
  createBaiduProvider.matches = function(url) {
    try {
      const value = new URL(url);
      const isDirectShare = /^\/s\/1[^/]+/.test(value.pathname);
      const isRedirectedShare = value.pathname === "/share/init" && Boolean(value.searchParams.get("surl"));
      return value.protocol === "https:" && value.hostname === "pan.baidu.com" && (isDirectShare || isRedirectedShare);
    } catch {
      return false;
    }
  };
  createBaiduProvider.create = function(options) {
    return createBaiduProvider(options);
  };
  var baidu_provider_default = createBaiduProvider;

  // src/core/quark-contract.js
  var API_BASE = "https://drive.quark.cn/1/clouddrive";
  var PC_API_BASE = "https://drive-pc.quark.cn/1/clouddrive";
  var UC_PC_API_BASE = "https://pc-api.uc.cn/1/clouddrive";
  var PC_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) QuarkCloudDrive/3.31.0 Chrome/114.0.5735.289 Electron/25.9.8 Safari/537.36";
  var UC_PC_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) uc-cloud-drive/2.5.20 Chrome/100.0.4896.160 Electron/18.3.5.4-b478491100 Safari/537.36 Channel/pckk_other_ch";
  function requireText(value, label) {
    const text = String(value ?? "").trim();
    if (!text) {
      throw new Error(`${label}不能为空`);
    }
    return text;
  }
  function parseShareId(input) {
    let url;
    try {
      url = new URL(input);
    } catch {
      throw new Error("请输入有效的夸克分享链接");
    }
    if (url.protocol !== "https:" || url.hostname !== "pan.quark.cn") {
      throw new Error("请输入有效的夸克分享链接");
    }
    const match = url.pathname.match(/^\/s\/([a-zA-Z0-9]+)/);
    if (!match) {
      throw new Error("请输入有效的夸克分享链接");
    }
    return match[1];
  }
  function buildTokenRequest(pwdId, passcode = "") {
    return {
      url: `${API_BASE}/share/sharepage/token?pr=ucpro&fr=pc`,
      init: {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json;charset=UTF-8" },
        body: JSON.stringify({
          pwd_id: requireText(pwdId, "分享 ID"),
          passcode: String(passcode ?? ""),
          support_visit_limit_private_share: true
        })
      }
    };
  }
  function buildDetailRequest({
    pwdId,
    stoken,
    parentFid = "0",
    page = 1,
    pageSize = 100
  }) {
    const url = new URL(`${API_BASE}/share/sharepage/detail`);
    const params = {
      pr: "ucpro",
      fr: "pc",
      pwd_id: requireText(pwdId, "分享 ID"),
      stoken: requireText(stoken, "分享令牌"),
      pdir_fid: requireText(parentFid, "目录 ID"),
      force: "0",
      _page: String(page),
      _size: String(pageSize),
      _fetch_banner: "0",
      _fetch_share: "1",
      _fetch_total: "1",
      _sort: "file_type:asc,file_name:asc"
    };
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
    return {
      url: url.toString(),
      init: { method: "GET", credentials: "include" }
    };
  }
  function buildDownloadRequest({ pwdId, stoken, file }) {
    return {
      url: `${API_BASE}/file/download?pr=ucpro&fr=pc`,
      init: {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json;charset=UTF-8" },
        body: JSON.stringify({
          fids: [requireText(file?.fid, "文件 ID")],
          pwd_id: requireText(pwdId, "分享 ID"),
          stoken: requireText(stoken, "分享令牌"),
          fids_token: [requireText(file?.shareFidToken, "文件令牌")]
        })
      }
    };
  }
  function buildPcDownloadRequest({ pwdId, stoken, file }) {
    return {
      url: `${PC_API_BASE}/file/download?entry=ft&fr=pc&pr=ucpro`,
      init: {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json;charset=UTF-8",
          "User-Agent": PC_USER_AGENT
        },
        body: JSON.stringify({
          fids: [requireText(file?.fid, "文件 ID")],
          fids_token: [requireText(file?.shareFidToken, "文件令牌")],
          pwd_id: requireText(pwdId, "分享 ID"),
          stoken: requireText(stoken, "分享令牌")
        })
      }
    };
  }
  function buildUcPcDownloadRequest({ pwdId, stoken, file }) {
    return {
      url: `${UC_PC_API_BASE}/file/download?entry=ft&fr=pc&pr=UCBrowser`,
      init: {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json;charset=UTF-8",
          "User-Agent": UC_PC_USER_AGENT
        },
        body: JSON.stringify({
          fids: [requireText(file?.fid, "文件 ID")],
          fids_token: [requireText(file?.shareFidToken, "文件令牌")],
          pwd_id: requireText(pwdId, "分享 ID"),
          stoken: requireText(stoken, "分享令牌")
        })
      }
    };
  }
  function normalizeShareItem(raw, parentPath = "") {
    const fid = requireText(raw?.fid, "文件 ID");
    const name = requireText(raw?.file_name, "文件名");
    const shareFidToken = requireText(raw?.share_fid_token, "文件令牌");
    const isDirectory = raw?.file_type === 0 || raw?.dir === true || raw?.is_dir === true;
    const pathPrefix = String(parentPath ?? "").split("/").filter(Boolean).join("/");
    return {
      fid,
      name,
      isDirectory,
      size: Number(raw?.size || 0),
      parentFid: String(raw?.pdir_fid || "0"),
      shareFidToken,
      relativePath: pathPrefix ? `${pathPrefix}/${name}` : name
    };
  }
  function normalizeDownloadUrl(value) {
    const text = requireText(value, "下载地址");
    const url = new URL(text.startsWith("//") ? `https:${text}` : text);
    const isQuarkHost = url.hostname === "quark.cn" || url.hostname.endsWith(".quark.cn");
    if (url.protocol !== "https:" || !isQuarkHost) {
      throw new Error(`下载地址不属于夸克（${url.hostname}）`);
    }
    return url.toString();
  }
  function validateResolvedFile(expected, raw) {
    if (String(raw?.fid || "") !== String(expected?.fid || "")) {
      throw new Error("解析结果的文件标识不一致");
    }
    if (String(raw?.file_name || "") !== String(expected?.name || "")) {
      throw new Error("解析结果的文件名不一致");
    }
    if (Number(raw?.size || 0) !== Number(expected?.size || 0)) {
      throw new Error("解析结果的文件大小不一致");
    }
    return {
      ...expected,
      md5: String(raw?.md5 || ""),
      downloadUrl: normalizeDownloadUrl(raw?.download_url)
    };
  }

  // src/core/errors.js
  var QuarkApiError = class extends Error {
    constructor(message, { apiCode = 0, status = 0, cause } = {}) {
      super(message, { cause });
      this.name = "QuarkApiError";
      this.apiCode = Number(apiCode || 0);
      this.status = Number(status || 0);
    }
  };
  function toUserError(error) {
    if (Number(error?.apiCode) === 23018) {
      return {
        code: "QUARK_FILE_SIZE_LIMIT",
        message: "夸克限制当前文件大小，未创建下载任务",
        retryable: false
      };
    }
    if (error?.name === "AbortError") {
      return { code: "CANCELLED", message: "操作已取消", retryable: false };
    }
    if (error?.status === 401 || error?.status === 403) {
      return {
        code: "QUARK_SESSION_EXPIRED",
        message: "登录状态或分享令牌已失效，请刷新页面后重试",
        retryable: true
      };
    }
    return {
      code: "QUARK_REQUEST_FAILED",
      message: String(error?.message || "夸克请求失败"),
      retryable: true
    };
  }

  // src/core/share-tree.js
  function throwIfAborted2(signal) {
    if (!signal?.aborted) return;
    const error = new Error("操作已取消");
    error.name = "AbortError";
    throw error;
  }
  async function scanShareTree({
    fetchPage,
    rootFid = "0",
    rootPath = "",
    pageSize = 100,
    maxDepth = 10,
    maxFiles = 500,
    signal
  }) {
    if (typeof fetchPage !== "function") {
      throw new TypeError("fetchPage 必须是函数");
    }
    const files = [];
    const directories = [];
    const failures = [];
    const warnings = [];
    const seenFids = /* @__PURE__ */ new Set();
    const queue = [{ fid: String(rootFid), path: String(rootPath), depth: 0 }];
    while (queue.length > 0) {
      throwIfAborted2(signal);
      const current = queue.shift();
      let page = 1;
      try {
        while (true) {
          throwIfAborted2(signal);
          const response = await fetchPage({
            parentFid: current.fid,
            page,
            pageSize,
            signal
          });
          throwIfAborted2(signal);
          const rawItems = Array.isArray(response?.items) ? response.items : [];
          for (const rawItem of rawItems) {
            throwIfAborted2(signal);
            const item = normalizeShareItem(rawItem, current.path);
            if (seenFids.has(item.fid)) continue;
            seenFids.add(item.fid);
            if (item.isDirectory) {
              directories.push(item);
              if (current.depth < maxDepth) {
                queue.push({
                  fid: item.fid,
                  path: item.relativePath,
                  depth: current.depth + 1
                });
              } else if (!warnings.includes("depth-limit")) {
                warnings.push("depth-limit");
              }
              continue;
            }
            if (files.length >= maxFiles) {
              if (!warnings.includes("file-limit")) warnings.push("file-limit");
              return { files, directories, failures, warnings };
            }
            files.push(item);
          }
          const total = Number(response?.total ?? rawItems.length);
          if (page * pageSize >= total || rawItems.length === 0) break;
          page += 1;
        }
      } catch (error) {
        if (error?.name === "AbortError") throw error;
        failures.push({
          fid: current.fid,
          path: current.path || "根目录",
          message: String(error?.message || error)
        });
      }
    }
    return { files, directories, failures, warnings };
  }

  // src/core/quark-client.js
  var REQUEST_TIMEOUT_MS2 = 2e4;
  function createTimeoutError() {
    const error = new QuarkApiError("夸克请求超时，请检查网络后重试");
    error.code = "QUARK_REQUEST_TIMEOUT";
    return error;
  }
  async function requestJson2(fetchImpl, request) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS2);
    let response;
    try {
      response = await fetchImpl(request.url, {
        ...request.init || {},
        signal: controller.signal
      });
    } catch (cause) {
      if (cause?.name === "AbortError") throw createTimeoutError();
      throw new QuarkApiError("网络请求失败", { cause });
    } finally {
      clearTimeout(timeoutId);
    }
    let body = {};
    try {
      body = await response.json();
    } catch (cause) {
      throw new QuarkApiError("夸克返回了无效数据", {
        status: response.status,
        cause
      });
    }
    if (!response.ok || Number(body?.code || 0) !== 0) {
      throw new QuarkApiError(body?.message || `夸克请求失败 (${response.status})`, {
        apiCode: body?.code,
        status: response.status
      });
    }
    return body;
  }
  function isPasscodeRequiredError(error) {
    const message = String(error?.message || "");
    return message.includes("提取码") || message.includes("访问密码") || message.includes("提取码错误");
  }
  function createQuarkClient({ fetchImpl = fetch, shareUrl }) {
    const pwdId = parseShareId(shareUrl);
    let stoken = "";
    async function ensureToken(passcode = "") {
      if (stoken) return stoken;
      let response;
      try {
        response = await requestJson2(fetchImpl, buildTokenRequest(pwdId, passcode));
      } catch (error) {
        if (isPasscodeRequiredError(error)) {
          const passcodeError = new QuarkApiError("该分享需要提取码，请输入提取码后重试", {
            apiCode: error.apiCode,
            status: error.status,
            cause: error
          });
          passcodeError.code = "QUARK_PASSCODE_REQUIRED";
          passcodeError.category = "auth";
          passcodeError.retryable = false;
          throw passcodeError;
        }
        throw error;
      }
      stoken = String(response?.data?.stoken || "");
      if (!stoken) {
        throw new QuarkApiError("夸克未返回分享令牌");
      }
      return stoken;
    }
    async function fetchPage({ parentFid, page, pageSize }) {
      const token = await ensureToken();
      const response = await requestJson2(
        fetchImpl,
        buildDetailRequest({ pwdId, stoken: token, parentFid, page, pageSize })
      );
      return {
        items: Array.isArray(response?.data?.list) ? response.data.list : [],
        total: Number(response?.metadata?._total || 0)
      };
    }
    async function scanShare(options = {}) {
      await ensureToken(options.passcode || "");
      return scanShareTree({
        fetchPage,
        pageSize: options.pageSize,
        maxDepth: options.maxDepth,
        maxFiles: options.maxFiles,
        signal: options.signal
      });
    }
    async function resolveRequest(file, request) {
      const response = await requestJson2(fetchImpl, request);
      const raw = Array.isArray(response?.data) ? response.data[0] : null;
      if (!raw) {
        throw new QuarkApiError("夸克未返回文件下载地址");
      }
      return validateResolvedFile(file, raw);
    }
    async function resolveFile(file) {
      const token = await ensureToken();
      const endpoints = [
        { key: "web", build: () => buildDownloadRequest({ pwdId, stoken: token, file }) },
        { key: "pc", build: () => buildPcDownloadRequest({ pwdId, stoken: token, file }) },
        { key: "ucpc", build: () => buildUcPcDownloadRequest({ pwdId, stoken: token, file }) }
      ];
      let firstError = null;
      for (const ep of endpoints) {
        try {
          const resolved = await resolveRequest(file, ep.build());
          return { ...resolved, source: ep.key };
        } catch (error) {
          if (!firstError) firstError = error;
          const retryable = Number(error?.apiCode) === 23018 || error?.code === "QUARK_REQUEST_TIMEOUT";
          if (!retryable) throw error;
        }
      }
      throw firstError;
    }
    async function probePcLink(file) {
      const token = await ensureToken();
      const resolved = await resolveRequest(
        file,
        buildPcDownloadRequest({ pwdId, stoken: token, file })
      );
      return {
        available: true,
        fid: resolved.fid,
        host: new URL(resolved.downloadUrl).hostname
      };
    }
    async function probeEndpoint(file, endpointKey) {
      const token = await ensureToken();
      const builders = {
        web: () => buildDownloadRequest({ pwdId, stoken: token, file }),
        pc: () => buildPcDownloadRequest({ pwdId, stoken: token, file }),
        ucpc: () => buildUcPcDownloadRequest({ pwdId, stoken: token, file })
      };
      const builder = builders[endpointKey];
      if (!builder) throw new Error(`Unknown endpoint: ${endpointKey}`);
      const resolved = await resolveRequest(file, builder());
      return {
        available: true,
        endpoint: endpointKey,
        fid: resolved.fid,
        host: new URL(resolved.downloadUrl).hostname,
        downloadUrl: resolved.downloadUrl,
        source: endpointKey
      };
    }
    async function resolveAllEndpoints(file) {
      const token = await ensureToken();
      const endpoints = [
        { key: "web", build: () => buildDownloadRequest({ pwdId, stoken: token, file }) },
        { key: "pc", build: () => buildPcDownloadRequest({ pwdId, stoken: token, file }) },
        { key: "ucpc", build: () => buildUcPcDownloadRequest({ pwdId, stoken: token, file }) }
      ];
      const results = await Promise.all(
        endpoints.map(async (ep) => {
          try {
            const resolved = await resolveRequest(file, ep.build());
            return { ...resolved, source: ep.key, ok: true };
          } catch (error) {
            return { source: ep.key, ok: false, error };
          }
        })
      );
      return results.filter((r) => r.ok);
    }
    async function saveShareFiles({ fileIds = [], toPdirFid = "0", signal } = {}) {
      const token = await ensureToken();
      const ids = (Array.isArray(fileIds) ? fileIds : []).filter((id) => id !== void 0 && id !== null && id !== "").map(String);
      if (ids.length === 0) {
        throw new QuarkApiError("缺少要转存的文件标识");
      }
      const response = await requestJson2(fetchImpl, {
        url: `${API_BASE}/share/sharepage/save?pr=ucpro&fr=pc`,
        init: {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json;charset=UTF-8" },
          body: JSON.stringify({
            fid_list: ids,
            fid_token_list: [],
            to_pdir_fid: String(toPdirFid || "0"),
            pwd_id: pwdId,
            stoken: token,
            pdir_fid: "0",
            pdir_save_all: false,
            exclude_fids: [],
            scene: "link"
          }),
          signal
        }
      });
      return { taskId: String(response?.data?.task_id || "") };
    }
    async function listPersonalFiles({ pdirFid = "0", pageSize = 100, signal } = {}) {
      const url = new URL(`${API_BASE}/file/list`);
      const params = {
        pr: "ucpro",
        fr: "pc",
        pdir_fid: String(pdirFid || "0"),
        _size: String(pageSize),
        _fetch_share: "0",
        _fetch_total: "1"
      };
      Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
      const response = await requestJson2(fetchImpl, { url: url.toString(), init: { method: "GET", credentials: "include", signal } });
      return {
        items: Array.isArray(response?.data?.list) ? response.data.list : [],
        total: Number(response?.metadata?._total || 0)
      };
    }
    async function resolvePersonalDownload({ fid, signal } = {}) {
      const fileId = String(fid || "").trim();
      if (!fileId) {
        throw new QuarkApiError("缺少个人网盘文件标识");
      }
      const response = await requestJson2(fetchImpl, {
        url: `${PC_API_BASE}/file/download?entry=ft&fr=pc&pr=ucpro&sys=win32&ve=2.5.56`,
        init: {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json;charset=UTF-8",
            "User-Agent": PC_USER_AGENT
          },
          body: JSON.stringify({ fids: [fileId] }),
          signal
        }
      });
      const raw = Array.isArray(response?.data) ? response.data[0] : null;
      if (!raw) {
        throw new QuarkApiError("夸克未返回个人网盘下载地址");
      }
      return {
        fid: String(raw.fid || fileId),
        name: String(raw.file_name || ""),
        size: Number(raw.size || 0),
        downloadUrl: normalizeDownloadUrl(raw.download_url)
      };
    }
    return { ensureToken, fetchPage, probePcLink, probeEndpoint, resolveAllEndpoints, pwdId, resolveFile, scanShare, saveShareFiles, listPersonalFiles, resolvePersonalDownload };
  }

  // src/providers/quark-provider.js
  var PROVIDER_ID2 = "quark";
  var PROVIDER_NAME2 = "夸克网盘";
  var DOMAINS2 = ["pan.quark.cn", "drive.quark.cn", "drive-pc.quark.cn", "pc-api.uc.cn"];
  var ENDPOINT_USER_AGENTS = {
    pc: PC_USER_AGENT,
    ucpc: UC_PC_USER_AGENT
  };
  var SPEED_PROBE_SIZE = 512 * 1024;
  var SPEED_PROBE_TIMEOUT_MS = 5e3;
  var ENDPOINT_CACHE_TTL_MS = 5 * 60 * 1e3;
  function createEndpointCache() {
    let entry = null;
    return {
      get() {
        if (!entry) return null;
        if (Date.now() - entry.at >= ENDPOINT_CACHE_TTL_MS) {
          entry = null;
          return null;
        }
        return entry;
      },
      set(source) {
        entry = { source: String(source || "web"), at: Date.now() };
      },
      clear() {
        entry = null;
      }
    };
  }
  async function probeEndpointSpeed(signedUrl, { fetchImpl, signal }) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), SPEED_PROBE_TIMEOUT_MS);
    const onOuterAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener("abort", onOuterAbort, { once: true });
    }
    const startTs = Date.now();
    try {
      const headers = {
        ...signedUrl.headers || {},
        Range: `bytes=0-${SPEED_PROBE_SIZE - 1}`
      };
      const response = await fetchImpl(signedUrl.url, {
        method: "GET",
        headers,
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const buffer = await response.arrayBuffer();
      const durationMs = Math.max(1, Date.now() - startTs);
      return {
        source: signedUrl.source || "unknown",
        bps: buffer.byteLength * 1e3 / durationMs,
        bytes: buffer.byteLength,
        durationMs,
        ok: true
      };
    } catch {
      return {
        source: signedUrl.source || "unknown",
        bps: 0,
        bytes: 0,
        durationMs: Math.max(1, Date.now() - startTs),
        ok: false
      };
    } finally {
      clearTimeout(timeoutId);
      if (signal) signal.removeEventListener("abort", onOuterAbort);
    }
  }
  function quarkItemToCloudItem(raw) {
    return createCloudItem({
      providerId: PROVIDER_ID2,
      id: raw.fid,
      rawId: raw.fid,
      name: raw.name,
      type: raw.isDirectory ? "folder" : "file",
      size: raw.size,
      parentId: raw.parentFid || "0",
      path: raw.relativePath || raw.name,
      metadata: {
        shareFidToken: raw.shareFidToken
      }
    });
  }
  function quarkErrorToDownloadError(error) {
    const user = error?.code ? {
      code: String(error.code),
      message: String(error.message || error.code),
      retryable: error.retryable !== false
    } : toUserError(error);
    let category = error?.category || "network";
    if (!error?.category && user.code === "QUARK_FILE_SIZE_LIMIT") category = "limit";
    else if (!error?.category && user.code === "QUARK_SESSION_EXPIRED") category = "auth";
    else if (!error?.category && user.code === "QUARK_PASSCODE_REQUIRED") category = "auth";
    else if (!error?.category && user.code === "CANCELLED") category = "user";
    return createDownloadError(user.code, user.message, {
      category,
      retryable: user.retryable,
      cause: error
    });
  }
  function createQuarkProvider({ fetchImpl, shareUrl, client: injectedClient } = {}) {
    const client = injectedClient || createQuarkClient({ fetchImpl, shareUrl });
    let cancelled = false;
    let saveThenDownload = false;
    const endpointCache = createEndpointCache();
    async function saveThenDownloadFlow(item, { signal } = {}) {
      const fileId = item?.rawId || item?.id;
      const name = String(item?.name || "");
      if (!fileId || !name) {
        throw createDownloadError("QUARK_SAVE_PARAMS_MISSING", "缺少文件信息，无法执行转存后下载", {
          category: "user",
          retryable: false
        });
      }
      await client.saveShareFiles({ fileIds: [fileId], signal });
      const list = await client.listPersonalFiles({ pdirFid: "0", signal });
      const saved = (list.items || []).find(
        (entry) => !Number(entry?.dir || 0) && String(entry?.file_name || "") === name
      );
      if (!saved) {
        throw createDownloadError("QUARK_SAVE_NOT_FOUND", "转存后未在个人网盘根目录找到该文件，请重试", {
          category: "network",
          retryable: true
        });
      }
      const resolved = await client.resolvePersonalDownload({ fid: saved.fid, signal });
      return createSignedUrl({ url: resolved.downloadUrl, source: "saved" });
    }
    function matches(url) {
      try {
        const u = new URL(url);
        return u.protocol === "https:" && (u.hostname === "pan.quark.cn" || u.hostname.endsWith(".quark.cn")) && /^\/s\//.test(u.pathname);
      } catch {
        return false;
      }
    }
    async function scan(options = {}) {
      if (cancelled) {
        throw createDownloadError("CANCELLED", "操作已取消", {
          category: "user",
          retryable: false
        });
      }
      try {
        const result = await client.scanShare({
          pageSize: options.pageSize,
          maxDepth: options.maxDepth,
          maxFiles: options.maxFiles,
          signal: options.signal,
          passcode: String(options.passcode || "")
        });
        const files = (result.files || []).map(quarkItemToCloudItem);
        return {
          files,
          directories: (result.directories || []).map(quarkItemToCloudItem),
          failures: result.failures || [],
          warnings: result.warnings || []
        };
      } catch (error) {
        if (error?.name === "AbortError" || error?.code === "CANCELLED") {
          throw createDownloadError("CANCELLED", "操作已取消", {
            category: "user",
            retryable: false
          });
        }
        throw quarkErrorToDownloadError(error);
      }
    }
    async function signOne(item, { signal, speedProbe = true } = {}) {
      if (cancelled || signal?.aborted) {
        throw createDownloadError("CANCELLED", "操作已取消", {
          category: "user",
          retryable: false
        });
      }
      if (saveThenDownload && typeof client.saveShareFiles === "function") {
        try {
          return await saveThenDownloadFlow(item, { signal });
        } catch (error) {
          if (error?.name === "AbortError") {
            throw createDownloadError("CANCELLED", "操作已取消", {
              category: "user",
              retryable: false
            });
          }
          throw quarkErrorToDownloadError(error);
        }
      }
      const quarkFile = {
        fid: item.rawId || item.id,
        name: item.name,
        size: item.size,
        shareFidToken: item.metadata?.shareFidToken || ""
      };
      try {
        const canProbe = speedProbe && typeof client.resolveAllEndpoints === "function" && item.size > SPEED_PROBE_SIZE * 2;
        if (!canProbe) {
          const resolved = await client.resolveFile(quarkFile);
          return signedFromResolved(resolved);
        }
        const cached = endpointCache.get();
        if (cached && typeof client.probeEndpoint === "function") {
          try {
            const resolved = await client.probeEndpoint(quarkFile, cached.source);
            return signedFromResolved({
              ...resolved,
              source: resolved?.endpoint || cached.source
            });
          } catch {
            endpointCache.clear();
          }
        }
        const candidates = await client.resolveAllEndpoints(quarkFile);
        if (candidates.length === 0) {
          const resolved = await client.resolveFile(quarkFile);
          return signedFromResolved(resolved);
        }
        if (candidates.length === 1) {
          endpointCache.set(candidates[0].source);
          return signedFromResolved(candidates[0]);
        }
        const signedCandidates = candidates.map(signedFromResolved);
        let probeResults;
        if (typeof client.probeDownloadSpeed === "function") {
          probeResults = await Promise.all(
            signedCandidates.map(
              (s) => client.probeDownloadSpeed({
                url: s.url,
                headers: s.headers || null,
                bytes: SPEED_PROBE_SIZE
              }).then((r) => ({
                source: s.source,
                ok: Boolean(r?.ok),
                bps: Number(r?.bps || 0),
                bytes: Number(r?.bytes || 0),
                durationMs: Number(r?.durationMs || 0)
              })).catch(() => ({ source: s.source, ok: false, bps: 0, bytes: 0, durationMs: 0 }))
            )
          );
        } else {
          const fetchImpl2 = typeof fetch !== "undefined" ? fetch : null;
          if (!fetchImpl2) {
            endpointCache.set(signedCandidates[0].source);
            return signedCandidates[0];
          }
          probeResults = await Promise.all(
            signedCandidates.map(
              (s) => probeEndpointSpeed(s, { fetchImpl: fetchImpl2, signal })
            )
          );
        }
        const best = probeResults.filter((r) => r.ok && r.bps > 0).sort((a, b) => b.bps - a.bps)[0];
        if (!best) {
          endpointCache.set(signedCandidates[0].source);
          return signedCandidates[0];
        }
        const winner = signedCandidates.find((c) => c.source === best.source) || signedCandidates[0];
        endpointCache.set(winner.source);
        return winner;
      } catch (error) {
        if (error?.name === "AbortError") {
          throw createDownloadError("CANCELLED", "操作已取消", {
            category: "user",
            retryable: false
          });
        }
        throw quarkErrorToDownloadError(error);
      }
    }
    function signedFromResolved(resolved) {
      const source = String(resolved?.source || "web");
      const headers = {};
      const ua = ENDPOINT_USER_AGENTS[source];
      if (ua) headers["User-Agent"] = ua;
      return createSignedUrl({
        url: resolved.downloadUrl,
        expiresAt: 0,
        headers: Object.keys(headers).length > 0 ? headers : null,
        source
      });
    }
    async function signUrl(items, options = {}) {
      const speedProbe = options.speedProbe !== false;
      return batchSign(items, (item, opts) => signOne(item, { ...opts, speedProbe }), {
        concurrency: options.concurrency ?? 2,
        signal: options.signal
      });
    }
    function cancel() {
      cancelled = true;
    }
    function probePcLink(item) {
      const quarkFile = {
        fid: item.rawId || item.id,
        name: item.name,
        size: item.size,
        shareFidToken: item.metadata?.shareFidToken || ""
      };
      return client.probePcLink(quarkFile);
    }
    return {
      id: PROVIDER_ID2,
      name: PROVIDER_NAME2,
      matches,
      scan,
      signUrl,
      cancel,
      // Quark-specific extras — prefixed so generic code can ignore them.
      _quark: {
        probePcLink,
        pwdId: client.pwdId,
        setSaveThenDownload(value) {
          saveThenDownload = Boolean(value);
        },
        get saveEnabled() {
          return saveThenDownload;
        }
      }
    };
  }
  createQuarkProvider.id = PROVIDER_ID2;
  Object.defineProperty(createQuarkProvider, "displayName", { value: PROVIDER_NAME2, writable: false });
  createQuarkProvider.domains = DOMAINS2;
  createQuarkProvider.matches = function(url) {
    try {
      const u = new URL(url);
      return u.protocol === "https:" && (u.hostname === "pan.quark.cn" || u.hostname.endsWith(".quark.cn")) && /^\/s\//.test(u.pathname);
    } catch {
      return false;
    }
  };
  createQuarkProvider.create = function(opts) {
    return createQuarkProvider(opts);
  };
  var quark_provider_default = createQuarkProvider;

  // src/content/provider-runtime.js
  function createToken() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
  function createAbortError() {
    const error = new Error("操作已取消");
    error.name = "AbortError";
    error.code = "CANCELLED";
    return error;
  }
  function bridgeCall(bridge, operation, payload) {
    if (typeof bridge === "function") return bridge(operation, payload);
    if (typeof bridge?.call === "function") return bridge.call(operation, payload);
    throw new Error("Page bridge is required");
  }
  function withAbort(promise, signal, onAbort) {
    if (!signal) return Promise.resolve(promise);
    if (signal.aborted) {
      onAbort?.();
      return Promise.reject(createAbortError());
    }
    return new Promise((resolve, reject) => {
      const abort = () => {
        onAbort?.();
        reject(createAbortError());
      };
      signal.addEventListener("abort", abort, { once: true });
      Promise.resolve(promise).then(
        (value) => {
          signal.removeEventListener("abort", abort);
          resolve(value);
        },
        (error) => {
          signal.removeEventListener("abort", abort);
          reject(error);
        }
      );
    });
  }
  function toProviderItem(file, providerId) {
    return createCloudItem({
      providerId: file?.providerId || providerId,
      id: file?.id || file?.fid,
      rawId: file?.rawId || file?.fid,
      name: file?.name,
      type: file?.type || (file?.isDirectory ? "folder" : "file"),
      size: file?.size,
      parentId: file?.parentId || file?.parentFid || "0",
      path: file?.path || file?.relativePath || file?.name,
      metadata: file?.metadata || {
        shareFidToken: file?.shareFidToken || ""
      }
    });
  }
  function toWorkflowItem(item) {
    return {
      ...item,
      fid: item.rawId || item.id,
      relativePath: item.path || item.name,
      shareFidToken: item.metadata?.shareFidToken || "",
      isDirectory: item.type === "folder"
    };
  }
  function createBridgeProviderClient({
    bridge,
    createToken: makeToken = createToken
  } = {}) {
    return {
      pwdId: "",
      scanShare(options = {}) {
        const { signal, ...requestOptions } = options;
        const cancelToken = String(makeToken());
        const request = bridgeCall(bridge, "scanShare", {
          ...requestOptions,
          cancelToken
        });
        return withAbort(request, signal, () => {
          void Promise.resolve(
            bridgeCall(bridge, "cancelScan", { cancelToken })
          ).catch(() => {
          });
        });
      },
      resolveFile(file) {
        return bridgeCall(bridge, "resolveFile", file);
      },
      searchPersonalFiles(file) {
        return bridgeCall(bridge, "searchPersonalFiles", file);
      },
      resolvePersonalFile(payload) {
        return bridgeCall(bridge, "resolvePersonalFile", payload);
      },
      probePcLink(file) {
        return bridgeCall(bridge, "probePcLink", file);
      },
      resolveAllEndpoints(file) {
        return bridgeCall(bridge, "resolveAllEndpoints", file);
      },
      probeEndpoint(file, endpoint) {
        return bridgeCall(bridge, "probeEndpoint", { file, endpoint });
      },
      probeDownloadSpeed(payload) {
        return bridgeCall(bridge, "probeDownloadSpeed", payload);
      },
      transferShareFiles(payload) {
        return bridgeCall(bridge, "transferShareFiles", payload);
      },
      renameFile(payload) {
        return bridgeCall(bridge, "renameFile", payload);
      },
      saveShareFiles(payload) {
        return bridgeCall(bridge, "saveShareFiles", payload);
      },
      listPersonalFiles(payload) {
        return bridgeCall(bridge, "listPersonalFiles", payload);
      },
      resolvePersonalDownload(payload) {
        return bridgeCall(bridge, "resolvePersonalDownload", payload);
      }
    };
  }
  function createProviderWorkflowRuntime({ provider } = {}) {
    if (!provider?.id) throw new Error("Provider is required");
    const scanControllers = /* @__PURE__ */ new Map();
    async function scanShare(payload = {}) {
      const cancelToken = String(payload.cancelToken || createToken());
      if (scanControllers.has(cancelToken)) {
        throw createDownloadError("SCAN_TOKEN_CONFLICT", "扫描标识重复", {
          category: "user",
          retryable: false
        });
      }
      const controller = new AbortController();
      scanControllers.set(cancelToken, controller);
      const { cancelToken: _cancelToken, ...options } = payload;
      try {
        const result = await provider.scan({ ...options, signal: controller.signal });
        return {
          files: (result?.files || []).map(toWorkflowItem),
          directories: (result?.directories || []).map(toWorkflowItem),
          failures: result?.failures || [],
          warnings: result?.warnings || []
        };
      } finally {
        if (scanControllers.get(cancelToken) === controller) {
          scanControllers.delete(cancelToken);
        }
      }
    }
    function cancelScan(payload = {}) {
      const controller = scanControllers.get(String(payload.cancelToken || ""));
      controller?.abort();
      return { cancelled: Boolean(controller) };
    }
    async function resolveFile(file) {
      const item = toProviderItem(file, provider.id);
      const results = await provider.signUrl([item], { concurrency: 1 });
      const signed = results?.get(item.id);
      if (!signed) {
        throw createDownloadError("SIGN_EMPTY", "签链未返回结果", {
          category: "network",
          retryable: true
        });
      }
      if (signed.error) throw signed.error;
      return {
        ...toWorkflowItem(item),
        downloadUrl: signed.url,
        signedUrl: signed
      };
    }
    function probePcLink(file) {
      const probe = provider._quark?.probePcLink;
      if (typeof probe !== "function") {
        throw createDownloadError("PROBE_UNSUPPORTED", "当前网盘不支持登录态探测", {
          category: "user",
          retryable: false
        });
      }
      return probe(toProviderItem(file, provider.id));
    }
    function providerCapability(name) {
      const operation = provider[name];
      if (typeof operation !== "function") {
        throw createDownloadError("PERSONAL_DISK_UNSUPPORTED", "当前网盘不支持从个人网盘解析直链", {
          category: "user",
          retryable: false
        });
      }
      return (payload) => operation.call(provider, payload);
    }
    function searchPersonalFiles(payload) {
      return providerCapability("searchPersonalFiles")(payload);
    }
    function resolvePersonalFile(payload) {
      return providerCapability("resolvePersonalFile")(payload);
    }
    async function resolvePersonalDisk(file) {
      return providerCapability("resolvePersonalDisk")(file);
    }
    function call(operation, payload = {}) {
      switch (operation) {
        case "scanShare":
          return scanShare(payload);
        case "cancelScan":
          return Promise.resolve(cancelScan(payload));
        case "resolveFile":
          return resolveFile(payload);
        case "probePcLink":
          return Promise.resolve(probePcLink(payload));
        case "searchPersonalFiles":
          return Promise.resolve(searchPersonalFiles(payload));
        case "resolvePersonalFile":
          return Promise.resolve(resolvePersonalFile(payload));
        case "resolvePersonalDisk":
          return resolvePersonalDisk(payload);
        default:
          return Promise.reject(createDownloadError(
            "UNSUPPORTED_OPERATION",
            `不支持的 Provider 操作：${String(operation || "")}`,
            { category: "user", retryable: false }
          ));
      }
    }
    return { call, provider };
  }
  function createPageProviderRuntime({
    url,
    bridge,
    providerFactories = [quark_provider_default, baidu_provider_default]
  } = {}) {
    const registry = createProviderRegistry();
    for (const factory of providerFactories) registry.register(factory);
    const provider = registry.match(url, {
      shareUrl: url,
      client: createBridgeProviderClient({ bridge })
    });
    if (!provider) {
      throw createDownloadError("NO_PROVIDER", "当前页面没有可用的网盘 Provider", {
        category: "user",
        retryable: false
      });
    }
    const runtime = createProviderWorkflowRuntime({ provider });
    return { ...runtime, registry };
  }

  // src/engines/aria2-rpc.js
  function createRpcRequest(method, params, token, id) {
    const payload = {
      jsonrpc: "2.0",
      id: id ?? `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      method,
      params: []
    };
    if (token) {
      payload.params.push(`token:${token}`);
    }
    if (Array.isArray(params)) {
      payload.params.push(...params);
    }
    return payload;
  }
  function createAria2Client({
    url,
    // full RPC URL like "http://localhost:6800/jsonrpc"
    token = "",
    fetchImpl
    // injectable for testing
  } = {}) {
    if (!url) throw new Error("Aria2 RPC URL is required");
    const httpFetch = fetchImpl || (typeof fetch !== "undefined" ? fetch : null);
    async function call(method, params = []) {
      if (!httpFetch) throw new Error("No fetch implementation available");
      const body = JSON.stringify(createRpcRequest(method, params, token));
      let response;
      try {
        response = await httpFetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
          },
          body
        });
      } catch (cause) {
        const err = new Error(`无法连接到 Aria2 (${url})`);
        err.code = "ARIA2_CONNECTION_FAILED";
        err.category = "network";
        err.cause = cause;
        throw err;
      }
      let data;
      try {
        data = await response.json();
      } catch (cause) {
        const err = new Error("Aria2 返回了无效的 JSON");
        err.code = "ARIA2_INVALID_RESPONSE";
        err.category = "network";
        err.status = response.status;
        err.cause = cause;
        throw err;
      }
      if (data.error) {
        const err = new Error(data.error.message || `Aria2 RPC 错误: ${method}`);
        err.code = "ARIA2_RPC_ERROR";
        err.category = "network";
        err.rpcCode = data.error.code;
        throw err;
      }
      return data.result;
    }
    async function addUri(uris, options = {}) {
      const uriList = Array.isArray(uris) ? uris : [uris];
      const params = [uriList];
      if (Object.keys(options).length > 0) {
        params.push(options);
      }
      return call("aria2.addUri", params);
    }
    async function tellStatus(gid, keys = null) {
      const params = [gid];
      if (keys && Array.isArray(keys)) params.push(keys);
      return call("aria2.tellStatus", params);
    }
    async function remove(gid) {
      try {
        await call("aria2.remove", [gid]);
      } catch (err) {
        if (err?.rpcCode === 1) return;
        throw err;
      }
    }
    async function getVersion() {
      return call("aria2.getVersion", []);
    }
    async function pause(gid) {
      return call("aria2.pause", [gid]);
    }
    async function unpause(gid) {
      return call("aria2.unpause", [gid]);
    }
    return {
      addUri,
      tellStatus,
      remove,
      getVersion,
      pause,
      unpause,
      _call: call
    };
  }
  function buildAria2Url({ domain, port, path = "/jsonrpc" }) {
    const base = String(domain || "").replace(/\/+$/, "");
    const portStr = port ? `:${port}` : "";
    const pathStr = path ? path.startsWith("/") ? path : `/${path}` : "/jsonrpc";
    return `${base}${portStr}${pathStr}`;
  }
  function createAria2ClientFromProfile(profile, fetchImpl) {
    const url = buildAria2Url(profile);
    return createAria2Client({ url, token: profile.token || "", fetchImpl });
  }

  // src/core/engine.js
  var ENGINE_TYPES = {
    BUILTIN: "builtin",
    EXTERNAL_RPC: "external-rpc",
    EXTERNAL_CMD: "external-cmd",
    COPY: "copy"
  };

  // src/engines/aria2-engine.js
  var ENGINE_ID = "aria2";
  var ENGINE_NAME = "Aria2 / Motrix";
  var ENGINE_TYPE = ENGINE_TYPES.EXTERNAL_RPC;
  function createAria2Engine({
    profile,
    // aria2 profile with domain/port/path/token/dir
    fetchImpl,
    // injectable for testing
    pollIntervalMs
    // polling interval for status updates (default 2000ms)
  } = {}) {
    const POLL_INTERVAL_MS = Math.max(100, Number(pollIntervalMs) || 2e3);
    if (!profile) throw new Error("Aria2 engine requires a profile");
    let client = null;
    let activeTasks = /* @__PURE__ */ new Map();
    function ensureClient() {
      if (client) return client;
      client = createAria2ClientFromProfile(profile, fetchImpl);
      return client;
    }
    function buildAria2Options(task) {
      const opts = {};
      if (task.savePath) {
        const segments = task.savePath.split("/").filter(Boolean);
        if (segments.length > 1) {
          const baseDir = profile.dir || "";
          const subDir = segments.slice(0, -1).join("/");
          opts.dir = baseDir ? `${baseDir}/${subDir}` : subDir;
          opts.out = segments[segments.length - 1];
        } else {
          opts.out = segments[0] || task.item.name || "download";
          if (profile.dir) opts.dir = profile.dir;
        }
      } else if (task.item?.name) {
        opts.out = task.item.name;
        if (profile.dir) opts.dir = profile.dir;
      }
      if (task.signedUrl?.headers) {
        const headerList = [];
        for (const [key, value] of Object.entries(task.signedUrl.headers)) {
          headerList.push(`${key}: ${value}`);
        }
        if (headerList.length > 0) opts.header = headerList;
      }
      opts["max-connection-per-server"] = "4";
      opts["min-split-size"] = "4M";
      opts.split = "4";
      opts["continue"] = "true";
      opts["max-tries"] = "10";
      opts["retry-wait"] = "3";
      return opts;
    }
    async function start(task, callbacks = {}) {
      const { onProgress, onComplete, onError } = callbacks;
      const signedUrl = task.signedUrl;
      if (!signedUrl?.url) {
        const err = createDownloadError("NO_SIGNED_URL", "没有可用的下载链接", {
          category: "user",
          retryable: false
        });
        onError?.(err);
        throw err;
      }
      const aria2 = ensureClient();
      const options = buildAria2Options(task);
      let gid;
      try {
        gid = await aria2.addUri([signedUrl.url], options);
      } catch (error) {
        const aria2Err = mapAria2Error(error);
        onError?.(aria2Err);
        throw aria2Err;
      }
      const state = {
        gid,
        pollTimer: null,
        completed: false,
        totalBytes: task.item.size || 0
      };
      activeTasks.set(task.taskId, state);
      poll(task, state, callbacks);
      return { gid };
    }
    function poll(task, state, callbacks) {
      const aria2 = ensureClient();
      const { onProgress, onComplete, onError } = callbacks;
      async function tick() {
        if (state.completed) return;
        try {
          const status = await aria2.tellStatus(state.gid, [
            "status",
            "totalLength",
            "completedLength",
            "downloadSpeed",
            "errorMessage",
            "errorCode"
          ]);
          const statusStr = status.status;
          const completed = Number(status.completedLength || 0);
          const total = Number(status.totalLength || state.totalBytes);
          const speed = Number(status.downloadSpeed || 0);
          state.totalBytes = total || state.totalBytes;
          if (["complete", "error", "removed"].includes(statusStr)) {
            state.completed = true;
            if (statusStr === "complete") {
              onProgress?.(completed, 0);
              onComplete?.({ gid: state.gid });
            } else if (statusStr === "error") {
              const msg = status.errorMessage || `Aria2 下载错误 (code: ${status.errorCode})`;
              const err = createDownloadError("ARIA2_DOWNLOAD_ERROR", msg, {
                category: "network",
                retryable: true
              });
              onError?.(err);
            } else if (statusStr === "removed") {
              const err = createDownloadError("ARIA2_REMOVED", "任务已被移除", {
                category: "user",
                retryable: false
              });
              onError?.(err);
            }
            activeTasks.delete(task.taskId);
            return;
          }
          onProgress?.(completed, speed);
          state.pollTimer = setTimeout(tick, POLL_INTERVAL_MS);
        } catch (error) {
          if (state.completed) return;
          state.completed = true;
          const aria2Err = mapAria2Error(error);
          onError?.(aria2Err);
          activeTasks.delete(task.taskId);
        }
      }
      state.pollTimer = setTimeout(tick, POLL_INTERVAL_MS);
    }
    async function cancel(taskId) {
      const state = activeTasks.get(taskId);
      if (!state) return;
      if (state.pollTimer) clearTimeout(state.pollTimer);
      state.completed = true;
      const aria2 = ensureClient();
      try {
        await aria2.remove(state.gid);
      } catch {
      }
      activeTasks.delete(taskId);
    }
    async function pause(taskId) {
      const state = activeTasks.get(taskId);
      if (!state) return;
      const aria2 = ensureClient();
      try {
        await aria2.pause(state.gid);
      } catch {
      }
    }
    async function resume(taskId) {
      const state = activeTasks.get(taskId);
      if (!state) return;
      const aria2 = ensureClient();
      try {
        await aria2.unpause(state.gid);
      } catch {
      }
    }
    return {
      id: ENGINE_ID,
      name: ENGINE_NAME,
      type: ENGINE_TYPE,
      start,
      cancel,
      pause,
      resume
    };
  }
  function mapAria2Error(error) {
    if (error?.name === "DownloadError") return error;
    let code = "ARIA2_ERROR";
    let category = "network";
    let retryable = true;
    let message = error?.message || "Aria2 错误";
    if (error?.code === "ARIA2_CONNECTION_FAILED") {
      code = "ARIA2_NOT_REACHABLE";
      message = "无法连接到 Aria2，请确认服务已启动并配置正确";
      category = "user";
      retryable = false;
    } else if (error?.rpcCode) {
      code = `ARIA2_RPC_${error.rpcCode}`;
    }
    return createDownloadError(code, message, { category, retryable, cause: error });
  }
  async function testAria2Connection(profile, { fetchImpl } = {}) {
    const start = Date.now();
    try {
      const client = createAria2ClientFromProfile(profile, fetchImpl);
      const result = await client.getVersion();
      return {
        ok: true,
        version: result.version,
        latency: Date.now() - start,
        enabledFeatures: result.enabledFeatures || []
      };
    } catch (error) {
      return {
        ok: false,
        error: error?.message || "连接失败",
        latency: Date.now() - start,
        code: error?.code || "UNKNOWN"
      };
    }
  }
  Object.defineProperty(createAria2Engine, "displayName", { value: ENGINE_NAME, writable: false });
  createAria2Engine.id = ENGINE_ID;
  createAria2Engine.type = ENGINE_TYPE;
  createAria2Engine.create = function(config) {
    return createAria2Engine(config);
  };
  createAria2Engine.testConnection = testAria2Connection;
  createAria2Engine.buildUrl = buildAria2Url;

  // src/engines/browser-native-engine.js
  var ENGINE_ID2 = "browser-native";
  var ENGINE_NAME2 = "浏览器原生下载";
  var ENGINE_TYPE2 = ENGINE_TYPES.BUILTIN;
  function createBrowserNativeEngine({
    sendMessage,
    // (msg) => Promise<any> — chrome.runtime.sendMessage
    triggerPageDownload,
    // ({ downloadUrl }) => Promise<void>
    cancelPageDownload,
    // ({ cancelToken }) => Promise<{ cancelled: boolean }>
    onStatusUpdate
    // optional callback for status tracking
  } = {}) {
    const activeTasks = /* @__PURE__ */ new Map();
    const taskIdsByJobId = /* @__PURE__ */ new Map();
    function clearActiveTask(taskId) {
      const entry = activeTasks.get(taskId);
      if (!entry) return null;
      activeTasks.delete(taskId);
      taskIdsByJobId.delete(entry.jobId);
      return entry;
    }
    function createCancelledError() {
      return createDownloadError("CANCELLED", "操作已取消", {
        category: "user",
        retryable: false
      });
    }
    async function cancelPrepared(jobId) {
      if (!jobId || !sendMessage) return;
      try {
        await sendMessage({ type: "CANCEL_PREPARED_DOWNLOAD", jobId });
      } catch {
      }
    }
    async function start(task, callbacks = {}) {
      const { onSubmitted, onProgress, onComplete, onError, signal } = callbacks;
      const signedUrl = task.signedUrl;
      if (signal?.aborted) throw createCancelledError();
      if (!signedUrl?.url) {
        const err = createDownloadError("NO_SIGNED_URL", "没有可用的下载链接", {
          category: "user",
          retryable: false
        });
        onError?.(err);
        throw err;
      }
      let prepareResult;
      try {
        const msg = {
          type: "PREPARE_DOWNLOAD",
          file: {
            downloadUrl: signedUrl.url,
            size: task.item.size,
            fid: task.item.rawId || task.item.id,
            relativePath: task.savePath || task.item.path,
            name: task.item.name
          }
        };
        if (sendMessage) {
          prepareResult = await sendMessage(msg);
        } else {
          prepareResult = { ok: true, jobId: null };
        }
      } catch (error) {
        const err = createDownloadError("PREPARE_FAILED", error?.message || "准备下载失败", {
          category: "network",
          retryable: true,
          cause: error
        });
        onError?.(err);
        throw err;
      }
      if (!prepareResult?.ok) {
        const err = createDownloadError(
          "PREPARE_FAILED",
          prepareResult?.error?.message || "准备下载失败",
          { category: "network", retryable: true }
        );
        onError?.(err);
        throw err;
      }
      const entry = {
        callbacks: { onProgress, onComplete, onError },
        expectedSize: Number(task.item.size || 0),
        jobId: prepareResult.jobId,
        taskId: task.taskId
      };
      activeTasks.set(task.taskId, entry);
      taskIdsByJobId.set(entry.jobId, task.taskId);
      let cancelPromise = null;
      const abort = () => {
        cancelPromise = cancel(task.taskId);
      };
      signal?.addEventListener("abort", abort, { once: true });
      if (signal?.aborted) abort();
      try {
        if (signal?.aborted && cancelPromise && await cancelPromise) {
          throw createCancelledError();
        }
        if (triggerPageDownload) {
          await triggerPageDownload({
            cancelToken: entry.jobId,
            downloadUrl: signedUrl.url
          });
        }
        if (signal?.aborted && cancelPromise && await cancelPromise) {
          throw createCancelledError();
        }
        if (activeTasks.has(task.taskId)) {
          onSubmitted?.({ jobId: entry.jobId });
        }
        return { status: "submitted", jobId: entry.jobId };
      } catch (error) {
        if (error?.code === "CANCELLED") throw error;
        clearActiveTask(task.taskId);
        await cancelPrepared(entry.jobId);
        const err = createDownloadError("TRIGGER_FAILED", error?.message || "触发下载失败", {
          category: "network",
          retryable: true,
          cause: error
        });
        onError?.(err);
        throw err;
      } finally {
        signal?.removeEventListener("abort", abort);
      }
    }
    async function cancel(taskId) {
      const entry = activeTasks.get(taskId);
      if (!entry) return false;
      if (cancelPageDownload) {
        try {
          const result = await cancelPageDownload({ cancelToken: entry.jobId });
          if (result?.cancelled !== true) return false;
        } catch {
          return false;
        }
      }
      await cancelPrepared(entry.jobId);
      clearActiveTask(taskId);
      return true;
    }
    function handleStatus(message = {}) {
      const jobId = String(message.jobId || "");
      const taskId = taskIdsByJobId.get(jobId);
      if (!taskId) return false;
      const status = String(message.status || "");
      if (!["complete", "size-mismatch", "not-started", "interrupted"].includes(status)) {
        return false;
      }
      const entry = clearActiveTask(taskId);
      if (!entry) return false;
      const { onProgress, onComplete, onError } = entry.callbacks;
      const totalBytes = Number(message.totalBytes || 0);
      if (status === "complete") {
        onProgress?.(totalBytes, 0);
        onComplete?.({
          downloadId: message.downloadId,
          totalBytes
        });
      } else {
        let code = "DOWNLOAD_INTERRUPTED";
        let text = String(message.error || "浏览器下载已中断");
        let category = "network";
        if (status === "size-mismatch") {
          code = "SIZE_MISMATCH";
          text = `下载大小不匹配（预期 ${entry.expectedSize}，实际 ${totalBytes}）`;
        } else if (status === "not-started") {
          code = "AUTOMATIC_DOWNLOADS_BLOCKED";
          text = "浏览器未创建下载任务，请允许多个文件下载后重试";
          category = "user";
        }
        onError?.(createDownloadError(code, text, {
          category,
          retryable: true
        }));
      }
      onStatusUpdate?.(message);
      return true;
    }
    return {
      id: ENGINE_ID2,
      name: ENGINE_NAME2,
      type: ENGINE_TYPE2,
      start,
      cancel,
      handleStatus
    };
  }
  Object.defineProperty(createBrowserNativeEngine, "displayName", { value: ENGINE_NAME2, writable: false });
  createBrowserNativeEngine.id = ENGINE_ID2;
  createBrowserNativeEngine.type = ENGINE_TYPE2;
  createBrowserNativeEngine.create = function(config) {
    return createBrowserNativeEngine(config);
  };
  var browser_native_engine_default = createBrowserNativeEngine;

  // src/content/engine-runtime.js
  var QUARK_PC_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) QuarkCloudDrive/3.31.0 Chrome/114.0.5735.289 Electron/25.9.8 Safari/537.36";
  var IDM_CLIENT_STORAGE_KEY = "idmClientId";
  function createChromeValueStorage(storageArea) {
    if (!storageArea?.get || !storageArea?.set) {
      throw new Error("Chrome storage area is required");
    }
    return {
      async get(key) {
        const result = await storageArea.get(key);
        return result?.[key];
      },
      async set(key, value) {
        await storageArea.set({ [key]: value });
      }
    };
  }
  function createAria2RelayFetch({ sendMessage, profileId }) {
    if (typeof sendMessage !== "function") throw new Error("sendMessage is required");
    return async function relayFetch(url, options = {}) {
      const response = await sendMessage({
        type: "ARIA2_RPC_REQUEST",
        profileId,
        url: String(url),
        body: String(options.body || "")
      });
      if (!response?.ok) {
        const error = new Error(response?.error || "Aria2 RPC 请求失败");
        error.code = response?.code || "ARIA2_CONNECTION_FAILED";
        throw error;
      }
      return {
        ok: true,
        status: Number(response.status || 200),
        async json() {
          return response.data;
        }
      };
    };
  }
  function base64ToArrayBuffer(value) {
    const text = String(value || "");
    if (!text) return new ArrayBuffer(0);
    const binary = atob(text);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }
  var ENHANCED_FETCH_TIMEOUT_MS = 15e3;
  function createEnhancedFetchAbortError() {
    const error = new Error("增强下载请求超时或已中止");
    error.name = "AbortError";
    error.code = "ENHANCED_FETCH_TIMEOUT";
    return error;
  }
  function createEnhancedFetchRelay(sendMessage) {
    if (typeof sendMessage !== "function") throw new Error("sendMessage is required");
    return async function relayFetch(url, options = {}) {
      const headers = { ...options?.headers || {} };
      if (typeof window !== "undefined" && !headers.Referer && !headers.referer) {
        headers.Referer = `${window.location.origin}/`;
      }
      const timeoutMs = Number(options?.timeoutMs || 0) || ENHANCED_FETCH_TIMEOUT_MS;
      const timerAbort = new AbortController();
      const timeoutId = setTimeout(() => timerAbort.abort(), timeoutMs);
      const signal = options?.signal || null;
      const abortFromCaller = () => timerAbort.abort();
      if (signal) {
        if (signal.aborted) timerAbort.abort();
        else signal.addEventListener("abort", abortFromCaller, { once: true });
      }
      let onAbort = null;
      const abortPromise = new Promise((_, reject) => {
        onAbort = () => reject(createEnhancedFetchAbortError());
        if (timerAbort.signal.aborted) {
          onAbort();
          return;
        }
        timerAbort.signal.addEventListener("abort", onAbort, { once: true });
      });
      try {
        const response = await Promise.race([
          sendMessage({
            type: "ENHANCED_FETCH",
            url: String(url),
            headers
          }),
          abortPromise
        ]);
        if (!response?.ok) {
          const error = new Error(response?.error?.message || "增强下载请求失败");
          error.code = response?.error?.code || "ENHANCED_FETCH_FAILED";
          throw error;
        }
        const result = response.result || {};
        return {
          ok: result.ok === true,
          status: Number(result.status || 0),
          headers: {
            get(name) {
              return String(name || "").toLowerCase() === "content-range" ? result.contentRange || null : null;
            }
          },
          async arrayBuffer() {
            return base64ToArrayBuffer(result.body);
          }
        };
      } finally {
        clearTimeout(timeoutId);
        if (signal) signal.removeEventListener("abort", abortFromCaller);
        timerAbort.signal.removeEventListener("abort", onAbort);
      }
    };
  }
  function createAria2PermissionProxy(sendMessage) {
    if (typeof sendMessage !== "function") throw new Error("sendMessage is required");
    async function call(type, request) {
      const response = await sendMessage({
        type,
        origins: request?.origins || []
      });
      if (!response?.ok) {
        const error = new Error(response?.error || "Aria2 RPC 权限操作失败");
        error.code = response?.code || "ARIA2_PERMISSION_FAILED";
        throw error;
      }
      return response.granted === true;
    }
    return {
      contains: (request) => call("ARIA2_PERMISSION_CONTAINS", request),
      request: (request) => call("ARIA2_PERMISSION_REQUEST", request)
    };
  }
  async function ensureAria2HostPermission(profile, permissions) {
    if (!permissions?.contains || !permissions?.request) {
      throw new Error("Chrome permissions API is required");
    }
    const origin = new URL(buildAria2Url(profile)).origin;
    const request = { origins: [`${origin}/*`] };
    if (await permissions.contains(request)) return true;
    return permissions.request(request);
  }
  function createIdmEngine({
    storage,
    sendMessage,
    getCookie = () => "",
    defaultHeaders = {
      "User-Agent": QUARK_PC_USER_AGENT,
      Referer: "https://pan.quark.cn/"
    }
  } = {}) {
    if (!storage?.get) throw new Error("IDM storage is required");
    if (typeof sendMessage !== "function") throw new Error("sendMessage is required");
    const active = /* @__PURE__ */ new Map();
    async function start(task, callbacks = {}) {
      const clientId = String(await storage.get(IDM_CLIENT_STORAGE_KEY) || "").trim();
      if (!clientId) {
        const error = new Error("请先保存 IDM 客户标识");
        error.code = "IDM_CONFIG_REQUIRED";
        error.retryable = false;
        callbacks.onError?.(error);
        throw error;
      }
      const signedUrl = task?.signedUrl;
      if (!signedUrl?.url) {
        const error = new Error("没有可用的下载链接");
        error.code = "NO_SIGNED_URL";
        error.retryable = false;
        callbacks.onError?.(error);
        throw error;
      }
      const state = { cancelled: false };
      active.set(task.taskId, state);
      const headers = {
        ...defaultHeaders,
        ...signedUrl.headers || {}
      };
      const cookie = String(getCookie() || "");
      if (cookie) headers.Cookie = cookie;
      try {
        const response = await sendMessage({
          type: "IDM_PUSH_REQUEST",
          clientId,
          file: {
            downloadUrl: signedUrl.url,
            name: task.item.name,
            size: task.item.size
          },
          headers
        });
        if (state.cancelled) return { status: "cancelled" };
        if (!response?.ok) {
          const error = new Error(response?.error || "IDM 未确认接收下载任务");
          error.code = response?.code || "IDM_REJECTED";
          error.retryable = ![
            "IDM_CLIENT_ID_INVALID",
            "IDM_FORBIDDEN",
            "IDM_REQUEST_INVALID",
            "IDM_URL_FORBIDDEN"
          ].includes(error.code);
          callbacks.onError?.(error);
          throw error;
        }
        const downloadId = `idm-${response.requestId}`;
        callbacks.onSubmitted?.({ downloadId });
        return { status: "submitted", downloadId };
      } catch (cause) {
        if (cause?.code) throw cause;
        const error = new Error("无法连接本机 IDM 服务");
        error.code = "IDM_CONNECTION_FAILED";
        error.retryable = true;
        callbacks.onError?.(error);
        throw error;
      } finally {
        active.delete(task.taskId);
      }
    }
    function cancel(taskId) {
      const state = active.get(taskId);
      if (state) state.cancelled = true;
    }
    return { id: "idm", name: "IDM", start, cancel };
  }

  // src/engines/aria2-profiles.js
  var ARIA2_PROFILES_STORAGE_KEY = "aria2Profiles";
  function createProfileId() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return `aria2-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }
  function normalizeProfile(input, { id, isDefault = false } = {}) {
    const name = String(input?.name || "").trim();
    if (!name) throw new Error("Aria2 profile name is required");
    const rawDomain = String(input?.domain || "").trim();
    let parsed;
    try {
      parsed = new URL(rawDomain);
    } catch {
      throw new Error("Aria2 profile domain must be an http or https URL");
    }
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("Aria2 profile domain must use http or https");
    }
    if (parsed.pathname !== "/" || parsed.search || parsed.hash || parsed.username || parsed.password) {
      throw new Error("Aria2 profile domain must be a plain origin");
    }
    if (parsed.port) {
      throw new Error("Aria2 profile port must use the separate port field");
    }
    const domain = parsed.origin;
    const port = String(input?.port || "6800").trim();
    const portNumber = Number(port);
    if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535) {
      throw new Error("Aria2 profile port must be between 1 and 65535");
    }
    const rawPath = String(input?.path || "/jsonrpc").trim();
    const path = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    return {
      id: String(id || input?.id || ""),
      name,
      domain,
      port,
      path,
      token: String(input?.token || ""),
      dir: String(input?.dir || "").trim(),
      default: isDefault
    };
  }
  function ensureSingleDefault(profiles, preferredId = null) {
    if (profiles.length === 0) return [];
    const selectedId = preferredId && profiles.some((profile) => profile.id === preferredId) && preferredId || profiles.find((profile) => profile.default)?.id || profiles[0].id;
    return profiles.map((profile) => ({
      ...profile,
      default: profile.id === selectedId
    }));
  }
  function createAria2ProfileStore({
    storage,
    storageKey = ARIA2_PROFILES_STORAGE_KEY,
    idFactory = createProfileId,
    connectionTester = testAria2Connection
  } = {}) {
    if (!storage?.get || !storage?.set) {
      throw new Error("Aria2 profile store requires get/set storage");
    }
    async function readProfiles() {
      const stored = await storage.get(storageKey);
      if (!Array.isArray(stored)) return [];
      return ensureSingleDefault(stored.map((profile) => ({ ...profile })));
    }
    async function writeProfiles(profiles, preferredId = null) {
      const normalized = ensureSingleDefault(profiles, preferredId);
      await storage.set(storageKey, normalized);
      return normalized;
    }
    async function list() {
      return readProfiles();
    }
    async function get(id) {
      const profiles = await readProfiles();
      return profiles.find((profile) => profile.id === id) || null;
    }
    async function getDefault() {
      const profiles = await readProfiles();
      return profiles.find((profile) => profile.default) || null;
    }
    async function create(input) {
      const profiles = await readProfiles();
      const id = String(idFactory());
      if (!id || profiles.some((profile2) => profile2.id === id)) {
        throw new Error("Aria2 profile id must be unique");
      }
      const shouldBeDefault = profiles.length === 0 || input?.default === true;
      const profile = normalizeProfile(input, { id, isDefault: shouldBeDefault });
      const saved = await writeProfiles(
        [...profiles, profile],
        shouldBeDefault ? id : null
      );
      return saved.find((entry) => entry.id === id);
    }
    async function update(id, changes) {
      const profiles = await readProfiles();
      const index = profiles.findIndex((profile) => profile.id === id);
      if (index < 0) throw new Error(`Aria2 profile not found: ${id}`);
      const current = profiles[index];
      const shouldBeDefault = changes?.default === true || current.default;
      const updated = normalizeProfile(
        { ...current, ...changes },
        { id: current.id, isDefault: shouldBeDefault }
      );
      profiles[index] = updated;
      const saved = await writeProfiles(
        profiles,
        changes?.default === true ? current.id : null
      );
      return saved.find((profile) => profile.id === current.id);
    }
    async function remove(id) {
      const profiles = await readProfiles();
      const remaining = profiles.filter((profile) => profile.id !== id);
      if (remaining.length === profiles.length) return false;
      await writeProfiles(remaining);
      return true;
    }
    async function setDefault(id) {
      const profiles = await readProfiles();
      if (!profiles.some((profile) => profile.id === id)) {
        throw new Error(`Aria2 profile not found: ${id}`);
      }
      const saved = await writeProfiles(profiles, id);
      return saved.find((profile) => profile.id === id);
    }
    async function testConnection(id) {
      const profile = await get(id);
      if (!profile) throw new Error(`Aria2 profile not found: ${id}`);
      return connectionTester(profile);
    }
    return {
      list,
      get,
      getDefault,
      create,
      update,
      remove,
      setDefault,
      testConnection
    };
  }

  // src/engines/enhanced/chunk-map.js
  var CHUNK_STATE = {
    PENDING: "pending",
    DOWNLOADING: "downloading",
    DOWNLOADED: "downloaded",
    FAILED: "failed"
  };
  function createChunkMap(fileSize, chunkSize) {
    const size = Math.max(1, Number(chunkSize) || 4 * 1024 * 1024);
    const total = Math.max(0, Number(fileSize) || 0);
    const chunks = [];
    if (total === 0) {
      chunks.push({
        index: 0,
        start: 0,
        end: 0,
        size: 0,
        state: CHUNK_STATE.PENDING,
        bytesDownloaded: 0,
        retries: 0
      });
    } else {
      let index = 0;
      for (let start = 0; start < total; start += size) {
        const end = Math.min(start + size, total) - 1;
        const chunkSizeBytes = end - start + 1;
        chunks.push({
          index,
          start,
          end,
          size: chunkSizeBytes,
          state: CHUNK_STATE.PENDING,
          bytesDownloaded: 0,
          retries: 0
        });
        index += 1;
      }
    }
    return {
      chunks,
      fileSize: total,
      chunkSize: size,
      count: chunks.length
    };
  }
  function getNextPendingChunk(map) {
    for (const chunk of map.chunks) {
      if (chunk.state === CHUNK_STATE.PENDING) return chunk;
    }
    return null;
  }
  function countByState(map, state) {
    let n = 0;
    for (const chunk of map.chunks) {
      if (chunk.state === state) n += 1;
    }
    return n;
  }
  function totalBytesDownloaded(map) {
    let total = 0;
    for (const chunk of map.chunks) {
      if (chunk.state === CHUNK_STATE.DOWNLOADED) {
        total += chunk.size;
      } else if (chunk.state === CHUNK_STATE.DOWNLOADING) {
        total += chunk.bytesDownloaded;
      }
    }
    return total;
  }
  function isComplete(map) {
    return countByState(map, CHUNK_STATE.DOWNLOADED) === map.count;
  }
  function setChunkState(map, index, state, extra = {}) {
    const chunk = map.chunks[index];
    if (!chunk) return null;
    Object.assign(chunk, { state, ...extra });
    return chunk;
  }
  function markDownloading(map, index) {
    return setChunkState(map, index, CHUNK_STATE.DOWNLOADING, { bytesDownloaded: 0 });
  }
  function markDownloaded(map, index) {
    const chunk = map.chunks[index];
    if (!chunk) return null;
    chunk.state = CHUNK_STATE.DOWNLOADED;
    chunk.bytesDownloaded = chunk.size;
    return chunk;
  }
  function markFailed(map, index) {
    const chunk = map.chunks[index];
    if (!chunk) return null;
    chunk.state = CHUNK_STATE.FAILED;
    chunk.retries += 1;
    return chunk;
  }
  function resetFailed(map, maxRetries = 5) {
    let reset = 0;
    for (const chunk of map.chunks) {
      if (chunk.state === CHUNK_STATE.FAILED && chunk.retries < maxRetries) {
        chunk.state = CHUNK_STATE.PENDING;
        reset += 1;
      }
    }
    return reset;
  }
  function applyResumeData(map, resumeData) {
    if (!resumeData?.states) return;
    if (resumeData.fileSize !== map.fileSize) return;
    if (resumeData.chunkSize !== map.chunkSize) return;
    for (const s of resumeData.states) {
      const chunk = map.chunks[s.index];
      if (chunk) {
        chunk.state = s.state;
        chunk.bytesDownloaded = s.bytesDownloaded || 0;
        chunk.retries = s.retries || 0;
      }
    }
  }

  // src/engines/enhanced/fetcher.js
  var DEFAULT_RETRIES = 3;
  var DEFAULT_TIMEOUT_MS = 3e4;
  var BASE_BACKOFF_MS = 1e3;
  function createRangeUnsupportedError(message, status) {
    const error = new Error(message);
    error.code = "RANGE_UNSUPPORTED";
    error.retryable = false;
    if (status) error.status = status;
    return error;
  }
  async function probeRange(url, {
    size,
    signal,
    headers = null,
    fetchImpl = typeof fetch !== "undefined" ? fetch : null
  } = {}) {
    if (!fetchImpl) throw new Error("No fetch implementation available");
    if (!Number.isSafeInteger(size) || size <= 0) {
      throw createRangeUnsupportedError("File size is not eligible for multipart download");
    }
    const response = await fetchImpl(url, {
      method: "GET",
      headers: { ...headers || {}, Range: "bytes=0-0" },
      signal
    });
    if (response.status !== 206) {
      throw createRangeUnsupportedError(
        `Server did not honor the range request (HTTP ${response.status})`,
        response.status
      );
    }
    const contentRange = response.headers?.get?.("Content-Range") || "";
    const match = /^bytes\s+0-0\/(\d+)$/i.exec(contentRange.trim());
    if (!match || Number(match[1]) !== size) {
      throw createRangeUnsupportedError("Server returned an invalid Content-Range response");
    }
    return { total: size };
  }
  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }
  async function fetchChunk(url, {
    start,
    end,
    signal,
    headers = null,
    onProgress,
    // (bytesReceived) => void — cumulative for this chunk
    retries = DEFAULT_RETRIES,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    fetchImpl = typeof fetch !== "undefined" ? fetch : null
  } = {}) {
    if (!fetchImpl) throw new Error("No fetch implementation available");
    let lastError = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (signal?.aborted) {
        const err = new Error("Cancelled");
        err.name = "AbortError";
        throw err;
      }
      try {
        const result = await fetchOneChunk(url, {
          start,
          end,
          signal,
          headers,
          onProgress,
          timeoutMs,
          fetchImpl
        });
        return result;
      } catch (error) {
        lastError = error;
        if (error?.name === "AbortError" || signal?.aborted) throw error;
        if (error?.status && error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429) {
          throw error;
        }
        if (attempt < retries) {
          const backoff = BASE_BACKOFF_MS * Math.pow(2, attempt);
          await sleep(backoff);
        }
      }
    }
    throw lastError;
  }
  async function fetchOneChunk(url, {
    start,
    end,
    signal,
    headers,
    onProgress,
    timeoutMs,
    fetchImpl
  }) {
    const requestHeaders = { ...headers || {} };
    requestHeaders["Range"] = `bytes=${start}-${end}`;
    let timeoutId;
    let timeoutSignal = null;
    if (timeoutMs > 0) {
      const controller = new AbortController();
      timeoutSignal = controller.signal;
      timeoutId = setTimeout(() => {
        controller.abort();
      }, timeoutMs);
    }
    let combinedSignal = timeoutSignal;
    if (signal && timeoutSignal) {
      const combined = new AbortController();
      const onAbort = () => combined.abort();
      signal.addEventListener("abort", onAbort, { once: true });
      timeoutSignal.addEventListener("abort", onAbort, { once: true });
      combinedSignal = combined.signal;
    } else if (signal) {
      combinedSignal = signal;
    }
    try {
      const response = await fetchImpl(url, {
        method: "GET",
        headers: requestHeaders,
        signal: combinedSignal
      });
      if (!response.ok) {
        const err = new Error(`HTTP ${response.status}`);
        err.status = response.status;
        throw err;
      }
      const expectedSize = end - start + 1;
      if (!response.body) {
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength !== expectedSize) {
          const err = new Error(
            `Chunk size mismatch: expected ${expectedSize}, got ${buffer.byteLength}`
          );
          err.code = "SIZE_MISMATCH";
          throw err;
        }
        onProgress?.(buffer.byteLength);
        return buffer;
      }
      const reader = response.body.getReader();
      const chunks = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.byteLength;
        onProgress?.(received);
      }
      if (received !== expectedSize) {
        const err = new Error(
          `Chunk size mismatch: expected ${expectedSize}, got ${received}`
        );
        err.code = "SIZE_MISMATCH";
        throw err;
      }
      const result = new ArrayBuffer(received);
      const view = new Uint8Array(result);
      let offset = 0;
      for (const c of chunks) {
        view.set(new Uint8Array(c), offset);
        offset += c.byteLength;
      }
      return result;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  // src/engines/enhanced/adaptive-concurrency.js
  function createAdaptiveConcurrency({
    min = 2,
    max = 16,
    initial = 4,
    cooldownMs = 2e3,
    // min time between increases
    increaseAfter = 3
    // N consecutive successes before +1
  } = {}) {
    let current = Math.max(min, Math.min(max, initial));
    let consecutiveSuccesses = 0;
    let lastIncreaseAt = 0;
    function currentCount() {
      return current;
    }
    function onSuccess(now = Date.now()) {
      consecutiveSuccesses += 1;
      if (current >= max) return current;
      if (consecutiveSuccesses < increaseAfter) return current;
      if (now - lastIncreaseAt < cooldownMs) return current;
      current = Math.min(max, current + 1);
      consecutiveSuccesses = 0;
      lastIncreaseAt = now;
      return current;
    }
    function onFailure() {
      consecutiveSuccesses = 0;
      if (current <= min) return current;
      current = Math.max(min, Math.floor(current / 2));
      return current;
    }
    let effectiveMax = max;
    let frozen = false;
    function freeze() {
      frozen = true;
      effectiveMax = current;
      return current;
    }
    function reset() {
      current = Math.max(min, Math.min(effectiveMax, initial));
      consecutiveSuccesses = 0;
      lastIncreaseAt = 0;
      return current;
    }
    function onSuccess(now = Date.now()) {
      consecutiveSuccesses += 1;
      if (current >= effectiveMax) return current;
      if (consecutiveSuccesses < increaseAfter) return current;
      if (now - lastIncreaseAt < cooldownMs) return current;
      current = Math.min(effectiveMax, current + 1);
      consecutiveSuccesses = 0;
      lastIncreaseAt = now;
      return current;
    }
    return {
      currentCount,
      onSuccess,
      onFailure,
      reset,
      freeze,
      get min() {
        return min;
      },
      get max() {
        return effectiveMax;
      },
      get isFrozen() {
        return frozen;
      }
    };
  }

  // src/engines/enhanced/resume-store.js
  var DB_NAME = "pan-downloader-enhanced";
  var DB_VERSION = 1;
  var STORE_TASKS = "tasks";
  var STORE_CHUNKS = "chunks";
  function openDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB not available"));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onerror = () => reject(request.error);
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_TASKS)) {
          db.createObjectStore(STORE_TASKS, { keyPath: "taskId" });
        }
        if (!db.objectStoreNames.contains(STORE_CHUNKS)) {
          const store = db.createObjectStore(STORE_CHUNKS, { keyPath: "id" });
          store.createIndex("byTask", "taskId", { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
    });
  }
  function dbTx(db, storeName, mode = "readonly") {
    return db.transaction(storeName, mode).objectStore(storeName);
  }
  function promisifyRequest(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async function createResumeStore() {
    let db = null;
    async function ensureDb() {
      if (!db) db = await openDb();
      return db;
    }
    async function saveTask(taskData) {
      const database = await ensureDb();
      const tx = database.transaction([STORE_TASKS, STORE_CHUNKS], "readwrite");
      const taskStore = tx.objectStore(STORE_TASKS);
      await promisifyRequest(taskStore.put({
        taskId: taskData.taskId,
        itemId: taskData.itemId,
        itemName: taskData.itemName,
        itemSize: taskData.itemSize,
        providerId: taskData.providerId,
        fileMetadata: taskData.fileMetadata || null,
        signedUrl: taskData.signedUrl || null,
        savePath: taskData.savePath || "",
        engine: taskData.engine || "enhanced",
        chunkSize: taskData.chunkSize || 0,
        updatedAt: Date.now()
      }));
      return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
    async function saveChunkStates(taskId, chunks) {
      const database = await ensureDb();
      const tx = database.transaction(STORE_CHUNKS, "readwrite");
      const store = tx.objectStore(STORE_CHUNKS);
      const index = store.index("byTask");
      const cursorReq = index.openCursor(IDBKeyRange.only(taskId));
      await new Promise((resolve, reject) => {
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (cursor) {
            cursor.delete();
            cursor.continue();
          } else {
            resolve();
          }
        };
        cursorReq.onerror = () => reject(cursorReq.error);
      });
      for (const chunk of chunks) {
        store.put({
          id: `${taskId}:${chunk.index}`,
          taskId,
          index: chunk.index,
          state: chunk.state,
          bytesDownloaded: chunk.bytesDownloaded,
          retries: chunk.retries
        });
      }
      return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
    async function getTask(taskId) {
      const database = await ensureDb();
      const store = dbTx(database, STORE_TASKS);
      return promisifyRequest(store.get(taskId));
    }
    async function getChunkStates(taskId) {
      const database = await ensureDb();
      const store = dbTx(database, STORE_CHUNKS);
      const index = store.index("byTask");
      const results = [];
      return new Promise((resolve, reject) => {
        const req = index.openCursor(IDBKeyRange.only(taskId));
        req.onsuccess = () => {
          const cursor = req.result;
          if (cursor) {
            results.push(cursor.value);
            cursor.continue();
          } else {
            resolve(results);
          }
        };
        req.onerror = () => reject(req.error);
      });
    }
    async function deleteTask(taskId) {
      const database = await ensureDb();
      const tx = database.transaction([STORE_TASKS, STORE_CHUNKS], "readwrite");
      tx.objectStore(STORE_TASKS).delete(taskId);
      const chunkStore = tx.objectStore(STORE_CHUNKS);
      const index = chunkStore.index("byTask");
      const cursorReq = index.openCursor(IDBKeyRange.only(taskId));
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          cursor.delete();
          cursor.continue();
        }
      };
      return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
    async function listUnfinished() {
      const database = await ensureDb();
      const store = dbTx(database, STORE_TASKS);
      const all = await promisifyRequest(store.getAll());
      return all || [];
    }
    function close() {
      if (db) {
        db.close();
        db = null;
      }
    }
    return {
      saveTask,
      saveChunkStates,
      getTask,
      getChunkStates,
      deleteTask,
      listUnfinished,
      close
    };
  }
  function createNullResumeStore() {
    return {
      async saveTask() {
      },
      async saveChunkStates() {
      },
      async getTask() {
        return null;
      },
      async getChunkStates() {
        return [];
      },
      async deleteTask() {
      },
      async listUnfinished() {
        return [];
      },
      close() {
      }
    };
  }

  // src/engines/enhanced/orchestrator.js
  var DEFAULT_CHUNK_SIZE = 512 * 1024;
  var DEFAULT_MAX_RETRIES = 3;
  var RESUME_SAVE_INTERVAL_MS = 5e3;
  var GLOBAL_STALL_TIMEOUT_MS = 2e4;
  function createDownloader({
    task,
    // DownloadTask with signedUrl already set
    writer,
    // file writer instance (write/close/abort)
    resumeStore = null,
    // optional resume store instance
    chunkSize = DEFAULT_CHUNK_SIZE,
    concurrency: { min = 2, max = 16, initial = 4 } = {},
    maxRetries = DEFAULT_MAX_RETRIES,
    fetchImpl,
    // optional fetch override (for testing)
    onProgress = () => {
    },
    onComplete = () => {
    },
    onError = () => {
    }
  } = {}) {
    if (!task?.signedUrl?.url) {
      throw new Error("Downloader requires a task with signedUrl");
    }
    if (!writer) {
      throw new Error("Downloader requires a file writer");
    }
    const store = resumeStore || createNullResumeStore();
    const chunkMap = createChunkMap(task.item.size, chunkSize);
    const concurrency = createAdaptiveConcurrency({ min, max, initial });
    const abortController = new AbortController();
    let running = false;
    let paused = false;
    let lastResumeSaveAt = 0;
    let lastProgressBytes = 0;
    let lastProgressTime = 0;
    let currentSpeed = 0;
    let lastChunkError = null;
    let cancelled = false;
    let downloadPromise = null;
    async function loadResumeState() {
      try {
        const taskData = await store.getTask(task.taskId);
        if (taskData && taskData.itemSize === task.item.size) {
          const chunkStates = await store.getChunkStates(task.taskId);
          if (chunkStates.length > 0) {
            const resumeData = {
              fileSize: taskData.itemSize,
              chunkSize: taskData.chunkSize,
              states: chunkStates.map((c) => ({
                index: c.index,
                state: c.state,
                bytesDownloaded: c.bytesDownloaded,
                retries: c.retries
              }))
            };
            applyResumeData(chunkMap, resumeData);
            for (let i = 0; i < chunkMap.count; i++) {
              if (chunkMap.chunks[i].state === CHUNK_STATE.DOWNLOADING) {
                chunkMap.chunks[i].state = CHUNK_STATE.PENDING;
                chunkMap.chunks[i].bytesDownloaded = 0;
              }
            }
            return true;
          }
        }
      } catch {
      }
      return false;
    }
    async function saveResumeIfNeeded() {
      const now = Date.now();
      if (now - lastResumeSaveAt < RESUME_SAVE_INTERVAL_MS) return;
      lastResumeSaveAt = now;
      try {
        await store.saveTask({
          taskId: task.taskId,
          itemId: task.item.id,
          itemName: task.item.name,
          itemSize: task.item.size,
          providerId: task.item.providerId,
          fileMetadata: task.item.metadata || null,
          signedUrl: task.signedUrl,
          savePath: task.savePath,
          engine: task.engine,
          chunkSize: chunkMap.chunkSize
        });
        await store.saveChunkStates(task.taskId, chunkMap.chunks);
      } catch {
      }
    }
    function computeSpeed(bytes) {
      const now = Date.now();
      const dt = now - lastProgressTime;
      if (dt > 0 && lastProgressTime > 0) {
        const db = bytes - lastProgressBytes;
        const instantSpeed = db / dt * 1e3;
        currentSpeed = currentSpeed * 0.7 + instantSpeed * 0.3;
      }
      lastProgressBytes = bytes;
      lastProgressTime = now;
      return Math.round(currentSpeed);
    }
    async function runWorker(workerId) {
      while (running && !abortController.signal.aborted) {
        if (paused) {
          await new Promise((r) => setTimeout(r, 100));
          continue;
        }
        const chunk = getNextPendingChunk(chunkMap);
        if (!chunk) {
          const reset = resetFailed(chunkMap, maxRetries);
          if (reset === 0) break;
          continue;
        }
        markDownloading(chunkMap, chunk.index);
        try {
          const data = await fetchChunk(task.signedUrl.url, {
            start: chunk.start,
            end: chunk.end,
            signal: abortController.signal,
            headers: task.signedUrl.headers || void 0,
            fetchImpl,
            onProgress: (bytes) => {
              chunk.bytesDownloaded = bytes;
              const total2 = totalBytesDownloaded(chunkMap);
              const speed2 = computeSpeed(total2);
              onProgress(total2, speed2);
            }
          });
          await writer.write(chunk.start, data);
          markDownloaded(chunkMap, chunk.index);
          concurrency.onSuccess();
          const total = totalBytesDownloaded(chunkMap);
          const speed = computeSpeed(total);
          onProgress(total, speed);
          await saveResumeIfNeeded();
        } catch (error) {
          if (abortController.signal.aborted) {
            return;
          }
          lastChunkError = error;
          markFailed(chunkMap, chunk.index);
          concurrency.onFailure();
        }
      }
    }
    async function runAll() {
      running = true;
      paused = false;
      lastProgressTime = 0;
      currentSpeed = 0;
      let lastProgressAt = Date.now();
      let lastProgressTotal = 0;
      const stallTimer = setInterval(() => {
        const now = Date.now();
        const total = totalBytesDownloaded(chunkMap);
        if (total > lastProgressTotal) {
          lastProgressAt = now;
          lastProgressTotal = total;
          return;
        }
        if (now - lastProgressAt >= GLOBAL_STALL_TIMEOUT_MS && !isComplete(chunkMap)) {
          const activeCount = countByState(chunkMap, CHUNK_STATE.DOWNLOADING);
          const pendingCount = countByState(chunkMap, CHUNK_STATE.PENDING);
          const totalMB = Math.round(chunkMap.fileSize / (1024 * 1024));
          const downloadedMB = Math.round(lastProgressTotal / (1024 * 1024));
          const stallError = new Error(
            `下载已停滞 ${Math.round((now - lastProgressAt) / 1e3)} 秒无进度（${activeCount} 个连接挂起，已下 ${downloadedMB}/${totalMB} MB），请重试或换用浏览器下载`
          );
          stallError.code = "DOWNLOAD_STALLED";
          stallError.failedChunks = stuck;
          lastChunkError = stallError;
          abortController.abort();
        }
      }, 2e3);
      try {
        if (chunkMap.fileSize === 0) {
          const result = await writer.close();
          try {
            await store.deleteTask(task.taskId);
          } catch {
          }
          onProgress(0, 0);
          onComplete(result);
          return { ok: true, result };
        }
        await loadResumeState();
        const initialWorkers = concurrency.currentCount();
        const workers = [];
        for (let i = 0; i < initialWorkers; i++) {
          workers.push(runWorker(i));
        }
        let spawnedWorkers = initialWorkers;
        let lastConcurrency = initialWorkers;
        let probeStartSpeed = 0;
        let probeStartAt = 0;
        let noGainStreak = 0;
        const SPEED_PROBE_WAIT_MS = 5e3;
        const MIN_GAIN_RATIO = 0.1;
        const MAX_NO_GAIN = 2;
        const monitor = setInterval(() => {
          if (!running || abortController.signal.aborted) return;
          if (concurrency.isFrozen) return;
          const target = concurrency.currentCount();
          while (spawnedWorkers < target) {
            workers.push(runWorker(spawnedWorkers));
            spawnedWorkers += 1;
          }
          const now = Date.now();
          if (spawnedWorkers > lastConcurrency && probeStartAt === 0) {
            probeStartAt = now;
            probeStartSpeed = currentSpeed;
            lastConcurrency = spawnedWorkers;
            return;
          }
          if (probeStartAt === 0) return;
          if (now - probeStartAt < SPEED_PROBE_WAIT_MS) return;
          probeStartAt = 0;
          if (spawnedWorkers <= concurrency.min) return;
          const gainThreshold = probeStartSpeed > 0 ? probeStartSpeed * (1 + MIN_GAIN_RATIO) : 1024;
          if (currentSpeed >= gainThreshold) {
            noGainStreak = 0;
            return;
          }
          noGainStreak += 1;
          if (noGainStreak >= MAX_NO_GAIN) {
            concurrency.freeze();
          }
        }, 1e3);
        await Promise.all(workers);
        clearInterval(monitor);
        if (cancelled) {
          try {
            await writer.abort();
          } catch {
          }
          try {
            await store.deleteTask(task.taskId);
          } catch {
          }
          return { ok: false, cancelled: true };
        }
        if (abortController.signal.aborted && lastChunkError) {
          const error2 = lastChunkError;
          try {
            await writer.abort();
          } catch {
          }
          onError(error2);
          return { ok: false, error: error2 };
        }
        if (isComplete(chunkMap)) {
          const result = await writer.close();
          try {
            await store.deleteTask(task.taskId);
          } catch {
          }
          onComplete(result);
          return { ok: true, result };
        }
        const failedCount = countByState(chunkMap, CHUNK_STATE.FAILED);
        const stuckCount = countByState(chunkMap, CHUNK_STATE.DOWNLOADING) + countByState(chunkMap, CHUNK_STATE.PENDING);
        const detail = lastChunkError?.message ? `（${lastChunkError.message}）` : "";
        let error;
        if (stuckCount > 0) {
          error = new Error(`${stuckCount} 个分片请求无响应或挂起，已中止本次下载${detail}`);
          error.code = "CHUNK_STALLED";
        } else {
          error = new Error(`${failedCount} 个分片下载失败，已达最大重试次数${detail}`);
          error.code = "CHUNK_FAILURE";
        }
        error.failedChunks = failedCount + stuckCount;
        abortController.abort();
        try {
          await writer.abort();
        } catch {
        }
        onError(error);
        return { ok: false, error };
      } catch (error) {
        onError(error);
        return { ok: false, error };
      } finally {
        clearInterval(stallTimer);
        running = false;
      }
    }
    function start() {
      if (downloadPromise) return downloadPromise;
      downloadPromise = runAll();
      return downloadPromise;
    }
    function pause() {
      paused = true;
    }
    function resume() {
      paused = false;
    }
    function cancel() {
      cancelled = true;
      abortController.abort();
    }
    function getStats() {
      return {
        total: chunkMap.fileSize,
        downloaded: totalBytesDownloaded(chunkMap),
        speed: currentSpeed,
        completed: countByState(chunkMap, CHUNK_STATE.DOWNLOADED),
        failed: countByState(chunkMap, CHUNK_STATE.FAILED),
        totalChunks: chunkMap.count,
        concurrency: concurrency.currentCount()
      };
    }
    return {
      start,
      pause,
      resume,
      cancel,
      getStats,
      get chunkMap() {
        return chunkMap;
      }
    };
  }

  // src/engines/enhanced/file-writer.js
  function createBlobWriter({ mimeType = "application/octet-stream" } = {}) {
    const chunks = /* @__PURE__ */ new Map();
    let totalSize = 0;
    let closed = false;
    async function write(offset, data) {
      if (closed) throw new Error("Writer is closed");
      chunks.set(Number(offset), data);
      totalSize = Math.max(totalSize, offset + data.byteLength);
    }
    async function close() {
      if (closed) return { size: totalSize };
      closed = true;
      const sortedOffsets = Array.from(chunks.keys()).sort((a, b) => a - b);
      const parts = [];
      let expected = 0;
      for (const offset of sortedOffsets) {
        if (offset !== expected) {
          throw new Error(`Gap in blob: expected offset ${expected}, got ${offset}`);
        }
        parts.push(chunks.get(offset));
        expected += chunks.get(offset).byteLength;
      }
      const blob = new Blob(parts, { type: mimeType });
      chunks.clear();
      return { size: blob.size, blob };
    }
    async function abort() {
      closed = true;
      chunks.clear();
      totalSize = 0;
    }
    return { write, close, abort, get totalSize() {
      return totalSize;
    } };
  }
  async function createFsaWriter({ fileName, suggestedSize }) {
    if (typeof window === "undefined" || !window.showSaveFilePicker) {
      throw new Error("File System Access API not available");
    }
    const handle = await window.showSaveFilePicker({
      suggestedName: fileName,
      ...suggestedSize ? { _suggestedSize: suggestedSize } : {}
    });
    const writable = await handle.createWritable({ keepExistingData: false });
    let closed = false;
    let totalWritten = 0;
    async function write(offset, data) {
      if (closed) throw new Error("Writer is closed");
      await writable.seek(offset);
      await writable.write(data);
      totalWritten = Math.max(totalWritten, offset + data.byteLength);
    }
    async function close() {
      if (closed) return { size: totalWritten };
      closed = true;
      await writable.close();
      return { size: totalWritten, path: handle.name, handle };
    }
    async function abort() {
      if (closed) return;
      closed = true;
      try {
        await writable.close();
      } catch {
      }
    }
    return { write, close, abort, get totalSize() {
      return totalWritten;
    } };
  }
  async function createDirectoryWriter({ directoryHandle, relativePath: relativePath2 } = {}) {
    if (!directoryHandle?.getDirectoryHandle || !directoryHandle?.getFileHandle) {
      throw new Error("A writable directory handle is required");
    }
    const parts = String(relativePath2 || "").split("/").filter(Boolean);
    const fileName = parts.pop();
    if (!fileName || fileName === "." || fileName === "..") {
      throw new Error("A safe relative file path is required");
    }
    let parent = directoryHandle;
    for (const segment of parts) {
      if (segment === "." || segment === "..") {
        throw new Error("A safe relative file path is required");
      }
      parent = await parent.getDirectoryHandle(segment, { create: true });
    }
    const handle = await parent.getFileHandle(fileName, { create: true });
    const writable = await handle.createWritable({ keepExistingData: false });
    let closed = false;
    let totalWritten = 0;
    async function write(offset, data) {
      if (closed) throw new Error("Writer is closed");
      await writable.seek(offset);
      await writable.write(data);
      totalWritten = Math.max(totalWritten, offset + data.byteLength);
    }
    async function close() {
      if (closed) return { size: totalWritten, path: handle.name, handle };
      closed = true;
      await writable.close();
      return { size: totalWritten, path: handle.name, handle };
    }
    async function abort() {
      if (closed) return;
      closed = true;
      try {
        await writable.close();
      } catch {
      }
    }
    return { write, close, abort, get totalSize() {
      return totalWritten;
    } };
  }
  async function createFileWriter({
    fileName,
    fileSize,
    useFsa = true,
    // set to false to force blob mode (for testing)
    mimeType
  } = {}) {
    if (useFsa && typeof window !== "undefined" && window.showSaveFilePicker) {
      try {
        return await createFsaWriter({ fileName, suggestedSize: fileSize });
      } catch {
      }
    }
    return createBlobWriter({ mimeType });
  }

  // src/engines/enhanced-engine.js
  var ENGINE_ID3 = "enhanced";
  var ENGINE_NAME3 = "增强多线程下载";
  var ENGINE_TYPE3 = ENGINE_TYPES.BUILTIN;
  var DEFAULT_SETTINGS = {
    chunkSize: 512 * 1024,
    // 512 KB — balanced request overhead vs slow-link recovery
    concurrencyMin: 2,
    concurrencyMax: 16,
    concurrencyInitial: 6,
    // start near the middle so speed ramps up quickly
    concurrencyCooldownMs: 1e3,
    // shorter cooldown reaches full concurrency sooner
    concurrencyIncreaseAfter: 2,
    // fewer successes between increases
    maxRetries: 3,
    useFsa: true,
    // use File System Access API when available
    resumeEnabled: true
    // persist progress to IndexedDB
  };
  function mergeSettings(userSettings = {}) {
    return { ...DEFAULT_SETTINGS, ...userSettings };
  }
  function createEnhancedEngine({
    settings = {},
    resumeStore,
    // injectable for testing
    createWriter,
    // injectable for testing (receives { fileName, fileSize })
    fetchImpl
  } = {}) {
    const config = mergeSettings(settings);
    const activeDownloads = /* @__PURE__ */ new Map();
    let store = resumeStore || null;
    async function ensureStore() {
      if (store) return store;
      if (!config.resumeEnabled) {
        store = createNullResumeStore();
        return store;
      }
      try {
        store = await createResumeStore();
      } catch {
        store = createNullResumeStore();
      }
      return store;
    }
    async function start(task, callbacks = {}) {
      const { onProgress, onComplete, onError } = callbacks;
      const signedUrl = task.signedUrl;
      if (!signedUrl?.url) {
        const err = createEnhancedError("NO_SIGNED_URL", "没有可用的下载链接", {
          category: "user",
          retryable: false
        });
        onError?.(err);
        throw err;
      }
      if (task.item.size > 0) {
        try {
          await probeRange(signedUrl.url, {
            size: task.item.size,
            headers: signedUrl.headers || null,
            fetchImpl
          });
        } catch (cause) {
          const error = cause?.name === "AbortError" ? cause : createEnhancedError(
            cause?.code || "RANGE_UNSUPPORTED",
            cause?.message || "下载链接不支持分段并发",
            { category: "network", retryable: false, cause }
          );
          onError?.(error);
          throw error;
        }
      }
      const fileName = task.savePath?.split("/").pop() || task.item.name || "download";
      let writer;
      if (createWriter) {
        writer = await createWriter({
          fileName,
          fileSize: task.item.size,
          relativePath: task.savePath || task.item.path || fileName
        });
      } else {
        writer = await createFileWriter({
          fileName,
          fileSize: task.item.size,
          useFsa: config.useFsa
        });
      }
      const theStore = await ensureStore();
      const downloader = createDownloader({
        task,
        writer,
        resumeStore: theStore,
        chunkSize: config.chunkSize,
        concurrency: {
          min: config.concurrencyMin,
          max: config.concurrencyMax,
          initial: config.concurrencyInitial,
          cooldownMs: config.concurrencyCooldownMs,
          increaseAfter: config.concurrencyIncreaseAfter
        },
        maxRetries: config.maxRetries,
        fetchImpl,
        onProgress: (bytes, speed) => {
          onProgress?.(bytes, speed);
        },
        onComplete: (result2) => {
          activeDownloads.delete(task.taskId);
          onComplete?.(result2);
        },
        onError: (error) => {
          activeDownloads.delete(task.taskId);
          const enhancedError = error.name === "DownloadError" ? error : createEnhancedError(
            error?.code || "DOWNLOAD_FAILED",
            error?.message || "增强下载失败",
            { category: "network", retryable: true, cause: error }
          );
          onError?.(enhancedError);
        }
      });
      activeDownloads.set(task.taskId, downloader);
      const result = await downloader.start();
      if (!result.ok && !result.cancelled) {
        throw result.error || new Error("下载失败");
      }
      return result;
    }
    async function pause(taskId) {
      const downloader = activeDownloads.get(taskId);
      if (downloader) downloader.pause();
    }
    async function resume(taskId) {
      const downloader = activeDownloads.get(taskId);
      if (downloader) downloader.resume();
    }
    async function cancel(taskId) {
      const downloader = activeDownloads.get(taskId);
      if (downloader) {
        downloader.cancel();
        activeDownloads.delete(taskId);
      }
    }
    function getStats(taskId) {
      const downloader = activeDownloads.get(taskId);
      return downloader ? downloader.getStats() : null;
    }
    return {
      id: ENGINE_ID3,
      name: ENGINE_NAME3,
      type: ENGINE_TYPE3,
      start,
      pause,
      resume,
      cancel,
      getStats
    };
  }
  function createEnhancedError(code, message, { category = "network", retryable = true, cause = null } = {}) {
    const error = new Error(message);
    error.name = "DownloadError";
    error.code = code;
    error.category = category;
    error.retryable = retryable;
    if (cause) error.cause = cause;
    return error;
  }
  Object.defineProperty(createEnhancedEngine, "displayName", { value: ENGINE_NAME3, writable: false });
  createEnhancedEngine.id = ENGINE_ID3;
  createEnhancedEngine.type = ENGINE_TYPE3;
  createEnhancedEngine.create = function(config) {
    return createEnhancedEngine(config);
  };

  // src/engines/enhanced/directory-store.js
  var DB_NAME2 = "pan-downloader-enhanced-directory";
  var DB_VERSION2 = 1;
  var STORE_HANDLES = "handles";
  function openDb2() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB not available"));
        return;
      }
      const request = indexedDB.open(DB_NAME2, DB_VERSION2);
      request.onerror = () => reject(request.error);
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_HANDLES)) {
          db.createObjectStore(STORE_HANDLES, { keyPath: "key" });
        }
      };
      request.onsuccess = () => resolve(request.result);
    });
  }
  function promisifyRequest2(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  function createEnhancedDirectoryStore() {
    let db = null;
    async function ensureDb() {
      if (!db) db = await openDb2();
      return db;
    }
    async function get(key) {
      const database = await ensureDb();
      const record = await promisifyRequest2(
        database.transaction(STORE_HANDLES, "readonly").objectStore(STORE_HANDLES).get(String(key))
      );
      return record?.handle || null;
    }
    async function set(key, handle) {
      const database = await ensureDb();
      await promisifyRequest2(
        database.transaction(STORE_HANDLES, "readwrite").objectStore(STORE_HANDLES).put({ key: String(key), handle, updatedAt: Date.now() })
      );
    }
    async function remove(key) {
      const database = await ensureDb();
      await promisifyRequest2(
        database.transaction(STORE_HANDLES, "readwrite").objectStore(STORE_HANDLES).delete(String(key))
      );
    }
    function close() {
      if (db) {
        db.close();
        db = null;
      }
    }
    return { get, set, remove, close };
  }

  // src/core/task-center.js
  function createTaskCenter({ provider, engine, defaultEngine = "browser-native" } = {}) {
    const tasks = /* @__PURE__ */ new Map();
    const listeners = /* @__PURE__ */ new Set();
    let signConcurrency = 2;
    let abortController = null;
    let activeEngine = engine || null;
    let activeEngineId = defaultEngine;
    function emit(event) {
      for (const listener of listeners) {
        try {
          listener(event);
        } catch {
        }
      }
    }
    function on(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
    function getTask(taskId) {
      return tasks.get(taskId) || null;
    }
    function getAllTasks() {
      return Array.from(tasks.values());
    }
    function updateTask(taskId, updater) {
      const task = tasks.get(taskId);
      if (!task) return null;
      const updated = updater(task);
      tasks.set(taskId, updated);
      emit({ type: "TASK_UPDATED", task: updated });
      return updated;
    }
    function setEngine(newEngine, engineId) {
      activeEngine = newEngine;
      if (engineId) activeEngineId = engineId;
    }
    function setSignConcurrency(n) {
      signConcurrency = Math.max(1, Number(n) || 1);
    }
    async function signAndDownload(items, { engineId, signal } = {}) {
      if (!provider) throw createDownloadError("NO_PROVIDER", "未设置网盘 Provider", {
        category: "user",
        retryable: false
      });
      const theEngine = activeEngine;
      if (!theEngine) throw createDownloadError("NO_ENGINE", "未设置下载引擎", {
        category: "user",
        retryable: false
      });
      const actualEngineId = engineId || activeEngineId;
      const fileItems = items.filter((item) => item.type === "file");
      if (fileItems.length === 0) return { total: 0 };
      for (const item of fileItems) {
        const task = createDownloadTask({
          item,
          engine: actualEngineId,
          savePath: item.path
        });
        tasks.set(task.taskId, task);
        emit({ type: "TASK_ADDED", task });
      }
      const taskIds = Array.from(tasks.keys()).slice(-fileItems.length);
      const outerSignal = signal || abortController?.signal;
      emit({ type: "SIGN_BATCH_STARTED", count: fileItems.length });
      let signedCount = 0;
      let signIndex = 0;
      async function signWorker() {
        while (signIndex < taskIds.length) {
          if (outerSignal?.aborted) break;
          const idx = signIndex;
          signIndex += 1;
          const taskId = taskIds[idx];
          const task = tasks.get(taskId);
          if (!task) continue;
          updateTask(taskId, (t) => setTaskStatus(t, "signing"));
          try {
            const results = await provider.signUrl([task.item], { signal: outerSignal });
            const result = results.get(task.item.id);
            if (!result) {
              throw createDownloadError("SIGN_EMPTY", "签链未返回结果", {
                category: "network",
                retryable: true
              });
            }
            if (result.error) {
              throw result.error;
            }
            updateTask(taskId, (t) => ({ ...t, signedUrl: result, status: "queued", updatedAt: Date.now() }));
            signedCount += 1;
            emit({ type: "SIGN_PROGRESS", completed: signedCount, total: fileItems.length });
            await startTaskDownload(taskId, theEngine);
          } catch (error) {
            updateTask(taskId, (t) => setTaskError(t, error));
            emit({ type: "SIGN_FAILED", taskId, error });
          }
        }
      }
      const workerCount = Math.min(signConcurrency, taskIds.length);
      await Promise.all(Array.from({ length: workerCount }, () => signWorker()));
      if (outerSignal?.aborted) {
        emit({ type: "BATCH_CANCELLED" });
      } else {
        emit({ type: "SIGN_BATCH_COMPLETED" });
      }
      const batchTasks = taskIds.map((taskId) => tasks.get(taskId)).filter(Boolean);
      const submitted = batchTasks.filter(
        (t) => t.status === "submitted"
      ).length;
      const downloading = batchTasks.filter(
        (t) => t.status === "downloading"
      ).length;
      const completed = batchTasks.filter(
        (t) => t.status === "completed"
      ).length;
      const failed = batchTasks.filter(
        (t) => t.status === "failed"
      ).length;
      return {
        total: fileItems.length,
        signed: signedCount,
        submitted,
        downloading,
        completed,
        failed,
        cancelled: outerSignal?.aborted === true
      };
    }
    async function startTaskDownload(taskId, engine2) {
      const task = tasks.get(taskId);
      if (!task || !task.signedUrl) return;
      updateTask(taskId, (t) => setTaskStatus(t, "downloading"));
      const theEngine = engine2 || activeEngine;
      if (!theEngine) return;
      try {
        await theEngine.start(task, {
          onSubmitted: () => {
            updateTask(taskId, (t) => setTaskStatus(t, "submitted"));
          },
          onProgress: (bytes, speed) => {
            updateTask(taskId, (t) => ({
              ...t,
              bytesDownloaded: bytes,
              speed,
              updatedAt: Date.now()
            }));
          },
          onComplete: () => {
            updateTask(taskId, (t) => {
              const finalBytes = t.bytesDownloaded || t.item.size;
              const sizeOk = t.item.size === 0 || finalBytes === t.item.size;
              if (sizeOk) {
                return setTaskStatus(t, "completed", { bytesDownloaded: finalBytes });
              }
              return setTaskError(t, createDownloadError(
                "SIZE_MISMATCH",
                `下载大小不匹配（预期 ${t.item.size}，实际 ${finalBytes}）`,
                { category: "network", retryable: true }
              ));
            });
            Promise.resolve(provider?.finalizeTask?.(tasks.get(taskId))).catch(() => {
            });
          },
          onError: (error) => {
            updateTask(taskId, (t) => setTaskError(t, error));
          }
        });
      } catch (error) {
        updateTask(taskId, (t) => setTaskError(t, error));
      }
    }
    function cancelAll() {
      if (abortController) {
        abortController.abort();
      }
      if (provider?.cancel) {
        provider.cancel();
      }
      if (activeEngine) {
        for (const task of tasks.values()) {
          if (["signing", "downloading", "queued"].includes(task.status)) {
            activeEngine.cancel(task.taskId).catch(() => {
            });
            updateTask(task.taskId, (t) => setTaskStatus(t, "cancelled"));
          }
        }
      }
      abortController = new AbortController();
    }
    function clearCompleted() {
      for (const [id, task] of tasks.entries()) {
        if (task.status === "completed") {
          tasks.delete(id);
        }
      }
      emit({ type: "COMPLETED_CLEARED" });
    }
    function reset() {
      cancelAll();
      tasks.clear();
      emit({ type: "RESET" });
    }
    abortController = new AbortController();
    return {
      on,
      getTask,
      getAllTasks,
      setEngine,
      setSignConcurrency,
      signAndDownload,
      cancelAll,
      clearCompleted,
      reset
    };
  }
  var task_center_default = createTaskCenter;

  // src/content/task-center-runtime.js
  function toWorkflowFile(task) {
    const item = task.item || {};
    return {
      fid: String(item.rawId || item.id || ""),
      name: String(item.name || ""),
      relativePath: String(task.savePath || item.path || item.name || ""),
      size: Number(item.size || 0)
    };
  }
  function toWorkflowError(error = {}) {
    return {
      code: String(error.code || "DOWNLOAD_FAILED"),
      message: String(error.message || "下载失败"),
      retryable: error.retryable !== false
    };
  }
  function createTaskCenterReducerAdapter({ dispatch, emitSubmitted = false } = {}) {
    if (typeof dispatch !== "function") throw new Error("dispatch is required");
    function handle(event = {}) {
      if (event.type === "BATCH_CANCELLED") {
        dispatch({ type: "CANCELLED" });
        return true;
      }
      if (event.type !== "TASK_UPDATED" || !event.task) return false;
      const task = event.task;
      const file = toWorkflowFile(task);
      if (!file.fid) return false;
      switch (task.status) {
        case "signing":
          dispatch({ type: "RESOLVE_STARTED", file });
          return true;
        case "downloading":
          dispatch({ type: "DOWNLOAD_QUEUED", file, downloadId: task.taskId });
          if (typeof task.bytesDownloaded === "number") {
            dispatch({
              type: "DOWNLOAD_PROGRESS",
              file,
              bytesDownloaded: task.bytesDownloaded,
              speed: Number(task.speed || 0),
              size: Number(task.item?.size || 0)
            });
          }
          return true;
        case "submitted":
          if (emitSubmitted) {
            dispatch({ type: "DOWNLOAD_STATUS", fid: file.fid, status: "submitted" });
          }
          return true;
        case "completed":
          dispatch({ type: "DOWNLOAD_STATUS", fid: file.fid, status: "complete" });
          return true;
        case "failed":
          dispatch({ type: "FILE_FAILED", file, error: toWorkflowError(task.error) });
          return true;
        case "cancelled":
          dispatch({ type: "FILE_CANCELLED", file });
          return true;
        default:
          return false;
      }
    }
    return { handle };
  }
  function createTaskCenterRuntime({
    provider,
    engine,
    taskCenterFactory = task_center_default,
    dispatch,
    emitSubmitted = false
  } = {}) {
    if (!provider?.id) throw new Error("provider is required");
    if (!engine) throw new Error("engine is required");
    if (typeof taskCenterFactory !== "function") throw new Error("taskCenterFactory is required");
    const adapter = createTaskCenterReducerAdapter({ dispatch, emitSubmitted });
    const taskCenter = taskCenterFactory({ provider, engine });
    taskCenter.on(adapter.handle);
    async function start(files, { signal } = {}) {
      dispatch({ type: "DOWNLOAD_BATCH_STARTED", files });
      try {
        return await taskCenter.signAndDownload(files, { signal });
      } finally {
        dispatch({ type: "DOWNLOAD_BATCH_FINISHED" });
      }
    }
    function cancelAll() {
      taskCenter.cancelAll();
    }
    return { start, cancelAll };
  }
  function createBrowserTaskCenterRuntime(options = {}) {
    if (!options.engine?.handleStatus) throw new Error("Browser Native engine is required");
    const runtime = createTaskCenterRuntime(options);
    return {
      ...runtime,
      handleStatus(message) {
        return options.engine.handleStatus(message);
      }
    };
  }
  function createEnhancedTaskCenterRuntime(options = {}) {
    if (options.engine?.id !== "enhanced") {
      throw new Error("Enhanced engine is required");
    }
    return createTaskCenterRuntime(options);
  }
  function createAria2TaskCenterProvider({ provider, defaultHeaders = {} } = {}) {
    if (!provider?.id || typeof provider.signUrl !== "function") {
      throw new Error("provider with signUrl is required");
    }
    return {
      id: provider.id,
      cancel: () => provider.cancel?.(),
      async signUrl(items, options) {
        const signed = await provider.signUrl(items, options);
        const result = /* @__PURE__ */ new Map();
        for (const [itemId, value] of signed || []) {
          if (value?.error) {
            result.set(itemId, value);
            continue;
          }
          result.set(itemId, {
            ...value,
            headers: { ...defaultHeaders, ...value?.headers || {} }
          });
        }
        return result;
      }
    };
  }

  // src/core/download-path.js
  var RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
  function sanitizeSegment(value) {
    const trimmed = String(value ?? "").trim();
    if (trimmed === "." || trimmed === "..") return "_";
    let segment = trimmed.replace(/[<>:"\\|?*\u0000-\u001f]/g, "_");
    segment = segment.replace(/[. ]+$/g, "");
    if (!segment) return "未命名";
    const dotIndex = segment.indexOf(".");
    const baseName = dotIndex === -1 ? segment : segment.slice(0, dotIndex);
    if (RESERVED_NAME.test(baseName)) {
      segment = `${baseName}_${dotIndex === -1 ? "" : segment.slice(dotIndex)}`;
    }
    return segment;
  }
  function sanitizeDownloadPath(relativePath2) {
    const segments = String(relativePath2 ?? "").replace(/\\/g, "/").split("/").filter((segment) => segment.length > 0).map(sanitizeSegment);
    return segments.length > 0 ? segments.join("/") : "未命名";
  }

  // src/engines/command-export.js
  function normalizeEntry(entry) {
    const downloadUrl = String(entry?.downloadUrl || "").trim();
    let parsed;
    try {
      parsed = new URL(downloadUrl);
    } catch {
      throw new Error("导出项缺少有效的 HTTPS 下载链接");
    }
    if (parsed.protocol !== "https:") {
      throw new Error("导出项必须使用 HTTPS 下载链接");
    }
    return {
      downloadUrl,
      headers: entry?.headers && typeof entry.headers === "object" ? entry.headers : {},
      savePath: sanitizeDownloadPath(entry?.relativePath || entry?.name)
    };
  }
  function quotePowerShell(value) {
    return `'${String(value).replaceAll("'", "''")}'`;
  }
  function quotePosix(value) {
    return `'${String(value).replaceAll("'", `'"'"'`)}'`;
  }
  function headerArguments(headers, option, quote) {
    return Object.entries(headers).flatMap(([name, value]) => [
      option,
      quote(`${name}: ${value}`)
    ]);
  }
  function formatDirectLinks(entries = []) {
    return entries.map((entry) => normalizeEntry(entry).downloadUrl).join("\n");
  }
  function formatCurlCommands(entries = [], { platform = "windows" } = {}) {
    if (!["windows", "posix"].includes(platform)) {
      throw new Error(`不支持的 cURL 平台：${platform}`);
    }
    const executable = platform === "windows" ? "curl.exe" : "curl";
    const quote = platform === "windows" ? quotePowerShell : quotePosix;
    return entries.map((entry) => {
      const normalized = normalizeEntry(entry);
      return [
        executable,
        "-L",
        "-C",
        "-",
        "--create-dirs",
        quote(normalized.downloadUrl),
        "-o",
        quote(normalized.savePath),
        ...headerArguments(normalized.headers, "-H", quote)
      ].join(" ");
    }).join("\n");
  }
  function formatAria2cCommands(entries = []) {
    return entries.map((entry) => {
      const normalized = normalizeEntry(entry);
      const slashIndex = normalized.savePath.lastIndexOf("/");
      const directory = slashIndex === -1 ? "" : normalized.savePath.slice(0, slashIndex);
      const filename = slashIndex === -1 ? normalized.savePath : normalized.savePath.slice(slashIndex + 1);
      return [
        "aria2c",
        quotePowerShell(normalized.downloadUrl),
        ...directory ? ["--dir", quotePowerShell(directory)] : [],
        "--out",
        quotePowerShell(filename),
        ...headerArguments(normalized.headers, "--header", quotePowerShell)
      ].join(" ");
    }).join("\n");
  }

  // src/content/export-workflow.js
  function createAbortError2() {
    const error = new Error("操作已取消");
    error.name = "AbortError";
    error.code = "CANCELLED";
    return error;
  }
  function withAbort2(promise, signal) {
    if (!signal) return Promise.resolve(promise);
    if (signal.aborted) return Promise.reject(createAbortError2());
    return new Promise((resolve, reject) => {
      const abort = () => {
        cleanup();
        reject(createAbortError2());
      };
      const cleanup = () => signal.removeEventListener("abort", abort);
      signal.addEventListener("abort", abort, { once: true });
      Promise.resolve(promise).then(
        (value) => {
          cleanup();
          resolve(value);
        },
        (error) => {
          cleanup();
          reject(error);
        }
      );
    });
  }
  function normalizeError(error) {
    return {
      code: String(error?.code || "EXPORT_RESOLVE_FAILED"),
      message: String(error?.message || "获取临时直链失败")
    };
  }
  async function resolveFilesForExport({
    files = [],
    bridge,
    concurrency = 2,
    signal,
    onProgress = () => {
    }
  }) {
    if (typeof bridge !== "function") throw new Error("Export bridge is required");
    const targets = Array.isArray(files) ? [...files] : [];
    if (signal?.aborted) {
      return {
        total: targets.length,
        successes: [],
        failures: [],
        cancelled: true
      };
    }
    const results = new Array(targets.length);
    let nextIndex = 0;
    let completed = 0;
    let succeeded = 0;
    let failed = 0;
    async function worker() {
      while (nextIndex < targets.length && !signal?.aborted) {
        const index = nextIndex;
        nextIndex += 1;
        const file = targets[index];
        try {
          const resolved = await withAbort2(bridge("resolveFile", file), signal);
          const downloadUrl = String(resolved?.downloadUrl || "").trim();
          if (!downloadUrl) {
            const error = new Error("未获取到有效下载链接");
            error.code = "MISSING_DOWNLOAD_URL";
            throw error;
          }
          results[index] = { ok: true, file, resolved: { ...resolved, downloadUrl } };
          succeeded += 1;
        } catch (error) {
          if (signal?.aborted || error?.name === "AbortError") return;
          results[index] = { ok: false, file, error: normalizeError(error) };
          failed += 1;
        }
        completed += 1;
        onProgress({ total: targets.length, completed, succeeded, failed });
      }
    }
    const workerCount = Math.min(
      Math.max(1, Number(concurrency) || 1),
      targets.length || 1
    );
    await Promise.all(Array.from({ length: workerCount }, () => worker()));
    if (signal?.aborted) {
      return {
        total: targets.length,
        successes: [],
        failures: [],
        cancelled: true
      };
    }
    const finished = results.filter(Boolean);
    return {
      total: targets.length,
      successes: finished.filter((result) => result.ok).map(({ file, resolved }) => ({ file, resolved })),
      failures: finished.filter((result) => !result.ok).map(({ file, error }) => ({ file, error })),
      cancelled: false
    };
  }

  // src/content/download-workflow.js
  function asWorkflowError(error) {
    return {
      code: String(error?.code || "DOWNLOAD_FAILED"),
      message: String(error?.message || "创建下载失败"),
      retryable: error?.retryable !== false
    };
  }
  function asCopyError(error) {
    return {
      code: String(error?.code || "COPY_FAILED"),
      message: String(error?.message || "复制链接失败"),
      retryable: error?.retryable !== false
    };
  }
  function isBaiduDirectLinkLimit(item) {
    return [item?.error, item?.copyError].some(
      (error) => error?.code === "BAIDU_FILE_SIZE_LIMIT" || error?.code === "BAIDU_SHARE_FILE_UNAVAILABLE"
    );
  }
  function canSelectForDirectLink(item) {
    return ["pending", "failed"].includes(item?.status) && !isBaiduDirectLinkLimit(item);
  }
  function baiduDirectLinkLimitError(item) {
    const error = [item?.error, item?.copyError].find(
      (candidate) => candidate?.code === "BAIDU_FILE_SIZE_LIMIT" || candidate?.code === "BAIDU_SHARE_FILE_UNAVAILABLE"
    );
    if (!error) return null;
    return {
      code: error.code,
      message: String(error.message || "百度服务端未为该分享文件签发直链"),
      retryable: error.retryable === true
    };
  }
  function formatClipboardWriteError(error) {
    const detail = String(error?.message || "").trim();
    return {
      code: String(error?.code || "CLIPBOARD_WRITE_FAILED"),
      message: detail ? `写入剪贴板失败：${detail}` : "写入剪贴板失败"
    };
  }
  function createAbortError3() {
    const error = new Error("操作已取消");
    error.name = "AbortError";
    error.code = "CANCELLED";
    return error;
  }
  function createOperationToken() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
  function withAbort3(promise, signal) {
    if (!signal) return Promise.resolve(promise);
    if (signal.aborted) return Promise.reject(createAbortError3());
    return new Promise((resolve, reject) => {
      const abort = () => {
        cleanup();
        reject(createAbortError3());
      };
      const cleanup = () => signal.removeEventListener("abort", abort);
      signal.addEventListener("abort", abort, { once: true });
      Promise.resolve(promise).then(
        (value) => {
          cleanup();
          resolve(value);
        },
        (error) => {
          cleanup();
          reject(error);
        }
      );
    });
  }
  var copyQueue = Promise.resolve();
  function canProbePcLink(item) {
    return item?.status === "failed" && item?.error?.code === "QUARK_FILE_SIZE_LIMIT" && item?.probe?.status !== "probing" && item?.probe?.status !== "available";
  }
  function formatProbeError(error) {
    const code = String(error?.code || "PROBE_FAILED");
    return {
      code,
      message: code === "QUARK_FILE_SIZE_LIMIT" ? "登录态探测仍返回 23018，当前登录态无法签发直链" : String(error?.message || "登录态探测失败")
    };
  }
  function canResolvePersonalDisk(item) {
    return isBaiduDirectLinkLimit(item) && ["failed", "pending"].includes(item?.status) && item?.personalDisk?.status !== "searching" && item?.personalDisk?.status !== "available";
  }
  function createInitialDownloadState() {
    return {
      phase: "idle",
      total: 0,
      queued: 0,
      completed: 0,
      failed: 0,
      cancelled: false,
      warnings: [],
      folderFailures: [],
      globalError: null,
      items: {}
    };
  }
  function getSelectedFiles(state) {
    return Object.values(state?.items || {}).filter(
      (item) => item.selected === true && canSelectForDirectLink(item)
    );
  }
  function reduceDownloadState(state, event) {
    switch (event.type) {
      case "SCAN_STARTED":
        return { ...createInitialDownloadState(), phase: "scanning" };
      case "SCAN_SUCCEEDED": {
        const items = Object.fromEntries(
          event.files.map((file) => [
            file.fid,
            {
              ...file,
              status: "pending",
              error: null,
              everQueued: false,
              probe: null,
              selected: true,
              copyStatus: "idle",
              copyError: null
            }
          ])
        );
        return {
          ...state,
          phase: "ready",
          total: event.files.length,
          warnings: event.warnings || [],
          folderFailures: event.failures || [],
          items
        };
      }
      case "SET_FILE_SELECTED": {
        const item = state.items[event.fid];
        if (!item || !canSelectForDirectLink(item)) return state;
        return {
          ...state,
          items: {
            ...state.items,
            [event.fid]: { ...item, selected: event.selected === true }
          }
        };
      }
      case "SET_ALL_SELECTED":
        return {
          ...state,
          items: Object.fromEntries(
            Object.entries(state.items).map(([fid, item]) => [
              fid,
              canSelectForDirectLink(item) ? { ...item, selected: event.selected === true } : item
            ])
          )
        };
      case "COPY_STARTED": {
        const item = state.items[event.file.fid];
        if (!item) return state;
        return {
          ...state,
          items: {
            ...state.items,
            [event.file.fid]: { ...item, copyStatus: "copying", copyError: null }
          }
        };
      }
      case "COPY_SUCCEEDED": {
        const item = state.items[event.file.fid];
        if (!item) return state;
        return {
          ...state,
          items: {
            ...state.items,
            [event.file.fid]: { ...item, copyStatus: "copied", copyError: null }
          }
        };
      }
      case "COPY_FAILED": {
        const item = state.items[event.file.fid];
        if (!item) return state;
        return {
          ...state,
          items: {
            ...state.items,
            [event.file.fid]: {
              ...item,
              selected: isBaiduDirectLinkLimit({ copyError: event.error }) ? false : item.selected,
              copyStatus: "failed",
              copyError: event.error
            }
          }
        };
      }
      case "COPY_RESET": {
        const item = state.items[event.file.fid];
        if (!item) return state;
        return {
          ...state,
          items: {
            ...state.items,
            [event.file.fid]: { ...item, copyStatus: "idle", copyError: null }
          }
        };
      }
      case "SCAN_FAILED":
        return { ...state, phase: "partial", globalError: event.error };
      case "DOWNLOAD_BATCH_STARTED":
        return { ...state, cancelled: false, phase: "resolving" };
      case "DOWNLOAD_BATCH_FINISHED": {
        const active = Object.values(state.items).some(
          (item) => ["resolving", "downloading"].includes(item.status)
        );
        const hasSubmitted = Object.values(state.items).some(
          (item) => item.status === "submitted"
        );
        return {
          ...state,
          phase: active ? "downloading" : state.failed > 0 ? "partial" : hasSubmitted ? "submitted" : state.cancelled ? "cancelled" : "ready"
        };
      }
      case "RESOLVE_STARTED": {
        const current = state.items[event.file.fid] || {};
        return {
          ...state,
          phase: "resolving",
          failed: Math.max(0, state.failed - (current.status === "failed" ? 1 : 0)),
          items: {
            ...state.items,
            [event.file.fid]: {
              ...current,
              error: null,
              nativeTerminal: false,
              progress: null,
              status: "resolving"
            }
          }
        };
      }
      case "FILE_CANCELLED": {
        const current = state.items[event.file.fid];
        if (!current || !["resolving", "downloading"].includes(current.status)) return state;
        const restoreFailure = event.file.status === "failed";
        return {
          ...state,
          failed: state.failed + (restoreFailure ? 1 : 0),
          items: {
            ...state.items,
            [event.file.fid]: {
              ...current,
              error: restoreFailure ? event.file.error : null,
              selected: event.file.selected !== false,
              status: restoreFailure ? "failed" : "pending"
            }
          }
        };
      }
      case "DOWNLOAD_QUEUED": {
        const current = state.items[event.file.fid] || {};
        return {
          ...state,
          phase: current.nativeTerminal ? state.phase : "downloading",
          queued: state.queued + (current.everQueued ? 0 : 1),
          items: {
            ...state.items,
            [event.file.fid]: {
              ...current,
              downloadId: event.downloadId,
              everQueued: true,
              nativeTerminal: current.nativeTerminal === true,
              selected: false,
              status: current.nativeTerminal ? current.status : "downloading"
            }
          }
        };
      }
      case "DOWNLOAD_PROGRESS": {
        const item = state.items[event.file.fid];
        if (!item || item.status === "complete" || item.nativeTerminal) return state;
        return {
          ...state,
          items: {
            ...state.items,
            [event.file.fid]: {
              ...item,
              progress: {
                bytesDownloaded: Math.max(0, Number(event.bytesDownloaded || 0)),
                size: Math.max(0, Number(event.size || item.size || 0)),
                speed: Math.max(0, Number(event.speed || 0))
              }
            }
          }
        };
      }
      case "FILE_FAILED": {
        const current = state.items[event.file.fid] || {};
        const blocked = isBaiduDirectLinkLimit({ error: event.error });
        return {
          ...state,
          failed: state.failed + (current.status === "failed" ? 0 : 1),
          items: {
            ...state.items,
            [event.file.fid]: {
              ...current,
              error: event.error,
              selected: blocked ? false : current.selected,
              status: "failed"
            }
          }
        };
      }
      case "RETRY_STARTED": {
        const item = state.items[event.file.fid];
        if (!item) return state;
        return {
          ...state,
          phase: "resolving",
          failed: Math.max(0, state.failed - (item.status === "failed" ? 1 : 0)),
          items: {
            ...state.items,
            [event.file.fid]: {
              ...item,
              error: null,
              nativeTerminal: false,
              progress: null,
              status: "resolving"
            }
          }
        };
      }
      case "PROBE_STARTED": {
        const item = state.items[event.file.fid];
        if (!item) return state;
        return {
          ...state,
          items: {
            ...state.items,
            [event.file.fid]: {
              ...item,
              probe: {
                status: "probing",
                message: "正在使用当前登录态申请 PC 端直链"
              }
            }
          }
        };
      }
      case "PROBE_SUCCEEDED": {
        const item = state.items[event.file.fid];
        if (!item) return state;
        return {
          ...state,
          items: {
            ...state.items,
            [event.file.fid]: {
              ...item,
              probe: {
                status: "available",
                host: String(event.result?.host || ""),
                message: "当前登录态可签发直链，尚未开始下载"
              }
            }
          }
        };
      }
      case "PROBE_FAILED": {
        const item = state.items[event.file.fid];
        if (!item) return state;
        return {
          ...state,
          items: {
            ...state.items,
            [event.file.fid]: {
              ...item,
              probe: {
                status: "failed",
                code: String(event.error?.code || "PROBE_FAILED"),
                message: String(event.error?.message || "登录态探测失败")
              }
            }
          }
        };
      }
      case "PERSONAL_DISK_STARTED": {
        const item = state.items[event.file.fid];
        if (!item) return state;
        return {
          ...state,
          items: {
            ...state.items,
            [event.file.fid]: {
              ...item,
              personalDisk: {
                status: "searching",
                message: "正在个人网盘中查找同名文件"
              }
            }
          }
        };
      }
      case "PERSONAL_DISK_RESOLVED": {
        const item = state.items[event.file.fid];
        if (!item) return state;
        const failed = state.failed - (item.status === "failed" ? 1 : 0);
        return {
          ...state,
          failed: Math.max(0, failed),
          items: {
            ...state.items,
            [event.file.fid]: {
              ...item,
              status: "pending",
              error: null,
              selected: true,
              copyStatus: "idle",
              copyError: null,
              personalDisk: {
                status: "available",
                fsid: String(event.result?.fsid || ""),
                downloadUrl: String(event.result?.downloadUrl || ""),
                message: "已从个人网盘取得下载链接"
              },
              metadata: {
                ...item.metadata || {},
                personalDisk: {
                  fsid: String(event.result?.fsid || ""),
                  downloadUrl: String(event.result?.downloadUrl || "")
                }
              }
            }
          }
        };
      }
      case "PERSONAL_DISK_FAILED": {
        const item = state.items[event.file.fid];
        if (!item) return state;
        return {
          ...state,
          items: {
            ...state.items,
            [event.file.fid]: {
              ...item,
              personalDisk: {
                status: "failed",
                code: String(event.error?.code || "PERSONAL_DISK_FAILED"),
                message: String(event.error?.message || "从个人网盘解析失败")
              }
            }
          }
        };
      }
      case "CANCELLED": {
        const active = Object.values(state.items).some(
          (item) => ["resolving", "downloading"].includes(item.status)
        );
        const hasSubmitted = Object.values(state.items).some(
          (item) => item.status === "submitted"
        );
        return {
          ...state,
          cancelled: true,
          phase: active ? "downloading" : state.failed > 0 ? "partial" : hasSubmitted ? "submitted" : "cancelled"
        };
      }
      case "WORKFLOW_FINISHED": {
        const hasSubmitted = Object.values(state.items).some(
          (item) => item.status === "submitted"
        );
        return {
          ...state,
          phase: state.failed > 0 ? "partial" : hasSubmitted ? "submitted" : state.cancelled ? "cancelled" : state.completed >= state.total ? "complete" : state.queued > 0 ? "downloading" : "complete"
        };
      }
      case "DOWNLOAD_STATUS": {
        const item = state.items[event.fid];
        if (!item || item.status === "complete" || item.nativeTerminal) return state;
        if (event.status === "submitted") {
          const nextItems2 = {
            ...state.items,
            [event.fid]: {
              ...item,
              error: null,
              nativeTerminal: true,
              selected: false,
              status: "submitted"
            }
          };
          const active2 = Object.values(nextItems2).some(
            (candidate) => ["resolving", "downloading"].includes(candidate.status)
          );
          return {
            ...state,
            phase: active2 ? "downloading" : state.failed > 0 ? "partial" : "submitted",
            items: nextItems2
          };
        }
        const succeeded = event.status === "complete";
        const completed = state.completed + (succeeded ? 1 : 0);
        const failed = state.failed + (succeeded ? 0 : 1);
        const nextItems = {
          ...state.items,
          [event.fid]: {
            ...item,
            error: succeeded ? null : {
              code: event.status,
              message: event.message || (event.status === "size-mismatch" ? "下载完成，但文件大小与网盘元数据不一致" : event.status === "not-started" ? "浏览器阻止了连续下载，请在地址栏允许多个文件下载后重试" : `浏览器下载已中断${event.error ? `（${event.error}）` : ""}`),
              retryable: true
            },
            nativeTerminal: true,
            status: succeeded ? "complete" : "failed"
          }
        };
        const active = Object.values(nextItems).some(
          (candidate) => ["resolving", "downloading"].includes(candidate.status)
        );
        return {
          ...state,
          completed,
          failed,
          phase: active ? "downloading" : failed > 0 ? "partial" : "complete",
          items: nextItems
        };
      }
      default:
        return state;
    }
  }
  async function performCopyFileLink({
    file,
    bridge,
    writeText,
    onEvent = () => {
    }
  }) {
    const unavailable = baiduDirectLinkLimitError(file);
    if (unavailable) {
      onEvent({ type: "COPY_FAILED", file, error: unavailable });
      return { ok: false, error: unavailable };
    }
    onEvent({ type: "COPY_STARTED", file });
    let writingClipboard = false;
    try {
      const resolved = await bridge("resolveFile", file);
      const downloadUrl = String(resolved?.downloadUrl || "").trim();
      if (!downloadUrl) {
        const error = new Error("未获取到有效下载链接");
        error.code = "MISSING_DOWNLOAD_URL";
        throw error;
      }
      writingClipboard = true;
      await writeText(downloadUrl);
      onEvent({ type: "COPY_SUCCEEDED", file });
      return { ok: true };
    } catch (error) {
      const copyError = writingClipboard ? formatClipboardWriteError(error) : asCopyError(error);
      onEvent({ type: "COPY_FAILED", file, error: copyError });
      return { ok: false, error: copyError };
    }
  }
  function copyFileLink(options) {
    const operation = copyQueue.then(() => performCopyFileLink(options));
    copyQueue = operation.then(
      () => void 0,
      () => void 0
    );
    return operation;
  }
  async function scanShareWorkflow({
    bridge,
    onEvent = () => {
    },
    signal,
    scanOptions = {}
  }) {
    onEvent({ type: "SCAN_STARTED" });
    if (signal?.aborted) {
      onEvent({ type: "CANCELLED" });
      throw createAbortError3();
    }
    const cancelToken = createOperationToken();
    const cancelRemoteScan = () => {
      void bridge("cancelScan", { cancelToken }).catch(() => {
      });
    };
    signal?.addEventListener("abort", cancelRemoteScan, { once: true });
    try {
      const scan = await withAbort3(bridge("scanShare", {
        cancelToken,
        maxDepth: 10,
        maxFiles: 500,
        pageSize: 100,
        ...scanOptions
      }), signal);
      const result = {
        files: Array.isArray(scan?.files) ? scan.files : [],
        directories: scan?.directories || [],
        failures: scan?.failures || [],
        warnings: scan?.warnings || []
      };
      onEvent({ type: "SCAN_SUCCEEDED", ...result });
      return result;
    } catch (error) {
      if (signal?.aborted || error?.name === "AbortError") {
        onEvent({ type: "CANCELLED" });
        throw createAbortError3();
      }
      onEvent({ type: "SCAN_FAILED", error: asWorkflowError(error) });
      throw error;
    } finally {
      signal?.removeEventListener("abort", cancelRemoteScan);
    }
  }

  // src/content/scan-notice.js
  var SESSION_ERROR_CODES = /* @__PURE__ */ new Set([
    "BAIDU_SESSION_REQUIRED",
    "BAIDU_SESSION_EXPIRED",
    "QUARK_SESSION_EXPIRED"
  ]);
  var PASSCODE_REQUIRED_CODES = /* @__PURE__ */ new Set(["QUARK_PASSCODE_REQUIRED"]);
  function getScanNotice(error) {
    const isSessionError = SESSION_ERROR_CODES.has(String(error?.code || ""));
    const isPasscodeRequired = PASSCODE_REQUIRED_CODES.has(String(error?.code || ""));
    const notice = {
      title: "扫描文件列表失败",
      message: isSessionError ? "未检测到有效的网盘登录状态。请先在当前页面登录网盘账号，完成后刷新页面，再重新扫描。" : isPasscodeRequired ? "该分享设置了提取码，请输入提取码后重新扫描。" : String(error?.message || "读取分享文件列表时发生错误，请刷新页面后重试。"),
      retry: true
    };
    if (isPasscodeRequired) notice.passcodeRequired = true;
    return notice;
  }
  function getFolderFailureNotice(failures) {
    const items = Array.isArray(failures) ? failures.filter(Boolean) : [];
    const details = items.slice(0, 3).map((failure) => {
      const path = String(failure.path || "未知目录");
      const message = String(failure.message || "读取失败");
      const apiCode = Number(failure.apiCode || 0);
      return `${path}：${message}${apiCode ? `（百度错误码 ${apiCode}）` : ""}`;
    });
    return {
      title: `${items.length} 个目录读取失败`,
      message: details.join("；")
    };
  }

  // src/content/content.js
  var ROOT_ID = "quark-direct-downloader-root";
  var DOWNLOAD_ENGINE_STORAGE_KEY = "downloadEngine";
  var ENHANCED_DIRECTORY_STORAGE_KEY = "enhanced";
  function formatBytes(value) {
    const bytes = Number(value || 0);
    if (bytes <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
  }
  function formatSpeed(value) {
    const bytes = Number(value || 0);
    if (bytes <= 0) return "0 B/s";
    const units = ["B/s", "KB/s", "MB/s", "GB/s"];
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
  }
  function formatEta(remainingBytes, speed) {
    const remaining = Number(remainingBytes || 0);
    const rate = Number(speed || 0);
    if (remaining <= 0 || rate <= 0) return "";
    const seconds = remaining / rate;
    if (seconds < 60) return `${Math.max(1, Math.round(seconds))} 秒`;
    if (seconds < 3600) {
      return `${Math.floor(seconds / 60)} 分 ${Math.round(seconds % 60)} 秒`;
    }
    return `${Math.floor(seconds / 3600)} 小时 ${Math.floor(seconds % 3600 / 60)} 分`;
  }
  function phaseText(state, engineId) {
    const labels = {
      idle: "打开助手后读取分享目录",
      scanning: "正在读取分享目录",
      ready: "目录已读取，等待选择",
      resolving: "正在获取临时直链",
      downloading: engineId === "aria2" ? "Aria2 / Motrix 正在下载" : engineId === "idm" ? "正在推送到 IDM" : engineId === "enhanced" ? "增强下载正在分段并发写入" : "浏览器正在下载",
      submitted: "已推送到 IDM，请在 IDM 查看进度",
      complete: "已创建的下载已完成",
      partial: "部分文件未完成",
      cancelled: "已取消尚未创建的任务"
    };
    return labels[state.phase] || "处理中";
  }
  function itemStateText(item) {
    const labels = {
      pending: "等待",
      resolving: "签链中",
      downloading: "下载中",
      submitted: "已推送",
      complete: "完成",
      failed: "失败"
    };
    return labels[item.status] || item.status;
  }
  function downloadButtonText(item) {
    if (isBaiduDirectLinkLimit(item)) return "服务限制";
    const labels = {
      resolving: "签链中",
      downloading: "下载中",
      submitted: "已推送",
      complete: "已完成",
      failed: "重试"
    };
    return labels[item.status] || "下载";
  }
  function copyButtonText(item) {
    if (isBaiduDirectLinkLimit(item)) return "服务限制";
    const labels = {
      copying: "复制中",
      copied: "已复制",
      failed: "重试复制"
    };
    return labels[item.copyStatus] || "复制链接";
  }
  function canRequestDirectLink(item) {
    return ["pending", "failed"].includes(item?.status) && !isBaiduDirectLinkLimit(item);
  }
  function installUi() {
    if (document.getElementById(ROOT_ID)) return;
    const host = document.createElement("div");
    host.id = ROOT_ID;
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
    <style>${styles_default}</style>
    <button class="launcher" type="button" aria-label="打开下载助手">
      <span class="launcher-icon" aria-hidden="true">↓</span>
      <span class="launcher-label">打开下载助手</span>
    </button>
    <section class="panel" aria-label="网盘下载助手" hidden>
      <header class="panel-header">
        <h2 class="panel-title">网盘下载助手</h2>
        <div class="header-actions">
          <button class="icon-button settings-toggle" type="button" aria-label="下载器配置" title="下载器配置">⚙</button>
          <button class="icon-button close" type="button" aria-label="关闭">×</button>
        </div>
      </header>
      <div class="panel-body">
        <div class="engine-toolbar">
          <label class="engine-field">
            <span>下载方式</span>
            <select class="engine-select">
              <option value="browser-native">浏览器下载</option>
              <option value="enhanced">增强下载（分段并发）</option>
              <option value="aria2">Aria2 / Motrix</option>
              <option value="idm">IDM</option>
            </select>
          </label>
          <span class="engine-summary">浏览器原生</span>
        </div>
        <section class="native-diagnostic" hidden aria-label="百度官方下载请求检测">
          <div class="native-diagnostic-heading">
            <span>百度官方下载请求检测</span>
            <div class="native-diagnostic-actions">
              <button class="text-button native-diagnostic-start" type="button">开始检测</button>
              <button class="text-button native-diagnostic-read" type="button">读取结果</button>
            </div>
          </div>
          <p class="native-diagnostic-status" aria-live="polite">开始检测后，请使用百度页面自身的下载按钮；插件不会自动触发下载。</p>
        </section>
        <section class="engine-settings aria2-settings" aria-label="Aria2 配置" hidden>
          <div class="settings-heading">
            <h3>Aria2 / Motrix 配置</h3>
            <button class="text-button profile-new" type="button">新建</button>
          </div>
          <label class="settings-field full-width">
            <span>已保存配置</span>
            <select class="profile-select">
              <option value="">新配置</option>
            </select>
          </label>
          <div class="settings-grid">
            <label class="settings-field">
              <span>名称</span>
              <input class="profile-name" type="text" autocomplete="off" placeholder="本机 Motrix">
            </label>
            <label class="settings-field">
              <span>地址</span>
              <input class="profile-domain" type="url" autocomplete="off" placeholder="http://localhost">
            </label>
            <label class="settings-field">
              <span>端口</span>
              <input class="profile-port" type="number" min="1" max="65535" inputmode="numeric" placeholder="16800">
            </label>
            <label class="settings-field">
              <span>RPC 路径</span>
              <input class="profile-path" type="text" autocomplete="off" placeholder="/jsonrpc">
            </label>
            <label class="settings-field full-width">
              <span>密钥</span>
              <input class="profile-token" type="password" autocomplete="off" placeholder="可留空">
            </label>
            <label class="settings-field full-width">
              <span>下载目录</span>
              <input class="profile-dir" type="text" autocomplete="off" placeholder="D:/Downloads">
            </label>
          </div>
          <label class="default-control">
            <input class="profile-default" type="checkbox">
            <span>设为默认配置</span>
          </label>
          <div class="settings-actions">
            <button class="command profile-test" type="button">测试连接</button>
            <button class="command danger profile-delete" type="button">删除</button>
            <button class="command primary profile-save" type="button">保存</button>
          </div>
          <p class="profile-status" aria-live="polite"></p>
        </section>
        <section class="engine-settings idm-settings" aria-label="IDM 配置" hidden>
          <div class="settings-heading">
            <h3>IDM 配置</h3>
          </div>
          <div class="settings-grid">
            <label class="settings-field full-width">
              <span>客户标识</span>
              <input class="idm-client-id" type="text" inputmode="numeric" autocomplete="off" placeholder="IDM 扩展 client 值">
            </label>
          </div>
          <div class="settings-actions">
            <button class="command primary idm-save" type="button">保存</button>
          </div>
          <p class="profile-status idm-status" aria-live="polite"></p>
        </section>
        <section class="engine-settings enhanced-settings" aria-label="增强下载配置" hidden>
          <div class="settings-heading">
            <h3>增强下载配置</h3>
          </div>
          <label class="settings-field full-width">
            <span>目的目录</span>
            <input class="enhanced-dir-name" type="text" readonly autocomplete="off" placeholder="未选择">
          </label>
          <div class="settings-actions">
            <button class="command primary enhanced-dir-pick" type="button">选择目录</button>
          </div>
          <p class="profile-status enhanced-status" aria-live="polite"></p>
        </section>
        <section class="accelerate-settings" aria-label="非会员加速设置">
          <div class="settings-heading">
            <h3>非会员加速</h3>
          </div>
          <label class="settings-field checkbox-field baidu-txt-field" hidden>
            <input class="baidu-txt-toggle" type="checkbox">
            <span>百度 txt 改名加速（&lt;300MB 文件）</span>
          </label>
          <label class="settings-field checkbox-field quark-save-field" hidden>
            <input class="quark-save-toggle" type="checkbox">
            <span>夸克 转存到个人盘后下载（实验）</span>
          </label>
          <p class="profile-status accelerate-status" aria-live="polite"></p>
        </section>
        <p class="status-line"></p>
        <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-value"></div>
        </div>
        <div class="metrics">
          <div class="metric"><span class="metric-value total">0</span><span class="metric-label">文件</span></div>
          <div class="metric"><span class="metric-value selected">0</span><span class="metric-label">已选</span></div>
          <div class="metric"><span class="metric-value queued">0</span><span class="metric-label">已创建</span></div>
          <div class="metric"><span class="metric-value completed">0</span><span class="metric-label">完成</span></div>
          <div class="metric"><span class="metric-value failed">0</span><span class="metric-label">失败</span></div>
        </div>
        <div class="notices"></div>
        <p class="export-status" aria-live="polite" hidden></p>
        <ul class="file-list"></ul>
      </div>
      <footer class="panel-footer">
        <label class="select-all-control">
          <input class="select-all" type="checkbox">
          <span>全选</span>
        </label>
        <div class="footer-actions">
          <button class="command danger cancel" type="button" hidden>取消</button>
          <div class="export-control">
            <button class="command export-toggle" type="button" aria-haspopup="menu" aria-expanded="false">
              <span>导出</span><span class="export-chevron" aria-hidden="true">⌃</span>
            </button>
            <div class="export-menu" role="menu" aria-label="导出所选文件" hidden>
              <button type="button" role="menuitem" data-export-format="links">复制直链</button>
              <button type="button" role="menuitem" data-export-format="curl-windows">复制 cURL（Windows）</button>
              <button type="button" role="menuitem" data-export-format="curl-posix">复制 cURL（macOS/Linux）</button>
              <button type="button" role="menuitem" data-export-format="aria2c">复制 aria2c（Windows）</button>
            </div>
          </div>
          <button class="command primary download-selected" type="button">下载所选（0）</button>
        </div>
      </footer>
    </section>
  `;
    document.documentElement.appendChild(host);
    const bridge = createBridgeClient({ target: window });
    const launcher = shadow.querySelector(".launcher");
    const launcherLabel = shadow.querySelector(".launcher-label");
    const panel = shadow.querySelector(".panel");
    const panelHeader = shadow.querySelector(".panel-header");
    const providerRuntime = createPageProviderRuntime({
      url: window.location.href,
      bridge
    });
    const providerCall = (operation, payload) => providerRuntime.call(operation, payload);
    const providerDownloadHeaders = providerRuntime.provider.id === "quark" ? { "User-Agent": QUARK_PC_USER_AGENT } : {};
    panel.dataset.providerId = providerRuntime.provider.id;
    const statusLine = shadow.querySelector(".status-line");
    const nativeDiagnostic = shadow.querySelector(".native-diagnostic");
    const nativeDiagnosticStart = shadow.querySelector(".native-diagnostic-start");
    const nativeDiagnosticRead = shadow.querySelector(".native-diagnostic-read");
    const nativeDiagnosticStatus = shadow.querySelector(".native-diagnostic-status");
    const progressTrack = shadow.querySelector(".progress-track");
    const progressValue = shadow.querySelector(".progress-value");
    const notices = shadow.querySelector(".notices");
    const exportStatus = shadow.querySelector(".export-status");
    const fileList = shadow.querySelector(".file-list");
    const selectAll = shadow.querySelector(".select-all");
    const cancelButton = shadow.querySelector(".cancel");
    const exportControl = shadow.querySelector(".export-control");
    const exportToggle = shadow.querySelector(".export-toggle");
    const exportMenu = shadow.querySelector(".export-menu");
    const exportActions = [...shadow.querySelectorAll("[data-export-format]")];
    const downloadSelectedButton = shadow.querySelector(".download-selected");
    const closeButton = shadow.querySelector(".close");
    const settingsToggle = shadow.querySelector(".settings-toggle");
    const engineSelect = shadow.querySelector(".engine-select");
    const engineSummary = shadow.querySelector(".engine-summary");
    const engineSettings = shadow.querySelector(".aria2-settings");
    const idmSettings = shadow.querySelector(".idm-settings");
    const idmClientIdInput = shadow.querySelector(".idm-client-id");
    const idmSaveButton = shadow.querySelector(".idm-save");
    const idmStatus = shadow.querySelector(".idm-status");
    const enhancedSettings = shadow.querySelector(".enhanced-settings");
    const enhancedDirNameInput = shadow.querySelector(".enhanced-dir-name");
    const enhancedDirPickButton = shadow.querySelector(".enhanced-dir-pick");
    const enhancedStatus = shadow.querySelector(".enhanced-status");
    const accelerateStatus = shadow.querySelector(".accelerate-status");
    const baiduTxtField = shadow.querySelector(".baidu-txt-field");
    const baiduTxtToggle = shadow.querySelector(".baidu-txt-toggle");
    const quarkSaveField = shadow.querySelector(".quark-save-field");
    const quarkSaveToggle = shadow.querySelector(".quark-save-toggle");
    const profileSelect = shadow.querySelector(".profile-select");
    const profileNewButton = shadow.querySelector(".profile-new");
    const profileSaveButton = shadow.querySelector(".profile-save");
    const profileDeleteButton = shadow.querySelector(".profile-delete");
    const profileTestButton = shadow.querySelector(".profile-test");
    const profileStatus = shadow.querySelector(".profile-status");
    const profileDefault = shadow.querySelector(".profile-default");
    const profileField = {
      name: shadow.querySelector(".profile-name"),
      domain: shadow.querySelector(".profile-domain"),
      port: shadow.querySelector(".profile-port"),
      path: shadow.querySelector(".profile-path"),
      token: shadow.querySelector(".profile-token"),
      dir: shadow.querySelector(".profile-dir")
    };
    const metric = {
      total: shadow.querySelector(".metric-value.total"),
      selected: shadow.querySelector(".metric-value.selected"),
      queued: shadow.querySelector(".metric-value.queued"),
      completed: shadow.querySelector(".metric-value.completed"),
      failed: shadow.querySelector(".metric-value.failed")
    };
    const copyResetTimers = /* @__PURE__ */ new Map();
    const sendRuntimeMessage = chrome.runtime.sendMessage.bind(chrome.runtime);
    const valueStorage = createChromeValueStorage(chrome.storage.local);
    const enhancedDirectoryStore = createEnhancedDirectoryStore();
    const permissionProxy = createAria2PermissionProxy(sendRuntimeMessage);
    const profileStore = createAria2ProfileStore({
      storage: valueStorage,
      connectionTester: (profile) => testAria2Connection(profile, {
        fetchImpl: createAria2RelayFetch({
          sendMessage: sendRuntimeMessage,
          profileId: profile.id
        })
      })
    });
    let state = createInitialDownloadState();
    let operationRunning = false;
    let abortController = null;
    let selectedEngine = "browser-native";
    let activeEngineId = null;
    let profiles = [];
    let editingProfileId = null;
    let settingsOperation = false;
    let idmClientId = "";
    let idmSettingsOperation = false;
    let exportRunning = false;
    let exportMenuOpen = false;
    let exportNotice = { message: "", status: "" };
    const isBaiduProvider = providerRuntime.provider.id === "baidu";
    baiduTxtField.hidden = !isBaiduProvider;
    quarkSaveField.hidden = isBaiduProvider;
    if (isBaiduProvider) {
      chrome.storage.local.get("baidu_access_token").then((stored) => {
        providerRuntime.provider._baidu?.setAccessToken?.(String(stored?.baidu_access_token || ""));
      }).catch(() => {
      });
    }
    baiduTxtToggle.addEventListener("change", () => {
      providerRuntime.provider._baidu?.setTxtAccelerate?.(baiduTxtToggle.checked);
      accelerateStatus.textContent = baiduTxtToggle.checked ? "已开启：小于 300MB 的文件将转存、改名 .txt 后下载，完成后自动改回。" : "";
    });
    quarkSaveToggle.addEventListener("change", () => {
      providerRuntime.provider._quark?.setSaveThenDownload?.(quarkSaveToggle.checked);
      accelerateStatus.textContent = quarkSaveToggle.checked ? "已开启（实验）：文件将先转存到个人网盘再下载，转存的文件保留在个人网盘。" : "";
    });
    let baiduDirectoryDirty = false;
    let baiduDirectoryRefreshPending = false;
    let enhancedDirectoryHandle = null;
    let enhancedDirectoryOperation = false;
    const idmEngine = createIdmEngine({
      storage: valueStorage,
      sendMessage: sendRuntimeMessage,
      getCookie: () => document.cookie,
      defaultHeaders: {
        ...providerDownloadHeaders,
        Referer: `${window.location.origin}/`
      }
    });
    const browserEngine = browser_native_engine_default({
      sendMessage: sendRuntimeMessage,
      triggerPageDownload: (request) => bridge.call("startPageDownload", request),
      cancelPageDownload: (request) => bridge.call("cancelPageDownload", request)
    });
    const browserTaskRuntime = createBrowserTaskCenterRuntime({
      provider: providerRuntime.provider,
      engine: browserEngine,
      dispatch
    });
    panel.dataset.browserEngineRuntime = "browser-native";
    panel.dataset.browserTaskRuntime = "task-center";
    let activeAria2TaskRuntime = null;
    let activeEnhancedTaskRuntime = null;
    const idmTaskRuntime = createTaskCenterRuntime({
      provider: providerRuntime.provider,
      engine: idmEngine,
      dispatch,
      emitSubmitted: true
    });
    function dispatch(event) {
      state = reduceDownloadState(state, event);
      render();
    }
    function setProfileStatus(message = "", status = "") {
      profileStatus.textContent = message;
      profileStatus.dataset.status = status;
    }
    function setIdmStatus(message = "", status = "") {
      idmStatus.textContent = message;
      idmStatus.dataset.status = status;
    }
    function setEnhancedStatus(message = "", status = "") {
      enhancedStatus.textContent = message;
      enhancedStatus.dataset.status = status;
    }
    function setExportMenu(open) {
      exportMenuOpen = open === true;
      exportMenu.hidden = !exportMenuOpen;
      exportToggle.setAttribute("aria-expanded", String(exportMenuOpen));
    }
    function setExportNotice(message = "", status = "") {
      exportNotice = { message, status };
      exportStatus.textContent = message;
      exportStatus.dataset.status = status;
      exportStatus.hidden = !message;
    }
    function setNativeDiagnosticStatus(message) {
      nativeDiagnosticStatus.textContent = message;
    }
    function formatBaiduNativeDiagnostics(records) {
      if (!Array.isArray(records) || records.length === 0) {
        return "尚未检测到百度官方下载请求。请先开始检测，再选中文件并点击百度页面自己的下载按钮。";
      }
      const latest = records.at(-1);
      const response = latest.hasDlink ? "官方请求返回了下载链接。" : latest.listType === "string" ? "官方请求未返回下载链接，服务端返回了限制结果。" : "官方请求未返回下载链接。";
      const limitedDetail = latest.source === "resource" && latest.errno === null ? "浏览器只能读取请求状态，无法读取响应内容；HTTP 200 不代表获得下载链接。" : "";
      return `${response} 最近请求：${latest.method} ${latest.path}，状态 ${latest.status ?? "未知"}，errno ${latest.errno ?? "未知"}。${limitedDetail}`;
    }
    function getProfileDraft() {
      return {
        name: profileField.name.value,
        domain: profileField.domain.value,
        port: profileField.port.value,
        path: profileField.path.value,
        token: profileField.token.value,
        dir: profileField.dir.value,
        default: profileDefault.checked
      };
    }
    function fillProfileForm(profile = null) {
      editingProfileId = profile?.id || null;
      profileSelect.value = editingProfileId || "";
      profileField.name.value = profile?.name || "本机 Motrix";
      profileField.domain.value = profile?.domain || "http://localhost";
      profileField.port.value = profile?.port || "16800";
      profileField.path.value = profile?.path || "/jsonrpc";
      profileField.token.value = profile?.token || "";
      profileField.dir.value = profile?.dir || "";
      profileDefault.checked = profile ? profile.default === true : profiles.length === 0;
      setProfileStatus();
      renderEngineControls();
    }
    function renderEngineControls() {
      const defaultProfile = profiles.find((profile) => profile.default) || null;
      engineSelect.value = selectedEngine;
      engineSelect.disabled = settingsOperation || idmSettingsOperation;
      engineSummary.textContent = selectedEngine === "aria2" ? defaultProfile?.name || "未配置" : selectedEngine === "idm" ? idmClientId ? `客户 ${idmClientId}` : "未配置" : selectedEngine === "enhanced" ? enhancedDirectoryHandle ? `保存到 ${enhancedDirectoryHandle.name}` : "未选择文件夹" : "浏览器原生";
      const settingsLabel = selectedEngine === "idm" ? "IDM 配置" : selectedEngine === "enhanced" ? "增强下载配置" : "Aria2 / Motrix 配置";
      settingsToggle.setAttribute("aria-label", settingsLabel);
      settingsToggle.title = settingsLabel;
      profileNewButton.disabled = settingsOperation;
      profileSaveButton.disabled = settingsOperation;
      profileDeleteButton.disabled = settingsOperation || !editingProfileId;
      profileTestButton.disabled = settingsOperation || !editingProfileId;
      profileSelect.disabled = settingsOperation || profiles.length === 0;
      profileDefault.disabled = settingsOperation;
      for (const field of Object.values(profileField)) field.disabled = settingsOperation;
      idmClientIdInput.disabled = idmSettingsOperation;
      idmSaveButton.disabled = idmSettingsOperation;
      enhancedDirNameInput.value = enhancedDirectoryHandle?.name || "";
      enhancedDirPickButton.disabled = enhancedDirectoryOperation;
      enhancedDirPickButton.textContent = enhancedDirectoryHandle ? "更换目录" : "选择目录";
    }
    async function refreshProfiles(preferredId = null) {
      profiles = await profileStore.list();
      profileSelect.replaceChildren();
      const newOption = document.createElement("option");
      newOption.value = "";
      newOption.textContent = "新配置";
      profileSelect.appendChild(newOption);
      for (const profile of profiles) {
        const option = document.createElement("option");
        option.value = profile.id;
        option.textContent = `${profile.name}${profile.default ? "（默认）" : ""}`;
        profileSelect.appendChild(option);
      }
      const selected = profiles.find((profile) => profile.id === preferredId) || profiles.find((profile) => profile.default) || null;
      fillProfileForm(selected);
    }
    async function loadEngineSettings() {
      const savedEngine = await valueStorage.get(DOWNLOAD_ENGINE_STORAGE_KEY);
      selectedEngine = ["enhanced", "aria2", "idm"].includes(savedEngine) ? savedEngine : "browser-native";
      idmClientId = String(await valueStorage.get(IDM_CLIENT_STORAGE_KEY) || "");
      idmClientIdInput.value = idmClientId;
      try {
        enhancedDirectoryHandle = await enhancedDirectoryStore.get(ENHANCED_DIRECTORY_STORAGE_KEY);
      } catch {
        enhancedDirectoryHandle = null;
      }
      if (enhancedDirectoryHandle && typeof enhancedDirectoryHandle.queryPermission !== "function") {
        enhancedDirectoryHandle = null;
      }
      await refreshProfiles();
      if (selectedEngine === "aria2" && profiles.length === 0) {
        engineSettings.hidden = false;
        setProfileStatus("请先保存一个 Aria2 / Motrix 配置", "error");
      } else if (selectedEngine === "idm" && !idmClientId) {
        idmSettings.hidden = false;
        setIdmStatus("请先保存 IDM 客户标识", "error");
      } else if (selectedEngine === "enhanced" && !enhancedDirectoryHandle) {
        enhancedSettings.hidden = false;
        setEnhancedStatus("请先选择增强下载的目的目录", "error");
      }
      render();
    }
    async function saveIdmSettings() {
      if (idmSettingsOperation) return;
      idmSettingsOperation = true;
      setIdmStatus("正在保存…");
      renderEngineControls();
      try {
        const value = idmClientIdInput.value.trim();
        if (!/^\d+$/.test(value) || BigInt(value) <= 0n) {
          throw new Error("IDM 客户标识必须是正整数");
        }
        await valueStorage.set(IDM_CLIENT_STORAGE_KEY, value);
        idmClientId = value;
        setIdmStatus("配置已保存", "success");
      } catch (error) {
        setIdmStatus(error?.message || "保存配置失败", "error");
      } finally {
        idmSettingsOperation = false;
        renderEngineControls();
      }
    }
    async function pickEnhancedDirectory() {
      if (enhancedDirectoryOperation) return;
      if (typeof window.showDirectoryPicker !== "function") {
        setEnhancedStatus("当前浏览器不支持选择文件夹，请使用 Chrome 86+", "error");
        return;
      }
      enhancedDirectoryOperation = true;
      renderEngineControls();
      try {
        const handle = await window.showDirectoryPicker({ mode: "readwrite" });
        try {
          await enhancedDirectoryStore.set(ENHANCED_DIRECTORY_STORAGE_KEY, handle);
        } catch {
        }
        enhancedDirectoryHandle = handle;
        setEnhancedStatus(`已保存目的目录：${handle.name}`, "success");
      } catch (error) {
        if (error?.name !== "AbortError") {
          setEnhancedStatus(error?.message || "选择目录失败", "error");
        }
      } finally {
        enhancedDirectoryOperation = false;
        renderEngineControls();
      }
    }
    async function saveProfile() {
      if (settingsOperation) return;
      settingsOperation = true;
      setProfileStatus("正在保存…");
      renderEngineControls();
      try {
        const draft = getProfileDraft();
        const granted = await ensureAria2HostPermission(draft, permissionProxy);
        if (!granted) throw new Error("未授予 Aria2 RPC 地址访问权限");
        let saved = editingProfileId ? await profileStore.update(editingProfileId, draft) : await profileStore.create(draft);
        if (draft.default && !saved.default) {
          saved = await profileStore.setDefault(saved.id);
        }
        await refreshProfiles(saved.id);
        setProfileStatus("配置已保存", "success");
      } catch (error) {
        setProfileStatus(error?.message || "保存配置失败", "error");
      } finally {
        settingsOperation = false;
        renderEngineControls();
      }
    }
    async function deleteProfile() {
      if (settingsOperation || !editingProfileId) return;
      const current = profiles.find((profile) => profile.id === editingProfileId);
      if (!current || !window.confirm(`删除配置“${current.name}”？`)) return;
      settingsOperation = true;
      renderEngineControls();
      try {
        await profileStore.remove(current.id);
        await refreshProfiles();
        setProfileStatus("配置已删除", "success");
      } catch (error) {
        setProfileStatus(error?.message || "删除配置失败", "error");
      } finally {
        settingsOperation = false;
        renderEngineControls();
      }
    }
    async function testProfileConnection() {
      if (settingsOperation || !editingProfileId) return;
      settingsOperation = true;
      setProfileStatus("正在连接…");
      renderEngineControls();
      try {
        const profile = await profileStore.get(editingProfileId);
        const granted = await ensureAria2HostPermission(profile, permissionProxy);
        if (!granted) throw new Error("未授予 Aria2 RPC 地址访问权限");
        const result = await profileStore.testConnection(editingProfileId);
        if (!result.ok) throw new Error(result.error || "连接失败");
        setProfileStatus(`连接成功 · Aria2 ${result.version || ""}`.trim(), "success");
      } catch (error) {
        setProfileStatus(error?.message || "连接失败", "error");
      } finally {
        settingsOperation = false;
        renderEngineControls();
      }
    }
    function renderNotices() {
      notices.replaceChildren();
      const messages = [];
      if (state.globalError?.message) {
        messages.push({ ...getScanNotice(state.globalError), error: true });
      }
      if (state.warnings.includes("depth-limit")) {
        messages.push({ text: "目录层级超过 10 层，较深内容未加入列表", error: false });
      }
      if (state.warnings.includes("file-limit")) {
        messages.push({ text: "文件数量超过 500 个，本次仅显示前 500 个", error: false });
      }
      if (state.folderFailures.length > 0) {
        messages.push({ ...getFolderFailureNotice(state.folderFailures), error: true });
      }
      for (const message of messages) {
        const element = document.createElement("div");
        element.className = `notice${message.error ? " error" : ""}`;
        const content = document.createElement("div");
        content.className = "notice-content";
        if (message.title) {
          const title = document.createElement("strong");
          title.className = "notice-title";
          title.textContent = message.title;
          content.appendChild(title);
        }
        const text = document.createElement("span");
        text.className = "notice-message";
        text.textContent = message.message || message.text;
        content.appendChild(text);
        if (message.passcodeRequired) {
          const form = document.createElement("form");
          form.className = "notice-passcode";
          const input = document.createElement("input");
          input.className = "notice-passcode-input";
          input.type = "text";
          input.autocomplete = "off";
          input.placeholder = "输入提取码";
          input.setAttribute("aria-label", "分享提取码");
          const confirm = document.createElement("button");
          confirm.type = "submit";
          confirm.className = "notice-action";
          confirm.textContent = "确认提取码";
          form.appendChild(input);
          form.appendChild(confirm);
          form.addEventListener("submit", (event) => {
            event.preventDefault();
            const passcode = String(input.value || "").trim();
            if (!passcode) {
              input.focus();
              return;
            }
            void scanShare({ passcode });
          });
          content.appendChild(form);
        }
        element.appendChild(content);
        if (message.retry) {
          const retry = document.createElement("button");
          retry.className = "notice-action";
          retry.type = "button";
          retry.textContent = "重新扫描";
          retry.disabled = operationRunning;
          retry.addEventListener("click", scanShare);
          element.appendChild(retry);
        }
        notices.appendChild(element);
      }
    }
    function renderFiles() {
      fileList.replaceChildren();
      const items = Object.values(state.items);
      for (const item of items) {
        const row = document.createElement("li");
        row.className = "file-row";
        const checkbox = document.createElement("input");
        checkbox.className = "file-select";
        checkbox.type = "checkbox";
        checkbox.checked = item.selected === true;
        checkbox.disabled = !canRequestDirectLink(item);
        checkbox.setAttribute("aria-label", `选择 ${item.relativePath || item.name}`);
        checkbox.addEventListener("change", () => {
          dispatch({
            type: "SET_FILE_SELECTED",
            fid: item.fid,
            selected: checkbox.checked
          });
        });
        row.appendChild(checkbox);
        const info = document.createElement("div");
        info.className = "file-info";
        const name = document.createElement("span");
        name.className = "file-name";
        name.textContent = item.relativePath || item.name;
        info.appendChild(name);
        const meta = document.createElement("span");
        meta.className = "file-meta";
        if (item.status === "downloading" && item.progress && item.size > 0) {
          const percentRaw = Math.min(
            100,
            item.progress.bytesDownloaded / item.size * 100
          );
          const percent = percentRaw >= 10 ? Math.round(percentRaw) : Math.round(percentRaw * 10) / 10;
          const speedText = item.progress.speed > 0 ? ` · ${formatSpeed(item.progress.speed)}` : "";
          const etaText = item.progress.speed > 0 ? ` · 剩余 ${formatEta(item.size - item.progress.bytesDownloaded, item.progress.speed)}` : "";
          meta.textContent = `${percent}% · ${formatBytes(item.progress.bytesDownloaded)} / ${formatBytes(item.size)}${speedText}${etaText}`;
          info.appendChild(meta);
          const bar = document.createElement("div");
          bar.className = "file-progress";
          bar.setAttribute("role", "progressbar");
          bar.setAttribute("aria-valuemin", "0");
          bar.setAttribute("aria-valuemax", "100");
          bar.setAttribute("aria-valuenow", String(percent));
          const fill = document.createElement("div");
          fill.className = "file-progress-value";
          fill.style.width = `${percent}%`;
          bar.appendChild(fill);
          info.appendChild(bar);
        } else {
          meta.textContent = formatBytes(item.size);
          info.appendChild(meta);
        }
        row.appendChild(info);
        const stateLabel = document.createElement("span");
        stateLabel.className = `file-state ${item.status}`;
        stateLabel.textContent = itemStateText(item);
        row.appendChild(stateLabel);
        const actions = document.createElement("div");
        actions.className = "file-actions";
        const download = document.createElement("button");
        download.className = "row-action download-one";
        download.type = "button";
        download.textContent = downloadButtonText(item);
        download.disabled = operationRunning || !canRequestDirectLink(item);
        download.addEventListener("click", () => downloadFiles([item]));
        actions.appendChild(download);
        const copy = document.createElement("button");
        copy.className = "row-action copy-link";
        copy.type = "button";
        copy.textContent = copyButtonText(item);
        copy.disabled = operationRunning || isBaiduDirectLinkLimit(item) || ["copying", "copied"].includes(item.copyStatus);
        copy.addEventListener("click", () => copyLink(item));
        actions.appendChild(copy);
        row.appendChild(actions);
        if (item.error?.message) {
          const errorLine = document.createElement("span");
          errorLine.className = "file-message file-error";
          errorLine.textContent = item.error.message;
          row.appendChild(errorLine);
        }
        if (item.copyError?.message) {
          const copyError = document.createElement("span");
          copyError.className = "file-message copy-error";
          copyError.textContent = item.copyError.message;
          row.appendChild(copyError);
        }
        if (item.probe?.message) {
          const probeLine = document.createElement("span");
          probeLine.className = `file-message file-probe ${item.probe.status}`;
          probeLine.textContent = item.probe.message;
          row.appendChild(probeLine);
        }
        if (item.error?.code === "QUARK_FILE_SIZE_LIMIT" && item.probe?.status !== "available") {
          const probe = document.createElement("button");
          probe.className = "probe";
          probe.type = "button";
          probe.setAttribute("aria-label", "使用当前夸克登录态探测直链");
          probe.disabled = operationRunning || item.probe?.status === "probing";
          probe.textContent = item.probe?.status === "probing" ? "探测中" : "登录态探测";
          probe.addEventListener("click", () => probeFile(item.fid));
          row.appendChild(probe);
        }
        if (item.personalDisk?.message) {
          const personalLine = document.createElement("span");
          personalLine.className = `file-message file-probe ${item.personalDisk.status || ""}`;
          personalLine.textContent = item.personalDisk.message;
          row.appendChild(personalLine);
        }
        if (isBaiduDirectLinkLimit(item) && canResolvePersonalDisk(item)) {
          const personal = document.createElement("button");
          personal.className = "probe personal-disk";
          personal.type = "button";
          personal.setAttribute("aria-label", "从个人网盘解析该文件");
          personal.disabled = operationRunning || item.personalDisk?.status === "searching";
          personal.textContent = item.personalDisk?.status === "searching" ? "查找中" : "从个人网盘解析";
          personal.addEventListener("click", () => resolvePersonalDisk(item));
          row.appendChild(personal);
        }
        fileList.appendChild(row);
      }
      if (state.phase === "ready" && items.length === 0) {
        const empty = document.createElement("li");
        empty.className = "empty-state";
        empty.textContent = "这个分享中没有可下载文件";
        fileList.appendChild(empty);
      }
    }
    function render() {
      const selectedFiles = getSelectedFiles(state);
      const selectableItems = Object.values(state.items).filter(
        (item) => canRequestDirectLink(item)
      );
      const items = Object.values(state.items);
      const terminalCount = items.filter(
        (item) => ["submitted", "complete", "failed"].includes(item.status)
      ).length;
      let percent;
      if ((activeEngineId || selectedEngine) === "enhanced" && state.queued > 0) {
        const totalBytes = items.reduce((sum, item) => sum + Number(item.size || 0), 0);
        const doneBytes = items.reduce((sum, item) => {
          if (item.status === "complete") return sum + Number(item.size || 0);
          return sum + Number(item.progress?.bytesDownloaded || 0);
        }, 0);
        percent = totalBytes > 0 ? Math.round(doneBytes / totalBytes * 100) : 0;
      } else {
        percent = state.total > 0 ? Math.round(terminalCount / state.total * 100) : 0;
      }
      const hasResolvingItem = Object.values(state.items).some(
        (item) => item.status === "resolving"
      );
      const hasDownloadingItem = Object.values(state.items).some(
        (item) => item.status === "downloading"
      );
      statusLine.textContent = phaseText(state, activeEngineId || selectedEngine);
      metric.total.textContent = String(state.total);
      metric.selected.textContent = String(selectedFiles.length);
      metric.queued.textContent = String(state.queued);
      metric.completed.textContent = String(state.completed);
      metric.failed.textContent = String(state.failed);
      progressValue.style.width = `${percent}%`;
      progressTrack.setAttribute("aria-valuenow", String(percent));
      selectAll.disabled = selectableItems.length === 0;
      selectAll.checked = selectableItems.length > 0 && selectableItems.every((item) => item.selected === true);
      selectAll.indeterminate = selectableItems.some((item) => item.selected === true) && !selectAll.checked;
      downloadSelectedButton.disabled = operationRunning || selectedFiles.length === 0;
      downloadSelectedButton.textContent = `下载所选（${selectedFiles.length}）`;
      exportToggle.disabled = operationRunning || selectedFiles.length === 0;
      for (const action of exportActions) action.disabled = exportToggle.disabled;
      if (exportToggle.disabled && exportMenuOpen) setExportMenu(false);
      exportStatus.textContent = exportNotice.message;
      exportStatus.dataset.status = exportNotice.status;
      exportStatus.hidden = !exportNotice.message;
      cancelButton.hidden = !(operationRunning && (state.phase === "scanning" || hasResolvingItem) || exportRunning || hasDownloadingItem);
      launcher.setAttribute("aria-busy", String(operationRunning));
      nativeDiagnostic.hidden = !isBaiduProvider;
      nativeDiagnosticStart.disabled = operationRunning;
      nativeDiagnosticRead.disabled = operationRunning;
      renderEngineControls();
      renderNotices();
      renderFiles();
    }
    async function scanShare({ useVisibleItems = false, passcode = "" } = {}) {
      if (operationRunning) return;
      operationRunning = true;
      abortController = new AbortController();
      render();
      try {
        await scanShareWorkflow({
          bridge: providerCall,
          onEvent: dispatch,
          signal: abortController.signal,
          scanOptions: { useVisibleItems, passcode }
        });
      } catch {
      } finally {
        operationRunning = false;
        render();
        if (baiduDirectoryRefreshPending && !abortController?.signal.aborted) {
          baiduDirectoryRefreshPending = false;
          void scanShare({ useVisibleItems: true });
        }
      }
    }
    function failEnhancedDirectory(targets, message, retryable) {
      for (const file of targets) {
        dispatch({
          type: "FILE_FAILED",
          file,
          error: {
            code: "ENHANCED_DIRECTORY_UNAVAILABLE",
            message,
            retryable
          }
        });
      }
    }
    async function downloadFiles(files) {
      const targets = files.filter(canRequestDirectLink);
      if (operationRunning || targets.length === 0) return;
      if (selectedEngine === "aria2" && !await profileStore.getDefault()) {
        engineSettings.hidden = false;
        idmSettings.hidden = true;
        setProfileStatus("请先保存一个 Aria2 / Motrix 配置", "error");
        renderEngineControls();
        return;
      }
      if (selectedEngine === "idm" && !idmClientId) {
        engineSettings.hidden = true;
        idmSettings.hidden = false;
        setIdmStatus("请先保存 IDM 客户标识", "error");
        renderEngineControls();
        return;
      }
      let enhancedDirectory = null;
      if (selectedEngine === "enhanced") {
        if (typeof window.showDirectoryPicker !== "function") {
          failEnhancedDirectory(
            targets,
            "当前浏览器不支持选择文件夹，请使用 Chrome 86+ 或改用其他下载方式",
            false
          );
          return;
        }
        if (!enhancedDirectoryHandle) {
          try {
            enhancedDirectory = await window.showDirectoryPicker({ mode: "readwrite" });
          } catch {
            return;
          }
          enhancedDirectoryHandle = enhancedDirectory;
          try {
            await enhancedDirectoryStore.set(ENHANCED_DIRECTORY_STORAGE_KEY, enhancedDirectory);
          } catch {
          }
        } else {
          let permission = "prompt";
          try {
            permission = await enhancedDirectoryHandle.queryPermission({ mode: "readwrite" });
            if (permission !== "granted") {
              permission = await enhancedDirectoryHandle.requestPermission({ mode: "readwrite" });
            }
          } catch {
            permission = "denied";
          }
          if (permission !== "granted") {
            failEnhancedDirectory(
              targets,
              "未获得已保存下载目录的访问授权，请点设置里的“更换目录”重新选择",
              true
            );
            return;
          }
          enhancedDirectory = enhancedDirectoryHandle;
        }
      }
      operationRunning = true;
      activeEngineId = selectedEngine;
      abortController = new AbortController();
      render();
      try {
        if (selectedEngine === "browser-native") {
          await browserTaskRuntime.start(targets, { signal: abortController.signal });
        } else if (selectedEngine === "aria2") {
          const profile = await profileStore.getDefault();
          const aria2Engine = createAria2Engine({
            profile,
            fetchImpl: createAria2RelayFetch({
              sendMessage: sendRuntimeMessage,
              profileId: profile.id
            })
          });
          activeAria2TaskRuntime = createTaskCenterRuntime({
            provider: createAria2TaskCenterProvider({
              provider: providerRuntime.provider,
              defaultHeaders: providerDownloadHeaders
            }),
            engine: aria2Engine,
            dispatch
          });
          await activeAria2TaskRuntime.start(targets, { signal: abortController.signal });
        } else if (selectedEngine === "enhanced") {
          const enhancedEngine = createEnhancedEngine({
            createWriter: ({ relativePath: relativePath2 }) => createDirectoryWriter({
              directoryHandle: enhancedDirectory,
              relativePath: relativePath2
            }),
            fetchImpl: createEnhancedFetchRelay(sendRuntimeMessage)
          });
          activeEnhancedTaskRuntime = createEnhancedTaskCenterRuntime({
            provider: createAria2TaskCenterProvider({
              provider: providerRuntime.provider,
              defaultHeaders: providerDownloadHeaders
            }),
            engine: enhancedEngine,
            dispatch
          });
          await activeEnhancedTaskRuntime.start(targets, { signal: abortController.signal });
        } else {
          await idmTaskRuntime.start(targets, { signal: abortController.signal });
        }
      } finally {
        operationRunning = false;
        activeEngineId = null;
        render();
      }
    }
    async function copyLink(file) {
      if (file.copyStatus === "copying" || operationRunning || isBaiduDirectLinkLimit(file)) return;
      operationRunning = true;
      render();
      const clipboardWrite = navigator.clipboard?.writeText ? navigator.clipboard.writeText.bind(navigator.clipboard) : async () => {
        throw new Error("浏览器未允许写入剪贴板");
      };
      try {
        const result = await copyFileLink({
          file,
          bridge: providerCall,
          onEvent: dispatch,
          writeText: clipboardWrite
        });
        if (!result.ok) return;
        clearTimeout(copyResetTimers.get(file.fid));
        copyResetTimers.set(
          file.fid,
          setTimeout(() => {
            copyResetTimers.delete(file.fid);
            dispatch({ type: "COPY_RESET", file });
          }, 1500)
        );
      } finally {
        operationRunning = false;
        render();
      }
    }
    function formatExportText(format, entries) {
      if (format === "links") return formatDirectLinks(entries);
      if (format === "curl-windows") {
        return formatCurlCommands(entries, { platform: "windows" });
      }
      if (format === "curl-posix") {
        return formatCurlCommands(entries, { platform: "posix" });
      }
      if (format === "aria2c") return formatAria2cCommands(entries);
      throw new Error("不支持的导出格式");
    }
    function exportFormatLabel(format) {
      const labels = {
        links: "直链",
        "curl-windows": "cURL（Windows）命令",
        "curl-posix": "cURL（macOS/Linux）命令",
        aria2c: "aria2c（Windows）命令"
      };
      return labels[format] || "内容";
    }
    function summarizeExportFailures(failures) {
      return failures.slice(0, 3).map(({ file }) => file.relativePath || file.name).join("、");
    }
    async function exportSelected(format) {
      const targets = getSelectedFiles(state);
      if (operationRunning || targets.length === 0) return;
      setExportMenu(false);
      operationRunning = true;
      exportRunning = true;
      abortController = new AbortController();
      setExportNotice(`正在解析 ${targets.length} 个文件…`, "working");
      render();
      let exportStage = "resolving";
      try {
        const result = await resolveFilesForExport({
          files: targets,
          bridge: providerCall,
          concurrency: 2,
          signal: abortController.signal,
          onProgress: ({ completed, total }) => {
            setExportNotice(`正在解析 ${completed}/${total} 个文件…`, "working");
          }
        });
        if (result.cancelled || abortController.signal.aborted) {
          setExportNotice("已取消导出，未写入剪贴板", "cancelled");
          return;
        }
        if (result.successes.length === 0) {
          const names = summarizeExportFailures(result.failures);
          setExportNotice(
            `导出失败：${result.failures.length} 个文件未能签发直链${names ? `（${names}）` : ""}`,
            "error"
          );
          return;
        }
        const entries = result.successes.map(({ file, resolved }) => ({
          downloadUrl: resolved.downloadUrl,
          headers: providerDownloadHeaders,
          name: file.name,
          relativePath: file.relativePath || file.name
        }));
        exportStage = "formatting";
        const text = formatExportText(format, entries);
        if (abortController.signal.aborted) {
          setExportNotice("已取消导出，未写入剪贴板", "cancelled");
          return;
        }
        exportStage = "clipboard";
        if (!navigator.clipboard?.writeText) throw new Error("浏览器未允许写入剪贴板");
        await navigator.clipboard.writeText(text);
        const failedSuffix = result.failures.length > 0 ? `，${result.failures.length} 个失败：${summarizeExportFailures(result.failures)}` : "";
        setExportNotice(
          `已复制 ${result.successes.length} 个文件的${exportFormatLabel(format)}${failedSuffix}`,
          result.failures.length > 0 ? "warning" : "success"
        );
      } catch (error) {
        const message = exportStage === "clipboard" ? formatClipboardWriteError(error).message : `导出失败：${error?.message || "处理导出内容失败"}`;
        setExportNotice(message, "error");
      } finally {
        exportRunning = false;
        operationRunning = false;
        render();
      }
    }
    async function probeFile(fid) {
      const file = state.items[fid];
      if (!canProbePcLink(file)) return;
      dispatch({ type: "PROBE_STARTED", file });
      try {
        const result = await providerCall("probePcLink", file);
        dispatch({ type: "PROBE_SUCCEEDED", file, result });
      } catch (error) {
        dispatch({ type: "PROBE_FAILED", file, error: formatProbeError(error) });
      }
    }
    async function resolvePersonalDisk(file) {
      const current = state.items[file.fid];
      if (!current || !canResolvePersonalDisk(current) || operationRunning) return;
      dispatch({ type: "PERSONAL_DISK_STARTED", file: current });
      let result;
      try {
        const stored = await chrome.storage.local.get("baidu_access_token");
        const accessToken = String(stored?.baidu_access_token || "");
        if (!accessToken) {
          await sendRuntimeMessage({ type: "OPEN_BAIDU_OAUTH" }).catch(() => {
          });
          throw Object.assign(new Error(
            "已打开百度授权页：请在授权页登录并点击「同意」，授权页自动关闭后回到本页，再点一次「从个人网盘解析」"
          ), { code: "BAIDU_PERSONAL_TOKEN_REQUIRED", retryable: true });
        }
        result = await providerCall("resolvePersonalDisk", { ...current, accessToken });
        if (!result?.found || !result?.downloadUrl) {
          throw Object.assign(new Error(
            result?.message || "个人网盘中未找到同名文件，请先在个人网盘保存该分享文件后重试"
          ), { code: "BAIDU_PERSONAL_FILE_NOT_FOUND", retryable: true });
        }
      } catch (error) {
        if (error?.code === "BAIDU_PERSONAL_SESSION_REQUIRED") {
          await chrome.storage.local.remove("baidu_access_token").catch(() => {
          });
          await sendRuntimeMessage({ type: "OPEN_BAIDU_OAUTH" }).catch(() => {
          });
        }
        dispatch({
          type: "PERSONAL_DISK_FAILED",
          file: current,
          error: {
            code: String(error?.code || "PERSONAL_DISK_FAILED"),
            message: String(error?.message || "从个人网盘解析失败"),
            retryable: error?.retryable !== false
          }
        });
        return;
      }
      dispatch({ type: "PERSONAL_DISK_RESOLVED", file: current, result });
      try {
        await downloadFiles([state.items[current.fid]]);
      } catch {
      }
    }
    const floatingPanel = createFloatingPanelController({
      header: panelHeader,
      launcher,
      onClose: () => setExportMenu(false),
      onOpen: () => {
        if (state.phase === "idle" || baiduDirectoryDirty) {
          baiduDirectoryDirty = false;
          void scanShare();
        }
      },
      onVisibilityChange: (visible) => {
        launcher.setAttribute("aria-expanded", String(visible));
        launcher.setAttribute("aria-label", visible ? "关闭下载助手" : "打开下载助手");
        launcherLabel.textContent = visible ? "关闭下载助手" : "打开下载助手";
      },
      page: window,
      panel
    });
    nativeDiagnosticStart.addEventListener("click", async () => {
      if (!isBaiduProvider || operationRunning) return;
      try {
        await bridge.call("resetBaiduNativeDownloadDiagnostics");
        setNativeDiagnosticStatus("检测已开始。请选中文件后点击百度页面自己的下载按钮，完成页面提示后再读取结果。");
      } catch (error) {
        setNativeDiagnosticStatus(`无法开始检测：${error?.message || "页面桥接失败"}`);
      }
    });
    nativeDiagnosticRead.addEventListener("click", async () => {
      if (!isBaiduProvider || operationRunning) return;
      try {
        const records = await bridge.call("getBaiduNativeDownloadDiagnostics");
        setNativeDiagnosticStatus(formatBaiduNativeDiagnostics(records));
      } catch (error) {
        setNativeDiagnosticStatus(`无法读取检测结果：${error?.message || "页面桥接失败"}`);
      }
    });
    settingsToggle.addEventListener("click", () => {
      const target = selectedEngine === "idm" ? idmSettings : selectedEngine === "enhanced" ? enhancedSettings : engineSettings;
      const show = target.hidden;
      engineSettings.hidden = true;
      idmSettings.hidden = true;
      enhancedSettings.hidden = true;
      target.hidden = !show;
    });
    engineSelect.addEventListener("change", async () => {
      selectedEngine = ["enhanced", "aria2", "idm"].includes(engineSelect.value) ? engineSelect.value : "browser-native";
      await valueStorage.set(DOWNLOAD_ENGINE_STORAGE_KEY, selectedEngine);
      engineSettings.hidden = selectedEngine !== "aria2";
      idmSettings.hidden = selectedEngine !== "idm";
      enhancedSettings.hidden = selectedEngine !== "enhanced";
      if (selectedEngine === "aria2" && profiles.length === 0) {
        setProfileStatus("请先保存一个 Aria2 / Motrix 配置", "error");
      } else if (selectedEngine === "idm" && !idmClientId) {
        setIdmStatus("请先保存 IDM 客户标识", "error");
      } else if (selectedEngine === "enhanced" && !enhancedDirectoryHandle) {
        setEnhancedStatus("请先选择增强下载的目的目录", "error");
      }
      render();
    });
    profileSelect.addEventListener("change", () => {
      const profile = profiles.find((entry) => entry.id === profileSelect.value) || null;
      fillProfileForm(profile);
    });
    profileNewButton.addEventListener("click", () => fillProfileForm());
    profileSaveButton.addEventListener("click", saveProfile);
    profileDeleteButton.addEventListener("click", deleteProfile);
    profileTestButton.addEventListener("click", testProfileConnection);
    idmSaveButton.addEventListener("click", saveIdmSettings);
    enhancedDirPickButton.addEventListener("click", pickEnhancedDirectory);
    exportToggle.addEventListener("click", () => {
      if (!exportToggle.disabled) setExportMenu(!exportMenuOpen);
    });
    for (const action of exportActions) {
      action.addEventListener("click", () => exportSelected(action.dataset.exportFormat));
    }
    document.addEventListener("click", (event) => {
      const path = typeof event.composedPath === "function" ? event.composedPath() : [];
      if (exportMenuOpen && !path.includes(exportControl)) setExportMenu(false);
    }, true);
    shadow.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !exportMenuOpen) return;
      setExportMenu(false);
      exportToggle.focus();
    });
    selectAll.addEventListener("change", () => {
      dispatch({ type: "SET_ALL_SELECTED", selected: selectAll.checked });
    });
    downloadSelectedButton.addEventListener("click", () => {
      downloadFiles(getSelectedFiles(state));
    });
    cancelButton.addEventListener("click", async () => {
      abortController?.abort();
      browserTaskRuntime.cancelAll();
      idmTaskRuntime.cancelAll();
      activeAria2TaskRuntime?.cancelAll();
      activeEnhancedTaskRuntime?.cancelAll();
    });
    closeButton.addEventListener("click", () => {
      floatingPanel.close();
    });
    chrome.runtime.onMessage.addListener((message) => {
      if (message?.type !== "DOWNLOAD_STATUS") return;
      if (message.jobId) {
        browserTaskRuntime.handleStatus(message);
        return;
      }
      dispatch({
        type: "DOWNLOAD_STATUS",
        fid: message.fid,
        status: message.status,
        error: message.error
      });
    });
    if (isBaiduProvider) {
      const baiduDirectorySync = createBaiduDirectorySync({
        target: document,
        readKey: () => bridge.call("getBaiduVisibleDirectoryKey"),
        onChange: () => {
          baiduDirectoryDirty = true;
          if (panel.hidden) return;
          if (operationRunning) {
            if (state.phase === "scanning") baiduDirectoryRefreshPending = true;
            return;
          }
          baiduDirectoryDirty = false;
          void scanShare({ useVisibleItems: true });
        }
      });
      void baiduDirectorySync.start();
    }
    render();
    loadEngineSettings().catch((error) => {
      setProfileStatus(error?.message || "读取下载配置失败", "error");
    });
  }
  installUi();
})();
