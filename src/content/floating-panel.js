const VIEWPORT_GAP = 8;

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

export function createFloatingPanelController({
  header,
  launcher,
  onClose = () => {},
  onOpen = () => {},
  onVisibilityChange = () => {},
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
      // Synthetic pointer events and older browsers may not expose an active pointer.
    }
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const next = clampPosition(event.clientX - drag.offsetX, event.clientY - drag.offsetY);
    applyPosition(next.left, next.top);
  }

  function finishDrag(event) {
    if (!drag || (event?.pointerId !== undefined && event.pointerId !== drag.pointerId)) return;
    try {
      header.releasePointerCapture?.(drag.pointerId);
    } catch {
      // The page-level listeners still end the drag when capture is unavailable.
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
    get position() { return position ? { ...position } : null; },
    open,
    toggle
  };
}
