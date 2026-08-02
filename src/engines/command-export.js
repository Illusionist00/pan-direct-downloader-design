import { sanitizeDownloadPath } from "../core/download-path.js";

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

export function formatDirectLinks(entries = []) {
  return entries.map((entry) => normalizeEntry(entry).downloadUrl).join("\n");
}

export function formatCurlCommands(entries = [], { platform = "windows" } = {}) {
  if (!['windows', 'posix'].includes(platform)) {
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

export function formatAria2cCommands(entries = []) {
  return entries.map((entry) => {
    const normalized = normalizeEntry(entry);
    const slashIndex = normalized.savePath.lastIndexOf("/");
    const directory = slashIndex === -1 ? "" : normalized.savePath.slice(0, slashIndex);
    const filename = slashIndex === -1
      ? normalized.savePath
      : normalized.savePath.slice(slashIndex + 1);
    return [
      "aria2c",
      quotePowerShell(normalized.downloadUrl),
      ...(directory ? ["--dir", quotePowerShell(directory)] : []),
      "--out",
      quotePowerShell(filename),
      ...headerArguments(normalized.headers, "--header", quotePowerShell)
    ].join(" ");
  }).join("\n");
}
