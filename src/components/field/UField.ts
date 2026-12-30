import { html, nothing, PropertyValues } from "lit";
import { customElement, property } from "lit/decorators.js";
import { isFocusable } from "tabbable";

import { UElement } from "../UElement.js";
import { devWarnOnce } from "../../utilities/devWarning.js";
import { HostAria } from "../../utilities/hostAria.js";
import { styles } from "./UField.styles.js";
import "../icon/UIcon.js";
import "../tooltip/UTooltip.js";

import { delegate } from "../../utilities/listenInShadow.js";
import { enumeratedValues } from "../../utilities/enumerated.js";
import { setCustomState } from "../../utilities/customState.js";
/** 네이티브로 «폼 컨트롤이거나 포커스를 받도록 저작된» 태그 — 가시성과 무관한 구조 사실이다. */
const NATIVE_CONTROL_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON']);
/**
 * 그 자체로 조작 대상인 ARIA 위젯 역할. 묶음형 컨트롤은 자기 섀도에서 이 역할의 상자를 이 필드에 슬롯하고,
 * 항목은 그 상자 안 슬롯으로 들어온다(`u-radio` 의 `role="radiogroup"` 컨테이너) — 하위 탐색은 슬롯 배정을 따라가지
 * 않으므로, 역할로 세지 않으면 라벨이 실제로 이름 붙인 묶음이 «컨트롤 없음» 이 된다.
 */
const WIDGET_ROLES = new Set([
  'radiogroup', 'listbox', 'combobox', 'textbox', 'searchbox', 'spinbutton', 'slider', 'grid', 'tree', 'treegrid', 'tablist', 'menu', 'menubar',
]);

/**
 * **구조상** 폼 컨트롤인가 — `UField.hasControlInSubtree` 가 쓰는 술어.
 * `isFocusable()`(tabbable)과 달리 **렌더 여부도 `disabled` 도 보지 않는다**: 숨겨진 폼도,
 * 비활성 입력도 «라벨이 가리킬 대상» 이라는 사실은 같다. 근거는 `hasControlInSubtree` 주석.
 */
function isFormControlByStructure(node: Element): boolean {
  if ((node.constructor as { formAssociated?: boolean }).formAssociated === true) return true;
  if (NATIVE_CONTROL_TAGS.has(node.tagName)) return true;
  if (node.tagName === 'A' && node.hasAttribute('href')) return true;
  if (node.hasAttribute('tabindex')) return true;                 // u-select 트리거 · u-slider thumb · u-rating 심볼
  if (node.hasAttribute('contenteditable')) return true;
  const role = node.getAttribute('role');
  if (role && WIDGET_ROLES.has(role)) return true;
  return false;
}

/** 자기 글자로 접근성 이름을 갖는 컨트롤 — 필드 라벨로 덮으면 보이는 글자와 이름이 어긋난다. */
const CONTENT_NAMED = /^(button|a|u-button|u-checkbox|u-switch|u-radio)$/;
const CONTENT_NAMED_ROLES = /^(button|link|checkbox|switch|radio)$/;
function isNamedByContent(el: HTMLElement): boolean {
  const role = el.getAttribute('role');
  const byTag = CONTENT_NAMED.test(el.localName) || (!!role && CONTENT_NAMED_ROLES.test(role));
  return byTag && (el.textContent ?? '').trim() !== '';
}

/**
 * 설명(`description`)을 어디에 보이는가.
 * - `inline` — 컨트롤 아래 한 줄(기본).
 * - `hint` — 라벨 옆 정보 아이콘에 마우스를 올리면 툴팁으로. 컨트롤 아래 공간을 쓰지 않아 폼이 촘촘해진다.
 *   설명은 두 방식 모두 컨트롤의 `aria-description` 으로도 전달된다(보조기기에는 차이가 없다).
 *   유효성 검사 메시지는 방식과 무관하게 언제나 아래에 보인다 — 오류는 숨기지 않는다.
 *   라벨이 없으면 아이콘을 둘 자리가 없어 `inline` 으로 보인다.
 */
export type FieldDescriptionDisplay = 'inline' | 'hint';

/**
 * 지금 일어나는 포커스 이동이 사람의 Tab 키인가 — 문서 하나에 감시자 하나. Tab 의 기본 동작(포커스 이동)은 keydown 과
 * 같은 작업 안에서 일어나므로, keydown 에서 켜고 그 작업이 끝나면 끈다. 그 사이의 focusin 만 «Tab 으로 들어옴» 이다.
 * Enter 로 연 서랍이 첫 칸에 `focus()` 하는 것은 Tab 이 아니므로 해당하지 않는다.
 */
const tabNavigation = {
  active: false,
  installed: false,
  install(): void {
    if (this.installed || typeof document === 'undefined') return;
    this.installed = true;
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      this.active = true;
      setTimeout(() => { this.active = false; });
    }, true);
  },
};

/**
 * 폼 컨트롤의 공통 레이아웃을 제공하는 필드 컴포넌트입니다.
 * 라벨, 필수 표시, 설명 텍스트, 유효성 검사 메시지를 포함합니다.
 *
 * @slot - 폼 컨트롤 (input, select, textarea 등)
 * @slot label-aside - 라벨 오른쪽 슬롯 영역 (숫자 표시, 알림 등)
 * @csspart header - 라벨 줄(라벨 · 정보 아이콘 · `label-aside`)
 * @csspart label - 라벨
 * @csspart required - 필수 표시
 * @csspart footer - 컨트롤 아래 줄(설명, 또는 `invalid` 일 때 검증 문구 — `u-field[invalid]::part(footer)` 로 가른다)
 * @csspart hint - `description-display="hint"` 의 정보 아이콘 감싸개
 * @csspart hint-tooltip - 그 툴팁
 *
 * 감싼 칸처럼 `:state(field)` 를 싣는다 — 줄 배치에서 아래 끝으로 서는 «입력 상자를 가진 컨트롤» 이다(`UFormControlElement.fieldBox`).
 */
@customElement('u-field')
export class UField extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    descriptionDisplay: enumeratedValues<FieldDescriptionDisplay>()(['inline', 'hint']),
  };

  static styles = [super.styles, styles];

  private readonly fieldInternals?: ElementInternals =
    typeof this.attachInternals === "function" ? this.attachInternals() : undefined;

  /** 비활성화 여부 */
  @property({ type: Boolean, reflect: true }) disabled: boolean = false;
  /** 필수 입력 여부 */
  @property({ type: Boolean, reflect: true }) required: boolean = false;
  /** 유효성 검사 실패 상태 */
  @property({ type: Boolean, reflect: true }) invalid: boolean = false;
  /** 라벨 텍스트 */
  @property({ type: String }) label?: string;
  /** 하단 설명 텍스트 */
  @property({ type: String }) description?: string;
  /**
   * 유효성 검사 실패 시 표시할 메시지.
   *
   * ⚠**속성 이름을 명시한다.** Lit 의 기본 속성명은 프로퍼티명을 **소문자화**한 것이라
   * (kebab 이 아니다) 그대로 두면 `validationmessage` 가 되는데, 문서·샘플·소비 코드가
   * 전부 `validation-message` 로 적고 있었고 그 형태는 **아무것도 설정하지 않았다**.
   * 형제 프로퍼티들도 명시형을 쓴다(`show-delay`·`hide-delay`).
   */
  @property({ type: String, attribute: 'validation-message' }) validationMessage?: string;
  /**
   * 설명을 보이는 방식 — 비우면 앱 전역 기본값(`UField.descriptionDisplay`)을 따른다.
   * 컨트롤(`u-input` 등)이 안에 두는 필드는 전역 기본값을 따르므로, 앱 전체를 바꿀 때는 전역 기본값을 쓴다.
   */
  @property({ type: String, attribute: 'description-display' }) descriptionDisplay?: FieldDescriptionDisplay;

  /**
   * 앱 전역 기본값 — 앱 시작 때 한 번 정한다(예: `UField.descriptionDisplay = 'hint'`). 이미 그려진 필드는 다음 렌더부터 따른다.
   * @default 'inline'
   */
  static descriptionDisplay: FieldDescriptionDisplay = 'inline';

  /** 이 필드에서 실제로 쓰는 방식 — 라벨이 없으면 아이콘을 둘 자리가 없어 `inline`. */
  private get effectiveDescriptionDisplay(): FieldDescriptionDisplay {
    const display = this.descriptionDisplay ?? UField.descriptionDisplay;
    return display === 'hint' && this.label ? 'hint' : 'inline';
  }

  render() {
    return html`
      <div class="header" part="header" ?hidden=${!this.label}>
        <label class="label" part="label" ${delegate('click', this.handleLabelClick)}>
          <span class="required" part="required" ?hidden=${!this.required}>*</span>
          ${this.label}
        </label>
        ${this.renderHint()}
        <slot name="label-aside"></slot>
      </div>

      <slot></slot>

      ${this.renderFooter()}
    `;
  }

  /**
   * `hint` — 라벨 옆 정보 아이콘 + 툴팁. 설명은 컨트롤의 `aria-description` 으로 이미 전달되므로 아이콘은 보조기기에서 숨긴다.
   * 툴팁은 라벨 «위»(입력 칸을 가리지 않는다) · 아이콘 왼쪽 끝에 맞추고 화면 밖으로 나가면 밀어 넣는다.
   *
   * 여는 길은 셋이다 — 아이콘에 마우스를 올린다 · 필드의 컨트롤에 **Tab 으로** 들어온다(눈으로 보는 키보드 사용자는 마우스가
   * 없다 — 프로그램 `focus()` 는 사람이 옮긴 것이 아니라 열지 않는다) · 아이콘을 **탭**한다(터치에는 오버가 없다). 아이콘을 포커스 가능한 버튼으로 만들지 않는
   * 이유: 칸이 수십 개인 폼에서 탭 정지가 칸마다 하나씩 늘어난다. 닫는 길은 Escape(툴팁이 층이다) · 포커스가 필드를
   * 떠남 · 바깥 탭.
   */
  private renderHint() {
    if (!this.description || this.effectiveDescriptionDisplay !== 'hint') return nothing;
    return html`
      <span class="hint" part="hint" aria-hidden="true"
        @pointerdown=${this.handleHintPointerDown}
        ${delegate('click', this.handleHintClick)}>
        <u-icon lib="internal" name="info-circle-fill"></u-icon>
        <u-tooltip part="hint-tooltip" placement="top-start" shift>${this.description}</u-tooltip>
      </span>
    `;
  }

  private get hintEl(): HTMLElement | null {
    return this.shadowRoot?.querySelector<HTMLElement>('.hint') ?? null;
  }

  private get hintTooltip(): (HTMLElement & { open: boolean; show(t: Element): Promise<boolean>; hide(): Promise<boolean> }) | null {
    return this.shadowRoot?.querySelector('.hint u-tooltip') ?? null;
  }

  /** 아이콘을 누른 포인터의 종류 — 터치·펜의 탭만 «고정해서 연다». 마우스는 오버가 이미 열었다. */
  private hintPointerType = '';
  /** 탭으로 고정해 연 상태 — 오버의 `pointerleave` 가 닫아도 탭이 다시 연다. 바깥 탭 · 두 번째 탭이 푼다. */
  private hintPinned = false;

  private handleHintPointerDown = (e: PointerEvent) => {
    this.hintPointerType = e.pointerType;
  };

  private handleHintClick = () => {
    if (this.hintPointerType !== 'touch' && this.hintPointerType !== 'pen') return;
    if (this.hintPinned) {
      this.unpinHint();
      void this.hintTooltip?.hide();
      return;
    }
    const hint = this.hintEl;
    if (!hint) return;
    this.hintPinned = true;
    document.addEventListener('pointerdown', this.handleOutsidePointerDown, true);
    void this.hintTooltip?.show(hint);
  };

  private handleOutsidePointerDown = (e: PointerEvent) => {
    const hint = this.hintEl;
    if (hint && e.composedPath().includes(hint)) return; // 아이콘 자신의 탭은 click 이 가른다
    this.unpinHint();
    void this.hintTooltip?.hide();
  };

  private unpinHint(): void {
    this.hintPinned = false;
    document.removeEventListener('pointerdown', this.handleOutsidePointerDown, true);
  }

  /**
   * 필드 안을 포인터로 눌러 생긴 포커스인가. `:focus-visible` 로는 가르지 못한다 — 글자를 받는 입력은 마우스로 눌러도
   * 늘 `:focus-visible` 이다(브라우저 휴리스틱). 그래서 누름을 직접 본다: 필드 안 `pointerdown` 뒤의 첫 포커스가 그것이다.
   */
  private focusByPointer = false;

  private handleHostPointerDown = () => {
    this.focusByPointer = true;
    // 포커스로 이어지지 않은 누름(라벨 글자 · 빈 곳)이 다음 키보드 진입을 가리지 않게, 이번 작업이 끝나면 푼다.
    setTimeout(() => { this.focusByPointer = false; });
  };

  /**
   * 사람이 Tab 으로 컨트롤에 들어오면 설명을 보인다. 포인터로 누른 포커스(마우스에는 오버가 있다)와 **프로그램 `focus()`**
   * (서랍·대화상자가 연 직후 첫 칸에 주는 초기 포커스 · `autofocus`)에는 열지 않는다 — 사람이 시작하지 않은 포커스에 열면
   * 필요하지 않은 때 화면을 덮고, 덮는 대상이 바로 사람이 다음에 누를 그 칸이다.
   */
  private handleFocusIn = () => {
    const byPointer = this.focusByPointer;
    this.focusByPointer = false;
    const hint = this.hintEl;
    if (!hint || byPointer || !tabNavigation.active) return;
    void this.hintTooltip?.show(hint);
  };

  private handleFocusOut = (e: FocusEvent) => {
    const next = e.relatedTarget;
    if (next instanceof Node && (this.contains(next) || this.shadowRoot?.contains(next))) return;
    if (this.hintPinned) return;
    void this.hintTooltip?.hide();
  };

  connectedCallback(): void {
    super.connectedCallback();
    tabNavigation.install();
    setCustomState(this.fieldInternals, "field", true);
    this.addEventListener('pointerdown', this.handleHostPointerDown, true);
    this.addEventListener('focusin', this.handleFocusIn);
    this.addEventListener('focusout', this.handleFocusOut);
  }

  disconnectedCallback(): void {
    this.removeEventListener('pointerdown', this.handleHostPointerDown, true);
    this.removeEventListener('focusin', this.handleFocusIn);
    this.removeEventListener('focusout', this.handleFocusOut);
    this.unpinHint();
    super.disconnectedCallback();
  }

  private renderFooter() {
    const message = this.invalid && this.validationMessage
      ? this.validationMessage
      : this.effectiveDescriptionDisplay === 'inline' ? this.description : undefined;
    if (!message) return nothing;
    return html`<div class="footer" part="footer">${message}</div>`;
  }

  /** 슬롯에 꽂힌 첫 포커스 가능 자식으로 위임한다 — 라벨 클릭과 같은 대상 탐색 로직을
   *  공개 API로도 노출해, 소비자가 임의의 폼 컨트롤(자체 웹 컴포넌트가 아닌 것 포함)을
   *  슬롯에 꽂아도 host의 `.focus()`가 `UInput.focus()`와 같은 계약으로 동작하게 한다. */
  public override focus(options?: FocusOptions): void {
    this.renderForFocus();
    this.focusTarget?.focus(options);
  }

  private get assignedRoots(): Element[] {
    const slot = this.shadowRoot?.querySelector('slot:not([name])') as HTMLSlotElement | null;
    return slot?.assignedElements({ flatten: true }) || [];
  }

  /**
   * 포커스 대상은 **감싸개 안쪽까지** 본다. 이 패키지의 폼 컨트롤들은 자기 내부 `u-field` 에
   * `<div class="container">` 를 슬롯하고 진짜 `<input>` 은 그 안에 있다 — 최상위만 보면
   * *라이브러리 자신의 정상 사용*이 «컨트롤 없음» 이 된다(첫 판이 실제로 그렇게 오탐했다).
   */
  private get focusTarget(): HTMLElement | null {
    const named = this.controlToName;
    if (named) return named;
    for (const root of this.assignedRoots) {
      if (isFocusable(root)) return root as HTMLElement;
      const inner = Array.from(root.querySelectorAll('*')).find((n) => isFocusable(n));
      if (inner) return inner as HTMLElement;
    }
    return null;
  }

  /**
   * 라벨이 가리키는 대상 — `focus()` 와 접근성 이름 부여가 **같은 것**을 골라야 한다.
   *
   * 🔴**`isFocusable()` 만으로는 이 리포의 주된 사용 형태를 통째로 놓친다.** `tabbable` 은
   * 기본적으로 섀도우 루트를 들여다보지 않으므로 `<u-input>` 같은 커스텀 엘리먼트 호스트에
   * `false` 를 돌려준다(실측: `isFocusable(u-input)=false` · `isFocusable(<input>)=true`).
   * ⇒ 종전 `focus()` 는 **네이티브 엘리먼트를 슬롯한 경우에만** 동작했고, 레퍼런스 문서가
   * 가르치는 `u-*` 컨트롤 형태에서는 라벨 클릭이 **조용히 아무 일도 하지 않았다.**
   *
   * ⇒ 판정을 «포커스 가능» 하나가 아니라 **«폼 컨트롤인가»** 로 넓힌다: 네이티브로 포커스
   * 가능하거나, **form-associated 커스텀 엘리먼트**(`static formAssociated = true` — 이
   * 패키지의 `UFormControlElement` 전부가 그렇다)이면 대상이다. 섀도우를 파고들어 안쪽
   * 네이티브 노드를 잡지는 않는다 — 그것은 컨트롤 자신의 API 를 우회하는 것이고, 그쪽이
   * 다시 렌더하면 우리가 얹은 속성이 지워진다.
   */
  private get controlToName(): HTMLElement | null {
    return this.nameCandidates[0] ?? null;
  }

  /** 라벨이 이름을 줄 수 있는 슬롯 컨트롤 전부 — form-associated 이거나 포커스 가능한 최상위 자식. */
  private get nameCandidates(): HTMLElement[] {
    return this.assignedRoots.filter((node) =>
      (node.constructor as { formAssociated?: boolean }).formAssociated === true || isFocusable(node)) as HTMLElement[];
  }

  /**
   * 라벨이 «컨트롤 하나의 이름» 이 아니라 **묶음의 이름**이어야 하는가 — 컨트롤이 둘 이상이거나, 자기 글자로 이름을
   * 갖는 컨트롤(버튼·링크·체크박스·스위치·라디오)일 때. 종전에는 언제나 첫 컨트롤에 라벨을 얹어, «밝은 모드 · 어두운 모드»
   * 버튼 둘을 «테마» 로 묶은 필드에서 첫 버튼의 이름이 «테마» 가 됐다 — 보이는 글자와 이름이 어긋난다(WCAG 2.5.3).
   */
  private get labelsAGroup(): boolean {
    const candidates = this.nameCandidates;
    return candidates.length > 1 || (candidates.length === 1 && isNamedByContent(candidates[0]));
  }

  /** 묶음 이름(role=group)을 호스트 속성으로 — DOM 도구(`getByRole('group')`)도 본다. 소비자가 단 값이 이긴다. */
  private readonly aria = new HostAria(this);

  /**
   * 🔴**«이 필드가 이름 줄 컨트롤을 가졌는가» 는 «지금 포커스 가능한가» 와 다른 질문이다 —
   * 그 둘을 한 술어로 답한 것이 결함이었다.**
   *
   * 종전 경고는 `focusTarget`(위)의 부재로 판정했는데, 그 게터는 후보를 `isFocusable()` 로
   * 고르고 **`tabbable` 의 기본 `displayCheck` 는 렌더 여부를 본다.** ⇒ 닫힌 `u-drawer`·
   * 접힌 아코디언·비활성 탭 패널·마법사의 다음 단계처럼 **`display:none` 하위에서 처음
   * 렌더되면 정상 컨트롤이 «없는 것» 이 된다**(실측: `<u-input label="X">` 가 숨겨져 있기만
   * 하면 발화 · 같은 마크업이 보이면 침묵). 그 셋은 이 스택이 겨냥한 LOB 화면형 그 자체다.
   *
   * ⚠**그리고 오탐보다 그 다음이 나쁘다** — `devWarnOnce` 는 키당 한 번이라 오탐이 먼저 나면
   * 뒤이은 **진짜 위반이 조용히 억제된다.** 이 리포가 반복 기록한 *«초록으로 틀린 말»* 이
   * 여기서는 «침묵으로 틀린 말» 이 된다. (키 세분화는 아래 `nameSlottedControl` 참조.)
   *
   * ⇒ 판정은 **구조로만** 한다: form-associated 커스텀 엘리먼트 · 네이티브 폼/포커스 태그 ·
   * `tabindex` · `contenteditable`. **가시성도 `disabled` 도 보지 않는다** — 비활성 입력도
   * 라벨이 가리키는 대상이고, 숨겨진 폼도 구조는 같다.
   * ⚠`focusTarget` 은 **그대로 `isFocusable` 을 쓴다** — `focus()` 위임에서는 «지금 포커스
   * 가능한가» 가 맞는 질문이다. 두 게터가 같은 술어를 공유한 것이 원인이었다.
   */
  private get hasControlInSubtree(): boolean {
    for (const root of this.assignedRoots) {
      if (isFormControlByStructure(root)) return true;
      if (Array.from(root.querySelectorAll('*')).some(isFormControlByStructure)) return true;
    }
    return false;
  }

  protected firstUpdated(changed: PropertyValues): void {
    super.firstUpdated(changed);
    const slot = this.shadowRoot?.querySelector('slot:not([name])') as HTMLSlotElement | null;
    slot?.addEventListener('slotchange', () => {
      this.nameSlottedControl();
      this.syncRequired();
    });
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    if (changed.has('label') || changed.has('description')) this.nameSlottedControl();
    if (changed.has('required')) this.syncRequired();
  }

  /** 이 필드가 `required` 를 켠 컨트롤 — 끌 때는 우리가 켠 것만 끈다(소비자가 단 `required` 는 그대로). */
  private requiredApplied?: HTMLElement & { required: boolean };

  /**
   * 필드의 `required` 를 그 컨트롤의 **제약**으로 넘긴다. 종전에는 별표만 그리고 컨트롤은 선택 입력으로 남아,
   * `<u-field label="이메일" required><u-input></u-input></u-field>` 가 빈 채로 제출됐다 — 문서 예제가 전부 그
   * 형태였다. 라벨처럼 «이 필드가 가리키는 컨트롤 하나» 에만 넘긴다 — 컨트롤이 여럿인 묶음에서는 어느 것이 필수인지
   * 필드가 알 수 없어 넘기지 않는다(별표만 그린다).
   */
  private syncRequired(): void {
    const control = this.labelsAGroup ? null : this.controlToName;
    const target = control && 'required' in control ? control as HTMLElement & { required: boolean } : null;
    if (this.requiredApplied && (this.requiredApplied !== target || !this.required)) {
      this.requiredApplied.required = false;
      this.requiredApplied = undefined;
    }
    if (this.required && target && !target.required) {
      target.required = true;
      this.requiredApplied = target;
    }
  }

  /**
   * 🔴**이 컴포넌트의 존재 이유가 «라벨과 컨트롤을 한 칸으로 짝짓는 것»인데, 오랫동안
   * 라벨을 «그리기만» 하고 연결하지 않았다** — 섀도의 `label` 에 `for` 가 없고 슬롯된
   * 컨트롤의 `id`·`aria-label`·`aria-labelledby` 가 전부 빈 채였다 — 라벨을 가진 폼 한 장이
   * 통째로 «이름 없는 입력» 이 된다. 화면은 멀쩡하고 콘솔도 조용해서 **시각 사용자에게는
   * 아무 신호가 없다.**
   *
   * ⚠**`aria-labelledby` 로 잇지 않는다 — 섀도우 경계를 넘지 못한다.** 그 대신 «문자열
   * 복사»를 슬롯 호스트의 `aria-label` 로 얹고, 폼 컨트롤 쪽이 그것을 내부 네이티브
   * 컨트롤로 내려보낸다(`UFormControlElement.resolvedAriaLabel` — `u-button` 이 먼저 채택한
   * 처방을 공통 기반으로 올린 것). 네이티브 엘리먼트를 슬롯한
   * 경우에는 그 호스트가 곧 컨트롤이라 같은 한 줄이 그대로 듣는다.
   *
   * ⚠**자기 이름을 이미 가진 컨트롤은 건드리지 않는다** — 그쪽이 더 구체적이고,
   * 덮으면 눈에 보이는 라벨과 접근성 이름이 어긋난다(WCAG 2.5.3 Label in Name).
   *
   * ⚠**경고 키에 라벨을 넣는다 — 형제 경고들이 이미 그렇게 한다.** 종전 키는 평평한
   * `field-no-control` 하나여서 **페이지당 한 번**만 발화했고, 그래서 위반이 여럿이면
   * 첫 하나만 보인다. `u-icon` 은 `icon:${lib}:${name}`, `u-split-panel` 은
   * `split-panel:${id}` 로 이미 구분된 키를 쓴다 — 그리고 `u-icon` 의 경고가 태어난 계기가
   * 정확히 *"메뉴 30개가 한꺼번에 틀렸는데 신호가 0"* 이었다. 같은 부류에 같은 처방을 한다.
   * (메시지 문안은 그대로다 — 키는 중복 제거 단위일 뿐 공개 표면이 아니다.)
   */
  private nameSlottedControl(): void {
    const group = !!this.label && this.labelsAGroup;
    if (this.isConnected) {
      this.aria.set('role', group ? 'group' : null);
      this.aria.set('aria-label', group ? this.label ?? null : null);
      this.aria.set('aria-description', group ? this.description ?? null : null);
    }
    if (group) {
      // 앞서 우리가 컨트롤에 얹은 이름·설명은 걷는다(묶음으로 바뀐 경우) — 소비자 값은 그대로.
      for (const c of this.nameCandidates) {
        if (this.lastAppliedLabel !== undefined && c.getAttribute('aria-label') === this.lastAppliedLabel) c.removeAttribute('aria-label');
        if (this.lastAppliedDescription && c.getAttribute('aria-description') === this.lastAppliedDescription) c.removeAttribute('aria-description');
      }
      this.lastAppliedLabel = undefined;
      this.lastAppliedDescription = undefined;
      return;
    }
    const control = this.controlToName;
    if (!control) {
      // ⚠경고는 «이름을 못 줬다» 가 아니라 «가리킬 것이 아예 없다» 일 때만 낸다 —
      //   감싸개 안쪽에 컨트롤이 있으면 정상 구성이다(위 hasControlInSubtree 주석 참조).
      if (this.label && !this.hasControlInSubtree) {
        devWarnOnce(`field-no-control:${this.label}`, `u-field label="${this.label}" has no form control in its default slot — the label names nothing. Slot a form control, or drop the label.`);
      }
      return;
    }

    const ownsItsName = !!(control as { label?: string }).label
      || control.hasAttribute('aria-labelledby')
      || (control.hasAttribute('aria-label') && control.getAttribute('aria-label') !== this.lastAppliedLabel);

    if (ownsItsName) {
      if (this.label && (control as { label?: string }).label) {
        devWarnOnce(`field-double-label:${this.label}`, `u-field label="${this.label}" wraps a control that also sets label="${(control as { label?: string }).label}" — the label renders twice. Set it on one of them.`);
      }
      return;
    }

    if (this.label) {
      control.setAttribute('aria-label', this.label);
      this.lastAppliedLabel = this.label;
    } else if (this.lastAppliedLabel !== undefined) {
      control.removeAttribute('aria-label');
      this.lastAppliedLabel = undefined;
    }

    if (this.description) control.setAttribute('aria-description', this.description);
    else if (control.getAttribute('aria-description') === this.lastAppliedDescription) control.removeAttribute('aria-description');
    this.lastAppliedDescription = this.description;
  }

  /** 우리가 얹은 값인지 소비자가 준 값인지 가르기 위한 표식 — 소비자 값을 덮지 않는다. */
  private lastAppliedLabel?: string;
  private lastAppliedDescription?: string;

  private handleLabelClick = () => {
    this.focus();
  };
}

declare global {
  interface HTMLElementTagNameMap {
    'u-field': UField;
  }
}

