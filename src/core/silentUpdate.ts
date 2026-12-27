/**
 * 后台静默无感更新（src/app/silentUpdate.ts）
 * 启动、回前台及每 30 分钟用 HEAD 比对入口页 ETag / Last-Modified；有新版且页面空闲（切后台/失焦、无弹窗）时自动刷新。
 * 零横幅零按钮。2026-11-29 从已删除的治理底栏（版本号 / 定位探针 / 1:1 手机模型）中拆出单独保留。
 */
export function initSilentAutoUpdate(): void {
  if (window.location.protocol === 'file:' || import.meta.env.DEV) return;
  let baselineEtag: string | null = null;
  let updatePending = false;

  const applyWhenIdle = () => {
    if (!updatePending) return;
    const modalOpen = Boolean(document.querySelector('.modal-backdrop:not(.hidden)'));
    if ((document.hidden || !document.hasFocus()) && !modalOpen) {
      updatePending = false;
      window.location.reload();
    }
  };

  const checkSilently = async () => {
    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 10000);
      const res = await fetch(`${window.location.pathname}?_bg_ver=${Date.now()}`, {
        method: 'HEAD',
        cache: 'no-store',
        signal: ctrl.signal,
      });
      window.clearTimeout(timer);
      if (!res.ok) return;
      const sig = res.headers.get('etag') || res.headers.get('last-modified');
      if (!sig) return;
      if (baselineEtag === null) {
        baselineEtag = sig;
      } else if (sig !== baselineEtag) {
        updatePending = true;
        applyWhenIdle();
      }
    } catch {
      // 断网或瞬断彻底静默，零横幅零打扰
    }
  };

  void checkSilently();
  window.setInterval(() => void checkSilently(), 30 * 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) applyWhenIdle();
    else void checkSilently();
  });
  window.addEventListener('blur', applyWhenIdle);
}
