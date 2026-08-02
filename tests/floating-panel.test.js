import assert from "node:assert/strict";
import test from "node:test";

import { createFloatingPanelController } from "../src/content/floating-panel.js";

function eventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, listener) {
      const handlers = listeners.get(type) || [];
      handlers.push(listener);
      listeners.set(type, handlers);
    },
    dispatch(type, event = {}) {
      for (const listener of listeners.get(type) || []) listener(event);
    }
  };
}

function element({ hidden = false, left = 20, top = 30, width = 420, height = 300 } = {}) {
  const target = eventTarget();
  return {
    ...target,
    hidden,
    style: {},
    contains(candidate) { return candidate === this; },
    getBoundingClientRect() {
      return { left, top, width, height, right: left + width, bottom: top + height };
    },
    setPointerCapture() {},
    releasePointerCapture() {}
  };
}

test("launcher toggles the floating panel without running open work when closing", () => {
  const launcher = element();
  const panel = element({ hidden: true });
  const header = element();
  const page = eventTarget();
  let opened = 0;
  createFloatingPanelController({
    header,
    launcher,
    panel,
    page,
    onOpen() { opened += 1; },
    viewport: () => ({ height: 800, width: 1200 })
  });

  launcher.dispatch("click");
  assert.equal(panel.hidden, false);
  assert.equal(opened, 1);

  launcher.dispatch("click");
  assert.equal(panel.hidden, true);
  assert.equal(opened, 1);
});

test("dragging the panel header positions it inside the viewport", () => {
  const launcher = element();
  const panel = element({ left: 20, top: 30, width: 420, height: 300 });
  const header = element();
  const page = eventTarget();
  const controller = createFloatingPanelController({
    header,
    launcher,
    panel,
    page,
    viewport: () => ({ height: 600, width: 800 })
  });

  header.dispatch("pointerdown", {
    button: 0, clientX: 40, clientY: 50, pointerId: 8, target: header
  });
  page.dispatch("pointermove", { clientX: 790, clientY: 590, pointerId: 8 });
  page.dispatch("pointerup", { pointerId: 8 });

  assert.deepEqual(controller.position, { left: 372, top: 292 });
  assert.deepEqual(panel.style, { bottom: "auto", left: "372px", right: "auto", top: "292px" });
});

test("dragging does not begin from a header action button", () => {
  const launcher = element();
  const panel = element();
  const header = element();
  const action = {
    closest(selector) { return selector.includes("button") ? this : null; }
  };
  header.contains = (candidate) => candidate === header || candidate === action;
  const page = eventTarget();
  const controller = createFloatingPanelController({
    header, launcher, panel, page, viewport: () => ({ height: 600, width: 800 })
  });

  header.dispatch("pointerdown", {
    button: 0, clientX: 40, clientY: 50, pointerId: 8, target: action
  });
  page.dispatch("pointermove", { clientX: 700, clientY: 500, pointerId: 8 });

  assert.equal(controller.position, null);
  assert.deepEqual(panel.style, {});
});

test("dragging still moves the panel when pointer capture is unavailable", () => {
  const launcher = element();
  const panel = element({ left: 20, top: 30, width: 420, height: 300 });
  const header = element();
  const page = eventTarget();
  header.setPointerCapture = () => { throw new Error("no active pointer"); };
  header.releasePointerCapture = () => { throw new Error("no active pointer"); };
  const controller = createFloatingPanelController({
    header, launcher, panel, page, viewport: () => ({ height: 600, width: 800 })
  });

  assert.doesNotThrow(() => {
    header.dispatch("pointerdown", {
      button: 0, clientX: 40, clientY: 50, pointerId: 8, target: header
    });
    page.dispatch("pointermove", { clientX: 140, clientY: 150, pointerId: 8 });
    page.dispatch("pointerup", { pointerId: 8 });
  });
  assert.deepEqual(controller.position, { left: 120, top: 130 });
});
