# 网盘直链下载器 — 产品规格说明书

版本：0.2.0 (设计稿)
日期：2026-07-29
状态：设计完成，待实施

## 1. 项目定位

Chrome / Edge Manifest V3 浏览器扩展。用户在网盘页面内即可递归扫描文件、选择下载方式、获取直链并通过浏览器原生或外部下载器高速下载。纯本地运行，无后端，无遥测，不收集任何数据。

对标参考：LinkSwift（hmjz100/LinkSwift）。独立实现，不复制源码，架构更模块化，测试更完备。

## 2. 设计原则

1. **最小权限**：Cookie / host 权限按网盘域名逐个申请，不申请全权限。
2. **不伪报成功**：下载完成必须校验字节数与元数据一致。
3. **错误透明**：服务端限制明确告知，不诱导、不伪装绕过。
4. **可恢复**：未完成任务持久化，增强下载支持断点续传。
5. **可扩展**：Provider / Engine 双接口，新增网盘或下载方式不触动核心。
6. **测试不倒退**：每次重构保持现有测试通过，新增功能同步加测试。

## 3. 架构总览

### 3.1 分层架构

```
┌─────────────────────────────────────────────────────┐
│                  UI 层 (Content Script)              │
│  居中管理器 │ 文件树 │ 进度面板 │ 设置面板            │
├─────────────────────────────────────────────────────┤
│                  核心层 (Task Center)                │
│  DownloadTask 状态机 │ 签链队列 │ 分发路由 │ 恢复存储 │
├───────────────────┬─────────────────────────────────┤
│  Provider 层      │  Engine 层                       │
│  ├ Quark          │  ├ Browser Native                │
│  ├ Baidu          │  ├ Enhanced (内置多线程)         │
│  ├ Aliyun (计划)  │  ├ Aria2 / Motrix (RPC)          │
│  └ ...            │  ├ IDM / BitComet / AB DM        │
│                   │  └ cURL / 直链复制               │
└───────────────────┴─────────────────────────────────┘
```

**当前落地边界**：夸克和百度分享页分别通过 Provider Registry 选择 `QuarkProvider`、`BaiduProvider`。两者均经过统一 Provider 运行时完成扫描、签链、导出和复制；夸克独有的登录态探测不适用于百度。Browser Native、增强下载、Aria2/Motrix 和 IDM 均通过 Task Center 运行。

Task Center 的底层 Engine 契约已经区分 `submitted` 与 `completed`：Browser Native 页面触发成功只代表浏览器接受任务，只有后续真实终态和大小校验才能表示完成。生产 UI 的浏览器下载、Aria2/Motrix 和 IDM 均已通过 Task Center 运行；service worker 的浏览器终态事件带有 `jobId` 并在 Engine 内精确关联，Aria2 由 RPC 轮询报告字节数，IDM 仅以本机扩展确认作为 `submitted`。既有 reducer 继续承接 UI 状态。浏览器内部 `submitted` 不会作为 UI 终态发出，IDM 的 `submitted` 则明确显示为已推送。

### 3.2 核心数据结构

**CloudItem**（网盘文件/目录统一表示）

```
{
  id: string           // Provider 内唯一 ID（如 fid）
  providerId: string   // "quark" | "baidu" | ...
  name: string         // 文件名
  type: "file" | "folder"
  size: number         // 字节数（文件夹为 0 或累计）
  path: string         // 相对路径（如 "电影/我不是药神/"）
  parentId: string     // 父目录 ID
  raw: any             // Provider 原始元数据（可选，调试用）
}
```

**SignedUrl**（签链结果）

```
{
  url: string              // HTTPS 下载直链
  expiresAt: number        // 过期时间戳（ms），0 表示未知
  headers: {               // 下载时必须携带的请求头
    "User-Agent"?: string,
    "Referer"?: string,
    ...
  }
  source: "web" | "pc"     // 签链来源（用于降级追踪）
}
```

**DownloadTask**（下载任务）

```
{
  taskId: string
  item: CloudItem
  signedUrl: SignedUrl | null
  engine: string           // "browser-native" | "enhanced" | "aria2" | ...
  engineProfile?: string   // 外部下载器配置名
  savePath: string         // 相对保存路径
  status: "queued" | "signing" | "downloading" | "paused" |
          "completed" | "failed" | "cancelled"
  bytesDownloaded: number
  speed: number            // bytes/sec
  error?: {
    code: string
    message: string
    category: "auth" | "limit" | "network" | "user"
    retryable: boolean
  }
  createdAt: number
  updatedAt: number
}
```

### 3.3 Provider 接口

```typescript
interface CloudProvider {
  readonly id: string;           // "quark" | "baidu"
  readonly name: string;         // "夸克网盘" | "百度网盘"
  readonly domains: string[];    // ["pan.quark.cn", ...]

  // 检测当前页面是否适用
  matches(url: string): boolean;

  // 递归扫描目录，返回 CloudItem 树
  scan(options: {
    rootId?: string;
    onProgress?: (scanned: number, totalEstimate: number) => void;
    signal?: AbortSignal;
  }): Promise<CloudItem[]>;

  // 为一个或多个文件签发直链
  signUrl(items: CloudItem[], options: {
    signal?: AbortSignal;
  }): Promise<Map<string, SignedUrl | { error: DownloadError }>>;

  // 取消所有进行中的请求
  cancel(): void;
}
```

### 3.4 DownloadEngine 接口

```typescript
interface DownloadEngine {
  readonly id: string;           // "enhanced"
  readonly name: string;         // "增强多线程下载"
  readonly type: "builtin" | "external-rpc" | "external-cmd" | "copy";

  // 启动下载
  start(task: DownloadTask, options: {
    onProgress?: (bytes: number, speed: number) => void;
    onComplete?: () => void;
    onError?: (error: DownloadError) => void;
  }): Promise<void>;

  // 暂停（仅部分引擎支持）
  pause?(taskId: string): Promise<void>;

  // 恢复
  resume?(taskId: string): Promise<void>;

  // 取消
  cancel(taskId: string): Promise<void>;

  // 测试连接（外部下载器）
  testConnection?(config: any): Promise<{ ok: boolean; latency: number }>;
}
```

## 4. 端到端数据流

### 4.1 扫描阶段

1. Content Script 检测页面 URL，匹配对应 Provider。
2. 用户点击"打开下载助手"，调用 `provider.scan()`。
3. Provider 递归读取目录（分页、子文件夹），产出 CloudItem 树。
4. UI 渲染文件树，默认全选，显示总大小和文件数。
5. 支持中途取消扫描。

### 4.2 签链阶段

1. 用户确认选择后，Task Center 将选中项展开为文件列表。
2. 进入签链队列，默认 2 并发（可配置）。
3. 调用 `provider.signUrl()`，内部自动降级（网页 → PC 端）。
4. 成功则校验 URL 合法性（HTTPS、域名白名单、元数据一致）。
5. 失败则记录错误码和分类，不阻断其他文件。

### 4.3 分发与下载阶段

1. 签链成功的文件生成 DownloadTask。
2. Engine Router 根据用户选择的下载方式分发到对应 Engine。
3. 各 Engine 按自身机制执行下载，统一回调进度事件。
4. UI 实时更新进度、速度、状态。

### 4.4 校验与清理

1. 下载完成后，对比 `bytesDownloaded` 与 `item.size`。
2. 不一致 → 标记失败，可重试。
3. 一致 → 标记完成，任务记录即时删除。
4. 失败/未完成任务持久化到 IndexedDB，重启可恢复。

## 5. 下载引擎

### 5.1 浏览器原生下载 (browser-native)

- 使用 `chrome.downloads.download()` API。
- 通过 `filename` 参数保留目录结构。
- 首请求携带 Provider 指定的 headers（如 UA）。
- 完成事件触发大小校验。
- 不支持暂停/恢复（依赖浏览器自身机制）。

### 5.2 增强多线程下载 (enhanced) ⭐

- 核心：`fetch + Range` 分片下载，用户选择保存目录后直写目标文件；启动前必须验证精确的 `206 Content-Range` 响应。
- 默认分片大小：4MB，可配置。
- 并发：自适应（根据速度和成功率动态调整，默认 4-16 线程）。
- 存储：优先 File System Access API（用户选目录后直写），备选 IndexedDB + 最后导出。
- 断点续传：
  - 每个 chunk 的状态记录到 IndexedDB。
  - 浏览器关闭、电脑重启后可恢复。
  - 直链过期时自动重新签链，已下载 chunk 不重复。
- 高级设置：并发数、分片大小、重试次数、速度限制。

### 5.3 Aria2 / Motrix (aria2)

- JSON-RPC over HTTP，默认端口 6800。
- 支持 rpc-secret 认证。
- 多命名配置（如"家里"、"公司"），可设默认。
- 支持连接测试（发送 aria2.tellActive 验证）。
- 提交参数：url、out（文件名）、dir（目录）、header。

### 5.4 IDM (idm)

- 通过自定义协议或本地助手调用 `IDMan.exe`。
- 参数：`/d` URL、`/p` 目录、`/f` 文件名、`/n` 静默。
- Windows 平台专用。

### 5.5 BitComet (bitcomet)

- 命令行或自定义协议调用。
- 参数：URL、保存路径。

### 5.6 AB Download Manager (abdm)

- 本地 HTTP API 提交任务。
- 跨平台支持。

### 5.7 cURL / Aria2c 命令复制 (curl-copy)

- 生成完整命令字符串，包含 URL、headers、输出路径。
- 复制到剪贴板，用户自行执行。
- 支持批量：生成所有选中文件的命令列表。

### 5.8 直链导出 (link-export)

- 复制直链 URL 列表到剪贴板。
- 导出 TXT（每行一个 URL）或 CSV（带文件名、大小、URL）。

## 6. 错误处理

### 6.1 错误分类

| 分类 | 说明 | 示例 |
|------|------|------|
| auth | 认证与权限 | 未登录、分享失效、提取码错误 |
| limit | 服务端限制 | 23018 文件超限、频率限制、非会员限速 |
| network | 网络与传输 | 超时、连接重置、直链过期、校验失败 |
| user | 用户与环境 | 浏览器阻止下载、磁盘不足、外部下载器未启动 |

### 6.2 自动重试策略（3 级降级）

1. **即时重试**：网络抖动立刻重试，最多 3 次，指数退避（1s / 3s / 5s）。
2. **重新签链**：URL 过期或 403 时，调用 Provider 重新签发后继续。
3. **接口降级**：网页签链失败 → 尝试 PC 端签链接口（夸克）。

所有策略用尽后标记失败，显示错误码和原因，支持手动重试。

### 6.3 夸克 23018 处理

- 自动尝试 PC 端接口（`drive-pc.quark.cn` + 桌面端 UA）。
- 仍失败则明确显示"夸克限制当前文件大小（23018）"。
- 提供"登录态探测"按钮，让用户验证账号权限。
- **不自动转存**到个人网盘（不解决实质问题，且占用空间）。

### 6.4 取消机制

- 扫描可取消：终止分页请求，不继续展开。
- 签链可取消：清空队列，丢弃已签 URL。
- 下载可取消：各 Engine 停止并清理临时文件。
- 取消操作可按文件粒度，也可全部取消。

## 7. UI 设计

### 7.1 居中下载管理器

- 位置：页面中央，模态面板，带遮罩。
- 布局：三栏式（目录树 / 文件列表 / 详情与操作）或列表式。
- 功能：扫描进度、文件勾选、搜索、过滤、批量操作。

### 7.2 下载方式选择

- 顶部工具栏展示当前默认下载方式。
- 点击下拉可临时切换，或进入设置修改默认。
- 外部下载器显示配置名和连接状态。

### 7.3 进度面板

- 显示下载中的文件：进度条、速度、剩余时间、状态。
- 已完成：立即从列表移除（符合"完成即删除"原则）。
- 失败：红色标注错误信息，带"重试"按钮。

### 7.4 设置面板

- 下载方式默认值
- 增强下载高级设置（并发、分片、重试、限速）
- 外部下载器配置管理（添加、编辑、删除、测试连接、设默认）
- 关于 / 版本 / 开源声明

## 8. 存储与恢复

### 8.1 IndexedDB 存储

- **未完成任务表**：DownloadTask 全量持久化。
- **增强下载分片状态表**：每个文件的 chunk 位图。
- **设置表**：用户偏好配置。
- **外部下载器配置表**：命名配置详情。

### 8.2 恢复流程

扩展启动（Service Worker 唤醒）时：

1. 读取未完成任务。
2. 对增强下载任务，检查文件句柄和分片状态。
3. 直链已过期的，自动重新签链。
4. 用户确认后恢复下载（或自动恢复，可配置）。

### 8.3 隐私

- 完成的任务记录立即删除。
- 不保存完整的签名 URL（只存到任务结束）。
- 不向任何第三方发送数据。
- 所有数据存储在本地浏览器中。

## 9. 权限清单

| 权限 | 用途 | 范围 |
|------|------|------|
| `activeTab` | 注入 UI 到当前网盘页 | 仅用户触发时 |
| `storage` | 保存设置和任务状态 | 本地 |
| `downloads` | 浏览器原生下载 + 进度跟踪 | 所有下载 |
| `cookies` | 夸克域名 Cookie 读取（用于自动重新签链） | `*.quark.cn` |
| `scripting` | 注入页面桥接脚本 | 网盘域名 |
| host 权限 | 夸克 API 调用 | `*.quark.cn` |

新增网盘 Provider 时同步申请对应域名权限，不预先申请全权限。

## 10. 测试策略

### 10.1 四层测试金字塔

1. **静态检查**（`npm run check`）：构建、语法、manifest 校验。
2. **单元测试**（60+ 项）：各模块独立测试，使用 Fake Provider / Engine。
3. **集成测试**（~15 项）：Task Center + Fake Provider + Fake Engine 全流程。
4. **E2E 测试**（~5 项）：真实 Chrome + 真实夸克页面。

### 10.2 Mock 策略

- 所有 Provider 和 Engine 都有 Fake 实现。
- FakeProvider 可模拟：分页、空目录、23018、网络超时、直链过期等。
- FakeEngine 可模拟：可控速度、随机失败、暂停恢复。
- 单元和集成测试完全不依赖真实网盘或网络。

### 10.3 不回归保证

- 现有 59 项测试在架构重构后必须全部通过。
- Quark Provider 行为与现有代码完全一致。
- 每新增一个 Provider 或 Engine，同步添加测试。

## 11. 实施路线图

### Phase 0: 夸克分享页 MVP ✅ 已完成

- 夸克分享页目录递归扫描、签链、浏览器原生下载
- 居中下载管理器 UI
- 59 项自动化测试 + Chrome E2E

### Phase 1: 架构升级（当前）

- 定义 CloudItem / SignedUrl / DownloadTask 数据结构
- 定义 Provider 接口，重构 Quark 为 QuarkProvider
- 定义 DownloadEngine 接口，重构浏览器下载为 BrowserNativeEngine
- Task Center 核心调度器
- 所有现有测试保持通过
- **目标**：架构可扩展，行为不变，版本 0.2.0

### Phase 2: 增强下载器 + 多 Engine

- 增强多线程下载引擎（分片、断点续传、自适应并发）
- Aria2 / Motrix Engine（JSON-RPC + 多配置）
- IDM Engine
- cURL / 命令复制 Engine
- 下载方式默认配置 + 临时切换
- **目标**：对标 LinkSwift 全部下载出口，版本 0.3.0

### Phase 3: 夸克个人盘 + 网盘扩展

- 夸克个人盘 Provider
- 百度个人盘 Provider（分享页 Provider 已完成）
- 外部下载器配置管理 UI（连接测试、命名配置）
- BitComet / AB Download Manager Engine
- **目标**：2 家网盘 + 全部下载出口，版本 0.5.0

### Phase 4: 全网盘覆盖 + 上架

- 阿里云盘、迅雷网盘、123 云盘、移动/联通云盘
- Chrome 网上应用店上架
- Edge 附加组件上架
- 国际化
- **目标**：9 家网盘全覆盖，版本 1.0.0

## 12. 与 LinkSwift 的对比

### 12.1 做得更好

- 文件夹递归展开 + 保留目录结构（LinkSwift 不递归）
- 完整自动化测试覆盖（59+ 项 vs 0 项）
- MV3 扩展形态，比油猴更稳定、权限更可控
- 内置增强多线程下载器，带断点续传
- 模块化架构，新增 Provider 成本低
- Cookie 权限最小化（按网盘域名逐个申请）

### 12.2 功能对齐

- 9 家网盘支持路线图
- 全部 8 种下载输出方式
- 夸克 PC 端接口降级（23018 策略）
- 外部下载器多配置 + 连接测试
- 批量签链与下载
- 纯本地运行，无后端

### 12.3 后续补齐

- 夸克个人盘支持（当前仅分享页）
- 百度个人盘、阿里、迅雷等其余网盘
- 移动端浏览器适配
- 多语言界面

## 13. 非目标

- 绕过网盘服务端的账号付费限制（会员限速、大文件限制）
- 破解分享密码或验证码
- 自动转存、全盘备份、持续同步
- 保证直链永久有效（受服务端 Signature 过期限制）
- 绕过 IP 封禁或风控

## 14. 许可与分发

- 独立实现，不复制 LinkSwift 源码
- 开源协议待定（MIT 或 AGPL-3.0）
- 分发渠道：Chrome 网上应用店、Edge 附加组件
- 完全免费，无内购，无广告

---

*设计阶段结束。下一步：进入 Phase 1 实施，按最小改动原则逐步抽离接口，保持所有测试通过。*
