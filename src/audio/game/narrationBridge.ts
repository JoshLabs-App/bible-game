/**
 * 朗读接口（只做接口，默认关闭，由下一阶段决定）。
 * 不生成、不新增任何真人或合成配音文件。两种接法：
 *  1) 游戏内朗读：narrationPlayer / ch33VoicePlayer 之类开始、结束时调 audio.narration.setActive(true/false)，
 *     音乐与环境声自动压低；若想让朗读的 <audio> 也受「朗读」通道音量管，用 attachElement。
 *  2) 读经页嵌入：读经页（AskBible 外壳）向游戏 iframe 发 `askbible:reading-audio {playing}`，
 *     audio.narration.bindReadingMessages(window) 收到后按读经页约定压到：音乐约 12%、环境声约 20%、音效约 16%。
 *     消息的确切形状以读经页项目为准（本任务只读了它的说明文档，没改），parse 同时认顶层与 data/detail 里的 playing。
 */

/** 解析读经页消息；不是这类消息返回 null。纯函数。 */
export function parseReadingAudioMessage(data: unknown): boolean | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (d.type !== 'askbible:reading-audio') return null;
  const inner = (d.data ?? d.detail ?? d.payload) as Record<string, unknown> | undefined;
  const playing = typeof d.playing === 'boolean' ? d.playing : inner && typeof inner.playing === 'boolean' ? inner.playing : null;
  return playing;
}

export interface MessageHost {
  addEventListener(type: 'message', fn: (e: { data: unknown; source?: unknown; origin?: string }) => void): void;
  removeEventListener(type: 'message', fn: (e: { data: unknown; source?: unknown; origin?: string }) => void): void;
  parent?: unknown;
  location?: { origin?: string };
}

/**
 * 监听读经页消息。只认来自父窗口或同源的消息。返回解除函数。
 */
export function bindReadingAudioMessages(host: MessageHost, onChange: (playing: boolean) => void): () => void {
  const fn = (e: { data: unknown; source?: unknown; origin?: string }) => {
    const fromParent = e.source !== undefined && e.source === host.parent;
    const sameOrigin = e.origin !== undefined && e.origin === host.location?.origin;
    if (!fromParent && !sameOrigin) return;
    const playing = parseReadingAudioMessage(e.data);
    if (playing !== null) onChange(playing);
  };
  host.addEventListener('message', fn);
  return () => host.removeEventListener('message', fn);
}

export interface NarrationControl {
  /** 朗读开始 / 结束：自动压低音乐与环境声。 */
  setActive(active: boolean): void;
  /** 朗读通道总开关（默认关）。 */
  setEnabled(on: boolean): void;
  /** 把一个 <audio> 接进朗读通道，受通道音量管；返回解除函数。需在手势解锁之后调用。 */
  attachElement(el: HTMLMediaElement): () => void;
  /** 开始监听读经页的 reading-audio 消息；返回解除函数。 */
  bindReadingMessages(host: MessageHost): () => void;
}
