import { html, PropertyValues } from "lit";
import { customElement, property } from "lit/decorators.js";

import { arrayAttrConverter } from "../../utilities/converters.js";
import { containsRendered, isCoarsePointer } from "../../utilities/elements.js";
import { UFloatingElement } from "../UFloatingElement.js";
import { OverlayManager } from "../../utilities/OverlayManager.js";
import { styles } from "./UPopover.styles.js";
import { enumeratedValues } from "../../utilities/enumerated.js";

const FOCUSABLE = 'a, button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * 슬롯에 꽂힌 요소와 **그 자손**(안쪽 `<slot>` 에 다시 꽂힌 요소까지)에서 포커스 가능한 것을 문서 순서로 모은다 —
 * `autofocus`·`focusTo()` 가 약속하는 «내부의» 포커스 가능한 요소. 종전에는 꽂힌 요소 자신만 봐서, 감싼 요소
 * (`<div>`) 안의 입력은 찾지 못하고 팝오버 자신에 포커스했다. `disabled`·`hidden` 인 요소는 하위 전체를 건너뛴다.
 */
function collectFocusables(elements: Element[], out: HTMLElement[]): void {
  for (const el of elements) {
    if (!(el instanceof HTMLElement)) continue;
    if (el.hasAttribute('disabled') || el.hasAttribute('hidden')) continue;
    if (el instanceof HTMLSlotElement) {
      collectFocusables(el.assignedElements({ flatten: true }), out);
      continue;
    }
    if (el.matches(FOCUSABLE)) out.push(el);
    collectFocusables(Array.from(el.children), out);
  }
}

export type PopoverTrigger = 'click' | 'contextmenu' | 'hover' | 'focus' | 'manual';
export type PopoverDismiss = 'click' | 'escape' | 'scroll' | 'resize';

/**
 * 앵커 요소에 연결된 플로팅 팝오버 컴포넌트입니다.
 * trigger와 dismiss 속성으로 드롭다운 메뉴, 컨텍스트 메뉴 등을 구현할 수 있습니다.
 *
 * @slot - 팝오버 내부 콘텐츠
 *
 * @event show - 팝오버가 표시되기 직전 발생 (취소 가능)
 * @event hide - 팝오버가 닫히기 직전 발생 (취소 가능)
 * @event after-show - 팝오버가 열리고 전환까지 끝난 뒤 발생 (취소 불가)
 * @event after-hide - 팝오버가 닫히고 전환까지 끝나 화면에 남은 것이 없을 때 발생 (취소 불가)
 */
@customElement('u-popover')
export class UPopover extends UFloatingElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    trigger: enumeratedValues<PopoverTrigger>()(['click', 'contextmenu', 'hover', 'focus', 'manual']),
  };

  static styles = [ super.styles, styles ];

  private static readonly SAFE_TIMER_DELAY = 200;

  /** 열릴 때 내부의 첫 번째 포커스 가능한 요소에 자동 포커스 */
  @property({ type: Boolean, reflect: true }) autofocus: boolean = false;

  /**
   * 팝오버를 여는 트리거 방식
   * - `click`: 클릭으로 열기
   * - `contextmenu`: 우클릭으로 열기
   * - `hover`: 마우스 오버 시 열기
   * - `focus`: 포커스 시 열기
   * - `manual`: 프로그래밍 방식으로만 열기
   */
  @property({ type: String, reflect: true }) trigger: PopoverTrigger = 'click';

  /**
   * 팝오버를 닫는 조건 (쉼표 구분하여 복수 지정 가능)
   * - `click`: 외부 클릭 시 닫기
   * - `escape`: Escape 키 시 닫기
   * - `scroll` / `resize`: 뷰포트 기하 변화로 **앵커가 의미를 잃을 때** 닫기 — 즉
   *   `contextmenu` 처럼 좌표 기반 가상 앵커에 붙은 경우에만 닫는다. 실제 엘리먼트에 앵커된
   *   팝오버는 `autoUpdate` 가 스크롤·리사이즈를 따라 재배치하므로 닫지 않는다
   *   (`isCoordinateAnchored` 참조).
   */
  @property({
    type: Array,
    reflect: true,
    converter: arrayAttrConverter<PopoverDismiss>(),
  })
  dismiss: PopoverDismiss[] = ['click', 'escape', 'scroll', 'resize'];

  /** 닫기 조건에 포함시킬 이벤트 목록 (쉼표 구분) */
  @property({
    type: Array,
    reflect: true,
    attribute: 'dismiss-event',
    converter: arrayAttrConverter<string>(),
  })
  dismissEvent: string[] = [];

  private safeTimer?: number;
  /** 지금 열려 있는 팝오버들 — 바깥 것이 닫히면 그 안에서 열린 것도 닫는다. */
  private static readonly shown = new Set<UPopover>();

  connectedCallback(): void {
    super.connectedCallback();
    this.placement ??= 'bottom-start';
  }

  disconnectedCallback(): void {
    clearTimeout(this.safeTimer);
    OverlayManager.closeLayer(this);
    UPopover.shown.delete(this);
    this.forgetPointedContent();
    if (this.anchors) this.unbind(this.anchors);
    super.disconnectedCallback();
  }

  protected updated(changedProperties: PropertyValues): void {
    super.updated(changedProperties);

    if (changedProperties.has('open') && !this.open) this.forgetPointedContent();
    if (changedProperties.has('open')) {
      if (this.open) UPopover.shown.add(this);
      else if (UPopover.shown.delete(this)) this.hideNested();
    }
    if (changedProperties.has('open') && this.open && this.autofocus) {
      this.focusInitial();
    }

    // 열린 팝오버는 층이다 — Escape 는 층 스택이 «가장 위 층 하나» 에만 준다. 팝오버 안에서 연
    // 하위 팝오버가 나중에 열렸으니 위에 서고, Escape 한 번에 그것만 닫힌다.
    if (changedProperties.has('open') || changedProperties.has('dismiss')) {
      if (this.open && this.dismiss.includes('escape')) OverlayManager.openLayer(this, () => { void this.hide(); });
      else OverlayManager.closeLayer(this);
    }

    if (['anchors', 'trigger', 'dismiss'].some(k => changedProperties.has(k))) {
      const oldAnchors = changedProperties.get('anchors') as HTMLElement[] | undefined;
      const newAnchors = this.anchors as HTMLElement[] | undefined;

      this.unbind([...(oldAnchors ?? []), ...(newAnchors ?? [])]);

      if (newAnchors) this.bind(newAnchors);
    }
  }

  render() {
    return html`<slot></slot>`;
  }

  /**
   * 이 팝오버 안에서 열린 팝오버를 닫는다 — 그것은 이 상자와 함께 사라졌는데 `open` 이 남으면, 다시 열었을 때 이미 펼쳐져
   * 있거나 다음 누름이 여는 대신 닫는다(하위 메뉴).
   */
  private hideNested(): void {
    for (const other of [...UPopover.shown]) {
      if (containsRendered(this, other)) void other.hide();
    }
  }

  /**
   * 열릴 때의 초점 — 목록 안에 고른 것이 있으면 거기서(네이티브 select · APG «select-only combobox»), 없으면 첫 자리.
   * 첫 옵션에서 시작하면 화살표가 지금 값의 이웃이 아니라 목록의 처음부터 센다.
   */
  private focusInitial(): void {
    this.focusTo(Math.max(0, this.focusables.findIndex((el) => el.getAttribute('aria-selected') === 'true')));
  }

  private get focusables(): HTMLElement[] {
    const slot = this.renderRoot.querySelector('slot') as HTMLSlotElement | null;
    const focusables: HTMLElement[] = [];
    if (slot) collectFocusables(slot.assignedElements({ flatten: true }), focusables);
    return focusables;
  }

  public focusTo(index: number): void {
    const focusables = this.focusables;

    if (focusables.length === 0) {
      this.focus();
      return;
    }

    const target = focusables[index];
    if (target) {
      target.focus();
    } else {
      focusables[0].focus();
    }
  }

  private bind(anchors: HTMLElement[]): void {
    switch (this.trigger) {
      case 'click':
        for (const anchor of anchors) {
          // 클릭은 앵커가 속한 루트(문서 · 섀도 루트)에서 듣는다 — 앵커(소비자의 버튼 · 콤보상자 칸)에 건
          // click 리스너는 스크린리더가 그 요소를 «클릭 가능» 으로 읽게 한다.
          const root = anchor.getRootNode() as Document | ShadowRoot;
          const listener = (e: Event) => {
            if (e.composedPath().includes(anchor)) this.handleAnchorClick(anchor);
          };
          root.addEventListener('click', listener);
          this.anchorClickStops.push(() => root.removeEventListener('click', listener));
          anchor.addEventListener('keydown', this.handleAnchorKeydown);
        }
        break;
      case 'contextmenu':
        document.addEventListener('contextmenu', this.handleDocumentContextMenu);
        document.addEventListener('keydown', this.handleContextMenuKey);
        break;
      case 'hover':
        for (const anchor of anchors) {
          anchor.addEventListener('pointerenter', this.handleAnchorPointerEnter);
          anchor.addEventListener('pointerleave', this.handleAnchorPointerLeave);
        }
        this.addEventListener('pointerenter', this.handlePopoverPointerEnter);
        this.addEventListener('pointerleave', this.handlePopoverPointerLeave);
        break;
      case 'focus':
        for (const anchor of anchors) {
          anchor.addEventListener('focusin', this.handleAnchorFocusIn);
          anchor.addEventListener('focusout', this.handleAnchorFocusOut);
        }
        this.addEventListener('focusin', this.handlePopoverFocusIn);
        this.addEventListener('focusout', this.handlePopoverFocusOut);
        break;
    }

    const dismissList = new Set(this.dismiss);
    if (dismissList.has('click')) {
      document.addEventListener('click', this.handleDocumentClick);
    }
    if (dismissList.has('escape')) {
      document.addEventListener('keydown', this.handleDocumentKeydown);
    }
    if (dismissList.has('scroll')) {
      document.addEventListener('scroll', this.handleDocumentScroll, true);
    }
    if (dismissList.has('resize')) {
      window.addEventListener('resize', this.handleWindowResize);
    }

    const dismissEventList = new Set(this.dismissEvent);
    for (const eventName of dismissEventList) {
      this.addEventListener(eventName, this.handlePopoverEvent);
    }
  }

  private anchorClickStops: Array<() => void> = [];

  private unbind(anchors: HTMLElement[]): void {
    for (const stop of this.anchorClickStops.splice(0)) stop();
    for (const anchor of anchors) {
      anchor.removeEventListener('keydown', this.handleAnchorKeydown);
      anchor.removeEventListener('pointerenter', this.handleAnchorPointerEnter);
      anchor.removeEventListener('pointerleave', this.handleAnchorPointerLeave);
      anchor.removeEventListener('focusin', this.handleAnchorFocusIn);
      anchor.removeEventListener('focusout', this.handleAnchorFocusOut);
    }
    document.removeEventListener('contextmenu', this.handleDocumentContextMenu);
    document.removeEventListener('keydown', this.handleContextMenuKey);
    this.removeEventListener('pointerenter', this.handlePopoverPointerEnter);
    this.removeEventListener('pointerleave', this.handlePopoverPointerLeave);
    this.removeEventListener('focusin', this.handlePopoverFocusIn);
    this.removeEventListener('focusout', this.handlePopoverFocusOut);

    document.removeEventListener('click', this.handleDocumentClick);
    document.removeEventListener('keydown', this.handleDocumentKeydown);
    document.removeEventListener('scroll', this.handleDocumentScroll, true);
    window.removeEventListener('resize', this.handleWindowResize);

    for (const eventName of this.dismissEvent) {
      this.removeEventListener(eventName, this.handlePopoverEvent);
    }
  }

  private handleAnchorClick = (anchor: HTMLElement) => {
    if (this.open) {
      this.hide();
    } else {
      this.show(anchor);
    }
  };

  private handleAnchorKeydown = (e: KeyboardEvent) => {
    if (!['ArrowDown', 'Enter', ' '].includes(e.key)) return;
    e.preventDefault();
    if (this.open) {
      this.hide();
    } else {
      this.show(e.currentTarget as HTMLElement);
    }
  };

  private handleDocumentContextMenu = async (e: PointerEvent) => {
    // 메뉴 키로 이미 열었다 — Chromium 은 그 키를 놓을 때 자기 `contextmenu` 를 한 번 더 낸다(키 누름의 기본 동작을 막아도).
    if (e.isTrusted && performance.now() < this.keyMenuUntil) {
      this.keyMenuUntil = 0;
      e.preventDefault();
      return;
    }
    if (this.open) {
      await this.hide();
    }

    const path = e.composedPath();
    if (!this.anchors?.some(a => path.includes(a))) return;
    e.preventDefault();
    e.stopPropagation();

    const virtualEl = this.createVirtualTarget(e);
    this.watchPointedContent(virtualEl, path);
    this.show(virtualEl);
  };

  /** 우클릭이 가리킨 자리 — 좌표 앵커와, 그 자리를 담은 노드들(눌린 요소에서 문서까지). */
  private pointed?: { target: object; path: Set<EventTarget> };
  private pointedScrollStops: Array<() => void> = [];

  /**
   * 좌표가 가리킨 내용을 담은 상자들을 기억한다 — 그중 하나가 스크롤할 때만 좌표가 의미를 잃는다.
   * 섀도 트리 안의 `scroll` 은 composed 가 아니라 문서에 오지 않으므로, 경로의 섀도 루트에서 따로 듣는다.
   */
  private watchPointedContent(target: object, path: EventTarget[]): void {
    this.forgetPointedContent();
    this.pointed = { target, path: new Set(path) };
    if (!this.dismiss.includes('scroll')) return;
    for (const node of path) {
      if (!(node instanceof ShadowRoot)) continue;
      node.addEventListener('scroll', this.handleDocumentScroll, true);
      this.pointedScrollStops.push(() => node.removeEventListener('scroll', this.handleDocumentScroll, true));
    }
  }

  private forgetPointedContent(): void {
    for (const stop of this.pointedScrollStops.splice(0)) stop();
    this.pointed = undefined;
  }

  /**
   * 메뉴 키 · Shift+F10 — 우클릭의 키보드 등가(WAI-ARIA). Chromium · Firefox 는 이 키를 스스로 `contextmenu` 로 바꾸지만 Safari 는
   * 그러지 않아, 키보드로는 이 팝오버를 열 길이 없었다. 앵커 안의 키면 받아서 같은 이벤트를 키를 받은 요소 자리에 낸다.
   */
  /** 메뉴 키로 연 뒤 브라우저가 뒤따라 낼 `contextmenu` 를 삼킬 기한. */
  private keyMenuUntil = 0;

  private handleContextMenuKey = (e: KeyboardEvent) => {
    const isMenuKey = e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey);
    if (!isMenuKey || e.defaultPrevented) return;
    const path = e.composedPath();
    if (!this.anchors?.some(a => path.includes(a))) return;
    const target = path[0];
    if (!(target instanceof Element)) return;
    e.preventDefault();
    if (e.key === 'ContextMenu') this.keyMenuUntil = performance.now() + 1000;
    const box = target.getBoundingClientRect();
    target.dispatchEvent(new MouseEvent('contextmenu', {
      bubbles: true, composed: true, cancelable: true,
      clientX: box.left + Math.min(8, box.width / 2), clientY: box.top + box.height / 2,
    }));
  };

  private handleAnchorPointerEnter = (e: PointerEvent) => {
    this.cancelSafeTimer();
    if (isCoarsePointer(e)) {
      // 터치/펜은 지속되는 hover 상태가 없다 — pointerenter 직후 pointerleave가
      // 뒤따르므로(§UFloatingElement.isCoarsePointer 참조) hover 타이머 대신
      // 클릭처럼 토글한다(Floating UI/Radix 계열의 관행).
      if (this.open) {
        this.hide();
      } else {
        this.show(e.currentTarget as HTMLElement);
      }
      return;
    }
    this.show(e.currentTarget as HTMLElement);
  };

  private handleAnchorPointerLeave = (e: PointerEvent) => {
    if (isCoarsePointer(e)) return; // 닫기는 토글(위) 또는 문서 클릭 dismiss가 담당
    this.startSafeTimer();
  };

  private handlePopoverPointerEnter = (e: PointerEvent) => {
    if (isCoarsePointer(e)) return;
    this.cancelSafeTimer();
  };

  private handlePopoverPointerLeave = (e: PointerEvent) => {
    if (isCoarsePointer(e)) return;
    this.startSafeTimer();
  };

  private handleAnchorFocusIn = (e: FocusEvent) => {
    this.cancelSafeTimer();
    this.show(e.currentTarget as HTMLElement);
  };

  private handleAnchorFocusOut = () => {
    this.startSafeTimer();
  };

  private handlePopoverFocusIn = () => {
    this.cancelSafeTimer();
  };

  private handlePopoverFocusOut = () => {
    this.startSafeTimer();
  };

  private startSafeTimer(): void {
    clearTimeout(this.safeTimer);
    this.safeTimer = window.setTimeout(() => {
      this.safeTimer = undefined;
      this.hide();
    }, UPopover.SAFE_TIMER_DELAY);
  }

  private cancelSafeTimer(): void {
    clearTimeout(this.safeTimer);
    this.safeTimer = undefined;
  }

  private handleDocumentClick = (e: PointerEvent) => {
    // 닫힌(표시 대기도 아닌) 인스턴스는 닫을 것이 없다 — 클릭마다 인스턴스 수만큼 hide() 를 돌리지 않는다.
    if (!this.open && !this.targetEl) return;
    if (this.trigger === 'contextmenu') {
      this.hide();
      return;
    }

    const path = e.composedPath();
    if (path.includes(this)) return;
    if (this.anchors?.some(a => path.includes(a))) return;
    this.hide();
  };

  /**
   * 이 리스너는 `dismiss` 에 `escape` 가 있으면 **연결 시점에** document 에 붙으므로, 닫힌
   * 인스턴스도 모든 Escape 를 받는다. 닫힌 팝오버는 Escape 로 할 일이 없다 — 여기서
   * `preventDefault()` 하면 화면에 팝오버가 «존재하기만» 해도 document 버블 시점의 Escape 가
   * 항상 소비된 것으로 보여, 소비자(그리고 우리 오버레이)가 `defaultPrevented` 로 «위에서 누가
   * 먹었나» 를 가릴 수 없게 된다.
   *
   * 표시 대기 중(`showDelay`)이면 `targetEl` 이 이미 서 있으므로 그 대기는 취소한다 — 다만
   * 아직 보이지 않았으니 소비하지는 않는다.
   */
  private handleDocumentKeydown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    // 열린 팝오버의 Escape 는 층 스택이 다룬다(위 `updated`). 여기 남은 일은 표시 대기 취소뿐이다.
    if (this.open || !this.targetEl) return;
    this.hide();
  };

  /**
   * 현재 표시 중이며 앵커가 **좌표 기반 가상 엘리먼트**인지 여부.
   *
   * 뷰포트 기하 변화(스크롤·리사이즈)는 그 자체로 닫기 사유가 아니다. `UFloatingElement.show()`
   * 가 모든 플로팅 엘리먼트에 `autoUpdate` 를 설치하고, `autoUpdate` 는 조상 스크롤과 리사이즈를
   * 모두 구독해 재배치한다 — 여기서 hide 하면 재배치 로직과 정면으로 모순된다. 실제로 그 모순이
   * 열린 listbox(u-select·u-input combobox)를 페이지 스크롤 한 번에 닫아버렸다.
   * 앵커가 클리핑 영역 밖으로 나가는 경우는 `hide` middleware 가 별도로 처리한다(닫지 않고 숨김).
   *
   * 닫아야 하는 경우는 **앵커가 좌표라서 기하 변화에 의미를 잃는 경우**뿐이다 —
   * `trigger="contextmenu"` 의 가상 앵커는 이벤트 발생 시점의 clientX/clientY 에 고정돼 있어
   * 콘텐츠가 스크롤·리플로우되면 가리키던 대상과 어긋난다.
   *
   * `targetEl` 이 없으면 표시 중이 아니므로 닫을 것도 없다 — 이 가드가 없으면 닫힌 팝오버가
   * 스크롤 이벤트마다 `hide()`(→ `await updateComplete`) 를 돌려 인스턴스 수만큼 churn 이 된다.
   * 단 `show()` 는 showDelay 타이머보다 **먼저** `targetEl` 을 세우므로, 가상 앵커의 대기 중
   * show 취소는 이 가드를 통과해 그대로 보존된다.
   */
  private get isCoordinateAnchored(): boolean {
    return !!this.targetEl && !(this.targetEl instanceof Element);
  }

  private handleDocumentScroll = (e: Event) => {
    if (!this.isCoordinateAnchored) return;
    // 가리킨 내용을 담지 않은 상자(옆의 로그 · 메뉴 자신)의 스크롤은 좌표를 어긋나게 하지 않는다.
    if (this.pointed?.target === this.targetEl && e.target && !this.pointed!.path.has(e.target)) return;
    this.hide();
  };

  /**
   * 리사이즈도 스크롤과 같은 뷰포트 기하 변화다 — `autoUpdate` 가 `ancestorResize` 로 window
   * 리사이즈를 구독해 재배치하므로 실앵커 팝오버를 닫을 이유가 없다. 닫으면 모바일에서
   * `u-select searchable` 의 검색 입력을 탭하는 순간 가상 키보드가 레이아웃 뷰포트를 줄이며
   * 리사이즈를 발생시켜 드롭다운이 닫혀버린다.
   */
  private handleWindowResize = () => {
    if (!this.isCoordinateAnchored) return;
    this.hide();
  };

  private handlePopoverEvent = () => {
    this.hide();
  };
}

declare global {
  interface HTMLElementTagNameMap {
    'u-popover': UPopover;
  }
}
