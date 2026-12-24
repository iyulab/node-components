import { CSSResultGroup, PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';

import { computePosition, offset, shift, flip, autoPlacement, autoUpdate, arrow, hide, getOverflowAncestors } from '@floating-ui/dom';
import type { OffsetOptions, Placement, VirtualElement } from '@floating-ui/dom';

import { getParentElement, querySelectorAllWithin } from '../utilities/elements.js';
import { RestEvents, settled } from '../utilities/settled.js';
import { UElement } from './UElement.js';
import { styles } from './UFloatingElement.styles.js';
import { ShowEventDetail } from '../events/ShowEvent.js';
import { HideEventDetail } from '../events/HideEvent.js';
import { enumeratedValues } from "../utilities/enumerated.js";
import { setCustomState } from "../utilities/customState.js";

export type FloatingStrategy = 'absolute' | 'fixed';

/**
 * UFloatingElement는 팝오버, 툴팁 등 화면에 떠 있는 엘리먼트를 구현하기 위한 기본 클래스입니다.
 * 이 클래스를 상속하여 커스텀 팝오버 컴포넌트를 만들 수 있습니다.
 *
 * @event show - 엘리먼트가 표시되기 전에 발생합니다. 이벤트 핸들러에서 false를 반환하면 표시가 취소됩니다.
 * @event hide - 엘리먼트가 숨겨지기 전에 발생합니다. 이벤트 핸들러에서 false를 반환하면 숨김이 취소됩니다.
 * @event after-show - 열림 전환까지 끝난 뒤 발생합니다(취소 불가). 전환이 없으면 열린 직후 납니다.
 * @event after-hide - 닫힘 전환까지 끝나 화면에 남은 것이 없을 때 발생합니다(취소 불가). 내용을 비우거나 요소를 지울 자리입니다.
 *
 * @attr {boolean} anchor-hidden - **읽기 전용 파생 상태**(설정하지 마세요). 앵커가 클리핑
 *   영역(스크롤 컨테이너·뷰포트) 밖으로 완전히 벗어난 동안 자동으로 붙습니다. 이때 엘리먼트는
 *   숨겨지지만 **닫히지는 않으며**(`open` 유지), 앵커가 다시 보이면 그대로 복귀합니다.
 *   스타일 훅으로 사용할 수 있습니다: `my-popover[anchor-hidden] { … }`
 */
export class UFloatingElement extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    strategy: enumeratedValues<FloatingStrategy>()(['absolute', 'fixed']),
  };

  static styles: CSSResultGroup = [ super.styles, styles ];
  
  /** 
   * 현재 엘리먼트가 보여지는지 여부입니다. 
   * 
   * @default false
   */
  @property({ type: Boolean, reflect: true }) open: boolean = false;

  /**
   * 엘리먼트가 비활성화 상태인지 여부입니다.
   * true일 경우 엘리먼트가 표시되지 않고, 앵커와의 상호작용도 발생하지 않습니다.
   * 
   * @default false
   */
  @property({ type: Boolean, reflect: true }) disabled: boolean = false;

  /** 
   * 앵커 엘리먼트를 찾기 위한 CSS 선택자입니다. querySelector를 사용하여 DOM에서 대상을 검색합니다.
   * 
   * @remarks
   * - `id`로 찾기: "#target-id"
   * - `class`로 찾기: ".target-class"
   * - `태그명`으로 찾기: "target-tag-name"
   * - `속성`으로 찾기: "[data-role='target']"
   */
  @property({ type: String, reflect: true }) for?: string;

  /** 
   * 현재 엘리먼트의 위치 결정 전략입니다.
   * 
   * @remarks
   * - `absolute`: 엘리먼트가 문서 흐름에 따라 배치됩니다.
   * - `fixed`: 엘리먼트가 뷰포트에 고정되어 스크롤과 무관하게 위치합니다. 
   */
  @property({ type: String, reflect: true }) strategy: FloatingStrategy = 'absolute';

  /**
   * 대상 엘리먼트로부터의 배치 위치입니다.
   * 지정하지 않으면 자동으로 가장 적절한 위치가 선택됩니다.
   *
   * @remarks
   * 지정한 변(side)에 공간이 없으면 자동으로 다른 변으로 전환됩니다(floating-ui의
   * `flip` 미들웨어가 `placement`를 지정했을 때 항상 함께 적용됩니다 — 별도
   * 옵션으로 끌 수 없습니다). 전환 순서는 **같은 축의 반대 변이 먼저**이고, 그쪽에도
   * 공간이 없을 때만 **수직 축**으로 넘어갑니다 — 예를 들어 `right-end`는
   * `left-end` → `top-end`/`bottom-end` 순으로 시도합니다. 트리거가 넓어(예:
   * 전체 폭 사이드바 항목) 좌·우 어느 쪽에도 공간이 없는 경우가 이 마지막 단계가
   * 필요한 자리입니다. `shift`는 이 전환과 별개로, 전환된(또는 지정된) 변
   * **안에서** 교차축 위치만 보정합니다.
   *
   * @default undefined
   */
  @property({ type: String }) placement?: Placement;

  /**
   * 대상 엘리먼트로부터의 픽셀 단위의 간격입니다.
   * 상세 간격 조정을 위한 { mainAxis, crossAxis } 형태의 객체도 허용합니다.
   * 
   * @default 0
   */
  @property({ type: Number }) offset: OffsetOptions = 0;

  /**
   * 지정된(또는 `flip`으로 전환된) 배치 변 **안에서** 교차축 위치를 자동으로
   * 보정할지 여부입니다 — 그 변 자체에 공간이 없어 반대 변으로 넘어가는 것은
   * `placement` 설명의 `flip` 동작이 담당합니다.
   *
   * @default false
   */
  @property({ type: Boolean }) shift: boolean = false;

  /**
   * 화살표를 표시할지 여부입니다. true로 설정하면 화살표 요소가 root 내부에 추가됩니다.
   *
   * @default false
   */
  @property({ type: Boolean }) arrow: boolean = false;


  /**
   * 엘리먼트가 표시되기 전 지연 시간(ms)입니다.
   *
   * @attr {number} show-delay - HTML에서는 이 kebab-case 이름으로만 반영됩니다
   *   (`showDelay`로 적으면 조용히 무시됩니다).
   * @default 0
   */
  @property({ type: Number, attribute: 'show-delay' }) showDelay: number = 0;

  /**
   * 엘리먼트가 숨겨지기 전 지연 시간(ms)입니다.
   *
   * @attr {number} hide-delay - HTML에서는 이 kebab-case 이름으로만 반영됩니다
   *   (`hideDelay`로 적으면 조용히 무시됩니다).
   * @default 0
   */
  @property({ type: Number, attribute: 'hide-delay' }) hideDelay: number = 0;

  /** 연결된 엘리먼트 입니다. 기본으로 부모 엘리먼트가 포함됩니다. */
  @state() anchors?: HTMLElement[];

  /** 현재 위치에 연결된 타겟 엘리먼트입니다. */
  protected targetEl?: HTMLElement | VirtualElement;
  /** arrow를 사용할 때 만들어지는 화살표 엘리먼트입니다. */
  protected arrowEl?: HTMLElement;

  // 자동 위치 업데이트 정리 함수
  private cleanup: (() => void) | null = null;
  // 진행 중인 track() 을 무효화하기 위한 세대 번호
  private trackSeq = 0;
  // `anchor-hidden` 이 선 동안 다음 프레임 재측정을 기다리는 rAF 핸들(0 = 없음)
  private hiddenFrame = 0;
  // 딜레이 타이머
  private showTimer?: number;
  private hideTimer?: number;

  /** `:state(parked)` 를 싣는다 — 닫힌 동안 레이아웃에서 빠진다(아래 `park()`). */
  private readonly floatingInternals: ElementInternals | undefined =
    typeof this.attachInternals === 'function' ? this.attachInternals() : undefined;
  private parkSeq = 0;
  /** `after-show` · `after-hide` — 전환이 끝난 자리에서 낸다. */
  private readonly rest = new RestEvents(this);
  /** The element set `popover` itself (and so takes it away) — an author's own `popover` is left alone. */
  private ownsPopover = false;
  /** The array `findAnchors()` set — tells anchors looked up here from anchors set by code. */
  private foundAnchors?: HTMLElement[];

  connectedCallback(): void {
    super.connectedCallback();
    if (!this.open) this.setParked(true);

    // Anchors found from `for` or the parent are looked up again: the element may stand somewhere else now. Anchors set by
    // code are kept. Either way it is a new array, so subclasses attach again what they let go of on disconnect.
    if (!this.anchors || this.anchors.length === 0 || this.anchors === this.foundAnchors) this.findAnchors();
    else this.anchors = [...this.anchors];
  }

  disconnectedCallback(): void {
    this.untrack();
    this.lower();
    clearTimeout(this.showTimer);
    clearTimeout(this.hideTimer);
    this.showTimer = undefined;
    this.hideTimer = undefined;
    super.disconnectedCallback();
  }

  protected willUpdate(changedProperties: PropertyValues): void {
    super.willUpdate(changedProperties);

    // for 변경시 앵커 엘리먼트 갱신
    if (changedProperties.has('for')) {
      this.findAnchors();
    }
    // arrow 변경시 화살표 엘리먼트 토글
    if (changedProperties.has('arrow')) {
      this.toggleArrowElement(this.arrow);
    }
  }

  protected updated(changedProperties: PropertyValues): void {
    super.updated(changedProperties);

    // `open` 을 `show()`/`hide()` 를 거치지 않고 직접 바꾼 경우(선언적 `open` 속성, 부모가
    // 상태로 바인딩한 `?open=`, 키보드로 하위 메뉴 펼치기) — 그때도 배치와 추적은 있어야 한다.
    // `show()` 는 `open` 을 켜기 전에 추적을 시작하므로 그 경로에서는 여는 분기가 돌지 않는다.
    // 닫는 분기는 조건 없이 끊는다 — 계산이 아직 끝나지 않은(추적이 걸리기 전) 채 닫혀도 무효화해야 한다.
    if (!changedProperties.has('open')) return;
    if (this.open) {
      this.unpark();
      void this.rest.changed();
    } else {
      // 레이아웃에서 빠진 뒤에 알린다 — 듣는 쪽이 재는 화면에 닫힌 상자가 남아 있지 않게.
      void this.rest.changed(this.parkWhenSettled());
    }
    if (this.open && this.cleanup === null) {
      const target = this.targetEl ?? this.anchors?.[0];
      if (target) void this.track(target);
    } else if (!this.open) {
      this.untrack();
      this.targetEl = undefined;
    }
  }

  /**
   * 닫힌 떠 있는 요소는 레이아웃에서 빠진다(`:state(parked)` → `display: none`). `visibility: hidden` 인 절대 위치 상자도
   * 스크롤 컨테이너의 넘침에 들어가, 한 번도 열리지 않은 툴팁(폭 수백 px)이 앵커 옆에 남아 세로 목록에 가로 스크롤바를
   * 만들었다. 닫힘 전환이 끝난 뒤에 빼고(페이드는 그대로), 열거나 재기 전에 꺼낸다.
   */
  private setParked(parked: boolean) {
    // `states` 가 없는 엔진에서는 아무것도 하지 않는다 — 종전처럼 상자를 남긴다.
    setCustomState(this.floatingInternals, 'parked', parked);
  }

  private unpark() {
    this.parkSeq++;
    this.setParked(false);
    this.raise();
  }

  /**
   * Puts the element in the top layer (`popover="manual"` + `showPopover()`) while it is shown or measured. Its
   * `z-index` only counts inside the nearest stacking context, so an anchor under a sticky header, a pinned column or a
   * scrolling box drew it beneath them; and an ancestor with a `transform` became the containing block of
   * `position: fixed`. In the top layer neither holds. Where the popover API is missing the element stays where it is.
   */
  private raise() {
    if (typeof this.showPopover !== 'function' || !this.isConnected) return;
    if (!this.hasAttribute('popover')) {
      this.setAttribute('popover', 'manual');
      this.ownsPopover = true;
    }
    if (this.ownsPopover && !this.matches(':popover-open')) {
      try { this.showPopover(); } catch { /* not in a document that shows popovers */ }
    }
  }

  /** Leaves the top layer — after the closing fade, so the fade does not drop under what covered it. */
  private lower() {
    if (!this.ownsPopover) return;
    if (this.matches(':popover-open')) {
      try { this.hidePopover(); } catch { /* already hidden */ }
    }
    this.removeAttribute('popover');
    this.ownsPopover = false;
  }

  /** In the top layer the containing block is the viewport: measure as `fixed` whatever `strategy` says. */
  private get effectiveStrategy(): FloatingStrategy {
    return this.ownsPopover && this.matches(':popover-open') ? 'fixed' : this.strategy;
  }

  private async parkWhenSettled() {
    const seq = ++this.parkSeq;
    await settled(this);
    if (seq !== this.parkSeq || this.open || this.cleanup !== null || this.showTimer) return;
    this.setParked(true);
    this.lower();
  }

  /** 자동 위치 추적을 끊고, 계산 중인 track() 이 뒤늦게 추적을 걸지 못하게 한다. */
  private untrack() {
    this.trackSeq++;
    if (this.hiddenFrame) {
      cancelAnimationFrame(this.hiddenFrame);
      this.hiddenFrame = 0;
    }
    if (this.cleanup !== null) {
      this.cleanup();
      this.cleanup = null;
    }
  }

  /** `anchor-hidden` 이 서 있는 동안 다음 프레임에 다시 잰다. 추적이 끊기거나 속성이 풀리면 멈춘다. */
  private recheckWhileHidden(target: Element | VirtualElement) {
    if (this.hiddenFrame) return;
    const seq = this.trackSeq;
    this.hiddenFrame = requestAnimationFrame(() => {
      this.hiddenFrame = 0;
      if (seq !== this.trackSeq || !this.hasAttribute('anchor-hidden')) return;
      // 열려 있지도, 열리길 기다리지도 않는 채 불린 재배치(추적 없이 외부에서 부른 경우)는 이어 재지 않는다.
      if (!this.open && !this.showTimer) return;
      void this.reposition(target);
    });
  }

  /** 타겟 기준으로 위치를 계산하고, 스크롤·리사이즈를 따라 재배치하도록 추적을 건다. */
  private async track(target: Element | VirtualElement) {
    this.untrack();
    const seq = this.trackSeq;
    await this.reposition(target);
    // 계산을 기다리는 사이 닫혔거나(untrack) 다른 타겟으로 다시 불렸다면 추적을 걸지 않는다.
    if (seq !== this.trackSeq) return;
    const update = () => { void this.reposition(target); };
    const stopAutoUpdate = autoUpdate(target, this, update);
    const stopClipObserve = this.observeClippingAncestors(target, update);
    this.cleanup = () => { stopAutoUpdate(); stopClipObserve(); };
    this.targetEl = target;
  }

  /**
   * 앵커를 가리는 조상(overflow 클리핑)의 크기 변화를 따라 다시 잰다. `autoUpdate` 는 앵커·떠 있는 상자의 크기와
   * 스크롤·리사이즈만 보므로, 클리핑 조상이 커지거나(접힌 절이 펼쳐짐) 줄어 앵커가 가려지거나 드러나도 앵커 자신은
   * 움직이지 않으면 아무 신호가 없다 — 가려진 순간에 붙은 `anchor-hidden` 이 앵커가 다 드러난 뒤에도 남아 열린 팝업이
   * 보이지 않았다.
   */
  private observeClippingAncestors(target: Element | VirtualElement, update: () => void): () => void {
    if (typeof ResizeObserver === 'undefined') return () => {};
    const context = target instanceof Element ? target : target.contextElement;
    if (!context) return () => {};
    const observer = new ResizeObserver(update);
    for (const ancestor of getOverflowAncestors(context)) {
      if (ancestor instanceof Element) observer.observe(ancestor);
    }
    return () => observer.disconnect();
  }

  /** 
   * 현재 엘리먼트를 표시합니다.
   * 
   * @param target - 위치 계산에 사용할 타겟 엘리먼트입니다.
   * @returns 표시 성공 여부를 나타내는 Promise입니다.
   */
  public async show(target: Element | VirtualElement): Promise<boolean> {
    if (this.disabled) return false;

    // hide 타이머가 있으면 취소
    if (this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = undefined;
    }
    // 이미 대기 중이면 무시
    if (this.showTimer) return true;

    await this.track(target);
    if (this.open) return true;

    if (this.fire<ShowEventDetail>('show', { bubbles: false, composed: false })) {
      // show 딜레이 적용
      if (this.showDelay > 0) {
        this.showTimer = window.setTimeout(() => {
          this.showTimer = undefined;
          this.open = true;
        }, this.showDelay);
      } else {
        this.open = true;
      }
      return true;
    }
    return false;
  };

  /** 
   * 현재 엘리먼트를 숨깁니다.
   * 
   * @returns 숨김 성공 여부를 나타내는 Promise입니다.
   */
  public async hide(): Promise<boolean> {
    if (this.disabled) return false;

    // show 타이머가 있으면 취소
    if (this.showTimer) {
      clearTimeout(this.showTimer);
      this.showTimer = undefined;
    }
    // 이미 대기 중이면 무시
    if (this.hideTimer) return true;
    this.untrack();

    // 타겟 엘리먼트 초기화
    await this.updateComplete;
    this.targetEl = undefined;
    // 열리기 전(show-delay 대기 중)에 거둔 경우 — 재려고 꺼낸 상자를 다시 넣는다.
    if (!this.open) { void this.parkWhenSettled(); return true; }

    if (this.fire<HideEventDetail>('hide', { bubbles: false, composed: false })) {
      // hide 딜레이 적용
      if (this.hideDelay > 0) {
        this.hideTimer = window.setTimeout(() => {
          this.hideTimer = undefined;
          this.open = false;
        }, this.hideDelay);
      } else {
        this.open = false;
      }
      return true;
    }
    return false;
  };
  
  /** 
   * `@floating-ui/dom` 를 이용하여 위치를 계산하고 style 을 적용합니다. 
   * 
   * @param target - 위치 계산에 사용할 타겟 엘리먼트입니다.
   */
  public async reposition(target: Element | VirtualElement) {
    // 재려면 상자가 있어야 한다 — 닫혀 빠져 있던 요소를 꺼낸다.
    this.unpark();
    // strategy(absolute/fixed)에 따라 containing block이 달라져 CSS %가 앵커 크기와
    // 어긋날 수 있어(예: fixed는 뷰포트 기준), 앵커의 실제 픽셀 크기를 변수로 노출한다.
    const targetRect = target.getBoundingClientRect();
    this.style.setProperty('--anchor-width', `${targetRect.width}px`);
    this.style.setProperty('--anchor-height', `${targetRect.height}px`);

    const position = await computePosition(target, this, {
      strategy: this.effectiveStrategy,
      placement: this.placement,
      middleware: [
        offset(this.offset),
        shift({ mainAxis: this.shift }),
        // `fallbackAxisSideDirection: 'start'` — 같은 축의 반대 변까지 실패했을 때만
        // 수직 축(top/bottom)을 후보에 «추가»한다. floating-ui 는 현재 배치가 넘치지
        // 않으면 다음 후보를 아예 보지 않으므로(core 1.8.0 `flip`), 이 옵션은 지금
        // 잘 동작하는 경우를 바꾸지 않는다 — **화면 밖으로 나가던 경우에만** 작동한다.
        // 이것이 없으면 트리거가 넓어 좌·우 어느 쪽에도 공간이 없을 때 `flip()` 이
        // 원래 배치로 되돌아가 팝오버가 뷰포트를 벗어난다.
        this.placement ? flip({ fallbackAxisSideDirection: 'start' }) : autoPlacement(),
        ...(this.arrowEl ? [arrow({ element: this.arrowEl })] : []),
        // hide 는 배치가 확정된 뒤 판정해야 하므로 반드시 마지막에 온다.
        hide(),
      ],
    });

    const side = position.placement.split('-')[0] as 'top' | 'bottom' | 'left' | 'right';
    const sideConfig = {
      top: {
        transform: 'center bottom',
        aside: 'bottom',
        clipPath: 'polygon(0 0, 100% 0, 50% 70%)',
      },
      bottom: {
        transform: 'center top',
        aside: 'top',
        clipPath: 'polygon(50% 30%, 100% 100%, 0 100%)',
      },
      left: {
        transform: 'right center',
        aside: 'right',
        clipPath: 'polygon(0 0, 70% 50%, 0 100%)',
      },
      right: {
        transform: 'left center',
        aside: 'left',
        clipPath: 'polygon(100% 0, 100% 100%, 30% 50%)',
      },
    } as const;
    const config = sideConfig[side];

    Object.assign(this.style, {
      left: `${position.x}px`,
      top: `${position.y}px`,
      transformOrigin: config.transform,
    });

    // 앵커가 클리핑 영역 밖으로 완전히 벗어나면 팝오버를 숨긴다(닫지는 않는다 — 앵커가
    // 다시 보이면 autoUpdate 의 다음 재배치에서 속성이 해제되어 그대로 복귀한다).
    // `scroll` dismiss 가 실앵커를 더 이상 닫지 않게 된 뒤 드러난 케이스로, 특히
    // strategy="fixed" 는 overflow 조상에 클립되지 않아 팝오버만 남는다.
    const anchorHidden = !!position.middlewareData.hide?.referenceHidden;
    this.toggleAttribute('anchor-hidden', anchorHidden);
    // 가려졌다는 판정은 «그 순간의 측정» 이라, 이후 신호가 없으면(조상 크기도 앵커 크기도 불변인 채 앵커만 위쪽 내용이
    // 줄어 들어오는 경우 — 라우트 직후 절이 채워지는 중) 열린 팝업이 보이지 않은 채 남는다. 가려진 동안만 프레임마다 다시 잰다.
    if (anchorHidden) this.recheckWhileHidden(target);

    const arrowData = position.middlewareData.arrow;
    if (!this.arrowEl || !arrowData) return;

    Object.assign(this.arrowEl.style, {
      left: arrowData.x != null ? `${arrowData.x}px` : '',
      top: arrowData.y != null ? `${arrowData.y}px` : '',
      right: '',
      bottom: '',
      [config.aside]: `-${this.arrowEl.offsetWidth - 1}px`,
      clipPath: config.clipPath,
    });
  }

  /** 
   * 이벤트에서 사용할 가상 타겟 엘리먼트를 생성합니다. 
   * 
   * @param event - 마우스 이벤트 객체입니다.
   * @returns 가상 타겟 엘리먼트입니다.
   */
  protected createVirtualTarget(event: MouseEvent | PointerEvent): VirtualElement {
    return {
      getBoundingClientRect: () => ({
        width: 0, 
        height: 0,
        x: event.clientX, 
        y: event.clientY,
        top: event.clientY, 
        left: event.clientX,
        right: event.clientX, 
        bottom: event.clientY,
      }),
    };
  }

  /** arrow 속성의 변경에 따라 화살표 요소를 추가 또는 제거하는 메서드입니다. */
  private toggleArrowElement(enabled: boolean) {
    if (enabled) {
      if (this.arrowEl) return;
      this.arrowEl = document.createElement('div');
      this.arrowEl.id = 'arrow';
      this.renderRoot.appendChild(this.arrowEl);
    } else {
      if (!this.arrowEl) return;
      this.renderRoot.removeChild(this.arrowEl);
      this.arrowEl = undefined;
    }
  }

  private findAnchors() {
    this.foundAnchors = this.getAnchors(this.for);
    this.anchors = this.foundAnchors;
  }

  /** 쿼리 선택자를 사용하여 앵커 엘리먼트를 찾습니다. */
  private getAnchors(selectors?: string) {
    if (selectors) {
      const anchors = querySelectorAllWithin(this, selectors);
      return Array.from(anchors);
    } else {
      const parent = getParentElement(this);
      return parent ? [parent] : [];
    }
  }
}