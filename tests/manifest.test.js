import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("declares write-only clipboard, storage, and optional Aria2 RPC host access", async () => {
  const manifest = JSON.parse(await readFile("manifest.json", "utf8"));

  assert.ok(manifest.permissions.includes("clipboardWrite"));
  assert.equal(manifest.permissions.includes("clipboardRead"), false);
  assert.ok(manifest.permissions.includes("storage"));
  assert.ok(manifest.host_permissions.includes("http://localhost/*"));
  assert.ok(manifest.host_permissions.includes("http://127.0.0.1/*"));
  assert.deepEqual(manifest.optional_host_permissions, ["http://*/*", "https://*/*"]);
});

test("limits Baidu support to Baidu share pages and bundles a MAIN-world bridge", async () => {
  const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
  assert.ok(manifest.host_permissions.includes("https://pan.baidu.com/*"));
  const baiduScripts = manifest.content_scripts.filter((script) =>
    script.matches.includes("https://pan.baidu.com/s/*")
  );
  assert.equal(baiduScripts.length, 2);
  assert.deepEqual(baiduScripts[0].js, ["dist/baidu-bridge.js"]);
  assert.equal(baiduScripts[0].world, "MAIN");
  assert.deepEqual(baiduScripts[1].js, ["dist/content.js"]);
  const redirectedScripts = manifest.content_scripts.filter((script) =>
    script.matches.includes("https://pan.baidu.com/share/*")
  );
  assert.equal(redirectedScripts.length, 2);
  assert.ok(manifest.host_permissions.includes("https://openapi.baidu.com/*"));
  const oauthScripts = manifest.content_scripts.filter((script) =>
    script.matches.includes("https://openapi.baidu.com/*")
  );
  assert.equal(oauthScripts.length, 1);
  assert.deepEqual(oauthScripts[0].js, ["dist/baidu-oauth-capture.js"]);
  assert.equal(oauthScripts[0].world, "ISOLATED");
});

test("scopes the Quark PC User-Agent rule to the signing request", async () => {
  const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
  assert.equal(
    manifest.permissions.includes("declarativeNetRequestWithHostAccess"),
    true
  );

  const resource = manifest.declarative_net_request?.rule_resources?.find(
    (item) => item.id === "quark_pc_headers"
  );
  assert.deepEqual(resource, {
    id: "quark_pc_headers",
    enabled: true,
    path: "rules/quark-pc-headers.json"
  });

  const rules = JSON.parse(await readFile(resource.path, "utf8"));
  assert.equal(rules.length, 2);
  const signingRule = rules.find((rule) => rule.id === 1);
  assert.equal(signingRule.action.type, "modifyHeaders");
  assert.deepEqual(signingRule.condition.initiatorDomains, ["pan.quark.cn"]);
  assert.deepEqual(signingRule.condition.resourceTypes, ["xmlhttprequest"]);
  assert.equal(
    signingRule.condition.urlFilter,
    "|https://drive-pc.quark.cn/1/clouddrive/file/download?entry=ft&fr=pc&pr=ucpro|"
  );
  assert.deepEqual(
    signingRule.action.requestHeaders.map((header) => header.header.toLowerCase()),
    ["user-agent"]
  );
  assert.match(signingRule.action.requestHeaders[0].value, /quark-cloud-drive\/3\.20\.0/);

  const downloadRule = rules.find((rule) => rule.id === 2);
  assert.equal(downloadRule.action.type, "modifyHeaders");
  assert.deepEqual(downloadRule.condition.initiatorDomains, ["pan.quark.cn"]);
  assert.deepEqual(downloadRule.condition.requestDomains, ["quark.cn"]);
  assert.deepEqual(downloadRule.condition.resourceTypes, ["sub_frame"]);
  assert.deepEqual(
    downloadRule.action.requestHeaders.map((header) => header.header.toLowerCase()),
    ["user-agent"]
  );
  assert.match(downloadRule.action.requestHeaders[0].value, /quark-cloud-drive\/3\.20\.0/);
});

test("scopes the Baidu netdisk User-Agent rules to signing and file hosts", async () => {
  const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
  const resource = manifest.declarative_net_request?.rule_resources?.find(
    (item) => item.id === "baidu_download_headers"
  );

  assert.deepEqual(resource, {
    id: "baidu_download_headers",
    enabled: true,
    path: "rules/baidu-download-headers.json"
  });

  assert.ok(manifest.host_permissions.includes("https://d.pcs.baidu.com/*"));
  assert.ok(manifest.host_permissions.includes("https://pcs.baidu.com/*"));
  assert.ok(manifest.host_permissions.includes("https://*.baidupcs.com/*"));
  assert.ok(manifest.host_permissions.includes("https://*.baidu.com/*"));

  const rules = JSON.parse(await readFile(resource.path, "utf8"));
  assert.equal(rules.length, 4);
  assert.deepEqual(rules[0].condition, {
    initiatorDomains: ["pan.baidu.com"],
    resourceTypes: ["xmlhttprequest"],
    urlFilter: "|https://pan.baidu.com/api/sharedownload"
  });
  assert.deepEqual(rules[0].action, {
    type: "modifyHeaders",
    requestHeaders: [{
      header: "User-Agent",
      operation: "set",
      value: "netdisk;"
    }]
  });

  const downloadConditions = {
    resourceTypes: ["sub_frame", "main_frame", "xmlhttprequest"]
  };
  const downloadAction = {
    type: "modifyHeaders",
    requestHeaders: [{
      header: "User-Agent",
      operation: "set",
      value: "pan.baidu.com"
    }]
  };
  assert.deepEqual(rules[1].condition, {
    ...downloadConditions,
    urlFilter: "|https://d.pcs.baidu.com/"
  });
  assert.deepEqual(rules[1].action, downloadAction);
  assert.deepEqual(rules[2].condition, {
    ...downloadConditions,
    urlFilter: "|https://pcs.baidu.com/rest/2.0/pcs/file"
  });
  assert.deepEqual(rules[2].action, downloadAction);
  assert.deepEqual(rules[3].condition, {
    ...downloadConditions,
    urlFilter: "||baidupcs.com/"
  });
  assert.deepEqual(rules[3].action, downloadAction);
});
