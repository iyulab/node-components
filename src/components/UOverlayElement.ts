import { CSSResultGroup, PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';

import { createFocusTrap, type FocusTrap } from 'focus-trap';
import { isFocusCandidate, querySelectorDeep } from '../utilities/elements.js';

import { OverlayManager } from '../utilities/OverlayManager.js';
import { arrayAttrConverter } from '../utilities/converters.js';
import { HostAria, nameFromSlot } from '../utilities/hostAria.js';
import { RestEvents } from '../utilities/settled.js';
import { UElement } from './UElement.js';
import { styles } from './UOverlayElement.styles.js';
import { ShowEventDetail } from '../events/ShowEvent.js';
import { HideEventDetail } from '../events/HideEvent.js';
import { enumeratedValues } from "../utilities/enumerated.js";

/** closeOn에 지정할 수 있는 닫기 트리거 */
export type CloseOnPolicy = 'escape' | 'backdrop' | 'button';
/** 오버레이 모드 */
export type OverlayMode = 'modal' | 'non-modal';

/**
 * UOverlayElement는 다이얼로그, 드로어 등 화면에 오버레이로 표시되는 엘리먼트의 기본 클래스입니다.
 *
 * @event show - 오버레이가 표시되기 직전 발생합니다. 핸들러에서 취소하면 표시되지 않습니다.
 * @event hide - 오버레이가 숨겨지기 직전 발생합니다. 핸들러에서 취소하면 닫히지 않습니다.
 * @event after-show - 열림 전환까지 끝난 뒤 발생합니다(취소 불가). 전환이 없으면 열린 직후 납니다.
 * @event after-hide - 닫힘 전환까지 끝나 화면에 남은 것이 없을 때 발생합니다(취소 불가). 내용을 비우거나 요소를 지울 자리입니다.
 */
export abstract class UOverlayElement extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    mode: enumeratedValues<OverlayMode>()(['modal', 'non-modal']),
  };

  static styles: CSSResultGroup = [super.styles, styles];

  /** 
   * 열림/닫힘 상태 
   * 
   * @default false
   */
  @property({ type: Boolean, reflect: true }) open: boolean = false;

  /**
   * contained 모드 여부
   * - true이면 position: absolute로 부모 기준 오버레이
   * - modal이어도 body scroll lock을 적용하지 않음
   * 
   * @default false
   */
  @property({ type: Boolean, reflect: true }) contained: boolean = false;
  
  /**
   * 오버레이 모드
   * - `modal` — focus trap, 초기 포커스 배치, scroll lock, 백드롭 차단 (기본값)
   * - `non-modal` — 주변 UI와 자유 상호작용, 배경 투명, scroll lock 없음, 열려도 포커스를 옮기지 않음
   * 
   * @default 'modal'
   */
  @property({ type: String, reflect: true }) mode: OverlayMode = 'modal';

  /**
   * 사용자 상호작용에 의한 닫기 트리거 목록, 어트리뷰트는 쉼표로 구분된 배열 형태입니다.
   * 
   * @default 
   * ['escape', 'backdrop', 'button']
   */
  @property({
    type: Array,
    reflect: true,
    attribute: 'close-on',
    converter: arrayAttrConverter<CloseOnPolicy>(),
  })
  closeOn: CloseOnPolicy[] = ['escape', 'backdrop', 'button'];

  /**
   * 보조기기에 내놓는 역할 — 오버레이는 대화상자다(WAI-ARIA APG Dialog). 호스트 **속성**으로 단다 — `ElementInternals`
   * 기본값은 DOM 에서 보이지 않아 Playwright `getByRole('dialog')`·axe 가 이 호스트를 찾지 못했다(`hostAria.ts`).
   * 소비자가 단 `role`·`aria-label`·`aria-labelledby` 가 이긴다 — 우리 것은 비어 있던 자리뿐이다.
   */
  protected readonly aria = new HostAria(this);
  /** 이름으로 잇느라 머리 슬롯 요소에 우리가 준 id. */
  private readonly nameIds = new Map<Element, string>();

  /** `after-show` · `after-hide` — 전환이 끝난 자리에서 낸다. */
  private readonly rest = new RestEvents(this);

  /** focus trap 인스턴스 (modal일 때만 사용) */
  private focusTrap?: FocusTrap;
  
  /** modal이고 contained가 아닌 경우에만 body scroll lock */
  private get shouldLockBody(): boolean {
    return this.mode === 'modal' && !this.contained;
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('tabindex', '-1');
    this.aria.set('role', 'dialog');
  }

  /**
   * 머리 슬롯에 놓인 것을 대화상자의 이름으로 삼는다 — 이름 없는 대화상자는 낭독기에 «대화상자» 라는 말만 남긴다.
   * 요소면 `aria-labelledby` 로 잇고(내용이 바뀌어도 따라간다), 글자 노드뿐이면 그 글자를 `aria-label` 로 둔다.
   */
  protected nameFromSlot(slot: HTMLSlotElement): void {
    nameFromSlot(this.aria, this, slot, this.nameIds);
  }

  disconnectedCallback(): void {
    this.cleanup();
    super.disconnectedCallback();
  }

  protected updated(changedProperties: PropertyValues): void {
    super.updated(changedProperties);

    if (changedProperties.has('mode')) {
      this.aria.set('aria-modal', this.mode === 'modal' ? 'true' : null);
    }

    if (changedProperties.has('open')) {
      if (this.open) this.setup();
      else this.cleanup();
      void this.rest.changed();
    }
  }

  /**
   * 오버레이를 표시합니다. u-show 이벤트가 취소되면 열리지 않습니다.
   */
  public show(): boolean {
    if (this.open) return true;

    if (this.fire<ShowEventDetail>('show', { bubbles: false, composed: false })) {
      this.open = true;
      return true;
    }
    return false;
  }

  /**
   * 오버레이를 숨깁니다. `hide` 이벤트가 취소되면 닫히지 않습니다.
   * (이벤트 이름은 `hide`, prefix 없음 — `addEventListener('hide', ...)`로 수신)
   *
   * bubbles:false — 중첩된 다이얼로그/드로어/팝오버 조합에서 자식의 hide가
   * 조상 오버레이까지 버블링되어 조상이 자신의 hide로 오인해 닫히는 사고를 방지한다.
   * 이 이벤트는 항상 자기 자신(target)에 리스너를 붙이는 패턴으로만 소비된다.
   */
  public hide(): boolean {
    if (!this.open) return true;

    if (this.fire<HideEventDetail>('hide', { bubbles: false, composed: false })) {
      this.open = false;
      return true;
    }
    return false;
  }

  /** closeOn 정책에 따라 닫기를 시도합니다. */
  public requestClose(source: string): void {
    if (this.closeOn.includes(source as CloseOnPolicy)) {
      this.hide();
    }
  }

  /** 오버레이가 열릴 때 설정을 적용합니다. */
  private setup(): void {
    OverlayManager.add(this, this.shouldLockBody);
    // Escape 는 층 스택이 «가장 위 층 하나» 에만 준다 — 여기서 받으면 순서가 등록 순서가 된다.
    // 닫지 않는 정책(`closeOn` 에 escape 없음)이어도 이 층이 가장 위면 키를 먹는다(아래로 새지 않게).
    OverlayManager.openLayer(this, () => this.requestClose('escape'));
    this.addEventListener('pointerdown', this.handlePointerdown);

    if (this.mode === 'modal') {
      if (!this.focusTrap) {
        this.focusTrap = createFocusTrap(this, {
          escapeDeactivates: false,
          clickOutsideDeactivates: false,
          allowOutsideClick: true,
          fallbackFocus: this,
          initialFocus: () => this.resolveInitialFocus(),
          trapStack: OverlayManager.trapStack,
          tabbableOptions: { getShadowRoot: true },
        });
      }
      this.focusTrap.activate();
    }
  }

  /**
   * 열릴 때 포커스를 받을 요소를 정한다 — **입력을 먼저 본다.**
   *
   * 순서: `[autofocus]` → 첫 입력 컨트롤 → 첫 포커스 가능 요소(섀도 안까지) → (없으면) focus-trap 기본값.
   *
   * 셋째 단계는 우리가 찾는다 — focus-trap 의 «첫 tabbable» 은 여는 순간 슬롯 자식 컴포넌트(`u-button` 의
   * 섀도 안 버튼)를 보지 못해, 버튼만 든 대화상자의 포커스가 호스트에 머물렀다(브라우저 실측 — 네이티브
   * `<button>` 은 잡았다. 열린 뒤의 Tab 가두기는 그 버튼들을 정상으로 돈다). 후보마다 실제로 포커스해 보고,
   * 포커스가 그 안에 들어간 첫 요소에서 멈춘다(`delegatesFocus` 호스트가 안에 포커스할 것이 없으면 다음으로).
   *
   * 🔴**두 분기가 «각각» 무엇을 하는지 되돌려 재서 갈랐다** — 이 함수는 그 기록이다.
   *
   *   `[autofocus]`  → `u-drawer` 에서 갈린다. `focus-trap` 은 그 속성을 존중하지 않는다
   *                    (v7 `getInitialFocusNode` 는 «첫 tabbable» 로 폴백한다).
   *   첫 입력 우선   → `u-dialog` 에서 갈린다. 버튼이 DOM 순서상 앞이면 기본값은 **버튼**을
   *                    잡는다(실측: 제거하면 `button#b1`, 복원하면 `input`).
   *
   * ⚠**`u-drawer` 만으로는 두 번째 분기를 판별할 수 없었다** — 슬롯 배치 때문에 기본값도
   * 우연히 첫 입력에 떨어진다. *"되돌려도 통과한다"* 를 *"이 코드는 아무것도 안 한다"* 로
   * 읽을 뻔했고, **판별하는 입력을 찾은 뒤에야** 갈렸다.
   * (`tests/browser/overlay-initial-focus.browser.test.ts` 가 둘 다 감시한다.)
   */
  private resolveInitialFocus(attempt: 'first' | 'retry' | 'last' = 'first'): HTMLElement | false | undefined {
    // 자기 섀도에 입력을 그리는 오버레이(명령 팔레트)는 그것을 먼저 준다 — 위 순서는 슬롯 자식만 본다.
    const own = this.ownInitialFocus();
    if (own && this.focusLands(own)) return false;
    // 섀도 경계 안쪽까지 — 슬롯 자식이 컴포넌트면 컨트롤은 그 템플릿에 있다.
    const content = Array.from(this.children);
    const wanted = querySelectorDeep(content, '[autofocus]', isFocusCandidate);
    if (wanted && this.focusLands(wanted)) return false;
    // 짚어 준 것이 아직 숨어 있다(`retryInitialFocus`) — 뒤의 입력에 넘기지 않고 호스트에서 기다린다. 끝내 안 되면 아래 순서다.
    if (wanted && attempt === 'first') {
      this.focus({ preventScroll: true });
      void this.retryInitialFocus();
      return false;
    }
    if (wanted && attempt === 'retry') return undefined;
    const target = querySelectorDeep(
      content,
      'input, select, textarea, u-input, u-textarea, u-select, u-checkbox, u-radio, u-switch, u-slider',
      isFocusCandidate,
    );
    // 직접 포커스한다 — `u-input` 처럼 `focus()` 를 안쪽으로 넘기는 호스트는 그 자신이 tabbable 이
    // 아니라서, 노드로 넘기면 focus-trap 이 «포커스 불가» 로 보고 첫 tabbable 로 폴백한다(실측: 앞의 버튼).
    // 포커스가 대상 안에 들어갔으면 `false`(trap 이 더 옮기지 않는다).
    if (target && this.focusLands(target)) return false;
    const first = querySelectorDeep(content, '*', (el) => isFocusCandidate(el) && this.focusLands(el));
    if (first) return false;
    if (attempt === 'first') void this.retryInitialFocus();
    return undefined; // 없으면 focus-trap 기본값(`fallbackFocus` — 호스트)에 맡긴다
  }

  /**
   * 받을 것이 없어 호스트에 머문 초점을 다음 몇 프레임에 다시 넣어 본다. 이미 그려져 있던 오버레이가 열리면, 자기
   * `transition: all` 을 가진 컨트롤(`u-button` 이 그렇다)은 물려받은 `visibility` 도 전환해서 여는 순간에는 아직
   * 숨어 있고 `focus()` 가 듣지 않는다 — 전환이 한 프레임이라도 나아가면 보인다. 그사이 사람이 초점을 옮겼으면 그만둔다.
   */
  private async retryInitialFocus(): Promise<void> {
    for (let frame = 0; frame < 5; frame++) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (!this.open || (this.getRootNode() as Document | ShadowRoot).activeElement !== this) return;
      if (this.resolveInitialFocus(frame < 4 ? 'retry' : 'last') === false) return;
    }
  }

  /** 열릴 때 가장 먼저 포커스할 자기 섀도 안의 요소 — 기본은 없음(슬롯 자식에서 찾는다). */
  protected ownInitialFocus(): HTMLElement | null {
    return null;
  }

  /** `el` 을 포커스하고, 실제 포커스가 그 안(섀도 포함)에 들어갔는가. */
  private focusLands(el: HTMLElement): boolean {
    el.focus();
    let active: Element | null = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    for (let n: Node | null = active; n; n = n.parentNode ?? (n as ShadowRoot).host ?? null) {
      if (n === el) return true;
    }
    return false;
  }

  /** 오버레이가 닫힐 때 설정을 해제합니다. */
  private cleanup(): void {
    this.focusTrap?.deactivate();
    this.removeEventListener('pointerdown', this.handlePointerdown);
    OverlayManager.closeLayer(this);
    OverlayManager.remove(this, this.shouldLockBody);
  }

  /** host 자체를 클릭한 경우(백드롭)만 닫기 요청 */
  private handlePointerdown = (e: PointerEvent) => {
    if (e.composedPath()[0] === this) {
      this.requestClose('backdrop');
    }
  }
}
