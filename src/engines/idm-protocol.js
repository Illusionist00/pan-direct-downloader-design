function idmError(code, message) {
  const error = new Error(message);
  error.code = code;
  error.retryable = false;
  return error;
}

function requirePositiveInteger(value, label) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number <= 0) {
    throw idmError("IDM_REQUEST_INVALID", `${label}无效`);
  }
  return number;
}

function requireNonNegativeInteger(value, label) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 0) {
    throw idmError("IDM_REQUEST_INVALID", `${label}无效`);
  }
  return number;
}

function requireText(value, label) {
  const text = String(value ?? "");
  if (!text || /[\0\r\n]/.test(text)) {
    throw idmError("IDM_REQUEST_INVALID", `${label}无效`);
  }
  return text;
}

function byteLength(value) {
  return new TextEncoder().encode(String(value)).byteLength;
}

function formatField(key, value) {
  const text = String(value ?? "");
  return `${key}=${byteLength(text)}:${text}`;
}

function getExtension(filename) {
  return filename.match(/\.([A-Za-z0-9]+)$/)?.[1]?.toUpperCase() || "";
}

function formatHeaders(headers) {
  if (!headers || typeof headers !== "object" || Array.isArray(headers)) {
    throw idmError("IDM_REQUEST_INVALID", "请求头无效");
  }
  const lines = Object.entries(headers).map(([key, value]) => {
    const name = String(key || "").trim();
    const text = String(value ?? "");
    if (!name || /[\0\r\n:]/.test(name) || /[\0\r\n]/.test(text)) {
      throw idmError("IDM_REQUEST_INVALID", "请求头无效");
    }
    return `${name}: ${text}`;
  });
  return `${lines.join("\n")}\n`;
}

export function normalizeIdmClientId(value) {
  const clientId = String(value ?? "").trim();
  if (!/^\d+$/.test(clientId) || BigInt(clientId) <= 0n) {
    throw idmError("IDM_CLIENT_ID_INVALID", "IDM 客户标识必须是正整数");
  }
  return clientId;
}

export function buildIdmMessage({
  sequence,
  timestamp,
  link,
  filename,
  filesize,
  sourceOrigin,
  headers = {}
} = {}) {
  const seq = requirePositiveInteger(sequence, "IDM 请求序号");
  const time = requireNonNegativeInteger(timestamp, "IDM 请求时间");
  const size = requireNonNegativeInteger(filesize, "文件大小");
  const downloadUrl = requireText(link, "下载地址");
  const outputName = requireText(filename, "文件名");
  const origin = requireText(sourceOrigin, "来源页面");
  const headerText = formatHeaders(headers);
  const fields = [
    formatField(4, getExtension(outputName)),
    formatField(6, downloadUrl),
    formatField(7, origin),
    formatField(11, headerText),
    formatField(100, outputName),
    formatField(122, 4)
  ];

  return `MSG#${seq}#13#1#10241:${seq + 1000}:0:${time}:0:1:2:${size}:0,${fields.join(",")};`;
}

export function isIdmAcknowledgement(responseText, sequence) {
  const seq = requirePositiveInteger(sequence, "IDM 请求序号");
  const escaped = String(seq).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|\\D)${escaped}:3;$`).test(String(responseText ?? ""));
}
