export const API_BASE = "https://drive.quark.cn/1/clouddrive";
export const PC_API_BASE = "https://drive-pc.quark.cn/1/clouddrive";
const UC_PC_API_BASE = "https://pc-api.uc.cn/1/clouddrive";

// Desktop Quark client User-Agent — LinkSwift sends the same kind of UA on
// its PC-endpoint signing request; the web endpoint may ignore it, the PC
// endpoint uses it to recognize the desktop client.
export const PC_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) QuarkCloudDrive/3.31.0 Chrome/114.0.5735.289 Electron/25.9.8 Safari/537.36";

// UC Netdisk desktop client User-Agent. Quark and UC Netdisk share the same
// backend; the UC endpoint sometimes has a different rate-limit policy which
// can be faster for non-member accounts.
export const UC_PC_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) uc-cloud-drive/2.5.20 Chrome/100.0.4896.160 Electron/18.3.5.4-b478491100 Safari/537.36 Channel/pckk_other_ch";

function requireText(value, label) {
  const text = String(value ?? "").trim();
  if (!text) {
    throw new Error(`${label}不能为空`);
  }
  return text;
}

export function parseShareId(input) {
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

export function buildTokenRequest(pwdId, passcode = "") {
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

export function buildDetailRequest({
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

export function buildDownloadRequest({ pwdId, stoken, file }) {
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

export function buildPcDownloadRequest({ pwdId, stoken, file }) {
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

// UC Netdisk PC endpoint — same backend as Quark but a different brand.
// Useful as an alternative signing endpoint that may have looser rate limits.
export function buildUcPcDownloadRequest({ pwdId, stoken, file }) {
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

export function normalizeShareItem(raw, parentPath = "") {
  const fid = requireText(raw?.fid, "文件 ID");
  const name = requireText(raw?.file_name, "文件名");
  const shareFidToken = requireText(raw?.share_fid_token, "文件令牌");
  const isDirectory = raw?.file_type === 0 || raw?.dir === true || raw?.is_dir === true;
  const pathPrefix = String(parentPath ?? "")
    .split("/")
    .filter(Boolean)
    .join("/");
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

export function normalizeDownloadUrl(value) {
  const text = requireText(value, "下载地址");
  const url = new URL(text.startsWith("//") ? `https:${text}` : text);
  const isQuarkHost = url.hostname === "quark.cn" || url.hostname.endsWith(".quark.cn");
  if (url.protocol !== "https:" || !isQuarkHost) {
    throw new Error(`下载地址不属于夸克（${url.hostname}）`);
  }
  return url.toString();
}

export function validateResolvedFile(expected, raw) {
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
