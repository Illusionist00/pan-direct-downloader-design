export function createBaiduDirectorySync({
  target = window,
  readKey,
  onChange = () => {},
  createObserver = (callback) => new MutationObserver(callback),
  schedule = (callback) => setTimeout(callback, 120)
} = {}) {
  let currentKey = "";
  let stopped = false;
  let scheduled = false;
  let reading = false;
  let observer = null;

  async function checkForChange() {
    if (stopped || reading) return;
    reading = true;
    try {
      const nextKey = String(await readKey?.() || "");
      if (!nextKey || nextKey === currentKey) return;
      currentKey = nextKey;
      onChange(nextKey);
    } finally {
      reading = false;
    }
  }

  function queueCheck() {
    if (stopped || scheduled) return;
    scheduled = true;
    schedule(() => {
      scheduled = false;
      void checkForChange();
    });
  }

  return {
    async start() {
      if (observer || stopped) return;
      currentKey = String(await readKey?.() || "");
      observer = createObserver(queueCheck);
      observer?.observe?.(target.documentElement || target, { childList: true, subtree: true });
    },
    stop() {
      stopped = true;
      observer?.disconnect?.();
      observer = null;
    }
  };
}
