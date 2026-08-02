import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const extensionPath = resolve(process.cwd());
const chromePath = process.env.CHROME_PATH || chromium.executablePath();
const userDataDir = await mkdtemp(join(tmpdir(), "quark-extension-smoke-"));
const screenshotPath = resolve("artifacts/quark-extension-smoke.png");
const mobileScreenshotPath = resolve("artifacts/quark-extension-smoke-mobile.png");
const aria2SettingsMobileScreenshotPath = resolve(
  "artifacts/quark-extension-aria2-settings-mobile.png"
);
const idmSettingsMobileScreenshotPath = resolve(
  "artifacts/quark-extension-idm-settings-mobile.png"
);
const downloadDir = join(userDataDir, "downloads");
let browserClient;
let browserProcess;
let pageClient;
let workerClient;
let aria2Mock;
let idmMock;

function delay(milliseconds) {
  return new Promise((resolveWait) => setTimeout(resolveWait, milliseconds));
}

async function startMockAria2() {
  const requests = [];
  const server = createServer((request, response) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => {
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      requests.push(body);
      let result = null;
      if (body.method === "aria2.getVersion") {
        result = { version: "1.36.0", enabledFeatures: ["HTTP"] };
      } else if (body.method === "aria2.addUri") {
        result = "mock-gid-1";
      } else if (body.method === "aria2.tellStatus") {
        result = {
          status: "complete",
          totalLength: "151491",
          completedLength: "151491",
          downloadSpeed: "0"
        };
      } else if (body.method === "aria2.remove") {
        result = "mock-gid-1";
      }
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ jsonrpc: "2.0", id: body.id, result }));
    });
  });
  await new Promise((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(0, "127.0.0.1", resolveListen);
  });
  return { port: server.address().port, requests, server };
}

async function startMockIdm() {
  const requests = [];
  let activeRequests = 0;
  let maxConcurrent = 0;
  const server = createServer((request, response) => {
    if (request.method === "OPTIONS") {
      response.writeHead(204, { "Access-Control-Allow-Origin": "*" });
      response.end();
      return;
    }
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => {
      const requestUrl = new URL(request.url, "http://127.0.0.1:1001");
      const sequence = requestUrl.searchParams.get("seq") || "";
      const body = Buffer.concat(chunks).toString("utf8");
      activeRequests += 1;
      maxConcurrent = Math.max(maxConcurrent, activeRequests);
      requests.push({
        clientId: requestUrl.pathname.split("/").at(-1) || "",
        contentType: String(request.headers["content-type"] || ""),
        hasCookie: body.includes("Cookie: ") && body.includes("idm_smoke=local"),
        hasQuarkUrl: /6=\d+:https:\/\/[^,;]+\.quark\.cn\//.test(body),
        hasReferer: body.includes("Referer: https://pan.quark.cn/"),
        hasUserAgent: body.includes("User-Agent: Mozilla/5.0") &&
          body.includes("QuarkCloudDrive/3.31.0"),
        headerFieldEndsWithNewline: /11=\d+:[\s\S]*\n,100=/.test(body),
        method: request.method,
        sequence,
        startsWithMessage: body.startsWith(`MSG#${sequence}#13#1#10241:`)
      });
      setTimeout(() => {
        activeRequests -= 1;
        response.writeHead(200, {
          "Access-Control-Allow-Origin": "*",
          "Content-Type": "text/plain;charset=UTF-8"
        });
        response.end(`MSG#${sequence}:3;`);
      }, 25);
    });
  });
  await new Promise((resolveListen, rejectListen) => {
    server.once("error", rejectListen);
    server.listen(1001, "127.0.0.1", resolveListen);
  });
  return {
    get maxConcurrent() {
      return maxConcurrent;
    },
    requests,
    server
  };
}

async function waitForDevTools() {
  const activePortPath = join(userDataDir, "DevToolsActivePort");
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const [port, browserPath] = (await readFile(activePortPath, "utf8"))
        .trim()
        .split(/\r?\n/);
      if (port && browserPath) {
        return {
          endpoint: `http://127.0.0.1:${port}`,
          webSocketUrl: `ws://127.0.0.1:${port}${browserPath}`
        };
      }
    } catch {
      // Chromium creates DevToolsActivePort after its profile is initialized.
    }
    await delay(100);
  }
  throw new Error("Chromium did not publish a DevTools endpoint");
}

async function createCdpClient(webSocketUrl) {
  const socket = new WebSocket(webSocketUrl);
  const listeners = new Map();
  const pending = new Map();
  let nextId = 0;
  let readyResolve;
  let readyReject;
  const ready = new Promise((resolveReady, rejectReady) => {
    readyResolve = resolveReady;
    readyReject = rejectReady;
  });

  socket.onopen = () => readyResolve();
  socket.onerror = () => readyReject(new Error(`CDP connection failed: ${webSocketUrl}`));
  socket.onmessage = (event) => {
    const message = JSON.parse(String(event.data));
    if (message.id) {
      const request = pending.get(message.id);
      if (!request) return;
      pending.delete(message.id);
      if (message.error) request.reject(new Error(message.error.message));
      else request.resolve(message.result || {});
      return;
    }
    for (const listener of listeners.get(message.method) || []) {
      listener(message.params || {});
    }
  };
  socket.onclose = () => {
    for (const request of pending.values()) {
      request.reject(new Error("CDP connection closed"));
    }
    pending.clear();
  };

  await ready;
  return {
    close() {
      if (socket.readyState < WebSocket.CLOSING) socket.close();
    },
    on(method, listener) {
      const current = listeners.get(method) || [];
      current.push(listener);
      listeners.set(method, current);
    },
    send(method, params = {}) {
      const id = ++nextId;
      socket.send(JSON.stringify({ id, method, params }));
      return new Promise((resolveRequest, rejectRequest) => {
        pending.set(id, { reject: rejectRequest, resolve: resolveRequest });
      });
    }
  };
}

async function getTargets(endpoint) {
  const response = await fetch(`${endpoint}/json/list`);
  if (!response.ok) throw new Error(`Cannot list CDP targets: HTTP ${response.status}`);
  return response.json();
}

async function waitForTarget(endpoint, predicate, label) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const target = (await getTargets(endpoint)).find(predicate);
    if (target?.webSocketDebuggerUrl) return target;
    await delay(100);
  }
  throw new Error(`Cannot find ${label} CDP target`);
}

async function evaluate(client, expression) {
  const response = await client.send("Runtime.evaluate", {
    awaitPromise: true,
    expression,
    returnByValue: true,
    userGesture: true
  });
  if (response.exceptionDetails) {
    const detail = response.exceptionDetails.exception?.description || response.exceptionDetails.text;
    throw new Error(detail || "Runtime.evaluate failed");
  }
  return response.result?.value;
}

async function waitForCondition(client, expression, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if (await evaluate(client, expression)) return true;
    } catch {
      // The document can change execution contexts while navigating.
    }
    await delay(250);
  }
  return false;
}

async function listDownloadedFiles(directory, prefix = "") {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;
    const absolutePath = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listDownloadedFiles(absolutePath, relativePath)));
    } else {
      const info = await stat(absolutePath);
      files.push({ relativePath, size: info.size });
    }
  }
  return files;
}

try {
  aria2Mock = await startMockAria2();
  idmMock = await startMockIdm();
  await mkdir(join(userDataDir, "Default"), { recursive: true });
  await mkdir(downloadDir, { recursive: true });
  await writeFile(
    join(userDataDir, "Default", "Preferences"),
    JSON.stringify({
      download: {
        default_directory: downloadDir,
        directory_upgrade: true,
        prompt_for_download: false
      },
      profile: {
        content_settings: {
          exceptions: {
            automatic_downloads: {
              "https://[*.]quark.cn:443,*": { setting: 1 },
              "https://pan.quark.cn:443,*": { setting: 1 }
            }
          }
        },
        default_content_setting_values: { automatic_downloads: 1 }
      }
    }),
    "utf8"
  );
  browserProcess = spawn(
    chromePath,
    [
      `--user-data-dir=${userDataDir}`,
      "--remote-debugging-port=0",
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
      "--disable-default-apps",
      "--no-default-browser-check",
      "--no-first-run",
      ...(process.env.HEADED === "1" ? [] : ["--headless=new"])
    ],
    { stdio: "ignore", windowsHide: true }
  );

  const devtools = await waitForDevTools();
  browserClient = await createCdpClient(devtools.webSocketUrl);
  const workerTarget = await waitForTarget(
    devtools.endpoint,
    (target) => target.url.endsWith("/dist/service-worker.js"),
    "extension service worker"
  );
  const pageTarget = await waitForTarget(
    devtools.endpoint,
    (target) => target.type === "page",
    "browser page"
  );
  workerClient = await createCdpClient(workerTarget.webSocketDebuggerUrl);
  pageClient = await createCdpClient(pageTarget.webSocketDebuggerUrl);

  const pageErrors = [];
  const downloadRequestIds = new Set();
  const downloadRequestUrls = [];
  const downloadRequestUserAgents = [];
  const pcRequestIds = new Set();
  const pcRequestUserAgents = [];
  const requestExtraHeaders = new Map();
  pageClient.on("Runtime.exceptionThrown", (event) => {
    pageErrors.push(event.exceptionDetails?.exception?.description || event.exceptionDetails?.text || "");
  });
  pageClient.on("Network.requestWillBeSent", (event) => {
    try {
      const requestUrl = new URL(event.request?.url || "");
      if (
        event.type === "Document" &&
        requestUrl.hostname.endsWith(".drive.quark.cn") &&
        requestUrl.hostname !== "drive.quark.cn" &&
        requestUrl.hostname !== "drive-pc.quark.cn"
      ) {
        downloadRequestIds.add(event.requestId);
        downloadRequestUrls.push(requestUrl.hostname);
        downloadRequestUserAgents.push(String(event.request.headers?.["User-Agent"] || ""));
      }
    } catch {
      // Ignore non-URL requests from browser internals.
    }
    if (!event.request?.url?.startsWith("https://drive-pc.quark.cn/1/clouddrive/file/download?")) {
      return;
    }
    pcRequestIds.add(event.requestId);
    pcRequestUserAgents.push(String(event.request.headers?.["User-Agent"] || ""));
  });
  pageClient.on("Network.requestWillBeSentExtraInfo", (event) => {
    requestExtraHeaders.set(event.requestId, event.headers || {});
  });
  await Promise.all([
    pageClient.send("Network.enable"),
    pageClient.send("Page.enable"),
    pageClient.send("Runtime.enable"),
    workerClient.send("Runtime.enable")
  ]);
  await browserClient.send("Browser.grantPermissions", {
    origin: "https://pan.quark.cn",
    permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"]
  });

  await pageClient.send("Page.navigate", {
    url: "https://pan.quark.cn/s/dfab107b0f9c#/list/share"
  });
  const launcherReady = await waitForCondition(
    pageClient,
    `Boolean(document.querySelector("#quark-direct-downloader-root")?.shadowRoot?.querySelector(".launcher"))`,
    30000
  );
  if (!launcherReady) throw new Error("Extension launcher did not appear");
  const branding = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      return {
        panelLabel: root?.querySelector(".panel")?.getAttribute("aria-label") || "",
        panelTitle: root?.querySelector(".panel-title")?.textContent || ""
      };
    })()`
  );
  assert.deepEqual(branding, {
    panelLabel: "网盘下载助手",
    panelTitle: "网盘下载助手"
  });
  await evaluate(
    pageClient,
    `document.querySelector("#quark-direct-downloader-root").shadowRoot.querySelector(".launcher").click(); true`
  );

  const filesReady = await waitForCondition(
    pageClient,
    `document.querySelector("#quark-direct-downloader-root")?.shadowRoot?.querySelectorAll(".file-row").length === 3`,
    20000
  );
  if (!filesReady) throw new Error("Share files did not appear in the extension UI");
  const floatingPanelControls = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const launcher = root?.querySelector(".launcher");
      const panel = root?.querySelector(".panel");
      const header = root?.querySelector(".panel-header");
      if (!launcher || !panel || !header) return { ready: false };

      launcher.click();
      const closesOnSecondLauncherClick = panel.hidden;
      launcher.click();
      const reopensOnLauncherClick = !panel.hidden;
      const before = panel.getBoundingClientRect();
      const pointerId = 29;
      header.dispatchEvent(new PointerEvent("pointerdown", {
        bubbles: true, button: 0, clientX: before.left + 32, clientY: before.top + 16, pointerId
      }));
      window.dispatchEvent(new PointerEvent("pointermove", {
        clientX: before.left + 104, clientY: before.top + 64, pointerId
      }));
      window.dispatchEvent(new PointerEvent("pointerup", {
        clientX: before.left + 104, clientY: before.top + 64, pointerId
      }));
      const after = panel.getBoundingClientRect();
      return {
        closesOnSecondLauncherClick,
        moved: Math.round(after.left) !== Math.round(before.left) || Math.round(after.top) !== Math.round(before.top),
        reopensOnLauncherClick,
        staysInViewport: after.left >= 0 && after.top >= 0 && after.right <= innerWidth && after.bottom <= innerHeight
      };
    })()`
  );
  assert.deepEqual(floatingPanelControls, {
    closesOnSecondLauncherClick: true,
    moved: true,
    reopensOnLauncherClick: true,
    staysInViewport: true
  });
  const downloadsAfterScan = await evaluate(
    workerClient,
    `(async () => (await chrome.downloads.search({})).length)()`
  );
  assert.equal(downloadsAfterScan, 0);
  const managerControls = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const rows = [...(root?.querySelectorAll(".file-row") || [])];
      return {
        providerId: root?.querySelector(".panel")?.dataset.providerId || "",
        browserEngineRuntime: root?.querySelector(".panel")?.dataset.browserEngineRuntime || "",
        browserTaskRuntime: root?.querySelector(".panel")?.dataset.browserTaskRuntime || "",
        rowCount: rows.length,
        rowsComplete: rows.every((row) =>
          row.querySelector('input[type="checkbox"].file-select') &&
          row.querySelector("button.download-one") &&
          row.querySelector("button.copy-link")
        ),
        selectedCount: rows.filter((row) =>
          row.querySelector('input[type="checkbox"].file-select')?.checked
        ).length,
        hasDownloadSelected: Boolean(root?.querySelector("button.download-selected")),
        hasExportToggle: Boolean(root?.querySelector("button.export-toggle")),
        engineOptions: [...(root?.querySelectorAll(".engine-select option") || [])]
          .map((option) => option.value),
        exportActions: [...(root?.querySelectorAll(".export-menu [data-export-format]") || [])]
          .map((button) => button.dataset.exportFormat)
      };
    })()`
  );
  assert.deepEqual(managerControls, {
    providerId: "quark",
    browserEngineRuntime: "browser-native",
    browserTaskRuntime: "task-center",
    rowCount: 3,
    rowsComplete: true,
    selectedCount: 3,
    hasDownloadSelected: true,
    hasExportToggle: true,
    engineOptions: ["browser-native", "enhanced", "aria2", "idm"],
    exportActions: ["links", "curl-windows", "curl-posix", "aria2c"]
  });
  const outsideClickClosesExport = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const toggle = root?.querySelector(".export-toggle");
      toggle?.click();
      document.body.click();
      return toggle?.getAttribute("aria-expanded") === "false" &&
        root?.querySelector(".export-menu")?.hidden === true;
    })()`
  );
  assert.equal(outsideClickClosesExport, true);
  await pageClient.send("Page.bringToFront");
  const exportSelectionPrepared = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const selectAll = root?.querySelector(".select-all");
      if (selectAll?.checked) selectAll.click();
      const image = [...(root?.querySelectorAll(".file-row") || [])].find((row) =>
        row.querySelector(".file-name")?.textContent?.endsWith(".jpg")
      );
      image?.querySelector(".file-select")?.click();
      return {
        prepared: Boolean(image) && root?.querySelector(".metric-value.selected")?.textContent === "1",
        selectedMetric: root?.querySelector(".metric-value.selected")?.textContent || "",
        rows: [...(root?.querySelectorAll(".file-row") || [])].map((row) => ({
          name: row.querySelector(".file-name")?.textContent || "",
          checked: row.querySelector(".file-select")?.checked === true,
          disabled: row.querySelector(".file-select")?.disabled === true
        }))
      };
    })()`
  );
  assert.equal(exportSelectionPrepared.prepared, true, JSON.stringify(exportSelectionPrepared));
  const downloadsBeforeExport = await evaluate(
    workerClient,
    `(async () => (await chrome.downloads.search({})).length)()`
  );
  const invalidExportStarted = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const action = root?.querySelector('[data-export-format="links"]');
      if (!action) return false;
      root.querySelector(".export-toggle")?.click();
      action.dataset.exportFormat = "unsupported";
      action.click();
      action.dataset.exportFormat = "links";
      return true;
    })()`
  );
  assert.equal(invalidExportStarted, true);
  const invalidExportFinished = await waitForCondition(
    pageClient,
    `document.querySelector("#quark-direct-downloader-root")?.shadowRoot
      ?.querySelector('.export-status[data-status="error"]')?.textContent ===
        "导出失败：不支持的导出格式"`,
    20000
  );
  assert.equal(invalidExportFinished, true);
  const directExportStarted = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const toggle = root?.querySelector(".export-toggle");
      if (!toggle || toggle.disabled) return false;
      toggle.click();
      const action = root.querySelector('[data-export-format="links"]');
      if (!action || action.disabled) return false;
      action.click();
      return true;
    })()`
  );
  assert.equal(directExportStarted, true);
  const directExportFinished = await waitForCondition(
    pageClient,
    `document.querySelector("#quark-direct-downloader-root")?.shadowRoot
      ?.querySelector('.export-status[data-status="success"]')?.textContent
      ?.includes("已复制 1 个文件的直链") === true`,
    20000
  );
  const directExportState = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const status = root?.querySelector(".export-status");
      return {
        status: status?.dataset?.status || "",
        text: status?.textContent || "",
        hidden: status?.hidden === true,
        toggleDisabled: root?.querySelector(".export-toggle")?.disabled === true,
        selected: root?.querySelector(".metric-value.selected")?.textContent || ""
      };
    })()`
  );
  assert.equal(directExportFinished, true, JSON.stringify(directExportState));
  const directClipboard = await evaluate(pageClient, `navigator.clipboard.readText()`);
  assert.equal(directClipboard.startsWith("https://"), true);
  assert.equal(new URL(directClipboard).hostname.endsWith(".quark.cn"), true);

  const curlExportStarted = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      root?.querySelector(".export-toggle")?.click();
      const action = root?.querySelector('[data-export-format="curl-windows"]');
      if (!action || action.disabled) return false;
      action.click();
      return true;
    })()`
  );
  assert.equal(curlExportStarted, true);
  const curlExportFinished = await waitForCondition(
    pageClient,
    `document.querySelector("#quark-direct-downloader-root")?.shadowRoot
      ?.querySelector('.export-status[data-status="success"]')?.textContent
      ?.includes("cURL（Windows）") === true`,
    20000
  );
  assert.equal(curlExportFinished, true);
  const curlClipboard = await evaluate(pageClient, `navigator.clipboard.readText()`);
  assert.match(curlClipboard, /^curl\.exe -L -C - --create-dirs 'https:\/\//);
  assert.match(curlClipboard, / -o '我不是药神\/.+\.jpg'/);
  assert.match(curlClipboard, / -H 'User-Agent: .+QuarkCloudDrive\/3\.31\.0/);
  const downloadsAfterExport = await evaluate(
    workerClient,
    `(async () => (await chrome.downloads.search({})).length)()`
  );
  assert.equal(downloadsAfterExport, downloadsBeforeExport);
  const exportSelectionRestored = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const selectAll = root?.querySelector(".select-all");
      if (!selectAll?.checked) selectAll?.click();
      return root?.querySelector(".metric-value.selected")?.textContent === "3";
    })()`
  );
  assert.equal(exportSelectionRestored, true);
  const profileSaveStarted = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const settings = root?.querySelector(".engine-settings");
      if (!root || !settings) return false;
      if (settings.hidden) root.querySelector(".settings-toggle")?.click();
      const setValue = (selector, value) => {
        const input = root.querySelector(selector);
        if (input) input.value = value;
      };
      setValue(".profile-name", "本地模拟器");
      setValue(".profile-domain", "http://127.0.0.1");
      setValue(".profile-port", "${aria2Mock.port}");
      setValue(".profile-path", "/jsonrpc");
      setValue(".profile-dir", "D:/Aria2Smoke");
      root.querySelector(".profile-save")?.click();
      return true;
    })()`
  );
  assert.equal(profileSaveStarted, true);
  const profileSaved = await waitForCondition(
    pageClient,
    `document.querySelector("#quark-direct-downloader-root")?.shadowRoot
      ?.querySelector('.profile-status[data-status="success"]')?.textContent === "配置已保存"`,
    10000
  );
  const profileSaveState = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      return {
        port: root?.querySelector(".profile-port")?.value || "",
        saveDisabled: root?.querySelector(".profile-save")?.disabled === true,
        status: root?.querySelector(".profile-status")?.textContent || "",
        statusType: root?.querySelector(".profile-status")?.dataset?.status || ""
      };
    })()`
  );
  assert.equal(profileSaved, true, JSON.stringify(profileSaveState));
  const connectionTestStarted = await evaluate(
    pageClient,
    `(() => {
      const button = document.querySelector("#quark-direct-downloader-root")?.shadowRoot
        ?.querySelector(".profile-test");
      if (!button || button.disabled) return false;
      button.click();
      return true;
    })()`
  );
  assert.equal(connectionTestStarted, true);
  const connectionTestPassed = await waitForCondition(
    pageClient,
    `document.querySelector("#quark-direct-downloader-root")?.shadowRoot
      ?.querySelector('.profile-status[data-status="success"]')?.textContent
      ?.startsWith("连接成功") === true`,
    10000
  );
  assert.equal(connectionTestPassed, true);
  const idmSettingsStarted = await evaluate(
    pageClient,
    `(() => {
      document.cookie = "idm_smoke=local; path=/; SameSite=Lax";
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const engine = root?.querySelector(".engine-select");
      if (!engine?.querySelector('option[value="idm"]')) return false;
      engine.value = "idm";
      engine.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`
  );
  assert.equal(idmSettingsStarted, true);
  const idmSettingsVisible = await waitForCondition(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      return root?.querySelector(".idm-settings")?.hidden === false &&
        root?.querySelector(".aria2-settings")?.hidden === true;
    })()`,
    10000
  );
  assert.equal(idmSettingsVisible, true);
  const idmSaveStarted = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const input = root?.querySelector(".idm-client-id");
      if (!input) return false;
      input.value = "18423";
      root.querySelector(".idm-save")?.click();
      return true;
    })()`
  );
  assert.equal(idmSaveStarted, true);
  const idmSaved = await waitForCondition(
    pageClient,
    `document.querySelector("#quark-direct-downloader-root")?.shadowRoot
      ?.querySelector('.idm-status[data-status="success"]')?.textContent === "配置已保存"`,
    10000
  );
  assert.equal(idmSaved, true);
  const storedIdmClientId = await evaluate(
    workerClient,
    `(async () => (await chrome.storage.local.get("idmClientId")).idmClientId || "")()`
  );
  assert.equal(storedIdmClientId, "18423");
  const idmBatchStarted = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const video = [...(root?.querySelectorAll(".file-row") || [])].find((row) =>
        row.querySelector(".file-name")?.textContent?.endsWith(".mp4")
      );
      const checkbox = video?.querySelector(".file-select");
      if (checkbox?.checked) checkbox.click();
      const button = root?.querySelector(".download-selected");
      if (!button || button.disabled) return false;
      button.click();
      return true;
    })()`
  );
  assert.equal(idmBatchStarted, true);
  const idmBatchSubmitted = await waitForCondition(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const smallRows = [...(root?.querySelectorAll(".file-row") || [])].filter((row) =>
        !row.querySelector(".file-name")?.textContent?.endsWith(".mp4")
      );
      return smallRows.length === 2 && smallRows.every((row) =>
        row.querySelector(".file-state")?.textContent === "已推送"
      );
    })()`,
    20000
  );
  assert.equal(idmBatchSubmitted, true);
  assert.equal(idmMock.requests.length, 2);
  assert.equal(idmMock.maxConcurrent, 1);
  assert.deepEqual(idmMock.requests.map((request) => request.sequence), ["1", "2"]);
  assert.equal(idmMock.requests.every((request) =>
    request.clientId === "18423" &&
    request.method === "POST" &&
    request.contentType === "text/plain;charset=UTF-8" &&
    request.startsWithMessage &&
    request.hasQuarkUrl &&
    request.hasUserAgent &&
    request.hasReferer &&
    request.hasCookie &&
    request.headerFieldEndsWithNewline
  ), true, JSON.stringify(idmMock.requests));
  const downloadsAfterIdm = await evaluate(
    workerClient,
    `(async () => (await chrome.downloads.search({})).length)()`
  );
  assert.equal(downloadsAfterIdm, 0);

  await evaluate(pageClient, `window.__idmSmokeDocument = true; true`);
  await pageClient.send("Page.reload", { ignoreCache: true });
  const idmReloadedLauncherReady = await waitForCondition(
    pageClient,
    `typeof window.__idmSmokeDocument === "undefined" &&
      Boolean(document.querySelector("#quark-direct-downloader-root")?.shadowRoot?.querySelector(".launcher"))`,
    30000
  );
  assert.equal(idmReloadedLauncherReady, true);
  await evaluate(
    pageClient,
    `document.querySelector("#quark-direct-downloader-root").shadowRoot.querySelector(".launcher").click(); true`
  );
  const idmReloadedFilesReady = await waitForCondition(
    pageClient,
    `document.querySelector("#quark-direct-downloader-root")?.shadowRoot?.querySelectorAll(".file-row").length === 3`,
    20000
  );
  assert.equal(idmReloadedFilesReady, true);
  const aria2DownloadStarted = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const engine = root?.querySelector(".engine-select");
      if (!engine) return false;
      engine.value = "aria2";
      engine.dispatchEvent(new Event("change", { bubbles: true }));
      const row = [...(root.querySelectorAll(".file-row") || [])].find((item) =>
        item.querySelector(".file-name")?.textContent?.endsWith(".jpg")
      );
      const button = row?.querySelector(".download-one");
      if (!button || button.disabled) return false;
      button.click();
      return true;
    })()`
  );
  assert.equal(aria2DownloadStarted, true);
  const aria2DownloadCompleted = await waitForCondition(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const row = [...(root?.querySelectorAll(".file-row") || [])].find((item) =>
        item.querySelector(".file-name")?.textContent?.endsWith(".jpg")
      );
      return row?.querySelector(".file-state")?.textContent === "完成";
    })()`,
    20000
  );
  assert.equal(aria2DownloadCompleted, true);
  const aria2Methods = aria2Mock.requests.map((request) => request.method);
  assert.ok(aria2Methods.includes("aria2.getVersion"));
  assert.ok(aria2Methods.includes("aria2.addUri"));
  assert.ok(aria2Methods.includes("aria2.tellStatus"));
  const addUriRequest = aria2Mock.requests.find((request) => request.method === "aria2.addUri");
  assert.equal(new URL(addUriRequest.params[0][0]).hostname.endsWith(".quark.cn"), true);
  assert.equal(addUriRequest.params[1].out.endsWith(".jpg"), true);
  assert.equal(addUriRequest.params[1].dir, "D:/Aria2Smoke/我不是药神");
  assert.equal(
    addUriRequest.params[1].header.some((header) => header.includes("QuarkCloudDrive/3.31.0")),
    true
  );
  const downloadsAfterAria2 = await evaluate(
    workerClient,
    `(async () => (await chrome.downloads.search({})).length)()`
  );
  assert.equal(downloadsAfterAria2, 0);

  await evaluate(pageClient, `window.__aria2SmokeDocument = true; true`);
  await pageClient.send("Page.reload", { ignoreCache: true });
  const reloadedLauncherReady = await waitForCondition(
    pageClient,
    `typeof window.__aria2SmokeDocument === "undefined" &&
      Boolean(document.querySelector("#quark-direct-downloader-root")?.shadowRoot?.querySelector(".launcher"))`,
    30000
  );
  assert.equal(reloadedLauncherReady, true);
  await evaluate(
    pageClient,
    `document.querySelector("#quark-direct-downloader-root").shadowRoot.querySelector(".launcher").click(); true`
  );
  const reloadedFilesReady = await waitForCondition(
    pageClient,
    `document.querySelector("#quark-direct-downloader-root")?.shadowRoot?.querySelectorAll(".file-row").length === 3`,
    20000
  );
  assert.equal(reloadedFilesReady, true);
  const nativeEngineSelected = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const select = root?.querySelector(".engine-select");
      if (!select) return false;
      select.value = "browser-native";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`
  );
  assert.equal(nativeEngineSelected, true);
  const nativeEngineReady = await waitForCondition(
    pageClient,
    `document.querySelector("#quark-direct-downloader-root")?.shadowRoot
      ?.querySelector(".engine-summary")?.textContent === "浏览器原生"`,
    10000
  );
  assert.equal(nativeEngineReady, true);

  const copyStarted = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const button = root?.querySelector(".file-row .copy-link");
      if (!button || button.disabled) return { started: false, exportDisabled: false };
      button.click();
      return {
        started: true,
        exportDisabled: root.querySelector(".export-toggle")?.disabled === true
      };
    })()`
  );
  assert.deepEqual(copyStarted, { started: true, exportDisabled: true });
  const copyFinished = await waitForCondition(
    pageClient,
    `document.querySelector("#quark-direct-downloader-root")
      ?.shadowRoot?.querySelector(".file-row .copy-link")?.textContent === "已复制"`,
    20000
  );
  const copyState = await evaluate(
    pageClient,
    `(() => {
      const row = document.querySelector("#quark-direct-downloader-root")
        ?.shadowRoot?.querySelector(".file-row");
      return {
        button: row?.querySelector(".copy-link")?.textContent || "",
        error: row?.querySelector(".copy-error")?.textContent || ""
      };
    })()`
  );
  assert.equal(copyFinished, true, JSON.stringify(copyState));
  const downloadsAfterCopy = await evaluate(
    workerClient,
    `(async () => (await chrome.downloads.search({})).length)()`
  );
  assert.equal(downloadsAfterCopy, 0);
  const singleStarted = await evaluate(
    pageClient,
    `(() => {
      const button = document.querySelector("#quark-direct-downloader-root")
        ?.shadowRoot?.querySelector(".file-row .download-one");
      if (!button || button.disabled) return false;
      button.click();
      return true;
    })()`
  );
  assert.equal(singleStarted, true);
  const remainingSelectionReady = await waitForCondition(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      return root?.querySelector(".metric-value.selected")?.textContent === "2" &&
        root?.querySelector("button.download-selected")?.disabled === false;
    })()`,
    20000
  );
  assert.equal(remainingSelectionReady, true);
  const downloadsAfterSingle = await evaluate(
    workerClient,
    `(async () => (await chrome.downloads.search({})).length)()`
  );
  assert.equal(downloadsAfterSingle, 1);
  const videoDeselected = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const row = [...(root?.querySelectorAll(".file-row") || [])].find((item) =>
        item.querySelector(".file-name")?.textContent?.endsWith(".mp4")
      );
      const checkbox = row?.querySelector(".file-select");
      if (!checkbox?.checked) return false;
      checkbox.click();
      return root?.querySelector(".metric-value.selected")?.textContent === "1";
    })()`
  );
  assert.equal(videoDeselected, true);
  const batchStarted = await evaluate(
    pageClient,
    `(() => {
      const button = document.querySelector("#quark-direct-downloader-root")
        ?.shadowRoot?.querySelector("button.download-selected");
      if (!button || button.disabled) return false;
      button.click();
      return true;
    })()`
  );
  assert.equal(batchStarted, true);
  const selectedBatchQueued = await waitForCondition(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const videoRow = [...(root?.querySelectorAll(".file-row") || [])].find((item) =>
        item.querySelector(".file-name")?.textContent?.endsWith(".mp4")
      );
      return root?.querySelector(".metric-value.queued")?.textContent === "2" &&
        videoRow?.querySelector(".download-one")?.disabled === false;
    })()`,
    20000
  );
  assert.equal(selectedBatchQueued, true);
  const videoStarted = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const row = [...(root?.querySelectorAll(".file-row") || [])].find((item) =>
        item.querySelector(".file-name")?.textContent?.endsWith(".mp4")
      );
      const button = row?.querySelector(".download-one");
      if (!button || button.disabled) return false;
      button.click();
      return true;
    })()`
  );
  assert.equal(videoStarted, true);
  await waitForCondition(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const value = (name) => Number(root?.querySelector(".metric-value." + name)?.textContent || 0);
      return value("total") > 0 && value("completed") + value("failed") >= value("total");
    })()`,
    30000
  );
  const blockedImageRetry = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const row = [...(root?.querySelectorAll(".file-row") || [])].find((item) =>
        item.querySelector(".file-name")?.textContent?.endsWith(".jpg")
      );
      const retry = row?.querySelector(".download-one");
      if (!retry || row?.querySelector(".file-state")?.textContent !== "失败") return false;
      retry.click();
      return true;
    })()`
  );
  if (blockedImageRetry) {
    await waitForCondition(
      pageClient,
      `(() => {
        const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
        const row = [...(root?.querySelectorAll(".file-row") || [])].find((item) =>
          item.querySelector(".file-name")?.textContent?.endsWith(".jpg")
        );
        return row?.querySelector(".file-state")?.textContent === "完成";
      })()`,
      30000
    );
  }

  const downloadsBeforeProbe = await evaluate(
    workerClient,
    `(async () => (await chrome.downloads.search({})).length)()`
  );
  const probeStarted = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const row = [...(root?.querySelectorAll(".file-row") || [])].find((item) =>
        item.querySelector(".file-name")?.textContent?.endsWith(".mp4")
      );
      const probe = row?.querySelector('button[aria-label="使用当前夸克登录态探测直链"]');
      if (!probe) return false;
      probe.click();
      return true;
    })()`
  );
  assert.equal(probeStarted, true);
  const probeFinished = await waitForCondition(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const row = [...(root?.querySelectorAll(".file-row") || [])].find((item) =>
        item.querySelector(".file-name")?.textContent?.endsWith(".mp4")
      );
      return Boolean(row?.querySelector(".file-probe.failed, .file-probe.available"));
    })()`,
    30000
  );
  assert.equal(probeFinished, true);
  const downloadsAfterProbe = await evaluate(
    workerClient,
    `(async () => (await chrome.downloads.search({})).length)()`
  );
  assert.equal(downloadsAfterProbe, downloadsBeforeProbe);
  for (const requestId of pcRequestIds) {
    const headers = requestExtraHeaders.get(requestId) || {};
    pcRequestUserAgents.push(String(headers["User-Agent"] || headers["user-agent"] || ""));
  }
  for (const requestId of downloadRequestIds) {
    const headers = requestExtraHeaders.get(requestId) || {};
    downloadRequestUserAgents.push(
      String(headers["User-Agent"] || headers["user-agent"] || "")
    );
  }
  assert.equal(
    pcRequestUserAgents.some((value) => value.includes("quark-cloud-drive/3.20.0")),
    true
  );
  assert.equal(downloadRequestUrls.length > 0, true);
  assert.equal(
    downloadRequestUserAgents.some((value) => value.includes("quark-cloud-drive/3.20.0")),
    true
  );

  const desktopLayout = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      let toggle = root?.querySelector(".export-toggle");
      if (toggle?.disabled) {
        const selectable = [...(root?.querySelectorAll(".file-select") || [])]
          .find((checkbox) => !checkbox.disabled);
        selectable?.click();
        toggle = root?.querySelector(".export-toggle");
      }
      if (toggle?.getAttribute("aria-expanded") !== "true") toggle?.click();
      const panelElement = root?.querySelector(".panel");
      const panel = panelElement?.getBoundingClientRect();
      const menu = root?.querySelector(".export-menu")?.getBoundingClientRect();
      return {
        insideViewport: Boolean(panel) && panel.left >= 0 && panel.right <= innerWidth &&
          panel.top >= 0 && panel.bottom <= innerHeight,
        noHorizontalOverflow: Boolean(panelElement) &&
          panelElement.scrollWidth <= Math.ceil(panel.width),
        exportMenuInside: Boolean(menu) && Boolean(panel) &&
          menu.left >= panel.left && menu.right <= panel.right &&
          menu.top >= panel.top && menu.bottom <= panel.bottom,
        exportMenuItemsFit: [...(root?.querySelectorAll(".export-menu button") || [])]
          .every((button) => button.scrollWidth <= button.clientWidth),
        rowActionsInside: [...(root?.querySelectorAll(".file-actions") || [])].every((actions) => {
          const bounds = actions.getBoundingClientRect();
          return Boolean(panel) && bounds.left >= panel.left && bounds.right <= panel.right;
        })
      };
    })()`
  );
  const desktopScreenshot = await pageClient.send("Page.captureScreenshot", {
    captureBeyondViewport: true,
    format: "png"
  });
  await writeFile(screenshotPath, Buffer.from(desktopScreenshot.data, "base64"));
  const summary = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const metric = (name) => root?.querySelector(".metric-value." + name)?.textContent || "";
      return {
        status: root?.querySelector(".status-line")?.textContent || "",
        total: metric("total"),
        queued: metric("queued"),
        completed: metric("completed"),
        failed: metric("failed"),
        files: [...(root?.querySelectorAll(".file-row") || [])].map((row) => ({
          name: row.querySelector(".file-name")?.textContent || "",
           state: row.querySelector(".file-state")?.textContent || "",
          error: row.querySelector(".file-error")?.childNodes[0]?.textContent || "",
          probe: row.querySelector(".file-probe")?.textContent || ""
        }))
      };
    })()`
  );
  const nativeDownloads = await evaluate(
    workerClient,
    `(async () => (await chrome.downloads.search({})).map((item) => ({
      bytesReceived: item.bytesReceived,
      error: item.error || "",
      filename: item.filename,
      id: item.id,
      state: item.state,
      totalBytes: item.totalBytes
    })))()`
  );
  const downloads = nativeDownloads.map((item) => ({
    ...item,
    filename: relative(downloadDir, item.filename).replaceAll("\\\\", "/")
  }));
  const downloadedFiles = await listDownloadedFiles(downloadDir);

  await pageClient.send("Emulation.setDeviceMetricsOverride", {
    deviceScaleFactor: 1,
    height: 844,
    mobile: false,
    width: 390
  });
  const mobileLayout = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const panel = root?.querySelector(".panel")?.getBoundingClientRect();
      const launcher = root?.querySelector(".launcher")?.getBoundingClientRect();
      const menu = root?.querySelector(".export-menu")?.getBoundingClientRect();
      const body = root?.querySelector(".panel-body");
      return {
        bodyClientWidth: body?.clientWidth || 0,
        bodyScrollWidth: body?.scrollWidth || 0,
        launcherInsideViewport: Boolean(launcher) && launcher.left >= 0 && launcher.right <= innerWidth,
        exportMenuInsideViewport: Boolean(menu) && menu.left >= 0 && menu.right <= innerWidth &&
          menu.top >= 0 && menu.bottom <= innerHeight,
        exportMenuItemsFit: [...(root?.querySelectorAll(".export-menu button") || [])]
          .every((button) => button.scrollWidth <= button.clientWidth),
        panelInsideViewport: Boolean(panel) && panel.left >= 0 && panel.right <= innerWidth && panel.top >= 0 && panel.bottom <= innerHeight,
        panelScrollWidth: root?.querySelector(".panel")?.scrollWidth || 0,
        panelWidth: panel?.width || 0,
        viewport: { height: innerHeight, width: innerWidth }
      };
    })()`
  );
  const mobileScreenshot = await pageClient.send("Page.captureScreenshot", {
    captureBeyondViewport: false,
    format: "png"
  });
  await writeFile(mobileScreenshotPath, Buffer.from(mobileScreenshot.data, "base64"));
  await evaluate(
    pageClient,
    `(() => {
      const toggle = document.querySelector("#quark-direct-downloader-root")?.shadowRoot
        ?.querySelector(".export-toggle");
      if (toggle?.getAttribute("aria-expanded") === "true") toggle.click();
      return true;
    })()`
  );
  const aria2SettingsMobileLayout = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const settings = root?.querySelector(".engine-settings");
      const body = root?.querySelector(".panel-body");
      if (!settings || !body) return { visible: false };
      if (settings.hidden) root.querySelector(".settings-toggle")?.click();
      body.scrollTop = 0;
      const bounds = body.getBoundingClientRect();
      return {
        fieldsInside: [...settings.querySelectorAll("input, select")].every((field) => {
          const fieldBounds = field.getBoundingClientRect();
          return fieldBounds.left >= bounds.left && fieldBounds.right <= bounds.right;
        }),
        noHorizontalOverflow: body.scrollWidth <= body.clientWidth,
        visible: settings.hidden === false
      };
    })()`
  );
  const aria2SettingsMobileScreenshot = await pageClient.send("Page.captureScreenshot", {
    captureBeyondViewport: false,
    format: "png"
  });
  await writeFile(
    aria2SettingsMobileScreenshotPath,
    Buffer.from(aria2SettingsMobileScreenshot.data, "base64")
  );
  const idmSettingsMobileStarted = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const engine = root?.querySelector(".engine-select");
      if (!engine) return false;
      engine.value = "idm";
      engine.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`
  );
  assert.equal(idmSettingsMobileStarted, true);
  const idmSettingsMobileReady = await waitForCondition(
    pageClient,
    `document.querySelector("#quark-direct-downloader-root")?.shadowRoot
      ?.querySelector(".idm-settings")?.hidden === false`,
    10000
  );
  assert.equal(idmSettingsMobileReady, true);
  const idmMobileLayout = await evaluate(
    pageClient,
    `(() => {
      const root = document.querySelector("#quark-direct-downloader-root")?.shadowRoot;
      const settings = root?.querySelector(".idm-settings");
      const body = root?.querySelector(".panel-body");
      const bounds = body?.getBoundingClientRect();
      return {
        fieldsInside: Boolean(bounds) && [...(settings?.querySelectorAll("input, button") || [])]
          .every((field) => {
            const fieldBounds = field.getBoundingClientRect();
            return fieldBounds.left >= bounds.left && fieldBounds.right <= bounds.right;
          }),
        noHorizontalOverflow: Boolean(body) && body.scrollWidth <= body.clientWidth,
        visible: settings?.hidden === false
      };
    })()`
  );
  const idmSettingsMobileScreenshot = await pageClient.send("Page.captureScreenshot", {
    captureBeyondViewport: false,
    format: "png"
  });
  await writeFile(
    idmSettingsMobileScreenshotPath,
    Buffer.from(idmSettingsMobileScreenshot.data, "base64")
  );

  assert.deepEqual(
    {
      completed: summary.completed,
      failed: summary.failed,
      queued: summary.queued,
      total: summary.total
    },
    { completed: "2", failed: "1", queued: "2", total: "3" }
  );
  assert.equal(summary.status, "部分文件未完成");
  assert.deepEqual(desktopLayout, {
    exportMenuInside: true,
    exportMenuItemsFit: true,
    insideViewport: true,
    noHorizontalOverflow: true,
    rowActionsInside: true
  });
  assert.equal(pageErrors.length, 0, pageErrors.join("\n"));
  assert.equal(mobileLayout.launcherInsideViewport, true);
  assert.equal(mobileLayout.exportMenuInsideViewport, true);
  assert.equal(mobileLayout.exportMenuItemsFit, true);
  assert.equal(mobileLayout.panelInsideViewport, true);
  assert.equal(mobileLayout.panelScrollWidth <= mobileLayout.panelWidth, true);
  assert.equal(mobileLayout.bodyScrollWidth <= mobileLayout.bodyClientWidth, true);
  assert.deepEqual(aria2SettingsMobileLayout, {
    fieldsInside: true,
    noHorizontalOverflow: true,
    visible: true
  });
  assert.deepEqual(idmMobileLayout, {
    fieldsInside: true,
    noHorizontalOverflow: true,
    visible: true
  });
  assert.equal(
    downloadedFiles.some(
      (file) => file.relativePath.startsWith("我不是药神/") && file.relativePath.endsWith(".jpg") && file.size === 151491
    ),
    true
  );
  assert.equal(
    summary.files.some(
      (file) => file.name.endsWith(".mp4") && file.state === "失败" && file.error.includes("夸克限制")
    ),
    true
  );

  console.log(
    JSON.stringify(
      {
        aria2Methods,
        aria2SettingsMobileLayout,
        aria2SettingsMobileScreenshotPath,
        idmMobileLayout,
        idmRequests: idmMock.requests,
        idmSettingsMobileScreenshotPath,
        downloadedFiles,
        downloadRequestUrls,
        downloadRequestUserAgents,
        downloads,
        blockedImageRetry,
        downloadsAfterCopy,
        downloadsAfterExport,
        downloadsAfterAria2,
        downloadsAfterIdm,
        downloadsAfterScan,
        downloadsAfterSingle,
        downloadsAfterProbe,
        downloadsBeforeExport,
        downloadsBeforeProbe,
        extensionWorker: workerTarget.url,
        desktopLayout,
        mobileLayout,
        mobileScreenshotPath,
        pageErrors,
        pcRequestUserAgents,
        screenshotPath,
        summary
      },
      null,
      2
    )
  );
} finally {
  pageClient?.close();
  workerClient?.close();
  if (browserClient) {
    await browserClient.send("Browser.close").catch(() => {});
    browserClient.close();
  }
  if (browserProcess?.exitCode === null) browserProcess.kill();
  if (aria2Mock?.server?.listening) {
    await new Promise((resolveClose) => aria2Mock.server.close(resolveClose));
  }
  if (idmMock?.server?.listening) {
    await new Promise((resolveClose) => idmMock.server.close(resolveClose));
  }
  await rm(userDataDir, {
    force: true,
    maxRetries: 20,
    recursive: true,
    retryDelay: 100
  });
}
