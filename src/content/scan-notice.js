const SESSION_ERROR_CODES = new Set([
  "BAIDU_SESSION_REQUIRED",
  "BAIDU_SESSION_EXPIRED",
  "QUARK_SESSION_EXPIRED"
]);

const PASSCODE_REQUIRED_CODES = new Set(["QUARK_PASSCODE_REQUIRED"]);

export function getScanNotice(error) {
  const isSessionError = SESSION_ERROR_CODES.has(String(error?.code || ""));
  const isPasscodeRequired = PASSCODE_REQUIRED_CODES.has(String(error?.code || ""));
  const notice = {
    title: "扫描文件列表失败",
    message: isSessionError
      ? "未检测到有效的网盘登录状态。请先在当前页面登录网盘账号，完成后刷新页面，再重新扫描。"
      : isPasscodeRequired
        ? "该分享设置了提取码，请输入提取码后重新扫描。"
        : String(error?.message || "读取分享文件列表时发生错误，请刷新页面后重试。"),
    retry: true
  };
  if (isPasscodeRequired) notice.passcodeRequired = true;
  return notice;
}

export function getFolderFailureNotice(failures) {
  const items = Array.isArray(failures) ? failures.filter(Boolean) : [];
  const details = items.slice(0, 3).map((failure) => {
    const path = String(failure.path || "未知目录");
    const message = String(failure.message || "读取失败");
    const apiCode = Number(failure.apiCode || 0);
    return `${path}：${message}${apiCode ? `（百度错误码 ${apiCode}）` : ""}`;
  });
  return {
    title: `${items.length} 个目录读取失败`,
    message: details.join("；")
  };
}
