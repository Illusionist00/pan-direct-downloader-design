import assert from "node:assert/strict";
import test from "node:test";

import { createEngineRegistry, ENGINE_TYPES } from "../src/core/engine.js";

test("registry registers and retrieves engines", () => {
  const registry = createEngineRegistry();
  const factory = {
    id: "fake",
    name: "Fake Engine",
    type: ENGINE_TYPES.BUILTIN,
    create(config) { return { id: "fake", config }; }
  };
  registry.register(factory);
  const engine = registry.get("fake", { opt: 1 });
  assert.equal(engine.id, "fake");
  assert.deepEqual(engine.config, { opt: 1 });
});

test("registry throws for unknown engine", () => {
  const registry = createEngineRegistry();
  assert.throws(() => registry.get("nope"), /Unknown engine/);
});

test("registry lists all engines", () => {
  const registry = createEngineRegistry();
  registry.register({ id: "a", displayName: "A", type: ENGINE_TYPES.BUILTIN, create() {} });
  registry.register({ id: "b", displayName: "B", type: ENGINE_TYPES.EXTERNAL_RPC, create() {} });
  const list = registry.list();
  assert.equal(list.length, 2);
  assert.equal(list[0].id, "a");
  assert.equal(list[1].type, "external-rpc");
});

test("ENGINE_TYPES constants are defined", () => {
  assert.equal(ENGINE_TYPES.BUILTIN, "builtin");
  assert.equal(ENGINE_TYPES.EXTERNAL_RPC, "external-rpc");
  assert.equal(ENGINE_TYPES.EXTERNAL_CMD, "external-cmd");
  assert.equal(ENGINE_TYPES.COPY, "copy");
});

