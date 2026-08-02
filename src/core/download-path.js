const RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

function sanitizeSegment(value) {
  const trimmed = String(value ?? "").trim();
  if (trimmed === "." || trimmed === "..") return "_";

  let segment = trimmed.replace(/[<>:"\\|?*\u0000-\u001f]/g, "_");
  segment = segment.replace(/[. ]+$/g, "");
  if (!segment) return "未命名";

  const dotIndex = segment.indexOf(".");
  const baseName = dotIndex === -1 ? segment : segment.slice(0, dotIndex);
  if (RESERVED_NAME.test(baseName)) {
    segment = `${baseName}_${dotIndex === -1 ? "" : segment.slice(dotIndex)}`;
  }
  return segment;
}

export function sanitizeDownloadPath(relativePath) {
  const segments = String(relativePath ?? "")
    .replace(/\\/g, "/")
    .split("/")
    .filter((segment) => segment.length > 0)
    .map(sanitizeSegment);
  return segments.length > 0 ? segments.join("/") : "未命名";
}
