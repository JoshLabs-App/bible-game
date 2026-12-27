export type JabbokFrame = {
    phase: 'rise' | 'cross' | 'family' | 'approach' | 'run' | 'embrace' | 'done';
    time: number;
    dawn: number;
    jacob: number;
    rise: number;
    walk: number;
    moving: boolean;
    bow: number;
    esau: number;
    esauMoving: boolean;
    embrace: number;
    zoom: number;
};
type Point = {
    x: number;
    y: number;
    height: number;
};
type Sprite = HTMLImageElement | null;
const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const smooth = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
function seeded(seed: number): number { let x = seed | 0; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; }
export function JabbokDawnRenderer(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx)
        throw new Error('2D canvas context unavailable');
    const load = (path: string): Promise<HTMLImageElement> => new Promise((resolve) => {
        const image = new Image();
        image.decoding = 'async';
        image.onload = () => resolve(image);
        image.onerror = () => resolve(image);
        image.src = path;
    });
    const loaded: Record<string, HTMLImageElement> = {};
    let last: JabbokFrame = { phase: 'rise', time: 0, dawn: 0, jacob: 0, rise: 0, walk: 0, moving: false, bow: 0, esau: 104, esauMoving: false, embrace: 0, zoom: 1 };
    let hugReadyTime: number | null = null;
    const ready = Promise.all([
        load('/sprites/patriarch_sheet.webp').then(i => { loaded.jacob = i; }),
        load('/sprites/esau.webp').then(i => { loaded.esau = i; }),
        load('/sprites/clansman.webp').then(i => { loaded.clansman = i; }),
        load('/sprites/matriarch.webp').then(i => { loaded.matriarch = i; }),
        load('/sprites/joseph_coat.webp').then(i => { loaded.joseph = i; }),
        load('/terrains/jabbok_dawn.webp').then(i => { loaded.backdrop = i; }),
        load('/sprites/jabbok_crouch.webp').then(i => { loaded.crouch = i; }),
    ]).then(() => {
        void load('/sprites/jabbok_embrace.webp').then(i => { loaded.hug = i; hugReadyTime = last.time; });
    });
    let jacobPoint: Point = { x: 0, y: 0, height: 0 };
    let cameraX = 0;
    let cameraStarted = false;
    let previousTime: number | null = null;
    const image = (key: string): Sprite => loaded[key] ?? null;
    const cssSize = () => {
        const r = canvas.getBoundingClientRect();
        return { w: Math.max(1, r.width || canvas.width || 1), h: Math.max(1, r.height || canvas.height || 1), dpr: Math.max(1, window.devicePixelRatio || 1) };
    };
    const render = (frame: JabbokFrame) => {
        last = frame;
        const { w, h, dpr } = cssSize();
        const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
        if (canvas.width !== bw || canvas.height !== bh) {
            canvas.width = bw;
            canvas.height = bh;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const top = 92, bottom = 174;
        const usableTop = Math.min(top, h * .16), usableBottom = Math.min(bottom, h * .28);
        const midY = (usableTop + h - usableBottom) * .5 + (h - usableTop - usableBottom) * .17;
        const baseScale = Math.min(w / 34, (h - usableTop - usableBottom) / 15);
        const scale = Math.max(7, baseScale);
        const actorHeight = Math.max(56, Math.min(92, Math.min(w * .14, h * .18))) * clamp(frame.zoom, .78, 1.28);
        const jacobX = frame.jacob;
        const encounterFocus = (frame.jacob + frame.esau) * .5;
        const approachProgress = smooth((frame.jacob - 42) / 34);
        const meetingStarted = frame.phase === 'run' || frame.phase === 'embrace' || frame.phase === 'done';
        // Follow Jacob continuously, allowing room for the family and then for Esau.
        const lookAhead = 4.5 - 7 * smooth((jacobX - 16) / 14) + 10 * smooth((jacobX - 40) / 36);
        const targetFocus = meetingStarted ? encounterFocus : jacobX + lookAhead;
        if (!cameraStarted || (previousTime !== null && frame.time < previousTime)) {
            cameraX = targetFocus;
            cameraStarted = true;
        }
        const dt = previousTime === null ? 1 / 60 : Math.max(1 / 120, Math.min(.1, frame.time - previousTime));
        previousTime = frame.time;
        cameraX += (targetFocus - cameraX) * (1 - Math.exp(-dt * 4.5));
        const wx = (x: number, lane = 0) => w * .5 + (x - cameraX + lane * .25) * scale;
        const wy = (x: number, lane = 0) => midY + lane * scale * .52 + Math.sin(x * .12) * scale * .035;
        // Dawn sky and distant Gilead foothills.
        const dawn = clamp(frame.dawn);
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, mix('#101a2a', '#536d7e', dawn));
        sky.addColorStop(.52, mix('#223446', '#dcaa72', dawn));
        sky.addColorStop(1, mix('#29313a', '#b9a17b', dawn));
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);
        const sunX = w * (.78 - dawn * .28), sunY = usableTop + (h - usableTop - usableBottom) * .22;
        const glow = ctx.createRadialGradient(sunX, sunY, 1, sunX, sunY, Math.max(w, h) * .55);
        glow.addColorStop(0, `rgba(255,220,151,${.15 + dawn * .24})`);
        glow.addColorStop(1, 'rgba(255,206,130,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);
        const backdrop = image('backdrop');
        if (backdrop?.naturalWidth) {
            drawCover(ctx, backdrop, w, h, (cameraX - 4.5) / 79);
            ctx.fillStyle = `rgba(14,23,34,${.62 * (1 - dawn)})`;
            ctx.fillRect(0, 0, w, h);
        }
        else
            drawRidge(ctx, w, h, midY, dawn);
        const groundPan = cameraX * scale;
        drawBank(ctx, -w * 2 - groundPan, w * 3 - groundPan, midY, scale, dawn, Boolean(backdrop?.naturalWidth));
        drawTrail(ctx, -w * 2 - groundPan, w * 3 - groundPan, midY, scale, dawn, Boolean(backdrop?.naturalWidth));
        // A faint winding creek follows the foot of the hills; the day's walk stays on dry ground.
        const creekBase = midY - Math.min(scale * .8, (midY - usableTop) * .065);
        const creekX = (t: number) => -w * .05 + w * 1.1 * t - groundPan * .18;
        const creekY = (t: number) => creekBase + scale * (.13 * Math.sin(t * 6.2) + .055 * Math.sin(t * 15.4 + .6));
        const creekHalf = Math.max(.8, scale * .045);
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) { const t = i / 48; const x = creekX(t); const y = creekY(t); if (i === 0) ctx.moveTo(x, y - creekHalf); else ctx.lineTo(x, y - creekHalf); }
        for (let i = 48; i >= 0; i--) { const t = i / 48; ctx.lineTo(creekX(t), creekY(t) + creekHalf); }
        ctx.closePath();
        const creek = ctx.createLinearGradient(0, creekBase - creekHalf, 0, creekBase + creekHalf);
        creek.addColorStop(0, 'rgba(67,94,93,.015)'); creek.addColorStop(.5, 'rgba(67,94,93,.12)'); creek.addColorStop(1, 'rgba(67,94,93,.015)');
        ctx.fillStyle = creek; ctx.fill();
        ctx.restore();
        // Esau approaches ahead of his followers, then leaves them behind to meet Jacob.
        const esauX = frame.esau;
        const hugging = smooth(frame.embrace);
        if (frame.phase !== 'rise' && frame.phase !== 'cross') {
            const near = meetingStarted ? 1 : approachProgress;
            const distantX = w * .76;
            const distantY = midY - actorHeight * .5;
            const esauScreenX = distantX + (wx(esauX, -.18) - distantX) * near;
            const esauScreenY = distantY + (wy(esauX, -.18) - distantY) * near;
            drawTribe(ctx, image('clansman'), w, actorHeight, frame.time, distantX, distantY);
            if (hugging <= .02) {
                drawPerson(ctx, image('esau'), esauScreenX, esauScreenY, actorSize(actorHeight, -.18, .76 + .24 * near), {
                    facingLeft: true, walk: frame.time * 3, moving: frame.esauMoving, time: frame.time,
                    palette: 'warm', lean: frame.phase === 'run' ? -.13 : 0,
                });
            }
        }
        drawFamily(ctx, image, wx, wy, actorHeight, frame);
        const bow = smooth(frame.bow);
        const rise = smooth(frame.rise);
        const jacobY = wy(jacobX, -.2) + (1 - rise) * scale * .19;
        if (hugging > .02) {
            const contactX = (frame.jacob + frame.esau) * .5;
            const pose = image('hug');
            const poseBase = pose?.complete && pose.naturalWidth ? smooth((hugging - .27) / .45) : 0;
            const poseAssetFade = hugReadyTime === null ? 1 : smooth((frame.time - hugReadyTime) / .24);
            const poseMix = poseBase * poseAssetFade;
            const poseHeight = actorSize(actorHeight, -.23, 1.08);
            const actorAlpha = pose?.complete && pose.naturalWidth ? 1 - poseMix : 1;
            const gap = (1 - poseMix) * scale * .95;
            const jx = wx(contactX, -.23) - gap * .5, ex = wx(contactX, -.23) + gap * .5;
            const heroSize = actorSize(actorHeight, -.23, 1);
            drawPerson(ctx, image('esau'), ex, wy(contactX, -.23), heroSize, { facingLeft: true, walk: frame.esauMoving ? frame.time : 0, moving: frame.esauMoving && poseMix < .9, time: frame.time, palette: 'warm', alpha: actorAlpha });
            drawPerson(ctx, image('jacob'), jx, wy(contactX, -.23) + (1 - rise) * scale * .1, heroSize, { facingLeft: false, walk: 0, moving: false, time: frame.time, palette: 'cool', alpha: 1 - poseMix, sheet: true });
            if (poseMix > .001 && pose?.naturalWidth) {
                const poseWidth = poseHeight * pose.naturalWidth / pose.naturalHeight;
                ctx.save();
                ctx.globalAlpha = poseMix;
                ctx.drawImage(pose, wx(contactX, -.23) - poseWidth * .5, wy(contactX, -.23) - poseHeight * .995, poseWidth, poseHeight);
                ctx.restore();
            }
            jacobPoint = { x: wx(contactX, -.23), y: wy(contactX, -.23), height: Math.max(heroSize, poseMix * poseHeight) };
        }
        else {
            const stopX = jacobX;
            const lean = bow * .88;
            const crouchImage = image('crouch');
            const crouchMix = crouchImage?.naturalWidth && frame.phase === 'rise' ? 1 - rise : 0;
            drawPerson(ctx, image('jacob'), wx(stopX, -.2), jacobY, actorSize(actorHeight, -.2, 1), { facingLeft: false, walk: frame.walk, moving: frame.moving && !frame.bow, time: frame.time, palette: 'cool', alpha: 1 - crouchMix, lean, sheet: true, limp: rise > .92 && frame.moving, crouch: 1 - rise });
            if (crouchMix > .001 && crouchImage?.naturalWidth) {
                const poseSize = actorSize(actorHeight, -.2, 1.12);
                ctx.save();
                ctx.globalAlpha = crouchMix;
                ctx.drawImage(crouchImage, wx(stopX, -.2) - poseSize * .5, jacobY - poseSize * .91 - rise * poseSize * .35, poseSize, poseSize);
                ctx.restore();
            }
            if (bow > .01) {
                ctx.save();
                ctx.globalAlpha = bow;
                ctx.strokeStyle = '#cbb890';
                ctx.lineWidth = scale * .025;
                ctx.beginPath();
                ctx.moveTo(wx(stopX, -.2), jacobY - scale * .35);
                ctx.lineTo(wx(stopX, -.2) - scale * .32, jacobY + scale * .1);
                ctx.stroke();
                ctx.restore();
            }
            jacobPoint = { x: wx(stopX, -.2), y: jacobY, height: actorSize(actorHeight, -.2, 1) };
        }
        // Keep the foreground in shadow behind the verse panel.
        drawForeground(ctx, w, h, usableBottom, dawn);
    };
    return { ready, render, jacobOnScreen(): Point { return jacobPoint; } };
}
function mix(a: string, b: string, t: number): string { const p = (s: string) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]; const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; }
function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number, pan = 0): void { const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight) * 1.05; const dw = img.naturalWidth * scale, dh = img.naturalHeight * scale; ctx.drawImage(img, (w - dw) * (.5 + clamp(pan) * .36), (h - dh) * .5 - h * .035, dw, dh); }
function drawRidge(ctx: CanvasRenderingContext2D, w: number, h: number, mid: number, dawn: number): void { for (let layer = 0; layer < 3; layer++) {
    ctx.beginPath();
    ctx.moveTo(0, mid + layer * 18);
    for (let x = 0; x <= w + 20; x += 20) {
        const y = mid - (layer + 1) * 17 + Math.sin(x * .013 + layer * 2) * 16 + Math.sin(x * .037 + layer) * 6;
        ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = mix(['#202a32', '#39434a', '#514d48'][layer], ['#69726d', '#899087', '#a09782'][layer], dawn * .78);
    ctx.fill();
} }
function drawBank(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, s: number, dawn: number, backdrop: boolean): void { ctx.save(); ctx.globalAlpha = backdrop ? .28 : 1; ctx.fillStyle = mix('#37372f', '#75694e', dawn * .75); ctx.beginPath(); ctx.moveTo(x0, y + 5 * s); ctx.lineTo(x1, y + 5 * s); ctx.lineTo(x1, y + 11 * s); ctx.lineTo(x0, y + 11 * s); ctx.closePath(); ctx.fill(); for (let i = 0; i < 62; i++) {
    const x = x0 + (x1 - x0) * seeded(i + 9);
    const yy = y + 5 * s + seeded(i + 239) * 6 * s;
    ctx.fillStyle = i % 2 ? 'rgba(25,31,31,.3)' : 'rgba(193,164,115,.28)';
    ctx.beginPath();
    ctx.ellipse(x, yy, 1.2 + s * .18, .8 + s * .1, seeded(i) * 2, 0, Math.PI * 2);
    ctx.fill();
} ctx.restore(); }
function drawTrail(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, s: number, dawn: number, backdrop: boolean): void { ctx.save(); ctx.globalAlpha = backdrop ? .24 : 1; ctx.fillStyle = mix('#615849', '#b29a70', dawn * .72); ctx.beginPath(); ctx.moveTo(x0, y + 1 * s); for (let x = x0; x <= x1; x += Math.max(8, s * 1.3))
    ctx.lineTo(x, y + (1.2 + Math.sin(x * .037) * .2) * s); ctx.lineTo(x1, y + 4 * s); for (let x = x1; x >= x0; x -= Math.max(8, s * 1.3))
    ctx.lineTo(x, y + (3.8 + Math.cos(x * .031) * .2) * s); ctx.closePath(); ctx.fill(); ctx.globalAlpha *= .7; ctx.strokeStyle = '#e5d4b2'; ctx.lineWidth = Math.max(1, s * .028); for (let i = 0; i < 27; i++) {
    const x = x0 + (x1 - x0) * seeded(i + 77), yy = y + (1.4 + seeded(i + 177) * 2.1) * s;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x + (seeded(i + 217) - .5) * s, yy + 1);
    ctx.stroke();
} ctx.globalAlpha *= .6; ctx.fillStyle = '#403a31'; for (let i = 0; i < 18; i++) {
    const x = x0 + (x1 - x0) * seeded(i + 301), yy = y + (1 + seeded(i + 401) * 3.3) * s;
    ctx.beginPath();
    ctx.ellipse(x, yy, s * (.05 + seeded(i + 501) * .07), s * (.025 + seeded(i + 601) * .04), seeded(i + 701), 0, Math.PI * 2);
    ctx.fill();
} ctx.restore(); }
function actorSize(height: number, lane: number, factor: number): number { return height * factor * clamp(1 - lane * .035, .9, 1.1); }
type Project = (x: number, lane?: number) => number;
const FAMILY = [
    // Front is toward Esau. Rachel and Joseph move to the back as the family lines up.
    { at: 24, lane: -2.4, start: 27, adults: 1, children: 1 },
    { at: 30, lane: 0, start: 30, adults: 1, children: 6 },
    { at: 36, lane: 2.4, start: 33, adults: 2, children: 4 },
];
function drawFamily(ctx: CanvasRenderingContext2D, image: (key: string) => Sprite, wx: Project, wy: Project, actorHeight: number, frame: JabbokFrame): void {
    const order = smooth((frame.jacob - 27) / 11);
    for (const group of FAMILY) {
        const at = group.start + (group.at - group.start) * order;
        const lane = group.lane * (.65 + order * .35);
        const x = wx(at, lane);
        const y = wy(at, lane);
        for (let i = 0; i < group.adults + group.children; i++) {
            const child = i >= group.adults;
            const joseph = group.children === 1 && child;
            const index = child ? i - group.adults : i;
            const row = child ? 1 + Math.floor(index / 3) : 0;
            const count = child ? Math.min(3, group.children - (row - 1) * 3) : group.adults;
            const offset = (index % 3 - (count - 1) / 2) * .27 + (joseph ? .25 : (row % 2) * .1);
            const size = actorSize(actorHeight, lane, child ? (.58 + seeded(i + 78) * .24) : .92);
            ctx.save();
            if (joseph)
                ctx.filter = 'saturate(.6)';
            drawPerson(ctx, image(child ? (joseph ? 'joseph' : 'clansman') : 'matriarch'), x + offset * actorHeight, y + row * .12 * actorHeight, size, {
                facingLeft: false, walk: 0, time: frame.time, palette: child ? 'neutral' : 'cool',
            });
            ctx.restore();
        }
    }
}
const TRIBE_FRONT = 7;
const TRIBE_MEMBERS = Array.from({ length: 400 - TRIBE_FRONT }, (_, i) => ({
    across: seeded(i + 31),
    depth: seeded(i + 880),
    size: .19 + seeded(i + 1800) * .22,
})).sort((a, b) => b.depth - a.depth);
function drawTribe(ctx: CanvasRenderingContext2D, sprite: Sprite, w: number, actorHeight: number, time: number, leaderX: number, leaderY: number): void {
    for (const person of TRIBE_MEMBERS) {
        const size = Math.max(3, actorHeight * person.size * (.66 - person.depth * .29));
        const x = leaderX + w * (.035 + .22 * person.across + .035 * person.depth);
        const y = leaderY - actorHeight * (.15 + person.depth * .65);
        if (x > w + size) continue;
        drawPerson(ctx, sprite, x, y, size, { facingLeft: true, walk: 0, time, palette: 'neutral', alpha: .58, shadow: false });
    }
    for (let i = TRIBE_FRONT - 1; i >= 0; i--) {
        const row = Math.floor(i / 4);
        const x = leaderX + actorHeight * (.47 + (i % 4) * .49 + row * .23);
        const y = leaderY - actorHeight * (.06 + row * .24);
        const size = actorHeight * (.65 - row * .13);
        if (x < w + size)
            drawPerson(ctx, sprite, x, y, size, { facingLeft: true, walk: 0, time, palette: 'neutral', alpha: .94 });
    }
}
function drawForeground(ctx: CanvasRenderingContext2D, w: number, h: number, bottom: number, dawn: number): void { const grad = ctx.createLinearGradient(0, h - bottom, 0, h); grad.addColorStop(0, 'rgba(26,29,29,0)'); grad.addColorStop(1, `rgba(43,43,36,${.16 + dawn * .25})`); ctx.fillStyle = grad; ctx.fillRect(0, h - bottom, w, bottom); }
function drawPerson(ctx: CanvasRenderingContext2D, img: Sprite, x: number, y: number, size: number, opts: {
    facingLeft: boolean;
    walk: number;
    moving?: boolean;
    time: number;
    palette: string;
    alpha?: number;
    sheet?: boolean;
    lean?: number;
    limp?: boolean;
    crouch?: number;
    shadow?: boolean;
}): void {
    if (!img || !img.complete || !img.naturalWidth) {
        silhouette(ctx, x, y, size, opts.palette);
        return;
    }
    const bob = opts.moving ? Math.sin(opts.walk * 2.8 + size) * size * .018 : Math.sin(opts.time * 1.1 + size) * size * .006;
    ctx.save();
    ctx.globalAlpha = opts.alpha ?? 1;
    ctx.translate(x, y + bob + (opts.crouch ?? 0) * size * .13);
    ctx.rotate(opts.lean ?? 0);
    ctx.scale(opts.facingLeft ? -1 : 1, 1 - (opts.crouch ?? 0) * .28);
    if (opts.shadow !== false) {
        ctx.shadowColor = 'rgba(12,14,14,.42)';
        ctx.shadowBlur = size * .09;
        ctx.shadowOffsetY = size * .035;
    }
    if (opts.sheet) {
        const cell = img.naturalWidth / 6, row = opts.moving ? 4 : 0, frame = opts.moving ? Math.floor(opts.walk * 11) % 6 : 0;
        ctx.drawImage(img, frame * cell, row * cell, cell, cell, -size * .5, -size * .96, size, size);
    }
    else
        ctx.drawImage(img, -size * .5, -size * .96, size, size);
    ctx.restore();
    if (opts.limp) {
        ctx.save();
        ctx.strokeStyle = 'rgba(57,43,33,.65)';
        ctx.lineWidth = Math.max(1, size * .025);
        ctx.beginPath();
        ctx.moveTo(x - size * .05, y - size * .23);
        ctx.lineTo(x + size * .02, y - size * .03);
        ctx.stroke();
        ctx.restore();
    }
}
function silhouette(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, palette: string): void { ctx.save(); ctx.fillStyle = palette === 'warm' ? '#73533e' : palette === 'cool' ? '#d1c4a3' : '#806e5c'; ctx.beginPath(); ctx.ellipse(x, y - size * .24, size * .17, size * .25, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(x, y - size * .63, size * .12, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
