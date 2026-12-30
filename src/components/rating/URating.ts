import { html, PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import '../field/UField.js';
import '../icon/UIcon.js';

import { UFormControlElement } from "../UFormControlElement.js";
import { Locale } from "../../utilities/Locale.js";
import { styles } from "./URating.styles.js";

import { delegate } from "../../utilities/listenInShadow.js";
/**
 * 별점 등의 숫자 입력을 지원하는 레이팅 컴포넌트입니다.
 *
 * @slot symbol - 활성화 상태의 심볼 슬롯 아이콘
 * @slot symbol-off - 비활성화 상태의 심볼 슬롯 아이콘
 *
 * @csspart field - u-field 요소
 * @csspart container - 심볼들을 감싸는 컨테이너
 * @csspart symbol - 각 심볼 요소
 * @csspart symbol-fg - 각 심볼의 활성화된 부분을 나타내는 요소
 *
 * @cssprop --rating-symbol-color - 활성화된 심볼 색상
 * @cssprop --rating-symbol-off-color - 비활성화된 심볼 색상
 *
 * @event change - 사용자 상호작용(심볼 클릭·키보드)으로 레이팅 값이 변경될 때 발생.
 *   프로그램적 value 세팅으로는 발화하지 않는다.
 */
@customElement('u-rating')
export class URating extends UFormControlElement<number> {
  static styles = [super.styles, styles];

  /** 최소 값 */
  @property({ type: Number }) min = 0;
  /** 최대 값 */
  @property({ type: Number }) max = 5;
  /** 정밀도 (0.5 등) */
  @property({ type: Number }) precision = 1;

  /** 레이팅 값. attribute 선언 시 숫자로 해석한다. */
  @property({ type: Number }) value?: number;

  @state() private buffer = -1;
  @state() private symbol: Node | null = null;
  @state() private symbolOff: Node | null = null;

  protected shouldValidate(changed: PropertyValues): boolean {
    return super.shouldValidate(changed)
      || ['min', 'max', 'precision'].some(k => changed.has(k));
  }

  private get interactive() {
    return !this.effectivelyDisabled && !this.readonly;
  }

  /**
   * 값이 바뀌면 호버 미리보기를 되돌리고 폼 값을 내보낸다 — 값에서만 정해지는 상태라 그리기 **전에** 맞춘다. `updated()` 에서 하면
   * 호버한 뒤 클릭할 때마다 갱신이 한 번 더 예약된다(Lit 개발 모드 «갱신 뒤 갱신» 경고).
   */
  protected willUpdate(changedProperties: PropertyValues): void {
    super.willUpdate(changedProperties);

    if (changedProperties.has('value')) {
      this.onChangeValue();
    }
  }

  render() {
    const value = this.buffer >= 0 ? this.buffer : this.value || 0;

    return html`
      <u-field part="field"
        ?required=${this.required}
        ?disabled=${this.effectivelyDisabled}
        ?invalid=${this.invalid}
        .label=${this.label}
        .description=${this.description}
        .descriptionDisplay=${this.descriptionDisplay}
        .validationMessage=${this.validationMessage}
      >
        <div class="symbols" part="container" role="radiogroup"
          aria-disabled=${ifDefined(this.effectivelyDisabled ? 'true' : undefined)}
          aria-label=${ifDefined(this.resolvedAriaLabel)}
          aria-description=${ifDefined(this.resolvedAriaDescription)}>
          ${Array.from({ length: this.max }, (_, i) => {
            const score = i + 1;
            const fill = Math.max(0, Math.min(1, value - score + 1));
            return html`
              <span class="symbol" part="symbol"
                role="radio"
                aria-label=${String(score)}
                aria-checked=${score === Math.round(this.value || 0) ? 'true' : 'false'}
                aria-disabled=${this.interactive ? 'false' : 'true'}
                tabindex=${this.interactive && score === this.tabStopScore ? '0' : '-1'}
                data-score=${score}
                @pointermove=${this.handleSymbolPointerMove}
                @pointerleave=${this.handleSymbolPointerLeave}
                ${delegate('click', this.handleSymbolClick)}
                @keydown=${this.handleSymbolKeydown}
              >
                ${this.symbolOff
                  ? this.symbolOff.cloneNode(true)
                  : html`<u-icon lib="internal" name="star"></u-icon>`}

                <span class="symbol-fg" part="symbol-fg" 
                  ?hidden=${fill <= 0} 
                  .style=${`width: ${fill * 100}%`}>
                  ${this.symbol
                    ? this.symbol.cloneNode(true)
                    : html`<u-icon lib="internal" name="star-fill"></u-icon>`}
                </span>
              </span>
            `;
          })}
        </div>
      </u-field>

      <div hidden aria-hidden="true">
        <slot name="symbol" @slotchange=${this.handleSlotChange}></slot>
        <slot name="symbol-off" @slotchange=${this.handleSlotChange}></slot>
      </div>
    `;
  }

  protected setValidity(): void {
    const v = this.value || 0;
    let flags: ValidityStateFlags = {};
    let message = '';

    if (this.required && !v) {
      flags = { valueMissing: true };
      message = Locale.getValue('valueMissing');
    } else if (v && v < this.min) {
      flags = { rangeUnderflow: true };
      message = Locale.getValue('rangeUnderflow', { min: this.min });
    } else if (v && v > this.max) {
      flags = { rangeOverflow: true };
      message = Locale.getValue('rangeOverflow', { max: this.max });
    } else if (v && this.precision < 1 && this.isStepMismatch(v)) {
      flags = { stepMismatch: true };
      message = Locale.getValue('stepMismatch', { step: this.precision });
    }

    this.commit(flags, message, this.renderRoot.querySelector('.symbols') as HTMLElement ?? undefined);
  }

  private isStepMismatch(v: number): boolean {
    const remainder = Math.abs(v % this.precision);
    return remainder > 0.001 && Math.abs(remainder - this.precision) > 0.001;
  }

  public reset(): void {
    this.value = 0;
    this.invalid = false;
  }

  /** 첫(최저 점수) 심볼로 위임한다(선택된 값과 무관 — 나머지 폼 컨트롤과 같은
   *  "위임 대상이 하나로 고정된 단순 계약"을 유지한다). 심볼은 shadow DOM 안의
   *  `<span>`이라 disabled/readonly일 때 `tabindex="-1"`(=`!interactive`)이고,
   *  다른 컴포넌트의 `.container`/thumb와 같은 이유로 프로그램적 focus는 여전히
   *  통과하므로 직접 가드한다. */
  /**
   * 탭 정지는 그룹에 하나 — 고른 별(없으면 첫 별)이다(APG Radio Group · 네이티브 라디오 묶음과 같다). 종전에는 별마다
   * 탭 정지라 Tab 이 별 다섯을 다 지나갔다.
   */
  private get tabStopScore(): number {
    return Math.min(this.max, Math.max(1, Math.round(this.value || 0) || 1));
  }

  public override focus(options?: FocusOptions): void {
    this.renderForFocus();
    if (!this.interactive) return;
    const stop = this.shadowRoot?.querySelector<HTMLElement>(`.symbol[data-score="${this.tabStopScore}"]`);
    stop?.focus(options);
  }

  public blur(): void {
    (this.shadowRoot?.activeElement as HTMLElement | null)?.blur();
  }

  private onChangeValue() {
    this.buffer = -1;
    this.internals?.setFormValue(this.value?.toString() || '');
  }

  /** 사용자 상호작용으로 값이 바뀐 경로에서만 호출한다 — 프로그램적 value 세팅은
   *  네이티브 폼 컨트롤과 동일하게 change를 발화하지 않는다.
   *  UI 재렌더를 동반한 validate()도 이 경로에서만 수행한다(v1.5.1 검증 아키텍처 —
   *  updated() 경로는 base의 silent setValidity()만 수행해 Lit 중복 업데이트를 피한다). */
  private emitChange(): void {
    if (!this.novalidate) {
      this.validate();
    }
    this.dispatchEvent(new Event('change', {
      bubbles: true,
      composed: true
    }));
  }

  private handleSlotChange = (e: Event) => {
    const slot = e.target as HTMLSlotElement;
    const name = slot.name;
    const node = slot.assignedNodes({ flatten: true }).at(0);
    if (name === 'symbol') {
      this.symbol = node ?? null;
    } else if (name === 'symbol-off') {
      this.symbolOff = node ?? null;
    }
  }

  private handleSymbolPointerMove = (e: PointerEvent) => {
    if (this.effectivelyDisabled || this.readonly) return;
    const score = Number((e.currentTarget as HTMLElement).dataset.score);
    this.buffer = this.calibrate(e, score);
  }

  private handleSymbolPointerLeave = (_: PointerEvent) => {
    if (this.effectivelyDisabled || this.readonly) return;
    this.buffer = -1;
  }

  private handleSymbolClick = (e: PointerEvent, symbol: HTMLElement) => {
    if (this.effectivelyDisabled || this.readonly) return;
    const score = Number(symbol.dataset.score);
    const val = this.precision < 1 ? this.calibrate(e, score, symbol) : score;
    const next = this.value === val ? 0 : val;
    if (next === this.value) return;
    this.value = next;
    this.emitChange();
  }

  private handleSymbolKeydown = (e: KeyboardEvent) => {
    if (this.effectivelyDisabled || this.readonly) return;

    const symbols = Array.from(this.renderRoot.querySelectorAll('.symbol')) as HTMLElement[];
    const currentSymbol = e.currentTarget as HTMLElement;
    const currentIndex = symbols.indexOf(currentSymbol);
    if (currentIndex === -1) return;

    // 화살표·Home·End 는 «옮기고 고른다» — 라디오 묶음의 키보드 계약(APG Radio Group · 네이티브 라디오). 고른 별이
    // 곧 탭 정지라, 옮기기만 하고 고르지 않으면 다음 Tab 에서 포커스가 고른 별로 되돌아갔다.
    const moveTo = (index: number) => {
      e.preventDefault();
      const score = index + 1;
      if (score !== this.value) {
        this.value = score;
        this.emitChange();
      }
      this.updateComplete.then(() => symbols[index].focus());
    };
    switch (e.key) {
      // The next star is on the right in a left-to-right row and on the left in a right-to-left one.
      case 'ArrowRight':
        moveTo(this.isRtl ? Math.max(0, currentIndex - 1) : Math.min(symbols.length - 1, currentIndex + 1));
        break;
      case 'ArrowLeft':
        moveTo(this.isRtl ? Math.min(symbols.length - 1, currentIndex + 1) : Math.max(0, currentIndex - 1));
        break;
      case 'ArrowUp':
        moveTo(Math.min(symbols.length - 1, currentIndex + 1));
        break;
      case 'ArrowDown':
        moveTo(Math.max(0, currentIndex - 1));
        break;
      case 'Home':
        moveTo(0);
        break;
      case 'End':
        moveTo(symbols.length - 1);
        break;
      case ' ':
      case 'Enter': {
        e.preventDefault();
        const score = Number((e.currentTarget as HTMLElement).dataset.score);
        const next = this.value === score ? 0 : score;
        if (next !== this.value) {
          this.value = next;
          this.emitChange();
        }
        return;
      }
      default:
        return;
    }
  }

  private calibrate(e: PointerEvent, score: number, symbol = e.currentTarget as HTMLElement): number {
    const rect = symbol.getBoundingClientRect();
    // The star fills from its start side: from the right edge in a right-to-left document.
    const x = this.isRtl ? rect.right - e.clientX : e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, x / rect.width));
    const raw = (score - 1) + ratio;
    const p = Math.max(0.01, Math.min(1, this.precision));
    return Math.max(p, Math.min(this.max, Math.round(raw / p) * p));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-rating': URating;
  }
}
