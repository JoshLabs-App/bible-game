// NAV-1 B1 剧本 nav-panorama：主沙盘「全景视图」?ch=N&view=map（390×844）。
// 断言：没有沉浸舞台与章任务条、「回到第 N 章」小钮在且点了跳到该章页面、缩放档是「区域」、无横向溢出、无控制台报错；
// 另测：不带 view / view 写错时第 33 章仍进沉浸舞台（行为不变）。
// 环境变量 NAV_SHOTS=目录 时顺手存截图（给验收看）。
import { mkdirSync } from 'node:fs';

const HIDDEN_IDS = ['top-bar', 'guided-step-ribbon', 'live-vision-banner', 'mobile-thumb-bar', 'scripture-dock', 'bottom-hud',
  'ch33-top-bar', 'ch33-bottom-island', 'ch33-scripture-card', 'ch33-dialogue-stage', 'virtual-joystick', 'chrono-timeline-ribbon'];

async function open({ page, h, go, step }, ch, query, label) {
  const bad = [];
  page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
  step(`${label}：打开 ${query}`);
  await go(query);
  await h.waitFor(() => page.evaluate(() => !!document.querySelector('#game-canvas') && !!document.querySelector('#ge-zoom-dock')), `${label}：主沙盘没起来`, 15000);
  await page.waitForTimeout(1500);
  return bad;
}

const visible = (page, id) => page.evaluate((i) => { const e = document.getElementById(i); if (!e) return false; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0; }, id);

async function panorama(c, ch, expectHref) {
  const { page, h, step } = c;
  const bad = await open(c, ch, `/?ch=${ch}&view=map`, `第 ${ch} 章全景`);
  step('没有沉浸舞台与章任务条');
  for (const id of HIDDEN_IDS) if (await visible(page, id)) throw new Error(`全景里不该出现 #${id}`);
  if (await page.evaluate(() => document.body.innerText.includes('点按或上滑扶起雅各'))) throw new Error('全景里出现了第 33 章舞台文字');
  step('小钮在');
  if (!(await visible(page, 'nav-panorama-back'))) throw new Error('没有「回到第 N 章」小钮');
  const txt = await page.evaluate(() => document.getElementById('nav-panorama-back').textContent.trim());
  if (txt !== `回到第 ${ch} 章`) throw new Error(`小钮文字不对：${txt}`);
  const box = await page.evaluate(() => { const r = document.getElementById('nav-panorama-back').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
  if (box.l > 40 || box.t > 40) throw new Error(`小钮不在左上：${JSON.stringify(box)}`);
  step('缩放条保留且档位是「区域」');
  if (!(await visible(page, 'ge-zoom-dock'))) throw new Error('缩放条不见了');
  for (const z of ['0.0022', '0.024', '0.18', '1.04']) if (!(await page.locator(`.ge-preset-btn[data-z="${z}"]`).isVisible())) throw new Error(`缩放档 ${z} 看不到`);
  const sv = Number(await page.locator('#ge-zoom-slider').inputValue());
  if (sv < 630 || sv > 656) throw new Error(`缩放档不是「区域」（滑杆值 ${sv}，应约 643）`);
  step('无横向溢出');
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (ov > 0) throw new Error(`横向溢出 ${ov}px`);
  if (process.env.NAV_SHOTS) { mkdirSync(process.env.NAV_SHOTS, { recursive: true }); await page.screenshot({ path: `${process.env.NAV_SHOTS}/panorama-ch${ch}.png` }); }
  step('点小钮跳回该章');
  await page.locator('#nav-panorama-back').click();
  await page.waitForURL((u) => u.pathname + u.search === expectHref, { timeout: 8000, waitUntil: 'commit' }).catch(() => { throw new Error(`点小钮后没跳到 ${expectHref}，现在是 ${page.url()}`); });
  const real = bad.filter((m) => !/Failed to load resource/.test(m));
  if (real.length) throw new Error(`控制台报错：${real[0]}`);
}

export default [
  {
    id: 'nav-panorama-33',
    name: '全景 /?ch=33&view=map：无舞台、小钮在、点小钮去 /ch33、区域档、不溢出',
    async run(c) { await panorama(c, 33, '/ch33'); },
  },
  {
    id: 'nav-panorama-34',
    name: '全景 /?ch=34&view=map：无任务条、小钮在、点小钮去 /?ch=34、区域档、不溢出',
    async run(c) { await panorama(c, 34, '/?ch=34'); },
  },
  {
    id: 'nav-panorama-unchanged',
    name: '不带 view 或 view 写错时，?ch=33 仍进沉浸舞台、没有小钮、不进全景',
    async run(c) {
      const { page, h, step } = c;
      for (const q of ['/?ch=33', '/?ch=33&view=sat', '/?ch=33&view=']) {
        await open(c, 33, q, q);
        step(`${q}：仍在舞台`);
        const st = await page.evaluate(() => ({ showcase: document.getElementById('app').classList.contains('ch33-showcase'), pano: document.getElementById('app').classList.contains('nav-panorama'), back: !!document.getElementById('nav-panorama-back') }));
        if (!st.showcase || st.pano || st.back) throw new Error(`${q} 行为变了：${JSON.stringify(st)}`);
      }
    },
  },
];
