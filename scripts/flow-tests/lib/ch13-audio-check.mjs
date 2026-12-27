// 第 13 章声音断言共用件（ch13-full / ch13-chaos / ch13-audio 用）。不放进 flows/。
// 发声日志来自 ?qa=1 的统一钩子 window.__game.getAudioLog()；音频节点计数来自页面加载前注入的探针（window.__aprobe）。
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const SHEET = readFileSync(join(ROOT, 'docs/audio/CUE_SHEET.md'), 'utf8');
/** 登记表里反引号括起来的名字（提示音、环境声）。 */
export const REGISTERED = new Set([...SHEET.matchAll(/`([a-z][a-z_]*)`/g)].map((m) => m[1]));
/** 任意一秒里最多允许的「真发出声」的提示音数（不含环境声与音乐）。步子 0.07 秒一限、总名额 8，正常通关一秒不超过 10 个。 */
export const MAX_CUES_PER_SEC = 14;

/** 加载页面之前调：数 AudioContext 创建次数与声源启动次数。 */
export async function installAudioProbe(ctx) {
  await ctx.addInitScript(() => {
    if (window.__aprobe) return;
    const P = (window.__aprobe = { ctx: 0, starts: 0 });
    for (const k of ['AudioContext', 'webkitAudioContext']) {
      const C = window[k];
      if (!C) continue;
      window[k] = class extends C { constructor(...a) { super(...a); P.ctx++; } };
    }
    const S = window.AudioScheduledSourceNode && AudioScheduledSourceNode.prototype;
    if (S) { const st = S.start; S.start = function (...a) { P.starts++; return st.apply(this, a); }; }
  });
}

export const probe = (page) => page.evaluate(() => ({ ...window.__aprobe, ...(window.__ch13?.audioDebug ?? {}), muted: window.__ch13?.audioState ? !window.__ch13.audioState.enabled : null }));
export const audioLog = (page) => page.evaluate(() => (window.__game && window.__game.getAudioLog ? window.__game.getAudioLog() : null));

/** 日志体检：名字都在登记表里、同名提示音 100ms 内不连发、每秒发声数封顶。返回违规说明（空 = 通过）。 */
export function checkLog(log, { maxPerSec = MAX_CUES_PER_SEC } = {}) {
  const bad = [];
  if (!log) return ['没有发声日志（?qa=1 的 window.__game.getAudioLog 缺失）'];
  const audible = [];
  for (const e of log) {
    const base = e.name.replace(/^(ambience|music|narration):/, '');
    const head = base.split(':')[0];
    if (!REGISTERED.has(head) && !['pad', 'set', 'stop'].includes(head)) bad.push(`日志里有登记表之外的名字：${e.name}`);
    if (e.audible && !/^(ambience|music|narration):/.test(e.name)) audible.push(e);
  }
  const lastAt = new Map();
  for (const e of audible) {
    const p = lastAt.get(e.name);
    if (p !== undefined && e.t - p < 100) bad.push(`${e.name} 在 ${(e.t - p).toFixed(0)}ms 内连发（序号 ${e.n}）`);
    lastAt.set(e.name, e.t);
  }
  let j = 0;
  for (let i = 0; i < audible.length; i++) {
    while (audible[i].t - audible[j].t > 1000) j++;
    if (i - j + 1 > maxPerSec) { bad.push(`发声风暴：1 秒内发了 ${i - j + 1} 个提示音（上限 ${maxPerSec}），起于序号 ${audible[j].n}`); break; }
  }
  return [...new Set(bad)].slice(0, 6);
}

export async function assertLog(page, label) {
  const bad = checkLog(await audioLog(page));
  if (bad.length) throw new Error(`${label}：发声日志不合格：${bad.join('；')}`);
}

/**
 * 张力声：强度随阻力单调上升。声音层的规则：阻力升高立刻跟着升；阻力回落时最多每秒松 EASE（慢慢松，不抖）。
 * 断言：① 任何时刻强度都不低于「该阻力应有的强度」f(阻力)；② 每一次回落都不快于每秒 EASE（没有突降）；
 * ③ 起点轻、终点重（至少升 0.3）；④ 更新够多（连续变化，不是一两档）。
 */
export const EASE = 0.3;
export function checkTension(trace) {
  // 只看最后一次拖动（最后一次松手回落之后，到交出为止）；之前的快划各是独立的一次拖动
  const lastRel = trace.map((e) => e.kind).lastIndexOf('release');
  const t = trace.slice(lastRel + 1).filter((e) => e.kind === 'tension');
  if (t.length < 6) return `张力声更新太少（${t.length} 次，应 ≥ 6）`;
  const f = (d) => 0.15 + 0.85 * Math.pow(Math.min(1, Math.max(0, d)), 1.6);
  for (let i = 0; i < t.length; i++) {
    if (t[i].strength < f(t[i].strain) - 0.011) return `第 ${i} 次：阻力 ${t[i].strain.toFixed(2)} 该有强度 ≥ ${f(t[i].strain).toFixed(2)}，实际只有 ${t[i].strength.toFixed(2)}（阻力升高声音没跟上）`;
    if (i) {
      const dt = Math.max(0.04, (t[i].t - t[i - 1].t) / 1);
      const drop = t[i - 1].strength - t[i].strength;
      if (drop > EASE * Math.min(dt, 0.25) + 0.012) return `第 ${i} 次：张力声突降 ${drop.toFixed(2)}（间隔 ${dt.toFixed(2)} 秒，每秒最多松 ${EASE}）`;
    }
  }
  const peak = Math.max(...t.map((e) => e.strength));
  if (peak < t[0].strength + 0.3) return `张力声从 ${t[0].strength.toFixed(2)} 只升到 ${peak.toFixed(2)}，应至少升 0.3`;
  return '';
}
