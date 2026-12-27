import { plateUvToGrid } from '../assets/terrainPlates';
import { STELE_BY_ID } from '../data/steleQuests';
import { gridToWorld, screenToGrid, worldToScreen } from '../engine/isometric';
import { MacroWorld } from '../game/macroWorld';
import {
  MAX_CONTINUOUS_ZOOM,
  MIN_CONTINUOUS_ZOOM,
  actions,
  appEl,
  cam,
  canvas,
  ctx,
  isMobileViewport,
  markCh33ManualCameraOverride,
  miniCanvas,
  renderer,
  resetCh33ManualCameraOverride,
  rt,
  selBox,
  sound,
  world,
} from './runtimeContext';
import { getAppViewportSize, toAppCoords } from './viewport';

export function initCanvasControls(): void {
  actions.handleResize = handleResize;
// ================= 2.5D《帝国时代》画布交互（支持桌面鼠键 + 手机点触/双指缩放/左下虚拟摇杆） =================
let dragMoved = false;
let dragLastX = 0;
let dragLastY = 0;
let lastTouchEndTs = 0;

function handleCanvasPrimaryTap(clientX: number, clientY: number): void {
  // -1. 太空 3D 圆地球交互态：点击全球文明坐标针显示文明同期对照卡，点击金色近东圈直接丝滑俯冲回地面！
  if (renderer.globe.isGlobeInteractiveMode(cam.zoom)) {
    const hitGlobe = renderer.globe.hitTestGlobePin(clientX, clientY);
    if (hitGlobe === 'enter_near_east') {
      actions.flyToZoomPreset(0.96, true);
      return;
    }
    if (hitGlobe) {
      renderer.globe.selectedCivId = hitGlobe.id;
      const eraId = world.getPlan().eraId;
      const snap = hitGlobe.byEra[eraId];
      actions.showBanner(
        `${hitGlobe.name} · ${snap.periodTitle}（${snap.approxDate}）`,
        `${snap.headline} — ${snap.biblicalConnection}`,
        6500
      );
      return;
    }
    return;
  }

  // 0. 优先检测是否点击了路旁发光的 3D「支线圣卷碑」（全书 1–50 章通用，自愿点开答题）
  const hitSteleId = renderer.hitTestStele(clientX, clientY);
  if (hitSteleId) {
    sound.playScriptureChime();
    const stele = STELE_BY_ID[hitSteleId];
    if (stele) {
      if (world.isGuidedChapter()) {
        world.moveGuidedHeroesTo(stele.gx, stele.gy, false);
      } else {
        world.commandRightClickOnMap(stele.gx, stele.gy);
      }
    }
    actions.openSteleCardModal(hitSteleId);
    return;
  }

  if (world.isGuidedChapter()) {
    // 0. 第 33 章专属所见即所得沙盘直点交互（免除 Shift+框选）
    if (world.currentChapter === 33) {
      const { gx: ch33Gx, gy: ch33Gy } = screenToGrid(clientX, clientY, cam);
      if (world.handleCh33CanvasClick(ch33Gx, ch33Gy)) {
        actions.refreshCh33ShowcaseUi(true);
        return;
      }
      return;
    }
    // 1. 优先命中「进入下一幕 / 本章盖印」沙盘横幅
    if (renderer.hitTestNextBeatBanner(clientX, clientY)) {
      actions.advanceGuidedBeatOrReview();
      return;
    }
    // 2. 命中当前幕某个发光任务圈或胶囊牌 -> 派遣摩西/雅各前往触发
    const hitTaskId = renderer.hitTestGuidedTask(clientX, clientY);
    if (hitTaskId) {
      world.dispatchMosesToTask(hitTaskId);
      actions.refreshUnifiedHud();
      return;
    }
    // 3. 点击 3D 沙盘任意地面/水面 -> 当前编队直接走过去探索！
    const { gx, gy } = screenToGrid(clientX, clientY, cam);
    sound.playCommand();
    world.moveGuidedHeroesTo(gx, gy, false);
    return;
  }

  const { gx, gy } = screenToGrid(clientX, clientY, cam);
  const hitRadius = Math.max(
    3.5,
    (isMobileViewport() ? 42 : 34) / Math.max(0.03, cam.zoom) / 32
  );
  const clickedSite = world.findNearestSiteWithin(gx, gy, hitRadius);
  if (clickedSite) {
    world.activeSiteId = clickedSite.id;
    const plan = world.getPlan();
    if (!world.checkpointResolved && clickedSite.id === plan.checkpoint.siteId) {
      world.executeCheckpointAction(false);
    } else {
      world.commandRightClickOnMap(clickedSite.gx + 0.5, clickedSite.gy + 1.4);
    }
    actions.refreshUnifiedHud();
  } else {
    world.commandRightClickOnMap(gx, gy);
  }
}

// ---------------- 左下角虚拟摇杆（兼支持 Pointer / Touch / Mouse 实时走位） ----------------
const joystickEl = document.getElementById('virtual-joystick')!;
const joystickKnobEl = document.getElementById('joystick-knob')!;
const JOYSTICK_MAX_R = 23;
let joystickPointerId: number | null = null;
let joystickOriginX = 0;
let joystickOriginY = 0;

function updateJoystickFromClient(clientX: number, clientY: number): void {
  const dx = clientX - joystickOriginX;
  const dy = clientY - joystickOriginY;
  const dist = Math.hypot(dx, dy);
  const clamped = Math.min(JOYSTICK_MAX_R, dist);
  const angle = Math.atan2(dy, dx);
  const kx = dist > 0.5 ? Math.cos(angle) * clamped : 0;
  const ky = dist > 0.5 ? Math.sin(angle) * clamped : 0;
  rt.joystickVec = {
    x: kx / JOYSTICK_MAX_R,
    y: ky / JOYSTICK_MAX_R,
  };
  joystickKnobEl.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;
}

function resetJoystick(): void {
  joystickPointerId = null;
  rt.joystickVec = { x: 0, y: 0 };
  joystickEl.classList.remove('active');
  joystickKnobEl.style.transform = 'translate(0px, 0px)';
}

joystickEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  sound.unlock();
  const rect = joystickEl.querySelector('.joystick-ring')!.getBoundingClientRect();
  joystickOriginX = rect.left + rect.width * 0.5;
  joystickOriginY = rect.top + rect.height * 0.5;
  joystickPointerId = e.pointerId;
  joystickEl.classList.add('active');
  try {
    joystickEl.setPointerCapture(e.pointerId);
  } catch {
    // ignore synthetic pointer events without capture support
  }
  updateJoystickFromClient(e.clientX, e.clientY);
});

joystickEl.addEventListener('pointermove', (e) => {
  if (joystickPointerId !== e.pointerId) return;
  e.preventDefault();
  updateJoystickFromClient(e.clientX, e.clientY);
});

const endJoystickPointer = (e: PointerEvent) => {
  if (joystickPointerId !== e.pointerId) return;
  resetJoystick();
};
joystickEl.addEventListener('pointerup', endJoystickPointer);
joystickEl.addEventListener('pointercancel', endJoystickPointer);

// ---------------- 桌面鼠标交互 ----------------
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('mousedown', (e) => {
  if (performance.now() - lastTouchEndTs < 450) return;
  sound.unlock();
  const pt = toAppCoords(e.clientX, e.clientY, appEl);
  if (e.button === 0) {
    if (e.shiftKey && world.currentChapter !== 33) {
      selBox.active = true;
      selBox.startX = pt.x;
      selBox.startY = pt.y;
      selBox.curX = pt.x;
      selBox.curY = pt.y;
    } else {
      rt.isDraggingMap = true;
      dragMoved = false;
      rt.ch33DragAccumPx = 0;
      dragLastX = pt.x;
      dragLastY = pt.y;
      rt.camTarget = null;
    }
  } else if (e.button === 2) {
    if (world.currentChapter === 33) return;
    const { gx, gy } = screenToGrid(pt.x, pt.y, cam);
    world.commandRightClickOnMap(gx, gy);
  }
});

window.addEventListener('mousemove', (e) => {
  const pt = toAppCoords(e.clientX, e.clientY, appEl);
  if (selBox.active) {
    selBox.curX = pt.x;
    selBox.curY = pt.y;
    return;
  }
  if (rt.isDraggingMap) {
    const dx = pt.x - dragLastX;
    const dy = pt.y - dragLastY;
    const stepDist = Math.hypot(dx, dy);
    if (stepDist > 4) dragMoved = true;
    rt.ch33DragAccumPx += stepDist;
    if (rt.ch33DragAccumPx > 80) {
      markCh33ManualCameraOverride();
    }
    if (renderer.globe.isGlobeInteractiveMode(cam.zoom)) {
      renderer.globe.rotateByPixels(dx, dy, Math.min(cam.viewportW, cam.viewportH));
    } else {
      cam.x -= dx / cam.zoom;
      cam.y -= dy / cam.zoom;
    }
    dragLastX = pt.x;
    dragLastY = pt.y;
    return;
  }

  if (renderer.globe.isGlobeInteractiveMode(cam.zoom)) {
    const hitGlobe = renderer.globe.hitTestGlobePin(pt.x, pt.y);
    canvas.style.cursor = hitGlobe ? 'pointer' : 'grab';
    return;
  }

  const hitStele = renderer.hitTestStele(pt.x, pt.y);
  world.hoveredSteleId = hitStele;

  if (world.isGuidedChapter()) {
    const hitTask = renderer.hitTestGuidedTask(pt.x, pt.y);
    const hitBanner = renderer.hitTestNextBeatBanner(pt.x, pt.y);
    world.hoveredTaskId = hitTask;
    let hitCh33Target = false;
    if (world.currentChapter === 33) {
      const { gx, gy } = screenToGrid(pt.x, pt.y, cam);
      hitCh33Target = world.isCh33CanvasPointInteractive(gx, gy);
    }
    canvas.style.cursor = hitStele || hitTask || hitBanner || hitCh33Target ? 'pointer' : 'grab';
    return;
  }

  const { gx, gy } = screenToGrid(pt.x, pt.y, cam);
  const nearSite = world.findNearestSiteWithin(gx, gy, 2.8);
  world.hoveredSiteId = nearSite ? nearSite.id : null;
  canvas.style.cursor = hitStele || nearSite ? 'pointer' : 'grab';
});

window.addEventListener('mouseup', (e) => {
  if (performance.now() - lastTouchEndTs < 450) return;
  if (selBox.active) {
    const minX = Math.min(selBox.startX, selBox.curX);
    const maxX = Math.max(selBox.startX, selBox.curX);
    const minY = Math.min(selBox.startY, selBox.curY);
    const maxY = Math.max(selBox.startY, selBox.curY);
    selBox.active = false;

    if (maxX - minX > 8 || maxY - minY > 8) {
      const picked = world.units.filter((u) => {
        if (u.faction !== 'player') return false;
        const { wx, wy } = gridToWorld(u.x, u.y);
        const p = worldToScreen(wx, wy, cam);
        return p.sx >= minX && p.sx <= maxX && p.sy >= minY + 10 && p.sy <= maxY + 26;
      });
      if (picked.length > 0) {
        world.selectedUnitIds.clear();
        picked.forEach((u) => world.selectedUnitIds.add(u.id));
        sound.playSelect(picked.some((u) => u.kind === 'patriarch' || u.kind === 'moses'));
      }
    }
    return;
  }
  if (rt.isDraggingMap) {
    rt.isDraggingMap = false;
    if (!dragMoved && e.button === 0) {
      const pt = toAppCoords(e.clientX, e.clientY, appEl);
      handleCanvasPrimaryTap(pt.x, pt.y);
    }
  }
});

// ---------------- 手机触屏手势（单指点触 / 单指拖镜 / 双指捏合缩放 / 左下拇指自由摇杆） ----------------
let touchStartX = 0;
let touchStartY = 0;
let touchLastX = 0;
let touchLastY = 0;
let touchPanMoved = false;
let pinchStartDist = 0;
let pinchStartZoom = 1;
let pinchLastMidX = 0;
let pinchLastMidY = 0;

canvas.addEventListener(
  'touchstart',
  (e) => {
    e.preventDefault();
    sound.unlock();
    if (e.touches.length >= 2) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      rt.touchMode = 'pinch';
      touchPanMoved = true;
      markCh33ManualCameraOverride();
      pinchStartDist = Math.max(12, Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY));
      pinchStartZoom = cam.zoom;
      pinchLastMidX = (t0.clientX + t1.clientX) * 0.5;
      pinchLastMidY = (t0.clientY + t1.clientY) * 0.5;
      rt.camTarget = null;
      return;
    }

    if (e.touches.length === 1) {
      const t = e.touches[0];
      // 若在手机左下角拇指舒适区按住拖动，可直接作为动态摇杆驱动摩西实时走位
      const localT = toAppCoords(t.clientX, t.clientY, appEl);
      if (isMobileViewport() && localT.x >= 0 && localT.x <= 122 && localT.y >= getAppViewportSize(appEl).height - 216) {
        rt.touchMode = 'canvas_joy';
        joystickOriginX = t.clientX;
        joystickOriginY = t.clientY;
        joystickEl.classList.add('active');
        updateJoystickFromClient(t.clientX, t.clientY);
        return;
      }
      rt.touchMode = 'pan_or_tap';
      touchStartX = t.clientX;
      touchStartY = t.clientY;
      touchLastX = t.clientX;
      touchLastY = t.clientY;
      touchPanMoved = false;
      rt.ch33DragAccumPx = 0;
      rt.camTarget = null;
    }
  },
  { passive: false }
);

canvas.addEventListener(
  'touchmove',
  (e) => {
    e.preventDefault();
    if (rt.touchMode === 'pinch' && e.touches.length >= 2) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      if (Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY) > 12) {
        const curDist = Math.max(12, Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY));
        const scale = curDist / pinchStartDist;
        const nextPinchZ = pinchStartZoom * scale;
        cam.zoom = Math.max(MIN_CONTINUOUS_ZOOM, Math.min(MAX_CONTINUOUS_ZOOM, nextPinchZ));
        rt.smoothZoomGoal = null;
      }

      const midX = (t0.clientX + t1.clientX) * 0.5;
      const midY = (t0.clientY + t1.clientY) * 0.5;
      if (renderer.globe.isGlobeInteractiveMode(cam.zoom)) {
        renderer.globe.rotateByPixels(midX - pinchLastMidX, midY - pinchLastMidY, Math.min(cam.viewportW, cam.viewportH));
      } else {
        cam.x -= (midX - pinchLastMidX) / cam.zoom;
        cam.y -= (midY - pinchLastMidY) / cam.zoom;
      }
      pinchLastMidX = midX;
      pinchLastMidY = midY;
      return;
    }

    if (rt.touchMode === 'canvas_joy' && e.touches.length === 1) {
      const t = e.touches[0];
      updateJoystickFromClient(t.clientX, t.clientY);
      return;
    }

    if (rt.touchMode === 'pan_or_tap' && e.touches.length === 1) {
      const t = e.touches[0];
      const panDist = Math.hypot(t.clientX - touchStartX, t.clientY - touchStartY);
      if (panDist > 8) {
        touchPanMoved = true;
      }
      if (panDist > 80) {
        markCh33ManualCameraOverride();
      }
      if (touchPanMoved) {
        if (renderer.globe.isGlobeInteractiveMode(cam.zoom)) {
          renderer.globe.rotateByPixels(t.clientX - touchLastX, t.clientY - touchLastY, Math.min(cam.viewportW, cam.viewportH));
        } else {
          cam.x -= (t.clientX - touchLastX) / cam.zoom;
          cam.y -= (t.clientY - touchLastY) / cam.zoom;
        }
      }
      touchLastX = t.clientX;
      touchLastY = t.clientY;
    }
  },
  { passive: false }
);

const finishCanvasTouch = (e: TouchEvent) => {
  e.preventDefault();
  lastTouchEndTs = performance.now();
  if (rt.touchMode === 'canvas_joy') {
    const movedLittle = Math.hypot(rt.joystickVec.x, rt.joystickVec.y) < 0.16;
    const tapX = joystickOriginX;
    const tapY = joystickOriginY;
    resetJoystick();
    rt.touchMode = 'none';
    if (movedLittle) {
      handleCanvasPrimaryTap(tapX, tapY);
    }
    return;
  }

  if (rt.touchMode === 'pan_or_tap' && !touchPanMoved && e.changedTouches.length > 0) {
    const t = e.changedTouches[0];
    rt.touchMode = 'none';
    handleCanvasPrimaryTap(t.clientX, t.clientY);
    return;
  }

  if (e.touches.length === 0) {
    rt.touchMode = 'none';
  }
};
canvas.addEventListener('touchend', finishCanvasTouch, { passive: false });
canvas.addEventListener('touchcancel', finishCanvasTouch, { passive: false });

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    markCh33ManualCameraOverride();
    const baseGoal = rt.smoothZoomGoal ?? cam.zoom;
    const clampedDelta = Math.max(-110, Math.min(110, e.deltaY));
    const factor = Math.exp(-clampedDelta * 0.0042);
    rt.smoothZoomGoal = Math.max(
      MIN_CONTINUOUS_ZOOM,
      Math.min(MAX_CONTINUOUS_ZOOM, baseGoal * factor)
    );
    const pt = toAppCoords(e.clientX, e.clientY, appEl);
    rt.zoomCursorAnchor = { sx: pt.x, sy: pt.y };
    rt.camTarget = null;
  },
  { passive: false }
);

// 3D 微缩小地图点击跳转视野（精准对应当前 45° 地形底图 UV 坐标）
let miniDragging = false;
function jumpCameraFromMinimap(ev: MouseEvent): void {
  const rect = miniCanvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const scaleX = miniCanvas.width / rect.width;
  const scaleY = miniCanvas.height / rect.height;
  const mx = (ev.clientX - rect.left) * scaleX;
  const my = (ev.clientY - rect.top) * scaleY;

  const padX = 6;
  const padY = 5;
  const availW = Math.max(1, miniCanvas.width - padX * 2);
  const availH = Math.max(1, miniCanvas.height - padY * 2);
  const u = Math.max(0.02, Math.min(0.98, (mx - padX) / availW));
  const v = Math.max(0.02, Math.min(0.98, (my - padY) / availH));

  const plateId = renderer.getActivePlateId(world);
  const { gx, gy } = plateUvToGrid(plateId, u, v);
  actions.focusCameraOnGrid(gx, gy, false);
}

miniCanvas.addEventListener('mousedown', (e) => {
  miniDragging = true;
  jumpCameraFromMinimap(e);
});
window.addEventListener('mousemove', (e) => {
  if (miniDragging) jumpCameraFromMinimap(e);
});
window.addEventListener('mouseup', () => {
  miniDragging = false;
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (actions.isIntroCinemaOpen()) {
      actions.closeIntroCinema();
      return;
    }
    actions.hideVeoEpiphany(true);
    rt.globalAtlas!.close();
    actions.closeSteleHubModal();
    actions.closeRevelationCardModal(true);
    actions.closeMobileScrollSheet();
    if (world.currentChapter === 33 && appEl.classList.contains('ch33-scripture-open')) {
      actions.setCh33ScriptureDrawerOpen(false);
    }
    document.getElementById('chapters-modal')!.classList.add('hidden');
    document.getElementById('choice-modal')!.classList.add('hidden');
    document.getElementById('chapter-review-modal')!.classList.add('hidden');
    document.getElementById('finale-modal')!.classList.add('hidden');
    return;
  }

  const keyTarget = e.target instanceof HTMLElement ? e.target : null;
  const editingText = Boolean(
    keyTarget?.isContentEditable ||
      (keyTarget && ['INPUT', 'TEXTAREA', 'SELECT'].includes(keyTarget.tagName))
  );

  // 第 33 章专属极简快捷键（1/2/3、Space/Enter、P/W/R）
  const ch33OverlayBlocking =
    rt.isCurtainActive ||
    actions.isIntroCinemaOpen() ||
    !document.getElementById('revelation-card-modal')!.classList.contains('hidden');
  if (world.currentChapter === 33 && !editingText && !ch33OverlayBlocking && !(e.ctrlKey || e.metaKey || e.altKey)) {
    const reviewOpen = !document.getElementById('chapter-review-modal')!.classList.contains('hidden');
    const chaptersOpen = !document.getElementById('chapters-modal')!.classList.contains('hidden');
    const state = !reviewOpen && !chaptersOpen ? world.getCh33ShowcaseState() : null;
    if (state) {
      const key = e.key.toLowerCase();
      const activate = key === 'enter' || key === ' ';
      if (activate && keyTarget?.closest('button, a[href]')) return;

      if (state.phase === 'act1_arrange' && ['1', '2', '3'].includes(key)) {
        e.preventDefault();
        if (!e.repeat) actions.handleCh33ShowcaseAction(`rank:rank${key}`);
        return;
      }
      if (state.phase === 'act1_bow' && (activate || key === 'b')) {
        e.preventDefault();
        if (state.bowPhase !== 'idle') return;
        if (!e.repeat) actions.handleCh33ShowcaseAction('bow');
        return;
      }
      if ((state.phase === 'act1_done' || state.phase === 'act2_done') && activate) {
        e.preventDefault();
        if (!e.repeat) actions.handleCh33ShowcaseAction('next_act');
        return;
      }
      if (state.phase === 'act2_gift_herd' && activate) {
        e.preventDefault();
        if (!e.repeat) actions.handleCh33ShowcaseAction('gift_herd');
        return;
      }
      if (state.phase === 'act2_gift_word' && (key === '1' || key === '2')) {
        e.preventDefault();
        if (!e.repeat) actions.handleCh33ShowcaseAction(key === '1' ? 'gift_word:minhah' : 'gift_word:birkati');
        return;
      }
      if (state.phase === 'act2_escort_intro' && activate) {
        e.preventDefault();
        if (!e.repeat) actions.handleCh33ShowcaseAction('start_escort');
        return;
      }
      if (state.phase === 'act2_escort_active' && state.escortHud) {
        const hud = state.escortHud;
        let action: Parameters<MacroWorld['commandSuccothEscort']>[0] | null = null;
        if (hud.phase === 'choose' && key === '1') action = 'short';
        else if (hud.phase === 'choose' && key === '2') action = 'wide';
        else if (hud.phase === 'esau_escort_choice' && key === '1') action = 'decline_guards';
        else if (hud.phase === 'esau_escort_choice' && key === '2') action = 'accept_guards';
        else if (hud.phase === 'walking' && key === 'p') action = 'pace';
        else if (hud.canWait && key === 'w') action = 'wait';
        else if (hud.canRescue && key === 'r') action = 'rescue';
        else if (activate && hud.phase === 'onward') action = 'onward';
        else if (activate && hud.phase === 'ready_house') action = 'build_house';
        else if (activate && hud.phase === 'ready_booths') action = 'build_booths';
        if (action) {
          e.preventDefault();
          if (e.repeat) return;
          sound.unlock();
          if (
            action === 'short' ||
            action === 'wide' ||
            action === 'onward' ||
            action === 'decline_guards' ||
            action === 'build_house' ||
            action === 'build_booths'
          ) {
            resetCh33ManualCameraOverride();
          }
          world.commandSuccothEscort(action);
          actions.refreshCh33ShowcaseUi(true);
          return;
        }
        if (activate && hud.phase === 'done') {
          e.preventDefault();
          if (!e.repeat) actions.handleCh33ShowcaseAction('next_act');
          return;
        }
        if (['1', '2', 'p', 'w', 'r', 'enter', ' '].includes(key)) {
          e.preventDefault();
          return;
        }
      }
      if (state.phase === 'act3_ford' && activate) {
        e.preventDefault();
        if (!e.repeat) actions.handleCh33ShowcaseAction('ford');
        return;
      }
      if (state.phase === 'act3_silver' && activate) {
        e.preventDefault();
        if (!e.repeat) actions.handleCh33ShowcaseAction('silver');
        return;
      }
      if (state.phase === 'act3_altar_stones' && activate) {
        e.preventDefault();
        if (!e.repeat) actions.handleCh33ShowcaseAction('altar_stone');
        return;
      }
      if (state.phase === 'act3_altar_name' && ['1', '2', '3'].includes(key)) {
        e.preventDefault();
        if (!e.repeat) {
          const map = { '1': 'altar_name:peniel', '2': 'altar_name:el_elohe_israel', '3': 'altar_name:el_bethel' } as const;
          actions.handleCh33ShowcaseAction(map[key as '1' | '2' | '3']);
        }
        return;
      }
      if (state.phase === 'act3_done' && activate) {
        e.preventDefault();
        if (!e.repeat) actions.handleCh33ShowcaseAction('open_review');
        return;
      }
    }
  }

  // 第 1–2 章：《帝国时代》数字键 [1]–[4] 快捷派遣摩西执行对应可见技能卡！
  if (world.isGuidedChapter() && world.currentChapter !== 33 && !world.getSuccothEscortHud() && ['1', '2', '3', '4'].includes(e.key)) {
    const beat = world.getCurrentGuidedBeat();
    const visibleTasks = beat ? beat.tasks.filter((t) => world.isTaskVisibleInCurrentState(t)) : [];
    const idx = Number(e.key) - 1;
    if (visibleTasks[idx]) {
      e.preventDefault();
      sound.unlock();
      world.dispatchMosesToTask(visibleTasks[idx].id);
      actions.refreshUnifiedHud();
    }
    return;
  }

  if (e.key === 'g' || e.key === 'G') {
    if (rt.globalAtlas!.isOpen()) rt.globalAtlas!.close();
    else actions.openGlobalMapForCurrentEra();
    return;
  }

  if (e.key === ' ') {
    e.preventDefault();
    if (actions.isIntroCinemaOpen()) {
      actions.closeIntroCinema();
      return;
    }
    sound.unlock();
    if (!document.getElementById('revelation-card-modal')!.classList.contains('hidden')) {
      document.getElementById('btn-rev-card-continue')!.click();
      return;
    }
    if (rt.isCurtainActive) {
      actions.dismissNarrativeCurtainSmoothly();
      return;
    }
    if (world.isGuidedChapter()) {
      if (world.areAllCurrentBeatTasksDone()) {
        if (world.beatNarrationDone) {
          actions.advanceGuidedBeatOrReview();
        }
      } else {
        actions.dispatchNextIncompleteGuidedTask();
      }
      return;
    }
    rt.narration!.togglePlay();
    return;
  }

  if (e.key === 'f' || e.key === 'F') {
    const hero =
      world.units.find((u) => u.kind === 'moses') ||
      world.units.find((u) => u.kind === 'patriarch') ||
      world.units[0];
    if (hero) actions.focusCameraOnGrid(hero.x, hero.y, true);
    return;
  }

  rt.keysDown.add(e.key.toLowerCase());
});

window.addEventListener('keyup', (e) => {
  rt.keysDown.delete(e.key.toLowerCase());
});

function handleResize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const vp = getAppViewportSize(appEl);
  cam.viewportW = vp.width;
  cam.viewportH = vp.height;
  canvas.width = Math.floor(cam.viewportW * dpr);
  canvas.height = Math.floor(cam.viewportH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!isMobileViewport()) {
    actions.closeMobileScrollSheet();
  }
  actions.refreshSteleTopBadge();
}
window.addEventListener('resize', handleResize);
handleResize();

}
