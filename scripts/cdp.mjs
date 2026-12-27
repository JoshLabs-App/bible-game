/**
 * 极简 CDP 驱动：用 Node 22 内置 WebSocket 控制 headless Chrome。
 * 用途：交互式验证复杂 WebGL 应用（无法用 --screenshot 单独完成的点击/导航）。
 */
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { writeFileSync } from 'node:fs';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export async function launch(port = 9444, width = 1400, height = 900) {
  const proc = spawn(CHROME, [
    // SwiftShader 软件 WebGL：headless 下无 GPU，必须启用否则 WebGL 场景不渲染
    '--headless=new', '--no-sandbox',
    '--use-gl=angle', '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--enable-webgl', '--ignore-gpu-blocklist',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=/tmp/cdp-profile-${port}`,
    `--window-size=${width},${height}`,
    '--hide-scrollbars',
    'about:blank',
  ], { stdio: 'ignore', detached: false });

  let ws = null;
  for (let i = 0; i < 40; i++) {
    await sleep(300);
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const tabs = await res.json();
      const page = tabs.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) { ws = page.webSocketDebuggerUrl; break; }
    } catch { /* 等待启动 */ }
  }
  if (!ws) { proc.kill(); throw new Error('CDP 连接失败'); }
  return { proc, wsUrl: ws, port };
}

export class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.handlers = new Map(); }
  /** 订阅 CDP 事件（如 Runtime.consoleAPICalled / Runtime.exceptionThrown）。 */
  on(method, fn) {
    if (!this.handlers.has(method)) this.handlers.set(method, []);
    this.handlers.get(method).push(fn);
    return this;
  }
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    const cdp = new Cdp(ws);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      const p = cdp.pending.get(msg.id);
      if (p) { cdp.pending.delete(msg.id); p(msg); }
      // 事件广播（无 id 的消息）
      const hs = cdp.handlers.get(msg.method);
      if (hs) for (const fn of hs) fn(msg.params);
    };
    return cdp;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve) => {
      this.pending.set(id, resolve);
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate(expr) {
    const r = await this.send('Runtime.evaluate', {
      expression: expr, awaitPromise: true, returnByValue: true,
    });
    return r.result?.result?.value;
  }
  async goto(url, wait = 4000) {
    await this.send('Page.navigate', { url });
    await sleep(wait);
  }
  async shot(path, clip) {
    const params = { format: 'png', captureBeyondViewport: false };
    if (clip) params.clip = { ...clip, scale: 1 };
    const r = await this.send('Page.captureScreenshot', params);
    if (r.result?.data) writeFileSync(path, Buffer.from(r.result.data, 'base64'));
    return path;
  }
  async click(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await sleep(600);
  }
  async text() {
    return this.evaluate('document.body.innerText.slice(0, 4000)');
  }
}

export { sleep };
