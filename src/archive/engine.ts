import { BookItem, FilterKey } from './books';
import { INK_BLOBS } from './CoverArt';

export interface EngineCallbacks {
  onActiveBookChange: (book: BookItem, listIndex: number) => void;
  onDetailOpenChange: (isOpen: boolean, book: BookItem) => void;
  onOpenBookRequest: (book: BookItem) => void;
}

interface BookNode {
  wrapper: HTMLElement;
  inner: HTMLElement;
  frontFace: HTMLElement;
  spineFace: HTMLElement;
  bookIndex: number;
  copyIndex: number;
  virtualIndex: number;
}

const EASE_CAP = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const EASE_SHEET = 'cubic-bezier(0.76, 0, 0.18, 1)';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Single requestAnimationFrame motion engine driving the endless 3D bookshelf,
 * custom desktop cursor, pointer tilt, masked caption transitions, ink-spread
 * cover reveal, and expanding-paper detail sheet animation.
 */
export class ShelfMotionEngine {
  private rafId: number | null = null;
  private lastTs = 0;
  private reducedMotion = false;
  private hasFinePointer = false;

  private stageEl: HTMLElement | null = null;
  private shadowEl: HTMLElement | null = null;
  private openBtnEl: HTMLElement | null = null;
  private cursorEl: HTMLElement | null = null;
  private cursorLabelEl: HTMLElement | null = null;
  private sheetEl: HTMLElement | null = null;

  private captionTitleEl: HTMLElement | null = null;
  private captionAuthorEl: HTMLElement | null = null;
  private captionMetaEl: HTMLElement | null = null;

  private filterIndicatorEl: HTMLElement | null = null;
  private inkCircles: (SVGCircleElement | null)[] = [];

  private allBooks: BookItem[] = [];
  private activeBooks: BookItem[] = [];
  private nodes: BookNode[] = [];
  private bookCount = 0;
  private copyCount = 3;

  // Virtual shelf scroll state (in book slot units)
  private scrollPos = 0;
  private targetScroll = 0;
  private scrollVel = 0;
  private activeVirtualIndex = 0;
  private activeBookId = '';

  // Drag / wheel / touch interaction state
  private isDragging = false;
  private dragStartX = 0;
  private dragStartScroll = 0;
  private dragMoved = false;
  private wheelAccum = 0;
  private wheelTimer: number | null = null;

  // Pointer & custom cursor smoothing state
  private pointerX = 0;
  private pointerY = 0;
  private cursorX = 0;
  private cursorY = 0;
  private pointerInside = false;
  private cursorState: 'default' | 'book' | 'button' | 'active' = 'default';
  private hoveredVirtualIndex = -1;

  // Active cover parallax tilt
  private tiltX = 0;
  private tiltY = 0;

  // Measured book dimensions (updated on resize)
  private H = 360;
  private d = 190;
  private gap = 11;
  private wsList: number[] = [];
  private totalLoopWidth = 1000;
  private viewportW = 1440;

  // Open-book button settle state
  private settled = true;
  private btnScale = 0;
  private btnTargetScale = 1;

  // Detail sheet state
  private detailOpen = false;
  private detailAnimating = false;
  private detailAnimations: Animation[] = [];
  private inkAnimStart = -1;
  private inkPlaying = false;
  private activeCoverRect: DOMRect | null = null;

  private callbacks: EngineCallbacks;
  private reducedMotionQuery: MediaQueryList | null = null;
  private cleanupFns: (() => void)[] = [];

  constructor(allBooks: BookItem[], callbacks: EngineCallbacks) {
    this.allBooks = allBooks;
    this.activeBooks = allBooks.slice();
    this.bookCount = allBooks.length;
    this.callbacks = callbacks;
  }

  public mount(refs: {
    stage: HTMLElement;
    shadow: HTMLElement | null;
    openBtn: HTMLElement | null;
    cursor: HTMLElement | null;
    cursorLabel: HTMLElement | null;
    sheet: HTMLElement | null;
    captionTitle: HTMLElement | null;
    captionAuthor: HTMLElement | null;
    captionMeta: HTMLElement | null;
    filterIndicator: HTMLElement | null;
  }): void {
    this.stageEl = refs.stage;
    this.shadowEl = refs.shadow;
    this.openBtnEl = refs.openBtn;
    this.cursorEl = refs.cursor;
    this.cursorLabelEl = refs.cursorLabel;
    this.sheetEl = refs.sheet;
    this.captionTitleEl = refs.captionTitle;
    this.captionAuthorEl = refs.captionAuthor;
    this.captionMetaEl = refs.captionMeta;
    this.filterIndicatorEl = refs.filterIndicator;

    this.hasFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    this.reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reducedMotion = this.reducedMotionQuery.matches;

    const onMotionChange = (e: MediaQueryListEvent) => {
      this.reducedMotion = e.matches;
      if (this.reducedMotion) {
        this.scrollPos = this.targetScroll;
        this.scrollVel = 0;
        this.setInkProgress(1);
      }
    };
    this.reducedMotionQuery.addEventListener('change', onMotionChange);
    this.cleanupFns.push(() =>
      this.reducedMotionQuery?.removeEventListener('change', onMotionChange),
    );

    this.pointerX = window.innerWidth * 0.5;
    this.pointerY = window.innerHeight * 0.5;
    this.cursorX = this.pointerX;
    this.cursorY = this.pointerY;

    this.measure();
    this.bindGlobalEvents();
    this.startLoop();
  }

  public setInkCircle(index: number, el: SVGCircleElement | null): void {
    this.inkCircles[index] = el;
  }

  public registerNodes(nodes: BookNode[], filteredBooks: BookItem[], initialBookId?: string): void {
    this.nodes = nodes;
    this.activeBooks = filteredBooks;
    this.bookCount = filteredBooks.length;
    this.copyCount = this.bookCount > 0 ? Math.round(nodes.length / this.bookCount) : 0;

    let targetIndex = 0;
    if (initialBookId) {
      const found = filteredBooks.findIndex((b) => b.id === initialBookId);
      if (found >= 0) targetIndex = found;
    }

    const middleCopy = Math.floor(this.copyCount / 2);
    const vIdx = middleCopy * this.bookCount + targetIndex;

    this.scrollPos = vIdx;
    this.targetScroll = vIdx;
    this.scrollVel = 0;
    this.activeVirtualIndex = vIdx;
    this.activeBookId = filteredBooks[targetIndex]?.id ?? '';
    this.settled = true;
    this.btnScale = this.detailOpen ? 0 : 1;
    this.btnTargetScale = this.detailOpen ? 0 : 1;

    this.measure();
    this.updateOpenBtnImmediate();
    this.renderShelf(0.016, performance.now());
  }

  public selectFilter(filter: FilterKey, activeBtnEl: HTMLElement | null): void {
    this.animateFilterIndicator(activeBtnEl);
    const nextBooks =
      filter === 'ALL'
        ? this.allBooks
        : this.allBooks.filter((b) => b.filterGroup === filter);
    this.activeBooks = nextBooks;
  }

  public animateFilterIndicator(btnEl: HTMLElement | null, immediate = false): void {
    const ind = this.filterIndicatorEl;
    if (!ind || !btnEl) return;
    const parent = ind.parentElement;
    if (!parent) return;

    const pRect = parent.getBoundingClientRect();
    const bRect = btnEl.getBoundingClientRect();
    const targetLeft = bRect.left - pRect.left - 3;
    const targetWidth = bRect.width;

    const currentLeft = parseFloat(ind.dataset.x || String(targetLeft));
    const currentWidth = parseFloat(ind.dataset.w || String(targetWidth));

    ind.dataset.x = String(targetLeft);
    ind.dataset.w = String(targetWidth);

    if (immediate || this.reducedMotion || !ind.dataset.initialized) {
      ind.dataset.initialized = '1';
      ind.getAnimations().forEach((a) => a.cancel());
      ind.style.transform = `translate3d(${targetLeft}px, 0, 0)`;
      ind.style.width = `${targetWidth}px`;
      return;
    }

    ind.getAnimations().forEach((a) => a.cancel());
    ind.animate(
      [
        {
          transform: `translate3d(${currentLeft}px, 0, 0)`,
          width: `${currentWidth}px`,
        },
        {
          transform: `translate3d(${targetLeft}px, 0, 0)`,
          width: `${targetWidth}px`,
        },
      ],
      {
        duration: 420,
        easing: EASE_CAP,
        fill: 'forwards',
      },
    );
  }

  public step(delta: number): void {
    if (this.detailOpen || this.bookCount === 0) return;
    this.targetScroll = Math.round(this.targetScroll) + delta;
    this.onTargetChanged();
  }

  public selectVirtualIndex(vIdx: number): void {
    if (this.detailOpen || this.bookCount === 0) return;
    const currentRounded = Math.round(this.targetScroll);
    if (vIdx === currentRounded) {
      const book = this.activeBooks[this.mod(vIdx)];
      if (book) this.callbacks.onOpenBookRequest(book);
      return;
    }
    this.targetScroll = vIdx;
    this.onTargetChanged();
  }

  public getCurrentBook(): BookItem | null {
    if (this.bookCount === 0) return null;
    return this.activeBooks[this.mod(Math.round(this.targetScroll))] ?? null;
  }

  public setCursorState(state: 'default' | 'book' | 'button' | 'active'): void {
    if (!this.cursorEl || this.detailOpen) return;
    if (this.cursorState === state) return;
    this.cursorState = state;
    this.cursorEl.dataset.state = state;
    if (this.cursorLabelEl) {
      this.cursorLabelEl.textContent = state === 'active' ? 'EXPLORE' : 'OPEN';
    }
  }

  public measure(): void {
    this.viewportW = window.innerWidth;
    const rootStyle = getComputedStyle(document.documentElement);
    // Measure actual computed pixel height using a probe or formula
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw <= 680) {
      this.H = Math.min(vw * 0.6, vh * 0.4);
    } else if (vw <= 960) {
      this.H = clamp(Math.min(vw * 0.38, vh * 0.43), 238, 340);
    } else {
      this.H = clamp(Math.min(vw * 0.33, vh * 0.46), 268, 418);
    }
    void rootStyle;

    this.d = this.H * 0.527;
    this.gap = this.H * 0.03;

    this.wsList = this.activeBooks.map((b) => this.H * b.spineRatio);
    let sum = 0;
    for (let i = 0; i < this.bookCount; i++) {
      sum += this.wsList[i] + this.gap;
    }
    this.totalLoopWidth = Math.max(1, sum);
  }

  public openDetail(book: BookItem): void {
    if (this.detailOpen || this.detailAnimating) return;
    const sheet = this.sheetEl;
    if (!sheet) return;

    this.detailAnimating = true;
    this.detailOpen = true;
    this.btnTargetScale = 0;
    this.setCursorState('default');
    this.callbacks.onDetailOpenChange(true, book);

    // Cancel any leftover animations
    this.cancelDetailAnimations();

    // Find active front cover DOM rect
    const activeNode = this.nodes.find((n) => n.virtualIndex === this.activeVirtualIndex);
    const coverRect = activeNode
      ? activeNode.frontFace.getBoundingClientRect()
      : new DOMRect(window.innerWidth * 0.5 - 120, window.innerHeight * 0.5 - 200, 240, 400);
    this.activeCoverRect = coverRect;

    sheet.dataset.open = 'true';
    sheet.setAttribute('aria-hidden', 'false');

    const revealEls = Array.from(sheet.querySelectorAll<HTMLElement>('.reveal-inner'));

    if (this.reducedMotion) {
      sheet.style.transform = 'none';
      sheet.style.transformOrigin = '50% 50%';
      revealEls.forEach((el) => {
        el.style.transform = 'translate3d(0, 0, 0)';
      });
      this.setInkProgress(1);
      this.detailAnimating = false;
      return;
    }

    // Start cover ink mask completely hidden
    this.setInkProgress(0);
    revealEls.forEach((el) => {
      el.style.transform = 'translate3d(0, 112%, 0)';
    });

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const coverCx = coverRect.left + coverRect.width * 0.5;
    const coverCy = coverRect.top + coverRect.height * 0.5;
    const originX = (coverCx / vw) * 100;
    const originY = (coverCy / vh) * 100;

    const sx = clamp(coverRect.width / vw, 0.08, 0.85);
    const sy = clamp(coverRect.height / vh, 0.12, 0.85);
    const tx = coverCx - vw * 0.5;
    const ty = coverCy - vh * 0.5;

    sheet.style.transformOrigin = `${originX.toFixed(2)}% ${originY.toFixed(2)}%`;

    const expandAnim = sheet.animate(
      [
        {
          transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) rotate(-4.5deg)`,
          clipPath: 'inset(0% 0% 0% 0%)',
        },
        {
          transform: 'translate3d(0px, 0px, 0) scale(1, 1) rotate(0deg)',
          clipPath: 'inset(0% 0% 0% 0%)',
        },
      ],
      {
        duration: 1050,
        easing: EASE_SHEET,
        fill: 'forwards',
      },
    );
    this.detailAnimations.push(expandAnim);

    // Staggered masked line-by-line typography reveal (NO opacity fade)
    revealEls.forEach((el, idx) => {
      const a = el.animate(
        [
          { transform: 'translate3d(0, 114%, 0)' },
          { transform: 'translate3d(0, 0%, 0)' },
        ],
        {
          duration: 900,
          delay: 360 + idx * 65,
          easing: EASE_CAP,
          fill: 'forwards',
        },
      );
      this.detailAnimations.push(a);
    });

    // Trigger organic ink-spread cover reveal mid-way through sheet expansion
    this.inkAnimStart = performance.now() + 420;
    this.inkPlaying = true;

    expandAnim.onfinish = () => {
      this.detailAnimating = false;
    };
  }

  public closeDetail(): void {
    if (!this.detailOpen || this.detailAnimating) return;
    const sheet = this.sheetEl;
    if (!sheet) return;

    this.detailAnimating = true;
    this.inkPlaying = false;

    const revealEls = Array.from(sheet.querySelectorAll<HTMLElement>('.reveal-inner'));

    if (this.reducedMotion) {
      this.cancelDetailAnimations();
      sheet.dataset.open = 'false';
      sheet.setAttribute('aria-hidden', 'true');
      this.detailOpen = false;
      this.detailAnimating = false;
      this.btnTargetScale = 1;
      this.callbacks.onDetailOpenChange(false, this.getCurrentBook() ?? this.allBooks[0]);
      return;
    }

    const activeNode = this.nodes.find((n) => n.virtualIndex === this.activeVirtualIndex);
    const coverRect = activeNode
      ? activeNode.frontFace.getBoundingClientRect()
      : this.activeCoverRect ??
        new DOMRect(window.innerWidth * 0.5 - 120, window.innerHeight * 0.5 - 200, 240, 400);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const coverCx = coverRect.left + coverRect.width * 0.5;
    const coverCy = coverRect.top + coverRect.height * 0.5;
    const originX = (coverCx / vw) * 100;
    const originY = (coverCy / vh) * 100;
    const sx = clamp(coverRect.width / vw, 0.08, 0.85);
    const sy = clamp(coverRect.height / vh, 0.12, 0.85);
    const tx = coverCx - vw * 0.5;
    const ty = coverCy - vh * 0.5;

    revealEls.forEach((el) => {
      el.animate(
        [
          { transform: 'translate3d(0, 0%, 0)' },
          { transform: 'translate3d(0, 114%, 0)' },
        ],
        {
          duration: 320,
          easing: EASE_CAP,
          fill: 'forwards',
        },
      );
    });

    sheet.style.transformOrigin = `${originX.toFixed(2)}% ${originY.toFixed(2)}%`;

    const closeAnim = sheet.animate(
      [
        {
          transform: 'translate3d(0px, 0px, 0) scale(1, 1) rotate(0deg)',
          clipPath: 'inset(0% 0% 0% 0%)',
        },
        {
          transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) rotate(-4.5deg)`,
          clipPath: 'inset(0% 0% 0% 0%)',
        },
      ],
      {
        duration: 850,
        easing: EASE_SHEET,
        fill: 'forwards',
      },
    );

    closeAnim.onfinish = () => {
      this.cancelDetailAnimations();
      revealEls.forEach((el) => {
        el.getAnimations().forEach((a) => a.cancel());
        el.style.transform = '';
      });
      sheet.style.transform = '';
      sheet.style.transformOrigin = '';
      sheet.dataset.open = 'false';
      sheet.setAttribute('aria-hidden', 'true');
      this.setInkProgress(1);
      this.detailOpen = false;
      this.detailAnimating = false;
      this.btnTargetScale = 1;
      const cur = this.getCurrentBook();
      if (cur) this.callbacks.onDetailOpenChange(false, cur);
    };
  }

  public isDetailOpen(): boolean {
    return this.detailOpen;
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.wheelTimer !== null) {
      window.clearTimeout(this.wheelTimer);
    }
    this.cancelDetailAnimations();
    this.cleanupFns.forEach((fn) => fn());
    this.cleanupFns = [];
  }

  private cancelDetailAnimations(): void {
    this.detailAnimations.forEach((a) => a.cancel());
    this.detailAnimations = [];
  }

  private setInkProgress(p: number): void {
    const t = clamp(p, 0, 1);
    for (let i = 0; i < INK_BLOBS.length; i++) {
      const circle = this.inkCircles[i];
      if (!circle) continue;
      const blob = INK_BLOBS[i];
      const local = clamp((t - blob.delay) / blob.dur, 0, 1);
      const r = blob.maxR * easeOutCubic(local);
      circle.setAttribute('r', r.toFixed(1));
    }
  }

  private mod(v: number): number {
    if (this.bookCount === 0) return 0;
    return ((v % this.bookCount) + this.bookCount) % this.bookCount;
  }

  private onTargetChanged(): void {
    if (this.bookCount === 0) return;
    const targetRounded = Math.round(this.targetScroll);
    const book = this.activeBooks[this.mod(targetRounded)];
    if (!book) return;

    if (book.id !== this.activeBookId) {
      this.activeBookId = book.id;
      this.animateCaptionChange(book);
      this.callbacks.onActiveBookChange(book, this.mod(targetRounded));
    }

    if (this.reducedMotion) {
      this.scrollPos = this.targetScroll;
      this.scrollVel = 0;
      this.activeVirtualIndex = targetRounded;
      this.btnTargetScale = this.detailOpen ? 0 : 1;
      this.btnScale = this.btnTargetScale;
    } else {
      this.settled = false;
      this.btnTargetScale = 0;
    }
  }

  /**
   * Slides previous caption text upward out of mask, and new caption text upward
   * into mask (650ms, cubic-bezier(.2,.8,.2,1), no opacity fade).
   */
  private animateCaptionChange(book: BookItem): void {
    const items: [HTMLElement | null, string][] = [
      [this.captionTitleEl, book.title],
      [this.captionAuthorEl, book.author],
      [this.captionMetaEl, `${book.year} / ${book.genre}`],
    ];

    items.forEach(([el, text], idx) => {
      if (!el) return;
      el.getAnimations().forEach((a) => a.cancel());

      if (this.reducedMotion) {
        el.textContent = text;
        el.style.transform = 'translate3d(0, 0, 0)';
        return;
      }

      const outAnim = el.animate(
        [
          { transform: 'translate3d(0, 0%, 0)' },
          { transform: 'translate3d(0, -110%, 0)' },
        ],
        {
          duration: 240,
          delay: idx * 24,
          easing: EASE_CAP,
          fill: 'forwards',
        },
      );

      outAnim.onfinish = () => {
        el.textContent = text;
        el.animate(
          [
            { transform: 'translate3d(0, 110%, 0)' },
            { transform: 'translate3d(0, 0%, 0)' },
          ],
          {
            duration: 650,
            easing: EASE_CAP,
            fill: 'forwards',
          },
        );
      };
    });
  }

  private wrapTargetIfNeeded(): void {
    if (this.bookCount === 0 || this.copyCount < 3) return;
    const middleCopy = Math.floor(this.copyCount / 2);
    const minBand = this.bookCount * (middleCopy - 0.5);
    const maxBand = this.bookCount * (middleCopy + 1.5);
    if (this.scrollPos < minBand) {
      this.scrollPos += this.bookCount;
      this.targetScroll += this.bookCount;
    } else if (this.scrollPos > maxBand) {
      this.scrollPos -= this.bookCount;
      this.targetScroll -= this.bookCount;
    }
  }

  private bindGlobalEvents(): void {
    const onResize = () => {
      this.measure();
      const activeFilterBtn = document.querySelector<HTMLElement>(
        '.filter-btn[aria-pressed="true"]',
      );
      if (activeFilterBtn) this.animateFilterIndicator(activeFilterBtn, true);
    };

    const onPointerMove = (e: PointerEvent) => {
      this.pointerX = e.clientX;
      this.pointerY = e.clientY;
      this.pointerInside = true;

      if (this.isDragging && !this.detailOpen) {
        const dx = e.clientX - this.dragStartX;
        if (Math.abs(dx) > 5) this.dragMoved = true;
        const unitPx = Math.max(46, this.H * 0.18 + this.gap);
        this.targetScroll = this.dragStartScroll - dx / unitPx;
        this.onTargetChanged();
      }
    };

    const onPointerLeave = () => {
      this.pointerInside = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (this.detailOpen || e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest('.filter-nav') ||
        target?.closest('.archive-header') ||
        target?.closest('.caption-bar') ||
        target?.closest('.open-book-btn') ||
        target?.closest('.detail-sheet')
      ) {
        return;
      }
      this.isDragging = true;
      this.dragMoved = false;
      this.dragStartX = e.clientX;
      this.dragStartScroll = this.targetScroll;
    };

    const onPointerUp = () => {
      if (!this.isDragging) return;
      this.isDragging = false;
      if (this.dragMoved) {
        this.targetScroll = Math.round(this.targetScroll);
        this.onTargetChanged();
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (this.detailOpen) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 1) return;
      e.preventDefault();

      this.wheelAccum += delta;
      const threshold = 95;
      if (Math.abs(this.wheelAccum) >= threshold) {
        const steps = Math.sign(this.wheelAccum);
        this.wheelAccum = 0;
        this.step(steps);
      }
      if (this.wheelTimer !== null) window.clearTimeout(this.wheelTimer);
      this.wheelTimer = window.setTimeout(() => {
        this.wheelAccum = 0;
      }, 180);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.detailOpen) {
        e.preventDefault();
        this.closeDetail();
        return;
      }
      if (this.detailOpen) return;

      const activeTag = document.activeElement?.tagName;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.step(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.step(1);
      } else if (e.key === 'Enter' && activeTag !== 'BUTTON') {
        e.preventDefault();
        const cur = this.getCurrentBook();
        if (cur) this.callbacks.onOpenBookRequest(cur);
      }
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);

    this.cleanupFns.push(() => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
    });
  }

  public wasDrag(): boolean {
    return this.dragMoved;
  }

  public setHoveredVirtualIndex(vIdx: number): void {
    this.hoveredVirtualIndex = vIdx;
  }

  private startLoop(): void {
    this.lastTs = performance.now();
    const tick = (now: number) => {
      const dt = clamp((now - this.lastTs) / 1000, 0.001, 0.05);
      this.lastTs = now;
      this.renderShelf(dt, now);
      this.updateCursor(dt);
      this.updateInkReveal(now);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private updateInkReveal(now: number): void {
    if (!this.inkPlaying) return;
    const elapsed = (now - this.inkAnimStart) / 1000;
    if (elapsed < 0) return;
    this.setInkProgress(elapsed);
    if (elapsed >= 1.18) {
      this.setInkProgress(1);
      this.inkPlaying = false;
    }
  }

  private updateCursor(dt: number): void {
    const el = this.cursorEl;
    if (!el || !this.hasFinePointer) return;

    const k = 1 - Math.exp(-15 * dt);
    this.cursorX += (this.pointerX - this.cursorX) * k;
    this.cursorY += (this.pointerY - this.cursorY) * k;

    el.style.transform = `translate3d(${this.cursorX.toFixed(1)}px, ${this.cursorY.toFixed(1)}px, 0)`;
    el.style.opacity = this.pointerInside && !this.detailOpen ? '1' : '0';
  }

  private updateOpenBtnImmediate(): void {
    if (!this.openBtnEl) return;
    this.openBtnEl.style.transform = `scale(${this.btnScale.toFixed(3)})`;
    this.openBtnEl.style.pointerEvents = this.btnScale > 0.25 && !this.detailOpen ? 'auto' : 'none';
  }

  private renderShelf(dt: number, now: number): void {
    if (!this.stageEl || this.bookCount === 0 || this.nodes.length === 0) return;
    void now;

    // Smooth critically damped spring toward targetScroll
    if (this.reducedMotion) {
      this.scrollPos = this.targetScroll;
      this.scrollVel = 0;
    } else if (!this.isDragging) {
      const stiffness = 62;
      const damping = 14.5;
      const force = (this.targetScroll - this.scrollPos) * stiffness;
      this.scrollVel += force * dt;
      this.scrollVel *= Math.exp(-damping * dt);
      this.scrollPos += this.scrollVel * dt;

      if (Math.abs(this.targetScroll - this.scrollPos) < 0.002 && Math.abs(this.scrollVel) < 0.004) {
        this.scrollPos = this.targetScroll;
        this.scrollVel = 0;
      }
    } else {
      const follow = 1 - Math.exp(-18 * dt);
      this.scrollPos += (this.targetScroll - this.scrollPos) * follow;
    }

    this.wrapTargetIfNeeded();

    const activeV = Math.round(this.scrollPos);
    this.activeVirtualIndex = activeV;

    // Check settled state for the circular open-book button
    const dist = Math.abs(this.targetScroll - this.scrollPos);
    if (!this.detailOpen && !this.isDragging && dist < 0.035) {
      this.settled = true;
      this.btnTargetScale = 1;
    } else if (!this.settled && !this.detailOpen) {
      this.btnTargetScale = 0;
    }

    const btnRate = this.reducedMotion ? 1 : 1 - Math.exp(-14 * dt);
    this.btnScale += (this.btnTargetScale - this.btnScale) * btnRate;
    this.updateOpenBtnImmediate();

    // Pointer tilt parallax for the pulled-out hardcover
    let targetTiltX = 0;
    let targetTiltY = 0;
    if (this.hasFinePointer && !this.reducedMotion && !this.detailOpen && this.pointerInside) {
      const nx = (this.pointerX / window.innerWidth - 0.5) * 2;
      const ny = (this.pointerY / window.innerHeight - 0.5) * 2;
      targetTiltY = clamp(nx * 5.2, -5.2, 5.2);
      targetTiltX = clamp(-ny * 3.4, -3.4, 3.4);
    }
    const tiltLerp = 1 - Math.exp(-9 * dt);
    this.tiltX += (targetTiltX - this.tiltX) * tiltLerp;
    this.tiltY += (targetTiltY - this.tiltY) * tiltLerp;

    // Precompute pull-out factor p[v] for every book node
    const pullFactor = new Float32Array(this.nodes.length);
    for (let idx = 0; idx < this.nodes.length; idx++) {
      const node = this.nodes[idx];
      const dIdx = Math.abs(node.virtualIndex - this.scrollPos);
      pullFactor[idx] = dIdx < 0.92 ? smoothstep(1 - dIdx / 0.92) : 0;
    }

    // Build cumulative position relative to fracBase so the pulled-out hardcover smoothly parts neighbors
    const fracBase = clamp(Math.floor(this.scrollPos), 0, this.nodes.length - 1);
    const frac = this.scrollPos - fracBase;
    const stepX = (v: number): number => {
      const i = this.mod(v);
      return this.wsList[i] + this.gap;
    };
    const baseOffset = frac * stepX(fracBase);

    const xByV = new Map<number, number>();
    xByV.set(fracBase, -baseOffset);

    for (let v = fracBase + 1; v < this.nodes.length; v++) {
      const prevI = this.mod(v - 1);
      const curI = this.mod(v);
      const prevW = this.wsList[prevI] * 0.5;
      const curW = this.wsList[curI] * 0.5;
      const prevExtra = pullFactor[v - 1] * (this.d - this.wsList[prevI]) * 0.52 + pullFactor[v - 1] * this.gap * 1.3;
      const curExtra = pullFactor[v] * (this.d - this.wsList[curI]) * 0.52 + pullFactor[v] * this.gap * 1.3;
      xByV.set(v, (xByV.get(v - 1) ?? 0) + prevW + this.gap + curW + prevExtra + curExtra);
    }

    for (let v = fracBase - 1; v >= 0; v--) {
      const nextI = this.mod(v + 1);
      const curI = this.mod(v);
      const nextW = this.wsList[nextI] * 0.5;
      const curW = this.wsList[curI] * 0.5;
      const nextExtra = pullFactor[v + 1] * (this.d - this.wsList[nextI]) * 0.52 + pullFactor[v + 1] * this.gap * 1.3;
      const curExtra = pullFactor[v] * (this.d - this.wsList[curI]) * 0.52 + pullFactor[v] * this.gap * 1.3;
      xByV.set(v, (xByV.get(v + 1) ?? 0) - (nextW + this.gap + curW + nextExtra + curExtra));
    }

    // Keep the interpolated pull-out focal point centered at x = 0 during continuous slide
    const x0 = xByV.get(fracBase) ?? 0;
    const x1 = xByV.get(Math.min(this.nodes.length - 1, fracBase + 1)) ?? 0;
    const centerShift = -(x0 * (1 - frac) + x1 * frac);

    // Cull off-screen books outside generous horizontal buffer
    const cullLimit = this.viewportW * 0.5 + this.d * 1.5;

    let maxPull = 0;
    for (let idx = 0; idx < this.nodes.length; idx++) {
      const node = this.nodes[idx];
      const p = pullFactor[idx];
      if (p > maxPull) maxPull = p;

      const x = (xByV.get(node.virtualIndex) ?? 0) + centerShift;
      if (Math.abs(x) > cullLimit && p < 0.01) {
        node.wrapper.style.visibility = 'hidden';
        continue;
      }
      node.wrapper.style.visibility = 'visible';

      const isHoverSpine =
        !this.reducedMotion &&
        !this.detailOpen &&
        p < 0.25 &&
        this.hoveredVirtualIndex === node.virtualIndex;

      // Resting spine pulls forward gently on hover; active book rotates -87deg to present front cover
      const ry = lerp(0, -87.5, p) + (p > 0.5 ? this.tiltY * p : 0);
      const rx = p > 0.5 ? this.tiltX * p : 0;
      const rz = lerp(0, -4.5, p);
      const tz = lerp(0, this.H * 0.22, p) + (isHoverSpine ? this.H * 0.055 : 0);
      const ty = lerp(0, -this.H * 0.042, p) + (isHoverSpine ? -this.H * 0.025 : 0);

      // Push pulled-out book above neighbors in z-stacking
      node.wrapper.style.zIndex = String(Math.round(10 + p * 80));
      node.wrapper.style.transform = `translate3d(${x.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px)`;
      node.inner.style.transform = `rotateZ(${rz.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;

      // Sync accessible aria state & active styling
      node.frontFace.style.pointerEvents = p > 0.45 ? 'auto' : 'none';
      node.spineFace.style.pointerEvents = p < 0.7 ? 'auto' : 'none';
    }

    // Modulate active floor shadow beneath pulled-out hardcover
    if (this.shadowEl) {
      this.shadowEl.style.opacity = (0.28 + maxPull * 0.72).toFixed(3);
      this.shadowEl.style.transform = `translateX(-50%) scaleX(${(0.7 + maxPull * 0.36).toFixed(3)})`;
    }

    void this.totalLoopWidth;
  }
}
