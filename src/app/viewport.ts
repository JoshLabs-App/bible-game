/**
 * 视口尺寸与画布局部坐标换算工具
 * （2026-11-29 去掉桌面 1:1 手机模型后，#app 恒为全屏，坐标原样返回）
 */

export function getAppViewportSize(appEl: HTMLElement): { width: number; height: number } {
  return {
    width: appEl.clientWidth || window.innerWidth,
    height: appEl.clientHeight || window.innerHeight,
  };
}

export function isMobileViewport(appEl?: HTMLElement | null): boolean {
  const w = appEl?.clientWidth || window.innerWidth;
  return w <= 820;
}

/** 将浏览器窗口 clientX/clientY 转换为 #app / #game-canvas 内部逻辑像素坐标（全屏态 1:1 原样返回） */
export function toAppCoords(
  clientX: number,
  clientY: number,
  _appEl: HTMLElement
): { x: number; y: number } {
  return { x: clientX, y: clientY };
}
