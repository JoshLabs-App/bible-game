/**
 * 游戏声音系统的核心逻辑检查（Node，不需要浏览器）：用假的 AudioContext 验证
 * 音量封顶、静音不发声不建节点、同时发声数封顶、状态存取、后台挂起、压低、日志。
 * 由 scripts/audit-audio.mjs 调用（并入 npm run audit）。
 */
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '..');

function makeParam() {
  const p = { value: 0, calls: [] };
  for (const m of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime', 'cancelScheduledValues']) {
    p[m] = (...a) => { p.calls.push([m, ...a]); if (m === 'setValueAtTime' || m === 'setTargetAtTime') p.last = a[0]; return p; };
  }
  return p;
}

function makeCtx() {
  const ctx = {
    nodeCount: 0, state: 'suspended', currentTime: 0, sampleRate: 44100, resumed: 0, suspended: 0, closed: 0,
    sources: [], gainNodes: [], onstatechange: null,
    resume() { ctx.resumed++; ctx.state = 'running'; ctx.onstatechange?.(); return Promise.resolve(); },
    suspend() { ctx.suspended++; ctx.state = 'suspended'; return Promise.resolve(); },
    close() { ctx.closed++; return Promise.resolve(); },
  };
  ctx.destination = { connect() {}, disconnect() {} };
  const node = (kind) => {
    ctx.nodeCount++;
    const params = {};
    const n = new Proxy({ kind, stopped: 0, started: 0 }, {
      get(t, k) {
        if (k in t) return t[k];
        if (k === 'connect' || k === 'disconnect') return () => {};
        if (k === 'start') return () => { t.started++; };
        if (k === 'stop') return () => { t.stopped++; };
        if (typeof k === 'symbol') return undefined;
        return (params[k] ??= makeParam());
      },
    });
    if (kind === 'osc' || kind === 'buf') ctx.sources.push(n);
    return n;
  };
  ctx.createGain = () => { const n = node('gain'); ctx.gainNodes.push(n); return n; };
  ctx.createOscillator = () => node('osc');
  ctx.createBufferSource = () => node('buf');
  ctx.createBiquadFilter = () => node('bq');
  ctx.createDynamicsCompressor = () => node('comp');
  ctx.createWaveShaper = () => node('shaper');
  ctx.createMediaElementSource = () => node('mes');
  ctx.createBuffer = (ch, len) => { ctx.nodeCount++; return { getChannelData: () => new Float32Array(len) }; };
  return ctx;
}

function makeHost(search = '') {
  const listeners = {};
  const docListeners = {};
  const timers = [];
  let tid = 0;
  const host = {
    location: { search },
    document: {
      hidden: false,
      addEventListener: (t, f) => (docListeners[t] ??= []).push(f),
      removeEventListener: (t, f) => { docListeners[t] = (docListeners[t] ?? []).filter((x) => x !== f); },
    },
    navigator: { audioSession: { type: 'auto' } },
    addEventListener: (t, f) => (listeners[t] ??= []).push(f),
    removeEventListener: (t, f) => { listeners[t] = (listeners[t] ?? []).filter((x) => x !== f); },
    setTimeout: (fn, ms) => { timers.push({ id: ++tid, fn, ms }); return tid; },
    clearTimeout: (id) => { const i = timers.findIndex((x) => x.id === id); if (i >= 0) timers.splice(i, 1); },
    fire: (t) => (listeners[t] ?? []).slice().forEach((f) => f({})),
    fireDoc: (t) => (docListeners[t] ?? []).slice().forEach((f) => f({})),
    runTimers: () => { const due = timers.splice(0); due.forEach((x) => x.fn()); },
    timers,
  };
  return host;
}

function makeStorage(init) {
  const m = new Map(init ? Object.entries(init) : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
}

export async function runAudioCoreChecks() {
  const { outputFiles } = await build({
    entryPoints: [join(root, 'src/audio/game/index.ts')],
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent',
  });
  const A = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
  const fails = [];
  const ok = (cond, msg) => { if (!cond) fails.push(msg); };
  const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}：得到 ${JSON.stringify(a)}，应为 ${JSON.stringify(b)}`);

  // 1. 状态存取与音量封顶
  const d = A.defaultState();
  eq(A.AUDIO_STORAGE_KEY, 'bibgame_audio_v1', '存储键');
  ok(d.enabled && d.volumes.music < d.volumes.sfx, '默认音乐应比音效轻');
  ok(d.narrationOn === false, '朗读默认应关闭');
  const bad = A.sanitizeState({ v: 1, enabled: 'yes', master: 9, volumes: { sfx: -3, music: NaN, ambience: 'x' }, narrationOn: 1 });
  ok(bad.master === 1 && bad.volumes.sfx === 0 && bad.volumes.music === d.volumes.music && bad.volumes.ambience === d.volumes.ambience, '坏数据应被洗成合法范围');
  ok(bad.enabled === true && bad.narrationOn === false, '非布尔字段回落默认值');
  eq(A.sanitizeState('garbage'), d, '垃圾输入回落默认');
  eq(A.sanitizeState({ v: 2, master: 0.1 }), d, '未知版本回落默认');
  const st = makeStorage();
  A.saveState(st, { ...d, master: 0.4 });
  ok(st.map.has('bibgame_audio_v1'), '存进 bibgame_audio_v1');
  eq(A.loadState(st).master, 0.4, '存取往返');
  eq(A.loadState(makeStorage({ bibgame_audio_v1: '{oops' })), d, '损坏 JSON 回落默认');
  A.saveState({ setItem() { throw new Error('quota'); } }, d); // 不应抛
  for (const duck of ['none', 'narration', 'reading']) {
    for (const ch of A.CHANNELS) {
      const g = A.channelGain({ ...d, master: 1, volumes: { sfx: 1, ambience: 1, music: 1, narration: 1 }, narrationOn: true }, ch, duck);
      ok(g >= 0 && g <= 1, `通道增益越界 ${ch}/${duck}=${g}`);
    }
  }
  eq(A.channelGain({ ...d, enabled: false }, 'sfx', 'none'), 0, '总开关关 → 增益 0');
  eq(A.channelGain(d, 'narration', 'none'), 0, '朗读关 → 增益 0');
  ok(A.duckFactors('narration').music < 0.5 && A.duckFactors('narration').ambience < 0.5, '朗读时音乐与环境声应压低');
  eq([A.duckFactors('reading').music, A.duckFactors('reading').ambience, A.duckFactors('reading').sfx], [0.12, 0.2, 0.16], '读经页约定的压低比例');

  // 2. 同时发声数封顶、限速
  const pool = new A.VoicePool(8);
  let maxSeen = 0;
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 2000; i++) {
    const now = i * 0.05;
    pool.acquire(now, 'x', Math.floor(rnd() * 10), rnd() * 5);
    maxSeen = Math.max(maxSeen, pool.active(now));
  }
  ok(maxSeen <= 8, `同时发声数超过上限：${maxSeen}`);
  const p2 = new A.VoicePool(2);
  p2.acquire(0, 'hi', 9, 10); p2.acquire(0, 'hi2', 9, 10);
  eq(p2.acquire(0, 'lo', 1, 1).ok, false, '名额满且全是高优先级时拒绝低优先级新声音');
  const steal = p2.acquire(0, 'top', 10, 1);
  ok(steal.ok && steal.stolen, '高优先级可挤掉旧声音');
  const gate = new A.RateGate();
  ok(gate.allow('a', 0, 0.5) && !gate.allow('a', 0.2, 0.5) && gate.allow('a', 0.6, 0.5), '同名限速');

  // 3. 脚步：距离驱动
  const acc = new A.StrideAccumulator(2);
  eq(acc.advance(0, 1), [], '没走动不响');
  eq(acc.advance(-5, 1), [], '负距离不响');
  const s5 = acc.advance(10, 1);
  eq(s5.length, 4, '一次大位移最多 4 步');
  eq(s5.map((s) => s.foot), [0, 1, 0, 1], '左右脚交替');
  const slow = new A.StrideAccumulator(1).advance(1, 0.1)[0].strength;
  const fast = new A.StrideAccumulator(1).advance(1, 1)[0].strength;
  ok(slow < fast && fast <= 1 && slow > 0, '音量随速度');

  // 4. 读经页消息
  eq(A.parseReadingAudioMessage({ type: 'askbible:reading-audio', playing: true }), true, '读经消息 playing');
  eq(A.parseReadingAudioMessage({ type: 'askbible:reading-audio', data: { playing: false } }), false, '读经消息 data.playing');
  eq(A.parseReadingAudioMessage({ type: 'other', playing: true }), null, '无关消息忽略');
  eq(A.parseReadingAudioMessage(null), null, 'null 忽略');

  // 5. GameAudio（假上下文）
  const mk = (stateObj, search = '?qa=1', extra = {}) => {
    const ctxs = [];
    const host = makeHost(search);
    const storage = makeStorage(stateObj ? { bibgame_audio_v1: JSON.stringify(stateObj) } : undefined);
    const audio = new A.GameAudio({ host, storage, ctxFactory: () => { const c = makeCtx(); ctxs.push(c); return c; }, now: () => 1000, seed: 1, ...extra });
    audio.attach();
    return { audio, host, ctxs, storage };
  };

  // 5a 静音：不创建任何节点、不发声、不记日志
  {
    const { audio, host, ctxs } = mk({ ...d, enabled: false });
    host.fire('touchend'); host.fire('click');
    ok(ctxs.length === 0, '静音时手势不应创建 AudioContext');
    ok(audio.cue('give_land') === false, '静音 cue 应返回 false');
    audio.ambience.set('river', 0.5); audio.music.startPad('quiet'); audio.hold('drag_tension');
    ok(ctxs.length === 0, '静音时 ambience/music/hold 不应创建 AudioContext');
    eq(audio.getAudioLog(), [], '静音时不记发声日志');
  }

  // 5b 首次手势才创建
  {
    const { audio, host, ctxs } = mk(null);
    ok(ctxs.length === 0, '构造/attach 时不应创建 AudioContext');
    ok(audio.cue('bell') === false, '未解锁 cue 不发声');
    eq(audio.getAudioLog().map((e) => [e.name, e.audible, e.skipped]), [['bell', false, 'locked']], '未解锁的 cue 记为 locked');
    audio.ambience.set('river', 0.5, 1); audio.music.startPad('dusk', 1); // 解锁之前先登记
    ok(ctxs.length === 0, '解锁前登记环境声/音乐不应创建上下文');
    host.fire('touchstart'); host.fire('pointerdown'); host.fire('scroll');
    ok(ctxs.length === 0, 'touchstart/pointerdown 不算用户手势，不创建');
    host.fire('touchend');
    await Promise.resolve(); await Promise.resolve();
    ok(ctxs.length === 1, 'touchend 后应创建恰好 1 个 AudioContext');
    ok(ctxs[0].resumed >= 1 && ctxs[0].state === 'running', '手势里应 resume');
    eq(audio.debug().ambience, ['river'], '解锁前登记的环境声应在解锁后自动渐入');
    const padStarts = ctxs[0].sources.filter((s) => s.kind === 'osc' && s.started).length;
    ok(padStarts > 0 && padStarts <= 12, `解锁前登记的音乐应只启动一次垫底（振荡器 ${padStarts}）`);
    ok(host.navigator.audioSession.type === 'ambient', 'iOS 默认遵守静音拨片（ambient）');
    host.fire('click'); host.fire('touchend');
    ok(ctxs.length === 1, '再次手势不重复创建');
    ok(audio.cue('bell', { swings: 2 }) === true, '解锁后 cue 应发声');
    const before = ctxs[0].nodeCount;
    ok(before > 0, '发声应建节点');

    // 同时发声数封顶：water_pour 6 秒一个，间隔 0.31 秒
    const c = ctxs[0];
    let worst = 0;
    for (let i = 0; i < 20; i++) {
      c.currentTime += 0.31;
      audio.cue('water_pour', { dur: 6 });
      worst = Math.max(worst, audio.debug().voices);
    }
    ok(worst <= 8, `同时发声数应 ≤ 8，实测 ${worst}`);
    // 限速：同一时刻连点同名
    const nBefore = audio.getAudioLog().length;
    c.currentTime += 5;
    audio.cue('give_land'); audio.cue('give_land');
    const last2 = audio.getAudioLog().slice(nBefore);
    eq(last2.map((e) => e.audible), [true, false], '同名限速：第二下被挡');

    // 静音后：不发声、不建节点、不记日志
    audio.setEnabled(false);
    const nodes = c.nodeCount; const logN = audio.getAudioLog().length;
    ok(audio.cue('give_land') === false && audio.hold('drag_tension') === null, '静音后不发声');
    audio.ambience.set('birds', 1); audio.music.startPad();
    ok(c.nodeCount === nodes, '静音后不应新增任何节点');
    ok(audio.getAudioLog().length === logN, '静音后不记日志');
    ok(c.suspended >= 1, '静音后应挂起上下文');
    audio.setEnabled(true);
    ok(audio.getState().enabled === true, '重新开启后状态为开');
  }

  // 5c 音量与存取、压低
  {
    const { audio, host, ctxs, storage } = mk(null);
    host.fire('click'); await Promise.resolve(); await Promise.resolve();
    audio.setMasterVolume(5); eq(audio.getState().master, 1, '总音量封顶 1');
    audio.setMasterVolume(-1); eq(audio.getState().master, 0, '总音量下限 0');
    audio.setMasterVolume(NaN); eq(audio.getState().master, 0, 'NaN 音量按 0');
    audio.setMasterVolume(0.5); audio.setChannelVolume('music', 0.4); audio.narration.setEnabled(true);
    const saved = JSON.parse(storage.map.get('bibgame_audio_v1'));
    ok(saved.master === 0.5 && saved.volumes.music === 0.4 && saved.narrationOn === true, '音量写入 localStorage');
    const again = new A.GameAudio({ host: makeHost(''), storage, ctxFactory: () => makeCtx() });
    eq(again.getState().volumes.music, 0.4, '重新加载读回音量');
    // 朗读压低
    audio.narration.setActive(true);
    eq(audio.debug().duck, 'narration', '朗读开始进入压低');
    const [, , musicG] = ctxs[0].gainNodes; // 建图顺序：sfx、ambience、music、narration
    const st1 = audio.getState();
    ok(Math.abs(musicG.gain.last - st1.master * st1.volumes.music * 0.3) < 1e-9, `朗读时音乐通道增益应为 总音量×音乐音量×0.3，实得 ${musicG.gain.last}`);
    audio.narration.setActive(false);
    eq(audio.debug().duck, 'none', '朗读结束恢复');
    ok(Math.abs(musicG.gain.last - audio.getState().master * audio.getState().volumes.music) < 1e-9, '朗读结束音乐通道增益恢复');
    audio.narration.bindReadingMessages({ addEventListener: (t, f) => { host.__msg = f; }, removeEventListener() {}, parent: 'P', location: { origin: 'o' } });
    host.__msg({ data: { type: 'askbible:reading-audio', playing: true }, source: 'P' });
    eq(audio.debug().duck, 'reading', '读经页消息进入压低');
    host.__msg({ data: { type: 'askbible:reading-audio', playing: false }, source: 'P' });
    eq(audio.debug().duck, 'none', '读经页停读恢复');
    host.__msg({ data: { type: 'askbible:reading-audio', playing: true }, source: 'evil', origin: 'x' });
    eq(audio.debug().duck, 'none', '陌生来源的消息被忽略');
  }

  // 5d 后台挂起 / 回来恢复；持续型放开后无振荡器；空闲挂起
  {
    const { audio, host, ctxs } = mk(null);
    host.fire('click'); await Promise.resolve(); await Promise.resolve();
    const c = ctxs[0];
    audio.ambience.set('wilderness_wind', 0.5, 1);
    const srcBefore = c.sources.length;
    const h = audio.hold('drag_tension', { strength: 0.2 });
    ok(h && h.active, 'hold 应返回句柄');
    h.update({ strength: 0.9 });
    const oscs = c.sources.slice(srcBefore);
    ok(oscs.length >= 3 && oscs.every((o) => o.started >= 1 && o.stopped === 0), 'hold 期间振荡器与噪声源在跑');
    h.release(0.1);
    ok(!h.active, '放开后句柄失效');
    ok(oscs.every((o) => o.stopped >= 1), '放开后张力的振荡器与噪声源全部停掉');
    host.document.hidden = true; host.fireDoc('visibilitychange');
    ok(c.suspended >= 1, '切后台应挂起');
    eq(audio.cue('bell'), false, '后台不发声');
    const r0 = c.resumed;
    host.document.hidden = false; host.fireDoc('visibilitychange');
    ok(c.resumed > r0, '回前台应恢复');
    await Promise.resolve(); await Promise.resolve();
    // 空闲挂起：没有环境声时
    audio.ambience.stopAll(0.1);
    host.runTimers(); // 触发 kill 与 idle 定时器
    host.runTimers();
    ok(c.suspended >= 2, '空闲后应挂起上下文（省电）');
  }

  // 5e QA 日志
  {
    const { audio, host } = mk(null, '?qa=1');
    ok(typeof host.__game?.getAudioLog === 'function', '?qa=1 时应挂 window.__game.getAudioLog');
    host.fire('click'); await Promise.resolve(); await Promise.resolve();
    audio.cue('step', { ground: 'stone', strength: 0.4 });
    const e = host.__game.getAudioLog().at(-1);
    ok(e.name === 'step' && e.params.ground === 'stone' && e.audible === true && typeof e.t === 'number', '日志含提示音名、参数、时间');
    const off = mk(null, '');
    ok(off.host.__game === undefined, '没有 qa=1 不挂钩子');
    off.host.fire('click'); await Promise.resolve(); await Promise.resolve();
    off.audio.cue('step');
    eq(off.audio.getAudioLog(), [], '没有 qa=1 不记日志');
  }

  // 5f 每个提示音都能在假上下文里建出来、且名额封顶下不抛错
  {
    const { audio, host, ctxs } = mk(null);
    host.fire('click'); await Promise.resolve(); await Promise.resolve();
    for (const name of A.CUE_NAMES) {
      ctxs[0].currentTime += 3;
      try { audio.cue(name, { strength: 1, variation: 1 }); } catch (e) { fails.push(`提示音 ${name} 合成抛错：${e.message}`); }
    }
    for (const g of ['dirt', 'grass', 'stone', 'sand']) { ctxs[0].currentTime += 1; audio.cue('step', { ground: g, foot: 1 }); }
    for (const n of A.AMBIENCE_NAMES) { try { audio.ambience.set(n, 1, 0.5); } catch (e) { fails.push(`环境声 ${n} 抛错：${e.message}`); } }
    try { audio.music.startPad('dusk'); } catch (e) { fails.push(`音乐垫底抛错：${e.message}`); }
  }

  return fails;
}

