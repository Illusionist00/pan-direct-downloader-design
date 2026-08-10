import styles from "./styles.css";
import { createBridgeClient } from "./bridge-client.js";
import { createBaiduDirectorySync } from "./baidu-directory-sync.js";
import { createFloatingPanelController } from "./floating-panel.js";
import { createPageProviderRuntime } from "./provider-runtime.js";
import {
  createAria2PermissionProxy,
  createAria2RelayFetch,
  createChromeValueStorage,
  createEnhancedFetchRelay,
  createIdmEngine,
  ensureAria2HostPermission,
  IDM_CLIENT_STORAGE_KEY,
  QUARK_PC_USER_AGENT
} from "./engine-runtime.js";
import { createAria2ProfileStore } from "../engines/aria2-profiles.js";
import { createAria2Engine, testAria2Connection } from "../engines/aria2-engine.js";
import createBrowserNativeEngine from "../engines/browser-native-engine.js";
import { createEnhancedEngine } from "../engines/enhanced-engine.js";
import { createDirectoryWriter } from "../engines/enhanced/file-writer.js";
import { createEnhancedDirectoryStore } from "../engines/enhanced/directory-store.js";
import {
  createAria2TaskCenterProvider,
  createBrowserTaskCenterRuntime,
  createEnhancedTaskCenterRuntime,
  createTaskCenterRuntime
} from "./task-center-runtime.js";
import {
  formatAria2cCommands,
  formatCurlCommands,
  formatDirectLinks
} from "../engines/command-export.js";
import { resolveFilesForExport } from "./export-workflow.js";
import {
  canProbePcLink,
  canResolvePersonalDisk,
  copyFileLink,
  createInitialDownloadState,
  formatClipboardWriteError,
  formatProbeError,
  getSelectedFiles,
  isBaiduDirectLinkLimit,
  reduceDownloadState,
  scanShareWorkflow
} from "./download-workflow.js";
import { getFolderFailureNotice, getScanNotice } from "./scan-notice.js";

const ROOT_ID = "quark-direct-downloader-root";
const DOWNLOAD_ENGINE_STORAGE_KEY = "downloadEngine";
const ENHANCED_DIRECTORY_STORAGE_KEY = "enhanced";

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
  return `${Math.floor(seconds / 3600)} 小时 ${Math.floor((seconds % 3600) / 60)} 分`;
}

function phaseText(state, engineId) {
  const labels = {
    idle: "打开助手后读取分享目录",
    scanning: "正在读取分享目录",
    ready: "目录已读取，等待选择",
    resolving: "正在获取临时直链",
    downloading: engineId === "aria2"
      ? "Aria2 / Motrix 正在下载"
      : engineId === "idm"
        ? "正在推送到 IDM"
        : engineId === "enhanced"
          ? "增强下载正在分段并发写入"
        : "浏览器正在下载",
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
  return (
    ["pending", "failed"].includes(item?.status) &&
    !isBaiduDirectLinkLimit(item)
  );
}

function installUi() {
  if (document.getElementById(ROOT_ID)) return;

  const host = document.createElement("div");
  host.id = ROOT_ID;
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = `
    <style>${styles}</style>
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
  const providerDownloadHeaders = providerRuntime.provider.id === "quark"
    ? { "User-Agent": QUARK_PC_USER_AGENT }
    : {};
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
  const copyResetTimers = new Map();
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
    chrome.storage.local.get("baidu_access_token")
      .then((stored) => {
        providerRuntime.provider._baidu?.setAccessToken?.(String(stored?.baidu_access_token || ""));
      })
      .catch(() => {});
  }
  baiduTxtToggle.addEventListener("change", () => {
    providerRuntime.provider._baidu?.setTxtAccelerate?.(baiduTxtToggle.checked);
    accelerateStatus.textContent = baiduTxtToggle.checked
      ? "已开启：小于 300MB 的文件将转存、改名 .txt 后下载，完成后自动改回。"
      : "";
  });
  quarkSaveToggle.addEventListener("change", () => {
    providerRuntime.provider._quark?.setSaveThenDownload?.(quarkSaveToggle.checked);
    accelerateStatus.textContent = quarkSaveToggle.checked
      ? "已开启（实验）：文件将先转存到个人网盘再下载，转存的文件保留在个人网盘。"
      : "";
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
  const browserEngine = createBrowserNativeEngine({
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
    const response = latest.hasDlink
      ? "官方请求返回了下载链接。"
      : latest.listType === "string"
        ? "官方请求未返回下载链接，服务端返回了限制结果。"
        : "官方请求未返回下载链接。";
    const limitedDetail = latest.source === "resource" && latest.errno === null
      ? "浏览器只能读取请求状态，无法读取响应内容；HTTP 200 不代表获得下载链接。"
      : "";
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
    engineSummary.textContent = selectedEngine === "aria2"
      ? defaultProfile?.name || "未配置"
      : selectedEngine === "idm"
        ? idmClientId ? `客户 ${idmClientId}` : "未配置"
        : selectedEngine === "enhanced"
          ? enhancedDirectoryHandle ? `保存到 ${enhancedDirectoryHandle.name}` : "未选择文件夹"
          : "浏览器原生";
    const settingsLabel = selectedEngine === "idm"
      ? "IDM 配置"
      : selectedEngine === "enhanced"
        ? "增强下载配置"
        : "Aria2 / Motrix 配置";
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
    const selected = profiles.find((profile) => profile.id === preferredId) ||
      profiles.find((profile) => profile.default) ||
      null;
    fillProfileForm(selected);
  }

  async function loadEngineSettings() {
    const savedEngine = await valueStorage.get(DOWNLOAD_ENGINE_STORAGE_KEY);
    selectedEngine = ["enhanced", "aria2", "idm"].includes(savedEngine)
      ? savedEngine
      : "browser-native";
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
        // 持久化失败时当前会话仍可用，目录仍会保留。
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
      let saved = editingProfileId
        ? await profileStore.update(editingProfileId, draft)
        : await profileStore.create(draft);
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
          (item.progress.bytesDownloaded / item.size) * 100
        );
        const percent = percentRaw >= 10
          ? Math.round(percentRaw)
          : Math.round(percentRaw * 10) / 10;
        const speedText = item.progress.speed > 0 ? ` · ${formatSpeed(item.progress.speed)}` : "";
        const etaText = item.progress.speed > 0
          ? ` · 剩余 ${formatEta(item.size - item.progress.bytesDownloaded, item.progress.speed)}`
          : "";
        meta.textContent =
          `${percent}% · ${formatBytes(item.progress.bytesDownloaded)} / ${formatBytes(item.size)}${speedText}${etaText}`;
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
      download.disabled =
        operationRunning || !canRequestDirectLink(item);
      download.addEventListener("click", () => downloadFiles([item]));
      actions.appendChild(download);

      const copy = document.createElement("button");
      copy.className = "row-action copy-link";
      copy.type = "button";
      copy.textContent = copyButtonText(item);
      copy.disabled =
        operationRunning ||
        isBaiduDirectLinkLimit(item) ||
        ["copying", "copied"].includes(item.copyStatus);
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
    const selectableItems = Object.values(state.items).filter((item) =>
      canRequestDirectLink(item)
    );
    const items = Object.values(state.items);
    const terminalCount = items.filter((item) =>
      ["submitted", "complete", "failed"].includes(item.status)
    ).length;
    let percent;
    if ((activeEngineId || selectedEngine) === "enhanced" && state.queued > 0) {
      const totalBytes = items.reduce((sum, item) => sum + Number(item.size || 0), 0);
      const doneBytes = items.reduce((sum, item) => {
        if (item.status === "complete") return sum + Number(item.size || 0);
        return sum + Number(item.progress?.bytesDownloaded || 0);
      }, 0);
      percent = totalBytes > 0 ? Math.round((doneBytes / totalBytes) * 100) : 0;
    } else {
      percent = state.total > 0 ? Math.round((terminalCount / state.total) * 100) : 0;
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
    selectAll.checked =
      selectableItems.length > 0 && selectableItems.every((item) => item.selected === true);
    selectAll.indeterminate =
      selectableItems.some((item) => item.selected === true) && !selectAll.checked;
    downloadSelectedButton.disabled = operationRunning || selectedFiles.length === 0;
    downloadSelectedButton.textContent = `下载所选（${selectedFiles.length}）`;
    exportToggle.disabled = operationRunning || selectedFiles.length === 0;
    for (const action of exportActions) action.disabled = exportToggle.disabled;
    if (exportToggle.disabled && exportMenuOpen) setExportMenu(false);
    exportStatus.textContent = exportNotice.message;
    exportStatus.dataset.status = exportNotice.status;
    exportStatus.hidden = !exportNotice.message;
    cancelButton.hidden = !(
      (operationRunning && (state.phase === "scanning" || hasResolvingItem)) ||
      exportRunning ||
      hasDownloadingItem
    );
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
      // scanShareWorkflow already reports scan errors and cancellation.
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
    if (selectedEngine === "aria2" && !(await profileStore.getDefault())) {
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
          // 目录已在本会话生效；持久化失败只影响下次是否还记得。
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
          createWriter: ({ relativePath }) => createDirectoryWriter({
            directoryHandle: enhancedDirectory,
            relativePath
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
    const clipboardWrite = navigator.clipboard?.writeText
      ? navigator.clipboard.writeText.bind(navigator.clipboard)
      : async () => {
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
    return failures
      .slice(0, 3)
      .map(({ file }) => file.relativePath || file.name)
      .join("、");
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
      const failedSuffix = result.failures.length > 0
        ? `，${result.failures.length} 个失败：${summarizeExportFailures(result.failures)}`
        : "";
      setExportNotice(
        `已复制 ${result.successes.length} 个文件的${exportFormatLabel(format)}${failedSuffix}`,
        result.failures.length > 0 ? "warning" : "success"
      );
    } catch (error) {
      const message = exportStage === "clipboard"
        ? formatClipboardWriteError(error).message
        : `导出失败：${error?.message || "处理导出内容失败"}`;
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
        await sendRuntimeMessage({ type: "OPEN_BAIDU_OAUTH" }).catch(() => {});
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
        await chrome.storage.local.remove("baidu_access_token").catch(() => {});
        await sendRuntimeMessage({ type: "OPEN_BAIDU_OAUTH" }).catch(() => {});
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
      // downloadFiles reports per-file failures through reducer events.
    }
  }

  const floatingPanel = createFloatingPanelController({
    header: panelHeader,
    launcher,
    onClose: () => setExportMenu(false),
    onOpen: () => {
      if (state.phase === "idle" || baiduDirectoryDirty) {
        baiduDirectoryDirty = false;
        // Initial scans must preserve Baidu's current page selection. Directory
        // refreshes below opt into visible items only after navigation settles.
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
    const target = selectedEngine === "idm" ? idmSettings
      : selectedEngine === "enhanced" ? enhancedSettings
      : engineSettings;
    const show = target.hidden;
    engineSettings.hidden = true;
    idmSettings.hidden = true;
    enhancedSettings.hidden = true;
    target.hidden = !show;
  });
  engineSelect.addEventListener("change", async () => {
    selectedEngine = ["enhanced", "aria2", "idm"].includes(engineSelect.value)
      ? engineSelect.value
      : "browser-native";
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
