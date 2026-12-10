import { html, nothing, PropertyValues } from "lit";
import { customElement, property } from "lit/decorators.js";
import '../icon/UIcon.js';

import { UElement } from "../UElement.js";
import { styles } from "./UOption.styles.js";

import { SlotPresence } from "../../utilities/slotPresence.js";
import { enumeratedValues } from "../../utilities/enumerated.js";
export type OptionMarker = 'radio' | 'check';

/**
 * 선택 가능한 항목을 나타내는 컴포넌트입니다.
 * USelect, URadio, UInput(combobox)의 자식으로 사용됩니다.
 *
 * @slot - 옵션 라벨 텍스트
 * @slot description - 라벨 아래에 놓이는 한 줄 설명. 선택된 값을 보여 줄 때(`getText()` · `u-select` 의 칩)는 담기지 않는다
 * @slot prefix - 라벨 앞에 표시되는 아이콘 등
 * @slot suffix - 라벨 뒤에 표시되는 추가 콘텐츠
 *
 * @csspart base - 옵션 항목 바깥 상자
 * @csspart content - 콘텐츠 영역
 * @csspart description - 설명 줄(`description` slot 이 찼을 때만)
 * @csspart radio-marker - 단일 선택 모드의 라디오 표식
 * @csspart check-marker - 다중 선택 모드의 체크 표식
 * 
 * @cssprop --option-color-interactive - 호버/포커스 시 텍스트 색상
 * @cssprop --option-border-color-interactive - 호버/포커스 시 테두리 색상
 * @cssprop --option-background-color-interactive - 호버/포커스 시 배경 색상
 * @cssprop --option-color-active - 선택된 상태의 텍스트 색상
 * @cssprop --option-border-color-active - 선택된 상태의 테두리 색상
 * @cssprop --option-background-color-active - 선택된 상태의 배경 색상
 * @cssprop --option-color-active-interactive - 선택된 상태에서 호버/포커스 시 텍스트 색상
 * @cssprop --option-border-color-active-interactive - 선택된 상태에서 호버/포커스 시 테두리 색상
 * @cssprop --option-background-color-active-interactive - 선택된 상태에서 호버/포커스 시 배경 색상
 * @cssprop --option-color - 선택 상태의 기준색. 위 active 계열이 이 값에서 파생된다
 *   (기본: --u-primary-color)
 * @cssprop --option-padding-block - 세로 여백
 * @cssprop --option-padding-inline - 가로 여백
 */
@customElement('u-option')
export class UOption extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    marker: enumeratedValues<OptionMarker>()(['radio', 'check']),
  };

  static styles = [ super.styles, styles ];
  /** 접두 · 접미 · 설명 슬롯이 찼는가 — 그 옆 간격은 섀도 안 상자가 갖는다(`::slotted` 여백은 문서의 전역 리셋에 진다). */
  private readonly filled = new SlotPresence(this, ['prefix', 'suffix', 'description']);

  /** 비활성화 여부 */
  @property({ type: Boolean, reflect: true }) disabled: boolean = false;
  /** 선택 여부 */
  @property({ type: Boolean, reflect: true }) selected: boolean = false;
  /**
   * The candidate Enter picks from the owning select's search box — shown like a hovered option. Set by `u-select`
   * while its search box has the focus; not meant to be set by hand.
   */
  @property({ type: Boolean, reflect: true }) active: boolean = false;
  /** 옵션 마커 유형. 'radio'는 원형, 'check'는 체크 모양의 마커를 표시합니다. */
  @property({ type: String, reflect: true }) marker?: OptionMarker;
  /** 옵션 고유값 */
  @property({ type: String }) value: string = '';

  connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute('role', 'option');
    // 라디오 그룹 안에서는 그룹이 로빙 tabindex 를 정한다(`URadio.updateRoving`).
    if (!this.inRadioGroup) this.setAttribute('tabindex', this.ownTabIndex);
  }

  private get inRadioGroup() {
    return this.parentElement?.localName === 'u-radio';
  }

  /**
   * Tab 순서에 드는가. combobox(`u-input`) 의 선택지는 들지 않는다 — WAI-ARIA combobox 에서 Tab 은 목록을 닫고 다음 칸으로
   * 가고, 목록 안 이동은 화살표 몫이다(`UInput` 이 `focus()` 로 옮긴다 — `-1` 도 프로그램 포커스는 받는다).
   */
  private get ownTabIndex(): '0' | '-1' {
    return this.disabled || this.closest('u-input') ? '-1' : '0';
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    // 사용 맥락(marker)에 따라 접근성 역할·상태 ARIA 를 맞춘다:
    // radiogroup(marker='radio') 안에서는 role=radio + aria-checked,
    // 그 외 listbox(u-select/u-input combobox) 에서는 role=option + aria-selected.
    // (부모 컨테이너의 role=radiogroup/listbox 와 자식 role 이 짝을 이뤄야 스크린리더가
    //  이름만 있고 비어 보이는 위젯으로 읽지 않는다.)
    // ⚠역할은 «표식 모양»이 아니라 «소속 그룹»이 정한다 — `u-radio type="button"` 은 동그라미 표식을
    //   숨기려고 marker 를 비우지만 여전히 radiogroup 이다(종전에는 그 안에 role=option 이 놓였다).
    const isRadio = this.marker === 'radio' || this.inRadioGroup;
    this.setAttribute('role', isRadio ? 'radio' : 'option');
    this.removeAttribute(isRadio ? 'aria-selected' : 'aria-checked');
    this.setAttribute(isRadio ? 'aria-checked' : 'aria-selected', String(this.selected));
    this.setAttribute('aria-disabled', String(this.disabled));
    if (!this.inRadioGroup) this.setAttribute('tabindex', this.ownTabIndex);
  }

  render() {
    return html`
      <div class="base" part="base">
        ${this.renderMarker()}
        <span class="affix affix-prefix" ?hidden=${!this.filled.has('prefix')}><slot name="prefix"></slot></span>
        <div class="content" part="content">
          <bdi><slot></slot></bdi>
          <div class="description" part="description" ?hidden=${!this.filled.has('description')}><bdi><slot name="description"></slot></bdi></div>
        </div>
        <span class="affix affix-suffix" ?hidden=${!this.filled.has('suffix')}><slot name="suffix"></slot></span>
      </div>
    `;
  }

  private renderMarker() {
    if (this.marker === 'radio') {
      return html`<span class="radio-marker" part="radio-marker"></span>`;
    }

    if (this.marker === 'check') {
      return html`
        <u-icon class="check-marker" part="check-marker"
          ?hidden=${!this.selected}
          lib="internal"
          name="check"
        ></u-icon>
      `;
    }

    return nothing;
  }

  /**
   * 라벨(기본 slot)에 들어가는 노드. 아직 그려지지 않은 옵션(방금 붙어 첫 렌더 전)은 슬롯이 없으므로 라이트 DOM 에서
   * 기본 slot 에 들어갈 자식(`slot` 속성 없는 것)을 읽는다 — 종전에는 그때 `value` 로 대신해, 막 추가된 옵션이 검색어에
   * 라벨이 아니라 값으로 걸러졌다.
   */
  private labelNodes(): Node[] {
    const slot = this.renderRoot?.querySelector('slot:not([name])') as HTMLSlotElement | null | undefined;
    if (slot) return slot.assignedNodes({ flatten: true });
    return [...this.childNodes].filter(n => !(n instanceof Element && n.hasAttribute('slot')));
  }

  /** 라벨(기본 slot)의 텍스트 노드만 추출한다 — 엘리먼트 자식(예: 설명용 `<p>`)은 제외. */
  public getText(): string {
    const text = this.labelNodes()
      .filter(n => n.nodeType === Node.TEXT_NODE)
      .map(n => n.textContent ?? '')
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    return text || this.value;
  }

  /** 라벨(기본 slot) 노드를 clone해서 반환한다 — 원본은 옵션 목록에 계속 slot돼 있어야 하므로. */
  public getContent(): Node[] {
    const nodes = this.labelNodes().map(n => n.cloneNode(true));
    return nodes.length > 0 ? nodes : [document.createTextNode(this.value)];
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-option': UOption;
  }
}
