/**
 * 幕 3「让出」的手感（纯数学，不碰 DOM 和画布；屏幕像素）：
 * 「先挑」标记不是手指的影子，而是一件重东西——越靠近罗得越沉，最大速度封顶，走到罗得身上才算交出。
 *  - 静态落后：手指在 d 处时，标记的落点 = d − lag(d)；lag 在手指走到全程一半时就拉满（LAG_MAX × 全程），
 *    手指停在半途不动，标记也落后 ≥ 0.38 × 全程（手机竖屏约 50 像素）；
 *  - 速度封顶：标记速度 ≤ 全程 / GIVE_BASE_SEC × (1 − 0.55 × 进度)，越近越慢；全程匀给的最快用时 ≈ 1.5 秒；
 *  - 保险：不论标记怎么走，按下到交出至少 GIVE_MIN_SEC（1.2 秒）；
 *  - 按住不动也会交出：手指停住 CREEP_IDLE 秒以后，落后量在 CREEP_SEC 秒里慢慢收到 0（标记每帧继续朝手指靠拢，
 *    仍受速度封顶），手指停在罗得身上就一路走到罗得身上交出；手指一动，落后量立刻回到静态值。
 */
export const LAG_MAX = 0.38;
export const GIVE_BASE_SEC = 1.25;
export const GIVE_MIN_SEC = 1.25;
/** 手指停住多久（秒）以后标记才开始「继续靠过去」，以及落后量收到 0 要多久（秒）。 */
export const CREEP_IDLE = 0.35;
export const CREEP_SEC = 1.6;
/** 手指（去掉按下偏移）离罗得胸口多近算「停在罗得身上」（屏幕像素，随放大系数）：提示据此改成「按住别松手」。 */
export const FINGER_ON_LOT = 46;
/** 标记离罗得胸口多近算「走到罗得身上」（屏幕像素，随放大系数）。 */
export const DELIVER_R = 22;
/** 提前松手后标记回家的用时（秒）：缓缓退回，不弹提示。 */
export const BACK_SEC = 1.1;

const smoothstep = (x: number): number => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

export interface Vec { x: number; y: number }

/** 手指（已去掉按下时的偏移）在 f 处，标记「想去」的位置。H = 家，L = 罗得胸口。 */
export function giveTarget(H: Vec, L: Vec, f: Vec, still = 0): { x: number; y: number; d: number; lag: number } {
  const Ld = Math.max(60, Math.hypot(L.x - H.x, L.y - H.y));
  const vx = f.x - H.x, vy = f.y - H.y;
  const d = Math.hypot(vx, vy);
  const creep = smoothstep((still - CREEP_IDLE) / CREEP_SEC);
  const lag = LAG_MAX * Ld * smoothstep(d / (0.5 * Ld)) * (1 - creep);
  const md = Math.min(Ld * 1.04, Math.max(0, d - lag));
  if (d < 0.001) return { x: H.x, y: H.y, d, lag };
  return { x: H.x + (vx / d) * md, y: H.y + (vy / d) * md, d, lag };
}

/** 标记沿 H→L 走了多少（0..1.2）；决定「越近越沉」的速度封顶。 */
export function giveProgress(H: Vec, L: Vec, M: Vec): number {
  const lx = L.x - H.x, ly = L.y - H.y;
  const ll = Math.max(1, lx * lx + ly * ly);
  return Math.max(0, Math.min(1.2, ((M.x - H.x) * lx + (M.y - H.y) * ly) / ll));
}

/** 标记的最大速度（像素/秒）。 */
export function giveSpeedCap(H: Vec, L: Vec, progress: number): number {
  const Ld = Math.max(60, Math.hypot(L.x - H.x, L.y - H.y));
  return (Ld / GIVE_BASE_SEC) * (1 - 0.55 * Math.min(1, progress));
}

/** 朝目标走一步：速度 = min(弹簧速度, 封顶)，不冲过目标。 */
export function stepToward(M: Vec, T: Vec, cap: number, dt: number): Vec {
  const dx = T.x - M.x, dy = T.y - M.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.01) return { x: T.x, y: T.y };
  const sp = Math.min(cap, d * 14);
  const step = Math.min(d, sp * dt);
  return { x: M.x + (dx / d) * step, y: M.y + (dy / d) * step };
}
