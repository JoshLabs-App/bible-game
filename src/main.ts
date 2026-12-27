/// <reference types="vite/client" />
import './styles.css';
import { preloadAllTerrainPlates } from './assets/terrainPlates';
import { gridToWorld } from './engine/isometric';
import { ICONS } from './ui/icons';
import { chapterHref, parseViewParam } from './data/chapterNav';
import { mountPanoramaBack } from './ui/chapterNav/panoramaBack';
import { initCameraAndVoice } from './app/cameraAndVoice';
import { initCanvasControls } from './app/canvasControls';
import { initCh33StageDom } from './app/ch33StageDom';
import { initChaptersAndControls } from './app/chaptersAndControls';
import { initCinemaAndSinai } from './app/cinemaAndSinai';
import { initSilentAutoUpdate } from './app/silentUpdate';
import { initMobileAndStele } from './app/mobileAndStele';
import {
  MAX_CONTINUOUS_ZOOM,
  MIN_CONTINUOUS_ZOOM,
  ONLY_CH33_MODE,
  actions,
  appEl,
  cam,
  ctx,
  isMobileViewport,
  markCh33ManualCameraOverride,
  mctx,
  miniCanvas,
  refreshSoundIcons,
  renderer,
  rt,
  selBox,
  steleStore,
  world,
} from './app/runtimeContext';
import { initScriptureAndGuided } from './app/scriptureAndGuided';
import { initSuccothAndCh33Ui } from './app/succothAndCh33Ui';
import { initUnifiedHud } from './app/unifiedHud';

preloadAllTerrainPlates();

// 注入顶栏与弹窗 SVG 图标
document.getElementById('icon-scroll-top')!.innerHTML = ICONS.scroll;
document.getElementById('icon-globe-btn')!.innerHTML = ICONS.globe;
document.getElementById('icon-mobile-scroll')!.innerHTML = ICONS.scroll;
document.getElementById('icon-film-btn')!.innerHTML = ICONS.film;
document.getElementById('icon-stele-hub')!.innerHTML = ICONS.stele;
document.getElementById('icon-stele-trophy')!.innerHTML = ICONS.trophy;
document.getElementById('btn-rev-card-close')!.innerHTML = ICONS.close;
document.getElementById('btn-close-veo-epiphany')!.innerHTML = ICONS.close;
document.getElementById('icon-intro-sound')!.innerHTML = ICONS.soundOn;
document.getElementById('icon-rev-replay')!.innerHTML = ICONS.play;
refreshSoundIcons();

// 按职责初始化各子模块
initCh33StageDom();
initCinemaAndSinai();
initCameraAndVoice();
initScriptureAndGuided();
initUnifiedHud();
initSuccothAndCh33Ui();
initMobileAndStele();
initChaptersAndControls();
initCanvasControls();
initSilentAutoUpdate();

// 启动默认定位：支持通过 URL 参数 ?ch=33 直达指定章节；?ch=33&play=succoth 直接进入疏割护牧试玩
let startCh = world.currentChapter;
let startV = world.currentVerse;
// ?ch=N&view=map：只看该章地点的地图全景（不进沉浸舞台，不出章任务条）。view 只认 map，且必须带合法的 ch。
let panoramaCh = 0;
try {
  const initParams = new URLSearchParams(window.location.search);
  const urlCh = Number(initParams.get('ch'));
  if (Number.isInteger(urlCh) && urlCh >= 1 && urlCh <= 50) {
    startV = urlCh === world.currentChapter ? world.currentVerse : 1;
    startCh = urlCh;
    if (!ONLY_CH33_MODE && parseViewParam(window.location.search) === 'map') panoramaCh = urlCh;
  }
  if (ONLY_CH33_MODE) {
    startCh = 33;
    startV = world.currentChapter === 33 ? world.currentVerse : 1;
  }
  rt.startSuccothPlaytest = initParams.get('play') === 'succoth' && startCh === 33;
} catch {
  // ignore
}
if (panoramaCh) appEl.classList.add('nav-panorama');
actions.switchChapter(startCh, startV, false);
if (panoramaCh) {
  // 沿用主沙盘给该章的定位（镜头中心），只把缩放落到「区域」档；锁住第 33 章舞台的自动镜头
  markCh33ManualCameraOverride();
  renderer.panoramaView = true;
  cam.zoom = 0.18;
  rt.smoothZoomGoal = null;
  rt.zoomCursorAnchor = null;
  rt.camTarget = null;
  mountPanoramaBack(appEl, panoramaCh, chapterHref(panoramaCh));
}
actions.refreshAudioPlayerButtons(rt.narration!.getStatus(), rt.narration!.getSourceMode());

// 首次访问自动揭幕 20 秒 Google Veo 3.1 史诗片头（支持一键跳过、空格跳过或顶部「史诗片头」随时重看；带 ?ch= 参数直达章节时自动免片头）
try {
  const params = new URLSearchParams(window.location.search);
  const skipParam = ONLY_CH33_MODE || params.get('skipIntro') === '1' || params.has('ch');
  const seenIntro = localStorage.getItem('genesis_intro_seen_v3') === '1';
  if (!skipParam && !seenIntro) {
    actions.openIntroCinema(false);
  }
} catch {
  // ignore
}

// ================= Google-Maps 同款右侧无极缩放控制条与太空地球悬浮切换栏 =================
const zoomDockEl = document.createElement('div');
zoomDockEl.id = 'ge-zoom-dock';
zoomDockEl.innerHTML = `
  <button type="button" class="ge-preset-btn" data-z="0.0022" title="丝滑拉远到太空 3D 可旋转圆地球 [G]">🌍 地球</button>
  <button type="button" class="ge-preset-btn" data-z="0.024" title="俯瞰 2000 公里新月沃地与中东全境">🗺️ 近东</button>
  <button type="button" class="ge-preset-btn" data-z="0.18" title="俯瞰约 140 公里区域山川与古商道公里界石">🏔️ 区域</button>
  <button type="button" class="ge-preset-btn" data-z="1.04" data-hero="1" title="俯冲回到当前先祖/摩西身旁近景">👣 近景</button>
  <div class="ge-slider-wrap">
    <button type="button" class="ge-step-btn" id="btn-ge-zoom-in" title="放大视角">+</button>
    <input type="range" id="ge-zoom-slider" min="0" max="1000" value="880" orient="vertical" aria-label="地图无极缩放滑杆" />
    <button type="button" class="ge-step-btn" id="btn-ge-zoom-out" title="缩小视角">−</button>
  </div>
`;
appEl.appendChild(zoomDockEl);

const globeHudEl = document.createElement('div');
globeHudEl.id = 'ge-globe-hud';
globeHudEl.className = 'hidden';
globeHudEl.innerHTML = `
  <span class="ge-globe-tip">🌍 拖拽地球可 360° 旋转看背面美洲 · 滚轮随时丝滑俯冲回地面</span>
  <button type="button" class="ge-globe-chip" id="btn-ge-toggle-plate">🧩 切换：叙事地形示意</button>
  <button type="button" class="ge-globe-chip" id="btn-ge-spin-americas">🔄 转看背面美洲</button>
  <button type="button" class="ge-globe-chip primary" id="btn-ge-dive-ground">🎯 俯冲回圣经近东</button>
`;
appEl.appendChild(globeHudEl);

const zoomSliderEl = document.getElementById('ge-zoom-slider') as HTMLInputElement;
const logMinZ = Math.log(MIN_CONTINUOUS_ZOOM);
const logMaxZ = Math.log(MAX_CONTINUOUS_ZOOM);

function zoomToSliderVal(z: number): number {
  const t = (Math.log(Math.max(MIN_CONTINUOUS_ZOOM, Math.min(MAX_CONTINUOUS_ZOOM, z))) - logMinZ) / (logMaxZ - logMinZ);
  return Math.round(t * 1000);
}

function sliderValToZoom(val: number): number {
  const t = Math.max(0, Math.min(1, val / 1000));
  return Math.exp(logMinZ + t * (logMaxZ - logMinZ));
}

zoomDockEl.querySelectorAll('.ge-preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    markCh33ManualCameraOverride();
    const z = Number((btn as HTMLElement).dataset.z);
    const hero = (btn as HTMLElement).dataset.hero === '1';
    actions.flyToZoomPreset(z, hero);
  });
});

document.getElementById('btn-ge-zoom-in')!.addEventListener('click', () => {
  markCh33ManualCameraOverride();
  const cur = rt.smoothZoomGoal ?? cam.zoom;
  actions.flyToZoomPreset(cur * 1.65, false);
});
document.getElementById('btn-ge-zoom-out')!.addEventListener('click', () => {
  markCh33ManualCameraOverride();
  const cur = rt.smoothZoomGoal ?? cam.zoom;
  actions.flyToZoomPreset(cur / 1.65, false);
});

zoomSliderEl.addEventListener('input', () => {
  markCh33ManualCameraOverride();
  rt.smoothZoomGoal = sliderValToZoom(Number(zoomSliderEl.value));
  rt.zoomCursorAnchor = null;
  rt.camTarget = null;
});

document.getElementById('btn-ge-toggle-plate')!.addEventListener('click', () => {
  const cur = renderer.globe.getEffectiveTectonicMode(world.currentChapter);
  renderer.globe.tectonicOverride = cur === 'single_gathering' ? 'peleg_divided' : 'single_gathering';
});
document.getElementById('btn-ge-spin-americas')!.addEventListener('click', () => {
  const nearAmericas = renderer.globe.userRotLon < -35 && renderer.globe.userRotLon > -145;
  renderer.globe.userRotLon = nearAmericas ? 39 : -88;
  renderer.globe.userRotLat = nearAmericas ? 26 : 12;
});
document.getElementById('btn-ge-dive-ground')!.addEventListener('click', () => {
  actions.flyToZoomPreset(1.02, true);
});

let lastTs = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;

  // 虚拟摇杆实时驱动摩西 / 先祖在 2.5D 沙盘与西奈盘山石阶上自由走位
  if (Math.hypot(rt.joystickVec.x, rt.joystickVec.y) > 0.04 && !renderer.globe.isGlobeInteractiveMode(cam.zoom)) {
    const heroPos = world.driveHeroByScreenVector(rt.joystickVec.x, rt.joystickVec.y, dt);
    if (heroPos) {
      const iso = gridToWorld(heroPos.gx, heroPos.gy);
      const elevPx = world.getUnitElevationPx(heroPos.gx, heroPos.gy);
      const targetY = (isMobileViewport() ? iso.wy + 8 / cam.zoom : iso.wy + 34 / cam.zoom) - elevPx * 0.45;
      cam.x += (iso.wx - cam.x) * Math.min(1, dt * 4.2);
      cam.y += (targetY - cam.y) * Math.min(1, dt * 4.2);
      rt.camTarget = null;
    }
  }

  // 当先祖车队正在沿真实公里古道长途跋涉时，镜头轻柔平滑伴随车队推进！
  if (!rt.camTarget && !rt.isDraggingMap && rt.touchMode === 'none' && world.activeCaravanRoute && cam.zoom >= 0.04) {
    const hero = world.units.find(
      (u) => u.faction === 'player' && (u.kind === 'patriarch' || u.kind === 'moses')
    );
    if (hero && hero.path.length > 0) {
      const hw = gridToWorld(hero.x, hero.y);
      const leftBias = isMobileViewport() ? 0 : -140 / cam.zoom;
      cam.x += (hw.wx + leftBias - cam.x) * Math.min(1, dt * 3.2);
      cam.y += (hw.wy - cam.y) * Math.min(1, dt * 3.2);
    }
  }

  const panSpeed = (460 / cam.zoom) * dt;
  const panUp = rt.keysDown.has('w') || rt.keysDown.has('arrowup');
  const panDown = rt.keysDown.has('s') || rt.keysDown.has('arrowdown');
  const panLeft = rt.keysDown.has('a') || rt.keysDown.has('arrowleft');
  const panRight = rt.keysDown.has('d') || rt.keysDown.has('arrowright');
  if (panUp || panDown || panLeft || panRight) {
    markCh33ManualCameraOverride();
  }
  if (panUp) {
    if (renderer.globe.isGlobeInteractiveMode(cam.zoom)) renderer.globe.rotateByPixels(0, 180 * dt, 600);
    else cam.y -= panSpeed;
    rt.camTarget = null;
  }
  if (panDown) {
    if (renderer.globe.isGlobeInteractiveMode(cam.zoom)) renderer.globe.rotateByPixels(0, -180 * dt, 600);
    else cam.y += panSpeed;
    rt.camTarget = null;
  }
  if (panLeft) {
    if (renderer.globe.isGlobeInteractiveMode(cam.zoom)) renderer.globe.rotateByPixels(180 * dt, 0, 600);
    else cam.x -= panSpeed;
    rt.camTarget = null;
  }
  if (panRight) {
    if (renderer.globe.isGlobeInteractiveMode(cam.zoom)) renderer.globe.rotateByPixels(-180 * dt, 0, 600);
    else cam.x += panSpeed;
    rt.camTarget = null;
  }

  // Google-Maps 对数空间丝滑阻尼缩放 + 鼠标锚点锁定（从 0.0020 太空圆地球到 2.20 草叶近景恒速顺滑！）
  if (rt.smoothZoomGoal !== null) {
    const prevZ = cam.zoom;
    const anchorBefore =
      rt.zoomCursorAnchor && prevZ > 0.014
        ? {
            wx: (rt.zoomCursorAnchor.sx - cam.viewportW * 0.5) / prevZ + cam.x,
            wy: (rt.zoomCursorAnchor.sy - cam.viewportH * 0.5) / prevZ + cam.y,
          }
        : null;

    const curLog = Math.log(prevZ);
    const goalLog = Math.log(rt.smoothZoomGoal);
    const diffLog = goalLog - curLog;
    if (Math.abs(diffLog) < 0.003) {
      cam.zoom = rt.smoothZoomGoal;
      rt.smoothZoomGoal = null;
      rt.zoomCursorAnchor = null;
    } else {
      cam.zoom = Math.exp(curLog + diffLog * Math.min(1, dt * 10.5));
    }

    if (anchorBefore && rt.zoomCursorAnchor && cam.zoom > 0.014) {
      cam.x = anchorBefore.wx - (rt.zoomCursorAnchor.sx - cam.viewportW * 0.5) / cam.zoom;
      cam.y = anchorBefore.wy - (rt.zoomCursorAnchor.sy - cam.viewportH * 0.5) / cam.zoom;
    }
  }

  if (rt.camTarget) {
    cam.x += (rt.camTarget.x - cam.x) * Math.min(1, dt * 3.4);
    cam.y += (rt.camTarget.y - cam.y) * Math.min(1, dt * 3.4);
    const zDone = rt.smoothZoomGoal === null;
    if (Math.hypot(rt.camTarget.x - cam.x, rt.camTarget.y - cam.y) < 2.0 && zDone) {
      rt.camTarget = null;
    }
  }

  // 同步更新右侧滑杆与太空地球悬浮控制条显隐
  if (document.activeElement !== zoomSliderEl) {
    zoomSliderEl.value = String(zoomToSliderVal(cam.zoom));
  }
  const inGlobeMode = renderer.globe.isGlobeInteractiveMode(cam.zoom);
  globeHudEl.classList.toggle('hidden', !inGlobeMode);
  appEl.classList.toggle('in-globe-orbit', inGlobeMode);
  if (inGlobeMode) {
    const tec = renderer.globe.getEffectiveTectonicMode(world.currentChapter);
    const plateBtn = document.getElementById('btn-ge-toggle-plate')!;
    plateBtn.textContent =
      tec === 'single_gathering' ? '🌊 切换：七大洲与白令陆桥' : '🧩 切换：叙事地形示意';
  }
  const ribbonGlobeBtn = document.getElementById('btn-ribbon-globe');
  if (ribbonGlobeBtn) {
    ribbonGlobeBtn.textContent = inGlobeMode ? '🎯 俯冲回地面近景' : '🌍 丝滑拉远看圆地球';
  }

  world.update(dt);
  if (
    !rt.camTarget &&
    !rt.isDraggingMap &&
    rt.touchMode === 'none' &&
    !rt.zoomCursorAnchor &&
    cam.zoom >= 0.04 &&
    !panUp &&
    !panDown &&
    !panLeft &&
    !panRight &&
    !(world.currentChapter === 33 && rt.ch33ManualCameraOverride)
  ) {
    const escortFocus = world.getMovingSuccothEscortFocus();
    const ch33Follow = escortFocus ? null : world.getCh33ActiveFollowTarget();
    const liveFocus = escortFocus ?? ch33Follow;
    if (liveFocus) {
      const target = actions.getGridCameraTarget(liveFocus.x, liveFocus.y, cam.zoom, isMobileViewport());
      const follow = 1 - Math.exp(-4.0 * dt);
      cam.x += (target.x - cam.x) * follow;
      cam.y += (target.y - cam.y) * follow;
    }
  }
  actions.refreshSuccothEscortLiveStatus();
  const audioPlaying =
    rt.isSinaiVoicePlaying ||
    rt.narration!.getStatus() === 'playing' ||
    rt.narration!.getStatus() === 'loading';
  const sceneStele = actions.getCurrentSceneStele();
  const isSceneSteleSolved = sceneStele ? steleStore.isSolved(sceneStele.id) : false;
  renderer.renderMain(ctx, world, cam, selBox, audioPlaying, sceneStele, isSceneSteleSolved);
  renderer.renderMinimap(mctx, miniCanvas.width, miniCanvas.height, world, cam, sceneStele, isSceneSteleSolved);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
