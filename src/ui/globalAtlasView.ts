import {
  EraId,
  getChapterChronology,
  GLOBAL_CIVILIZATIONS,
  GLOBAL_ERAS,
  GlobalCivCard,
} from '../data/worldGeographyAndEras';
import type { TectonicMode } from './atlas/continentsData';
import { renderOrthographicGlobe } from './atlas/globe3DCanvas';

export class GlobalAtlasView {
  private container: HTMLElement;
  private currentEra: EraId = 'era_abraham';
  private currentChapter = 1;
  private selectedCivId = 'canaan_covenant';
  private tectonicMode: TectonicMode = 'peleg_divided';
  private onEnterMiddleEast: () => void;
  private onJumpToChapter?: (ch: number) => void;

  // 3D 正射地球仪（Orthographic 3D Globe）旋转角度与交互状态
  private rotLon = 38;
  private rotLat = 20;
  private globeZoom = 1.0;
  private autoSpin = false;
  private isDraggingGlobe = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragMoved = false;
  private rafId: number | null = null;
  private globeCanvas: HTMLCanvasElement | null = null;
  private pinHitboxes: Array<{ id: string; x: number; y: number; r: number }> = [];
  private meBoxHit: { x: number; y: number; r: number } | null = null;

  constructor(
    container: HTMLElement,
    onEnterMiddleEast: () => void,
    onJumpToChapter?: (ch: number) => void
  ) {
    this.container = container;
    this.onEnterMiddleEast = onEnterMiddleEast;
    this.onJumpToChapter = onJumpToChapter;
  }

  public open(era: EraId, currentChapter: number): void {
    this.currentEra = era;
    this.currentChapter = currentChapter;
    const chrono = getChapterChronology(currentChapter);
    this.tectonicMode =
      chrono.plateStage === 'single_gathering' ? 'single_gathering' : 'peleg_divided';
    this.rotLon = this.tectonicMode === 'single_gathering' ? 16 : 42;
    this.rotLat = this.tectonicMode === 'single_gathering' ? 8 : 20;
    this.globeZoom = 1.0;
    this.container.classList.remove('hidden');
    this.render(currentChapter);
    this.startLoop();
  }

  public close(): void {
    this.container.classList.add('hidden');
    this.stopLoop();
  }

  public isOpen(): boolean {
    return !this.container.classList.contains('hidden');
  }

  private startLoop(): void {
    this.stopLoop();
    let last = performance.now();
    const tick = (now: number) => {
      if (!this.isOpen()) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (this.autoSpin && !this.isDraggingGlobe) {
        this.rotLon = ((this.rotLon + dt * 16 + 540) % 360) - 180;
      }
      this.draw3DGlobe(now * 0.001);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private draw3DGlobe(timeSec: number): void {
    if (!this.globeCanvas) return;
    const hits = renderOrthographicGlobe({
      canvas: this.globeCanvas,
      rotLon: this.rotLon,
      rotLat: this.rotLat,
      globeZoom: this.globeZoom,
      tectonicMode: this.tectonicMode,
      selectedCivId: this.selectedCivId,
      timeSec,
    });
    this.pinHitboxes = hits.pinHitboxes;
    this.meBoxHit = hits.meBoxHit;
  }

  public render(currentChapter: number): void {
    this.currentChapter = currentChapter;
    const chrono = getChapterChronology(currentChapter);
    const eraMeta = GLOBAL_ERAS[this.currentEra];
    const selectedCiv: GlobalCivCard =
      GLOBAL_CIVILIZATIONS.find((c) => c.id === this.selectedCivId) || GLOBAL_CIVILIZATIONS[0];
    const civEraInfo = selectedCiv.byEra[this.currentEra];

    const eraTabsHtml = (Object.keys(GLOBAL_ERAS) as EraId[])
      .map((eid) => {
        const m = GLOBAL_ERAS[eid];
        const active = eid === this.currentEra ? 'active' : '';
        return `<button class="era-tab-btn ${active}" data-era="${eid}">
          <span class="era-tab-range">${m.chaptersLabel}</span>
          <strong>${m.name}</strong>
        </button>`;
      })
      .join('');

    const allGridCardsHtml = GLOBAL_CIVILIZATIONS.map((civ) => {
      const info = civ.byEra[this.currentEra];
      const active = civ.id === selectedCiv.id ? 'active' : '';
      return `
        <div class="civ-mini-row ${active}" data-civ="${civ.id}">
          <span class="civ-swatch" style="background:${civ.color}"></span>
          <div class="civ-mini-text">
            <strong>${civ.name}</strong>
            <span>${info.periodTitle}（${info.approxDate}）</span>
          </div>
        </div>
      `;
    }).join('');

    const timelineNodes = [
      { ch: 1, lbl: '创1–2 创造伊甸', sub: '太初起头' },
      { ch: 3, lbl: '创3–5 失落与十代', sub: '无城塔时代' },
      { ch: 7, lbl: '创6–9 挪亚方舟', sub: '洪水剧变' },
      { ch: 11, lbl: '创10–11 巴别分地', sub: '约前3000–2100' },
      { ch: 12, lbl: '创12–25 亚伯拉罕', sub: '约前2000–1820' },
      { ch: 33, lbl: '创26–36 以撒雅各', sub: '约前1820–1750' },
      { ch: 45, lbl: '创37–50 约瑟歌珊', sub: '约前1730–1635' },
    ];
    const timelineStripHtml = timelineNodes
      .map((n, idx) => {
        const isCur =
          idx === timelineNodes.length - 1
            ? currentChapter >= 37
            : currentChapter >= n.ch && currentChapter < timelineNodes[idx + 1].ch;
        return `<button class="globe-tl-step ${isCur ? 'active' : ''}" data-jump-ch="${n.ch}" title="点击跳转至第 ${n.ch} 章沙盘">
          <strong>${n.lbl}</strong>
          <small>${n.sub}</small>
        </button>`;
      })
      .join('');

    this.container.innerHTML = `
      <div class="atlas-dialog">
        <div class="atlas-header">
          <div>
            <div class="hall-eyebrow">${chrono.biblicalAgeLabel} · ${chrono.approxDateLabel}</div>
            <h2>世界地图与经文时间线</h2>
          </div>
          <div class="atlas-header-actions">
            <button class="primary-gold-btn" id="btn-dive-middle-east">
              放大俯冲回 2.5D 近东沙盘 [G / ESC]
            </button>
          </div>
        </div>

        <div class="globe-timeline-bar">${timelineStripHtml}</div>

        <div class="era-tabs-bar">${eraTabsHtml}</div>

        <div class="globe-controls-strip">
          <div class="tectonic-switch-group">
            <button class="tec-btn ${this.tectonicMode === 'single_gathering' ? 'active' : ''}" id="btn-tec-proto" type="button">
              🌍 连片陆地示意
            </button>
            <button class="tec-btn ${this.tectonicMode === 'peleg_divided' ? 'active' : ''}" id="btn-tec-divided" type="button">
              🌎 分散大陆示意
            </button>
          </div>
          <div class="globe-quick-rot-btns">
            <button class="mini-ghost-btn" data-rot-lon="38" data-rot-lat="22" type="button">看中东迦南</button>
            <button class="mini-ghost-btn" data-rot-lon="110" data-rot-lat="24" type="button">转到中国黄河</button>
            <button class="mini-ghost-btn" data-rot-lon="-82" data-rot-lat="8" type="button">转到地球背面美洲</button>
            <button class="mini-ghost-btn ${this.autoSpin ? 'active-spin' : ''}" id="btn-toggle-spin" type="button">
              ${this.autoSpin ? '⏸ 停止自转' : '↻ 自动自转'}
            </button>
          </div>
        </div>

        <div class="atlas-body">
          <div class="world-map-stage globe-stage-wrap">
            <canvas id="globe-3d-canvas" class="globe-3d-canvas"></canvas>
            <div class="globe-floating-badge">
              <span>${eraMeta.historicalRefLabel}</span>
            </div>
          </div>

          <aside class="atlas-inspector">
            <div class="inspector-card">
              <div class="inspector-region" style="color:${selectedCiv.color}">${selectedCiv.region}</div>
              <h3>${selectedCiv.name}</h3>
              <div class="inspector-period-row">
                <span class="period-pill">${civEraInfo.periodTitle}</span>
                <span class="date-pill">${civEraInfo.approxDate}</span>
              </div>
              <h4 class="inspector-headline">${civEraInfo.headline}</h4>
              <p class="inspector-body">${civEraInfo.details}</p>

              <div class="biblical-link-box">
                <div class="link-box-title">《创世记》相关场景</div>
                <p>${civEraInfo.biblicalConnection}</p>
              </div>
            </div>

            <div class="civ-quick-list">
              <div class="quick-list-title">全球九大区域（点击自动转地球对准该地！）</div>
              ${allGridCardsHtml}
            </div>

            <div class="scholarly-footnote">
              两种地图样式都是叙事示意，部分古地名的确切位置未定。文明卡日期描述卡片中的历史背景。章节时间以经文所载岁数和相对次序为依据。
            </div>
          </aside>
        </div>
      </div>
    `;

    this.globeCanvas = this.container.querySelector('#globe-3d-canvas') as HTMLCanvasElement;
    this.bindGlobeCanvasInteractions();

    this.container.querySelectorAll('[data-era]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const era = (btn as HTMLElement).dataset.era as EraId;
        if (era && GLOBAL_ERAS[era]) {
          this.currentEra = era;
          this.render(currentChapter);
        }
      });
    });

    this.container.querySelectorAll('[data-jump-ch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ch = Number((btn as HTMLElement).dataset.jumpCh);
        if (ch >= 1 && this.onJumpToChapter) {
          this.close();
          this.onJumpToChapter(ch);
        }
      });
    });

    this.container.querySelector('#btn-tec-proto')?.addEventListener('click', () => {
      this.tectonicMode = 'single_gathering';
      this.rotLon = 18;
      this.rotLat = 10;
      this.render(currentChapter);
    });

    this.container.querySelector('#btn-tec-divided')?.addEventListener('click', () => {
      this.tectonicMode = 'peleg_divided';
      this.render(currentChapter);
    });

    this.container.querySelectorAll('[data-rot-lon]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const el = btn as HTMLElement;
        this.autoSpin = false;
        this.rotLon = Number(el.dataset.rotLon);
        this.rotLat = Number(el.dataset.rotLat);
        this.render(currentChapter);
      });
    });

    this.container.querySelector('#btn-toggle-spin')?.addEventListener('click', () => {
      this.autoSpin = !this.autoSpin;
      this.render(currentChapter);
    });

    this.container.querySelectorAll('[data-civ]').forEach((el) => {
      el.addEventListener('click', () => {
        const cid = (el as HTMLElement).dataset.civ;
        const found = GLOBAL_CIVILIZATIONS.find((c) => c.id === cid);
        if (found) {
          this.selectedCivId = found.id;
          this.autoSpin = false;
          this.rotLon =
            this.tectonicMode === 'single_gathering' && found.protoLon !== undefined
              ? found.protoLon
              : found.lon;
          this.rotLat =
            this.tectonicMode === 'single_gathering' && found.protoLat !== undefined
              ? found.protoLat
              : Math.max(-35, Math.min(45, found.lat * 0.7));
          this.render(currentChapter);
        }
      });
    });

    this.container.querySelector('#btn-dive-middle-east')?.addEventListener('click', () => {
      this.close();
      this.onEnterMiddleEast();
    });

    this.draw3DGlobe(performance.now() * 0.001);
  }

  private bindGlobeCanvasInteractions(): void {
    const c = this.globeCanvas;
    if (!c) return;

    c.addEventListener('pointerdown', (e) => {
      this.isDraggingGlobe = true;
      this.dragMoved = false;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      try {
        c.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    });

    c.addEventListener('pointermove', (e) => {
      if (!this.isDraggingGlobe) return;
      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;
      if (Math.hypot(dx, dy) > 3) {
        this.dragMoved = true;
        this.autoSpin = false;
      }
      this.rotLon = ((this.rotLon - dx * 0.42 + 540) % 360) - 180;
      this.rotLat = Math.max(-68, Math.min(68, this.rotLat + dy * 0.36));
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
    });

    const endDrag = (e: PointerEvent) => {
      if (!this.isDraggingGlobe) return;
      this.isDraggingGlobe = false;
      if (!this.dragMoved) {
        const rect = c.getBoundingClientRect();
        const lx = e.clientX - rect.left;
        const ly = e.clientY - rect.top;
        for (const ph of this.pinHitboxes) {
          if (Math.hypot(lx - ph.x, ly - ph.y) <= ph.r) {
            this.selectedCivId = ph.id;
            this.render(this.currentChapter);
            return;
          }
        }
        if (this.meBoxHit && Math.hypot(lx - this.meBoxHit.x, ly - this.meBoxHit.y) <= this.meBoxHit.r) {
          this.close();
          this.onEnterMiddleEast();
        }
      }
    };
    c.addEventListener('pointerup', endDrag);
    c.addEventListener('pointercancel', endDrag);

    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (e.deltaY < 0 && this.globeZoom >= 1.42) {
          this.close();
          this.onEnterMiddleEast();
          return;
        }
        const f = e.deltaY > 0 ? 0.92 : 1.09;
        this.globeZoom = Math.max(0.76, Math.min(1.5, this.globeZoom * f));
      },
      { passive: false }
    );
  }
}
