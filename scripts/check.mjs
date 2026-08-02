import { readFile, stat } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const sourceFiles = [
  "scripts/build.mjs",
  "scripts/check.mjs",
  "src/background/aria2-permissions.js",
  "src/background/aria2-rpc-relay.js",
  "src/background/idm-relay.js",
  "src/background/service-worker.js",
  "src/content/bridge-client.js",
  "src/content/content.js",
  "src/content/download-workflow.js",
  "src/content/export-workflow.js",
  "src/content/engine-runtime.js",
  "src/core/download-path.js",
  "src/core/engine.js",
  "src/core/errors.js",
  "src/core/provider.js",
  "src/core/quark-client.js",
  "src/core/quark-contract.js",
  "src/core/share-tree.js",
  "src/core/task-center.js",
  "src/core/types.js",
  "src/engines/aria2-engine.js",
  "src/engines/aria2-profiles.js",
  "src/engines/aria2-rpc.js",
  "src/engines/browser-native-engine.js",
  "src/engines/command-export.js",
  "src/engines/idm-protocol.js",
  "src/engines/enhanced-engine.js",
  "src/engines/enhanced/adaptive-concurrency.js",
  "src/engines/enhanced/chunk-map.js",
  "src/engines/enhanced/fetcher.js",
  "src/engines/enhanced/file-writer.js",
  "src/engines/enhanced/orchestrator.js",
  "src/engines/enhanced/resume-store.js",
  "src/page/quark-bridge.js",
  "src/providers/quark-provider.js"
];

for (const file of sourceFiles) {
  const result = spawnSync(process.execPath, ["--check", file], {
    encoding: "utf8",
    stdio: "pipe"
  });
  if (result.status !== 0) {
    throw new Error(`Syntax check failed for ${file}\n${result.stderr}`);
  }
}

const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
if (manifest.manifest_version !== 3) throw new Error("manifest_version must be 3");
if (!manifest.permissions?.includes("downloads")) throw new Error("downloads permission is required");

const bundles = [
  manifest.background?.service_worker,
  ...manifest.content_scripts.flatMap((entry) => entry.js || [])
].filter(Boolean);
for (const bundle of bundles) {
  const info = await stat(bundle);
  if (!info.isFile() || info.size === 0) throw new Error(`Missing bundle: ${bundle}`);
  const result = spawnSync(process.execPath, ["--check", bundle], {
    encoding: "utf8",
    stdio: "pipe"
  });
  if (result.status !== 0) throw new Error(`Bundle syntax check failed: ${bundle}`);
}

const ruleResources = manifest.declarative_net_request?.rule_resources || [];
for (const resource of ruleResources) {
  const rules = JSON.parse(await readFile(resource.path, "utf8"));
  if (!Array.isArray(rules) || rules.length === 0) {
    throw new Error(`Ruleset must contain at least one rule: ${resource.path}`);
  }
}

console.log(
  `Checked ${sourceFiles.length} source files, ${bundles.length} bundles, and ${ruleResources.length} ruleset.`
);
