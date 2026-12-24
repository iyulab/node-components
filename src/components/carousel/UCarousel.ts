import { html, nothing, PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import { keyed } from "lit/directives/keyed.js";
import '../button/UButton.js';
import '../icon/UIcon.js';

import { UElement } from "../UElement.js";
import { Locale } from "../../utilities/Locale.js";
import { HostAria } from "../../utilities/hostAria.js";
import type { UAutoScroll } from "../auto-scroll/UAutoScroll.js";
import { UNATTENDED_IDLE_MS } from "../../utilities/unattended.js";
import { styles } from "./UCarousel.styles.js";

import { delegate } from "../../utilities/listenInShadow.js";
import { enumeratedValues } from "../../utilities/enumerated.js";

/** 이 가운데 하나가 바뀌면 지금 장의 시간을 처음부터 다시 잰다. */
const AUTOPLAY_INPUTS = [
  'autoplay', 'autoplayInterval', 'autoplayWait', 'countdown', 'index', 'loop', 'slideCount', 'slidesPerView', 'unattended', 'rotationStopped', 'hovered',
];

/** 장이 보인 뒤 안의 `u-auto-scroll` 이 자리를 재고 처음으로 돌아가기까지 기다리는 시간 (ms). */
const SETTLE_MS = 100;

/** `root` 안의 `u-auto-scroll` — 장이 섀도 트리에 그리는 요소여도 찾는다. */
function scrollersIn(root: Element): UAutoScroll[] {
  return [root, ...root.querySelectorAll('*')].flatMap((el) => [
    ...(el.localName === 'u-auto-scroll' ? [el as UAutoScroll] : []),
    ...(el.shadowRoot ? [...el.shadowRoot.children].flatMap(scrollersIn) : []),
  ]);
}

/**
 * 여러 슬라이드를 전환하며 표시하는 캐러셀 컴포넌트입니다.
 *
 * @slot - 슬라이드로 표시할 콘텐츠 (각 자식 요소가 하나의 슬라이드)
 *
 * `autoplay` 이면 회전 제어 버튼(정지/시작)이 인디케이터 줄의 첫 자리에 그려진다. 포인터가 캐러셀 위에
 * 있는 동안은 잠시 멈추고, 키보드 초점이 안으로 들어오면 사용자가 다시 시작할 때까지 멈춘다
 * (WAI-ARIA APG Carousel · WCAG 2.2.2). 사용자가 동작 줄이기(`prefers-reduced-motion: reduce`)를
 * 켜 두었으면 정지 상태로 시작하고(시작 버튼으로 켤 수 있다), 보는 중에 그 설정이 켜지면 멈춘다. `unattended` 는 예외다 — 켤 사람이
 * 없으므로 계속 돌되, 장은 미끄러지지 않고 바로 바뀌며 진행 막대는 초 단위로 찬다.
 *
 * 장마다 머무는 시간이 다르면 슬라이드에 `data-interval`(ms)을 단다 — 없으면 `autoplay-interval`. `autoplay-wait` 는 장 안의
 * `u-auto-scroll` 이 끝까지 보일 때까지 그 장을 붙들어 둔다(머무는 시간은 그보다 짧아지지 않는다).
 *
 * `unattended` 는 아무도 앞에서 조작하지 않는 화면(벽걸이 보드 · 로비 · 키오스크)이다 — 전체 화면이면 마우스 커서가 늘 그 위에
 * 있으므로 포인터로는 멈추지 않고, 키보드 초점으로 멈춘 회전은 `resume-delay`(기본 30초) 동안 손대지 않으면 다시 돈다. 정지 버튼으로 멈춘 것은
 * 그대로 멈춰 있다(멈출 수단은 남는다 — 2.2.2).
 *
 * 보조기기에는 WAI-ARIA APG Carousel 구조로 나간다 — 호스트는 «캐러셀» 역할 설명을 단 영역(`region`), 각 슬라이드는
 * «슬라이드» 역할 설명과 «n / 전체» 이름을 단 그룹이다. 캐러셀의 이름은 호스트의 `aria-label` 로 준다(영역은 이름이
 * 있어야 랜드마크다). 슬라이드에 소비자가 이미 단 `role`·`aria-roledescription`·`aria-label` 은 덮지 않는다.
 *
 * 보이지 않는 장은 `inert` 다 — 화면 밖 장의 링크 · 단추가 Tab 순서와 읽기 순서에서 빠진다(소비자가 처음부터 단 `inert` 는 덮지 않는다).
 *
 * @event change - 보이는 장이 바뀌었다 — 사람(단추 · 점 · 끌기 · `next()`/`prev()`/`goTo()`)이든 자동 넘김이든. `detail` 은 새 순번 · 직전 순번 · `cause`(`user` · `autoplay`). `index` 를 대입하면 내지 않고, 거품을 일으키지 않는다(`u-tab-panel` 과 같다).
 * @csspart slides - 슬라이드 컨테이너
 * @csspart prev-button - 이전 버튼
 * @csspart next-button - 다음 버튼
 * @csspart indicator - 페이지네이션 컨테이너
 * @csspart dot - 페이지네이션 점 (`pagination-style="labels"` 이면 이름 칸)
 * @csspart dot-label - 이름 칸의 글자 (`labels` 일 때만)
 * @csspart dot-track - 이름 칸의 진행 막대 자리 (`labels` 일 때만)
 * @csspart dot-progress - 진행 막대의 채움 — 넘기는 동안 현재 칸이 간격만큼 차오른다 (`labels` 일 때만)
 * @csspart countdown - 다음 장까지 남은 초 (`countdown` 이고 `labels` 일 때만)
 * @csspart rotation-button - 자동 넘김 정지/시작 버튼 (`autoplay` 이고 넘길 장이 있을 때만, 인디케이터 안)
 */
@customElement('u-carousel')
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
export class UCarousel extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    paginationStyle: enumeratedValues<'dots' | 'labels'>()(['dots', 'labels']),
  };

  static styles = [super.styles, styles];
  
  /** 자동 재생 활성화 */
  @property({ type: Boolean, reflect: true }) autoplay = false;
  /** 자동 재생 간격 (ms) — 슬라이드에 단 `data-interval` 이 그 장의 시간을 따로 정한다 */
  @property({ type: Number, attribute: 'autoplay-interval' }) autoplayInterval = 3000;
  /** 장 안의 `u-auto-scroll` 이 끝까지 보일 때까지 넘기지 않는다 — 긴 목록이 있는 장은 그만큼 오래 머문다 */
  @property({ type: Boolean, reflect: true, attribute: 'autoplay-wait' }) autoplayWait = false;
  /** 다음 장까지 남은 초를 이름 칸 줄 끝에 적는다 (`pagination-style="labels"` 일 때만). 멈추면 멈췄다고 적는다 */
  @property({ type: Boolean, reflect: true }) countdown = false;
  /** 처음/끝에서 순환 이동 */
  @property({ type: Boolean, reflect: true }) loop = false;
  /** 이전/다음 내비게이션 버튼 표시 */
  @property({ type: Boolean, reflect: true }) navigation = false;
  /** 페이지 페이지네이션 표시 */
  @property({ type: Boolean, reflect: true }) pagination = false;
  /**
   * 페이지네이션 모양 — `dots`(기본, 슬라이드 위에 겹친 점) · `labels`(슬라이드 아래 줄에 각 슬라이드의 이름과 진행 막대).
   * `labels` 는 벽걸이 화면처럼 «지금 어느 장이고 다음은 무엇이며 언제 넘어가는가» 를 멀리서 읽어야 할 때다. 이름은 슬라이드에
   * 단 `aria-label` 이고(없으면 순번), 넘기는 동안 현재 칸의 막대가 `autoplay-interval` 만큼 차오른다.
   */
  @property({ type: String, reflect: true, attribute: 'pagination-style' }) paginationStyle: 'dots' | 'labels' = 'dots';
  /** 드래그로 슬라이드 이동 */
  @property({ type: Boolean, reflect: true }) draggable = false;
  /**
   * 아무도 조작하지 않는 화면 — 포인터가 위에 있어도 멈추지 않고, 키보드 초점으로 멈춘 회전은 `resume-delay`(기본 30초) 동안 손대지
   * 않으면 다시 돈다. 정지 버튼으로 멈춘 것은 그대로다. `u-auto-scroll` 의 같은 속성과 짝이다.
   */
  @property({ type: Boolean, reflect: true }) unattended = false;
  /** `unattended` 에서 키보드 초점으로 멈춘 회전이 다시 돌기까지 손대지 않은 시간 (ms). */
  @property({ type: Number, attribute: 'resume-delay' }) resumeDelay = UNATTENDED_IDLE_MS;
  /** 한 화면에 표시할 슬라이드 수 */
  @property({ type: Number, attribute: 'slides-per-view' }) slidesPerView = 1;
  /** 한 번에 이동할 슬라이드 수 */
  @property({ type: Number, attribute: 'slides-per-move' }) slidesPerMove = 1;
  /** 슬라이드 간 간격 (px) */
  @property({ type: Number }) gap = 0;
  /** 현재 활성 슬라이드 인덱스 */
  @property({ type: Number }) index = 0;

  @state() private slideCount = 0;
  @state() private isDragging = false;
  @state() private dragOffset = 0;
  /** 사용자가 회전을 멈췄다(정지 버튼, 또는 키보드 초점 진입). 다시 시작할 때까지 유지된다. */
  @state() private rotationStopped = false;
  /** 포인터가 캐러셀 위에 있다 — 그동안만 잠시 멈춘다(`unattended` 가 아닐 때). */
  @state() private hovered = false;
  /** 왜 멈췄는가 — `unattended` 에서 초점으로 멈춘 것만 손대지 않으면 다시 돈다. */
  private stopReason?: 'user' | 'focus' | 'motion';
  private idleTimer?: number;

  private autoplayTimer?: number;
  /** 지금 장을 보이기 시작한 시각 — 머무는 시간은 여기서 잰다. */
  private slideStart = 0;
  /** 지금 장이 머물 시간 전체(ms) — 진행 막대의 길이. 붙들어 둔 장은 도는 동안 다시 셈한다. */
  @state() private slideTotal = 0;
  /** 지금 장에서 이미 끝까지 보인 `u-auto-scroll`. */
  private readonly readThrough = new Set<EventTarget>();
  /** 다음 장까지 남은 초. */
  @state() private secondsLeft = 0;
  /** 호스트 역할(region · «캐러셀» 역할 설명)을 속성으로 — 소비자의 `role`·`aria-roledescription` 이 있으면 그것이 이긴다. */
  private readonly aria = new HostAria(this);
  /** 지금 슬롯에 꽂힌 슬라이드와, 그중 우리가 단 속성(소비자가 단 것은 여기 없다 — 덮지도 회수하지도 않는다). */
  private slides: Element[] = [];
  private readonly ownedSlideAttrs = new WeakMap<Element, string[]>();
  /** `prefers-reduced-motion: reduce` 질의 — 연결된 동안만 듣는다. */
  private reducedMotion?: MediaQueryList;
  private dragStartX = 0;
  private dragStartTime = 0;
  private pointerDown = false;

  /** 지금 자동으로 넘기고 있는가. */
  private get rotating() {
    return this.autoplay && this.canRotate && !this.rotationStopped && (this.unattended || !this.hovered);
  }

  /** 넘길 장이 있는가 — 순환하지 않으면 마지막 장에서 끝난다. */
  private get canRotate() {
    return this.pageCount > 1 && (this.loop || this.index < this.maxIndex);
  }

  private get showDots() {
    return this.pagination && this.pageCount > 1;
  }

  private get perView() { 
    return Math.max(1, this.slidesPerView); 
  }
  private get perMove() { 
    return Math.max(1, this.slidesPerMove);
  }
  private get maxIndex() { 
    return Math.max(0, this.slideCount - this.perView); 
  }
  private get pageCount() { 
    return this.maxIndex <= 0 
      ? 1 
      : Math.ceil(this.maxIndex / this.perMove) + 1;
  }
  private get currentPage() { 
    return this.index >= this.maxIndex 
      ? this.pageCount - 1 
      : Math.floor(this.index / this.perMove); 
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.aria.set('role', 'region');
    this.aria.set('aria-roledescription', Locale.getValue('carousel'));
    this.addEventListener('focusin', this.handleFocusIn);
    this.addEventListener('pointerenter', this.handlePointerEnter);
    this.addEventListener('pointerleave', this.handlePointerLeave);
    this.addEventListener('keydown', this.handleActivity);
    this.addEventListener('pointerdown', this.handleActivity);
    this.addEventListener('complete', this.handleContentComplete);
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.reducedMotion?.addEventListener('change', this.handleReducedMotionChange);
    // 떨어졌다 다시 붙으면 Lit 은 다시 그리지 않는다 — 멈춘 타이머를 여기서 잇는다.
    if (this.hasUpdated && this.rotating) {
      this.beginSlide();
      this.runAutoplay();
    }
  }

  disconnectedCallback(): void {
    this.stopAutoplay();
    this.reducedMotion?.removeEventListener('change', this.handleReducedMotionChange);
    this.reducedMotion = undefined;
    this.removeEventListener('focusin', this.handleFocusIn);
    this.removeEventListener('pointerenter', this.handlePointerEnter);
    this.removeEventListener('pointerleave', this.handlePointerLeave);
    this.removeEventListener('keydown', this.handleActivity);
    this.removeEventListener('pointerdown', this.handleActivity);
    this.removeEventListener('complete', this.handleContentComplete);
    this.clearIdle();
    super.disconnectedCallback();
  }

  protected willUpdate(changedProperties: PropertyValues): void {
    super.willUpdate(changedProperties);

    // 자동 넘김을 새로 켜면 이전의 «사용자가 멈춤» 은 잊는다 — 동작 줄이기를 켠 사용자에게는
    // 정지 상태로 시작한다(움직임은 사용자가 시작 버튼으로 고른다).
    if (changedProperties.has('autoplay') && this.autoplay) {
      this.rotationStopped = !!this.reducedMotion?.matches && !this.unattended;
      this.stopReason = this.rotationStopped ? 'motion' : undefined;
    }

    if (this.rotating && AUTOPLAY_INPUTS.some((name) => changedProperties.has(name))) this.beginSlide();

    if (changedProperties.has('slidesPerView')) {
      this.style.setProperty('--slides-per-view', String(this.perView));
    }
    if (changedProperties.has('gap')) {
      this.style.setProperty('--slide-gap', `${this.gap}px`);
    }
  }

  protected updated(changedProperties: PropertyValues): void {
    super.updated(changedProperties);

    if (changedProperties.has('index') || changedProperties.has('slideCount') || changedProperties.has('slidesPerView')) {
      this.syncInertSlides();
    }

    if (AUTOPLAY_INPUTS.some((name) => changedProperties.has(name))) {
      this.stopAutoplay();
      if (this.rotating) this.runAutoplay();
    }
  }

  render() {
    // The track moves toward the start side as the index grows: the sign of the travel comes from the reading direction
    // (`--_dir`: 1, or -1 in a right-to-left document); a finger's drag offset is already in screen terms and is not flipped.
    const travel = -(this.index * (100 / this.perView));
    const gapPx = this.gap > 0 ? -(this.index * this.gap / this.perView) : 0;
    const transform = `translateX(calc((${travel}% + ${gapPx}px) * var(--_dir, 1) + ${this.dragOffset}%))`;
    const style = `transform: ${transform}${this.isDragging ? '; transition: none' : ''}`;

    return html`
      <div class="slides-wrapper"
        @dragstart=${this.handleDragStart}
        @pointerdown=${this.draggable ? this.handlePointerDown : null}
        @pointermove=${this.draggable ? this.handlePointerMove : null}
        @pointerup=${this.draggable ? this.handlePointerUp : null}
        @pointerleave=${this.draggable ? this.handlePointerUp : null}>
        <div part="slides" class="slides" .style=${style}
          aria-live=${ifDefined(this.autoplay ? (this.rotating ? 'off' : 'polite') : undefined)}>
          <slot @slotchange=${this.handleSlotChange}></slot>
        </div>
      </div>

      <u-button part="prev-button" class="nav-button prev"
        ?hidden=${!this.navigation || (!this.loop && this.index <= 0)}
        appearance="plain"
        rounded
        aria-label=${Locale.getValue('previousSlide')}
        ${delegate('click', this.prev)}>
        <u-icon lib="internal" name="chevron-left"></u-icon>
      </u-button>
      <u-button part="next-button" class="nav-button next"
        ?hidden=${!this.navigation || (!this.loop && this.index >= this.maxIndex)}
        appearance="plain"
        rounded
        aria-label=${Locale.getValue('nextSlide')}
        ${delegate('click', this.next)}>
        <u-icon lib="internal" name="chevron-right"></u-icon>
      </u-button>

      <div part="indicator" class="indicator"
        ?hidden=${this.pageCount <= 1 || (!this.autoplay && !this.showDots)}>
        ${this.autoplay && this.pageCount > 1 ? html`
          <button part="rotation-button" class="rotation-button"
            aria-label=${Locale.getValue(this.rotationStopped ? 'startSlideRotation' : 'stopSlideRotation')}
            @click=${this.toggleRotation}>
            <u-icon lib="internal" name=${this.rotationStopped ? 'player-play-fill' : 'player-pause-fill'}></u-icon>
          </button>
        ` : nothing}
        ${!this.showDots ? nothing : this.paginationStyle === 'labels' ? this.renderLabels() : Array.from({ length: this.pageCount }, (_, i) => html`
          <button part="dot" class="dot"
            aria-label=${Locale.getValue('goToSlide', { n: i + 1 })}
            aria-current=${i === this.currentPage ? 'true' : 'false'}
            ?active=${i === this.currentPage}
            @click=${() => this.goTo(Math.min(i * this.perMove, this.maxIndex))}>
          </button>
        `)}
        ${this.countdown && this.autoplay && this.showDots && this.paginationStyle === 'labels' ? html`
          <span part="countdown" class="countdown">${this.rotating
            ? Locale.getValue('nextSlideIn', { n: this.secondsLeft })
            : this.canRotate ? Locale.getValue('slideRotationStopped') : nothing}</span>
        ` : nothing}
      </div>
    `;
  }

  /** 이름 칸 — 지나온 칸은 찬 막대, 현재 칸은 넘기는 동안 간격만큼 차오르는 막대(멈추면 빈 막대). */
  private renderLabels() {
    const current = this.currentPage;
    const total = this.slideTotal || this.slideInterval;
    // 동작 줄이기에서는 막대가 흐르지 않고 초마다 한 칸씩 찬다.
    const timing = this.reducedMotion?.matches ? `; animation-timing-function: steps(${Math.max(1, Math.round(total / 1000))})` : '';
    return Array.from({ length: this.pageCount }, (_, i) => {
      const fill = i === current && this.rotating
        // 장이 바뀌거나 다시 넘기기 시작하면 새 요소로 — 애니메이션이 처음부터 타이머와 함께 돈다.
        ? keyed(`${this.index}`, html`<span part="dot-progress" class="tab-fill running"
            .style=${`animation-duration: ${total}ms${timing}`}></span>`)
        : html`<span part="dot-progress" class="tab-fill" ?full=${i < current || (this.autoplay && !this.canRotate)}></span>`;
      return html`
        <button part="dot" class="tab"
          aria-current=${i === current ? 'true' : 'false'}
          ?active=${i === current}
          @click=${() => this.goTo(Math.min(i * this.perMove, this.maxIndex))}>
          <span part="dot-label" class="tab-label">${this.pageLabel(i)}</span>
          <span part="dot-track" class="tab-track">${fill}</span>
        </button>
      `;
    });
  }

  /** 한 칸의 이름 — 그 칸 첫 슬라이드에 소비자가 단 `aria-label`, 없으면 순번. */
  private pageLabel(page: number): string {
    const slide = this.slides[Math.min(page * this.perMove, this.maxIndex)];
    const ours = slide ? this.ownedSlideAttrs.get(slide)?.includes('aria-label') : true;
    return (!ours && slide?.getAttribute('aria-label')) || String(page + 1);
  }

  public prev = () => {
    const target = Math.max(0, this.index - this.perMove);
    if (target !== this.index) {
      this.goTo(target);
    } else if (this.loop) {
      this.goTo(Math.min((this.pageCount - 1) * this.perMove, this.maxIndex));
    }
  }

  public next = () => {
    const target = Math.min(this.maxIndex, this.index + this.perMove);
    if (target !== this.index) {
      this.goTo(target);
    } else if (this.loop) {
      this.goTo(0);
    }
  }

  public goTo = (index: number) => {
    if (index < 0 || index > this.maxIndex || index === this.index) return;
    const previousIndex = this.index;
    this.index = index;
    // 바깥(장마다 따라가는 제목 · 범례)이 지금 장을 알게 — 형제 `u-tab-panel` 과 같은 이름 · 같은 전파(거품 없음).
    this.fire<UCarouselChangeDetail>('change', {
      detail: { index, previousIndex, cause: this.moveCause },
      bubbles: false,
      composed: false,
    });
  }

  /** 지금 넘김을 일으킨 것 — 자동 넘김 타이머만 `autoplay` 로 바꾸고 곧바로 되돌린다. */
  private moveCause: UCarouselChangeDetail['cause'] = 'user';

  /** 지금 장이 머물 시간 — 그 장(여러 장이면 첫 보이는 장)의 `data-interval`, 없으면 `autoplay-interval`. */
  private get slideInterval(): number {
    const own = Number((this.slides[this.index] as HTMLElement | undefined)?.dataset?.interval);
    return own > 0 ? own : this.autoplayInterval;
  }

  /** 보이는 장 안의 `u-auto-scroll` 가운데 가장 오래 남은 것 — 끝까지 보일 때까지의 시간(ms). */
  private get contentRemaining(): number {
    const shown = this.slides.slice(this.index, this.index + this.perView);
    return Math.max(0, ...shown.flatMap((slide) => scrollersIn(slide)).filter((scroller) => !this.readThrough.has(scroller)).map((scroller) => scroller.remaining ?? 0));
  }

  /** 안의 상자가 끝까지 보였다 — 되감아 다시 도는 상자를 또 기다리지 않고 바로 다시 본다. */
  private handleContentComplete = (e: Event) => {
    this.readThrough.add(e.composedPath()[0]);
    if (!this.autoplayWait || this.autoplayTimer === undefined) return;
    this.stopAutoplay();
    this.runAutoplay();
  };

  /** 지금 장의 시간을 처음부터 잰다. */
  private beginSlide() {
    this.readThrough.clear();
    this.slideStart = performance.now();
    this.slideTotal = this.slideInterval;
    this.secondsLeft = Math.ceil(this.slideTotal / 1000);
  }

  /** 시간이 다 됐으면 넘기고, 아니면 남은 만큼(붙들거나 초를 적는 동안은 초마다) 뒤에 다시 본다. */
  private runAutoplay = () => {
    const elapsed = performance.now() - this.slideStart;
    const left = Math.max(this.slideInterval - elapsed, this.autoplayWait ? this.contentRemaining : 0);
    if (left <= 0) {
      this.autoplayTimer = undefined;
      this.moveCause = 'autoplay';
      try {
        this.next();
      } finally {
        this.moveCause = 'user';
      }
      return;
    }
    // 장이 막 보였을 때는 안의 상자가 아직 자리를 재기 전이다 — 곧 한 번 더 본다.
    const settling = this.autoplayWait && elapsed < SETTLE_MS;
    if (!settling) {
      this.slideTotal = Math.round(elapsed + left);
      this.secondsLeft = Math.ceil(left / 1000);
    }
    const step = settling ? SETTLE_MS : Math.max(50, left % 1000);
    this.autoplayTimer = window.setTimeout(this.runAutoplay, Math.ceil(this.autoplayWait || this.countdown ? Math.min(left, step) : left));
  };

  private stopAutoplay() {
    if (this.autoplayTimer) {
      clearTimeout(this.autoplayTimer);
      this.autoplayTimer = undefined;
    }
  }

  private handleSlotChange(e: Event) {
    const slot = e.target as HTMLSlotElement;
    const next = slot.assignedElements();
    for (const gone of this.slides) if (!next.includes(gone)) this.releaseSlide(gone);
    this.slides = next;
    next.forEach((slide, i) => this.labelSlide(slide, i, next.length));
    this.slideCount = next.length;
    if (this.index >= this.slideCount) {
      this.index = Math.max(0, this.slideCount - 1);
    }
  }

  /** 렌더 밖에서 적어 둔 로케일 문장(호스트 역할 설명 · 슬라이드 이름)을 새 로케일로 다시 적는다. */
  protected override localeChanged(): void {
    if (this.isConnected) this.aria.set('aria-roledescription', Locale.getValue('carousel'));
    this.slides.forEach((slide, i) => this.labelSlide(slide, i, this.slides.length));
    super.localeChanged();
  }

  /** 슬라이드를 «n / 전체» 이름의 그룹으로 — 처음 볼 때 비어 있던 속성만 우리 것으로 삼고, 그것만 갱신한다. */
  private labelSlide(slide: Element, i: number, total: number) {
    let owned = this.ownedSlideAttrs.get(slide);
    if (!owned) {
      owned = ['role', 'aria-roledescription', 'aria-label', 'inert'].filter((name) => !slide.hasAttribute(name));
      this.ownedSlideAttrs.set(slide, owned);
    }
    const values: Record<string, string> = {
      role: 'group',
      'aria-roledescription': Locale.getValue('slide'),
      'aria-label': Locale.getValue('slideOf', { n: i + 1, total }),
    };
    for (const name of owned) if (name in values) slide.setAttribute(name, values[name]);
  }

  /**
   * 보이지 않는 장을 `inert` 로 — 화면 밖 장의 링크 · 단추가 Tab 순서에 남고 읽기 순서에서 보이는 장과 섞이지 않게(APG Carousel).
   * 여러 장을 함께 보이면(`slides-per-view`) 그 범위 밖만. 소비자가 처음부터 단 `inert` 는 우리 것이 아니라 건드리지 않는다.
   */
  private syncInertSlides() {
    const from = this.index;
    const to = this.index + this.perView;
    this.slides.forEach((slide, i) => {
      if (!this.ownedSlideAttrs.get(slide)?.includes('inert')) return;
      slide.toggleAttribute('inert', i < from || i >= to);
    });
  }

  /** 슬롯을 떠난 슬라이드에서 우리가 단 속성을 걷는다. */
  private releaseSlide(slide: Element) {
    for (const name of this.ownedSlideAttrs.get(slide) ?? []) slide.removeAttribute(name);
    this.ownedSlideAttrs.delete(slide);
  }

  private handleDragStart = (e: Event) => {
    e.preventDefault();
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.pointerDown = true;
    this.dragStartX = e.clientX;
    this.dragOffset = 0;
    this.dragStartTime = Date.now();
    this.stopAutoplay();
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.pointerDown) return;
    const wrapper = e.currentTarget as HTMLElement;
    const offset = ((e.clientX - this.dragStartX) / wrapper.offsetWidth) * 100;

    if (!this.isDragging && Math.abs(e.clientX - this.dragStartX) > 5) {
      this.isDragging = true;
      wrapper.setPointerCapture(e.pointerId);
    }

    if (this.isDragging) {
      this.dragOffset = offset;
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (!this.pointerDown) return;
    const elapsed = Date.now() - this.dragStartTime;
    const absDrag = Math.abs(this.dragOffset);
    
    if (this.isDragging && (absDrag > 20 || (absDrag > 5 && elapsed < 300))) {
      // Dragging toward the start side goes on: left in a left-to-right page, right in a right-to-left one.
      if (this.dragOffset * (this.isRtl ? -1 : 1) < 0) this.next();
      else this.prev();
      this.addEventListener('click', this.handleClickCancel, { 
        capture: true, 
        once: true 
      });
    }
    
    if (this.isDragging) {
      const wrapper = e.currentTarget as HTMLElement;
      wrapper.releasePointerCapture(e.pointerId);
    }

    this.pointerDown = false;
    this.isDragging = false;
    this.dragOffset = 0;
    this.stopAutoplay();
    if (this.rotating) {
      this.beginSlide();
      this.runAutoplay();
    }
  };

  /** 자동 넘김을 멈추거나 다시 시작한다 — 정지 버튼을 누른 것과 같다. 화면의 단축키(Space)가 부른다. */
  public toggleRotation = (): void => {
    if (this.rotationStopped) this.startRotation();
    else this.stopRotation();
  };

  /** 자동 넘김을 다시 시작한다 — 정지 버튼 · 초점 · 동작 줄이기로 멈춘 것 모두(`autoplay` 일 때만 돈다). */
  public startRotation(): void {
    this.clearIdle();
    this.stopReason = undefined;
    this.rotationStopped = false;
  }

  /** 자동 넘김을 멈춘다 — 정지 버튼과 같다(`unattended` 에서도 저절로 다시 돌지 않는다). */
  public stopRotation(): void {
    this.clearIdle();
    this.stopReason = 'user';
    this.rotationStopped = true;
  }

  /** `unattended` 에서 초점으로 멈췄으면, 손대지 않고 `resumeDelay` 가 지나면 다시 돈다 — 키 · 포인터를 누를 때마다 다시 잰다. */
  private scheduleIdleResume() {
    this.clearIdle();
    if (!this.unattended || this.stopReason !== 'focus') return;
    this.idleTimer = window.setTimeout(() => {
      this.idleTimer = undefined;
      if (this.unattended && this.stopReason === 'focus') {
        this.stopReason = undefined;
        this.rotationStopped = false;
      }
    }, this.resumeDelay);
  }

  private clearIdle() {
    if (this.idleTimer !== undefined) window.clearTimeout(this.idleTimer);
    this.idleTimer = undefined;
  }

  private handleActivity = () => {
    if (this.idleTimer !== undefined) this.scheduleIdleResume();
  };

  /** 키보드 초점이 들어오면 멈춘다 — 포인터로 누른 초점은 멈추지 않는다(누른 버튼이 정지 버튼이면 그 클릭이 결정한다). */
  private handleFocusIn = (e: FocusEvent) => {
    if (!this.autoplay) return;
    const origin = e.composedPath()[0];
    if (origin instanceof Element && origin.matches(':focus-visible') && this.stopReason !== 'user') {
      this.rotationStopped = true;
      this.stopReason = 'focus';
      this.scheduleIdleResume();
    }
  };

  /** 보는 중에 동작 줄이기가 켜지면 멈춘다. 꺼질 때는 다시 시작하지 않는다 — 멈춘 것을 움직이게
   *  하는 것은 사용자의 몫이다. */
  private handleReducedMotionChange = (e: MediaQueryListEvent) => {
    this.requestUpdate();
    if (e.matches && this.autoplay && !this.unattended) {
      this.clearIdle();
      this.rotationStopped = true;
      this.stopReason = 'motion';
    }
  };

  private handlePointerEnter = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') this.hovered = true;
  };

  private handlePointerLeave = () => {
    this.hovered = false;
  };

  private handleClickCancel = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
}

/** `<u-carousel>` 의 `change` detail. */
export interface UCarouselChangeDetail {
  /** 지금 장(첫 보이는 장)의 순번. */
  index: number;
  /** 바뀌기 전 순번. */
  previousIndex: number;
  /** 사람이 넘겼는가(단추 · 점 · 끌기 · 메서드) · 자동 넘김인가. */
  cause: 'user' | 'autoplay';
}

/** Events `<u-carousel>` dispatches. */
export interface UCarouselEventMap {
  /** The shown slide changed — by a person (buttons, dots, drag, `next()`/`prev()`/`goTo()`) or by autoplay. Not when `index` is set. Does not bubble. */
  'change': CustomEvent<UCarouselChangeDetail>;
}

/** Typed listeners for {@link UCarouselEventMap} — element-scoped, the DOM's own pattern (`HTMLMediaElementEventMap`). */
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
export interface UCarousel {
  addEventListener<K extends keyof UCarouselEventMap>(type: K, listener: (this: UCarousel, ev: UCarouselEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void;
  addEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: UCarousel, ev: HTMLElementEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
  removeEventListener<K extends keyof UCarouselEventMap>(type: K, listener: (this: UCarousel, ev: UCarouselEventMap[K]) => unknown, options?: boolean | EventListenerOptions): void;
  removeEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: UCarousel, ev: HTMLElementEventMap[K]) => unknown, options?: boolean | EventListenerOptions): void;
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void;
}

declare global {
  interface HTMLElementTagNameMap {
    'u-carousel': UCarousel;
  }
}

