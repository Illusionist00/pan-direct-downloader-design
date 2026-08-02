export class QuarkApiError extends Error {
  constructor(message, { apiCode = 0, status = 0, cause } = {}) {
    super(message, { cause });
    this.name = "QuarkApiError";
    this.apiCode = Number(apiCode || 0);
    this.status = Number(status || 0);
  }
}

export function toUserError(error) {
  if (Number(error?.apiCode) === 23018) {
    return {
      code: "QUARK_FILE_SIZE_LIMIT",
      message: "夸克限制当前文件大小，未创建下载任务",
      retryable: false
    };
  }
  if (error?.name === "AbortError") {
    return { code: "CANCELLED", message: "操作已取消", retryable: false };
  }
  if (error?.status === 401 || error?.status === 403) {
    return {
      code: "QUARK_SESSION_EXPIRED",
      message: "登录状态或分享令牌已失效，请刷新页面后重试",
      retryable: true
    };
  }
  return {
    code: "QUARK_REQUEST_FAILED",
    message: String(error?.message || "夸克请求失败"),
    retryable: true
  };
}
