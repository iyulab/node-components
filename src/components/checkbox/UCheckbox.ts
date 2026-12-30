import { html, PropertyValues } from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { live } from "lit/directives/live.js";
import { ifDefined } from "lit/directives/if-defined.js";
import '../icon/UIcon.js';

import { UFormControlElement } from "../UFormControlElement.js";
import { Locale } from "../../utilities/Locale.js";
import { styles } from "./UCheckbox.styles.js";
import { enumeratedValues } from "../../utilities/enumerated.js";

/** 외형 정도 — `solid` 체크 칸을 색으로 채움(기본) · `outlined` 테두리와 체크 표시만 색. */
export type CheckboxAppearance = "solid" | "outlined";
/** 역할 축(`primary`…`danger`, 의미 · 리브랜딩을 따라옴)과 장식 축(`blue`…, 색 자체 · 면역)이 병존한다. */
export type CheckboxColor =
  | "primary" | "secondary" | "info" | "success" | "warning" | "danger"
  | "blue" | "green" | "red" | "orange" | "teal" | "cyan" | "purple" | "pink" | "neutral";

/**
 * 선택/해제 상태를 토글하는 체크박스 컴포넌트입니다.
 * indeterminate 상태도 지원합니다.
 *
 * @slot - 체크박스 옆에 표시할 라벨 텍스트 (`label` attribute가 slot fallback으로 사용됨)
 * 
 * @csspart wrapper - 체크박스 전체 래퍼
 * @csspart input - 실제 체크박스 input 요소
 * @csspart checkbox - 체크박스 시각 요소
 * @csspart label - 라벨 텍스트 요소
 * @csspart description - 설명 텍스트 요소
 * 
 * @cssprop --checkbox-color - 체크 표시 색상 (outlined)
 * @cssprop --checkbox-border-color - 체크박스 테두리 색상
 * @cssprop --checkbox-background-color - 체크박스 배경색 (solid)
 *
 * @event change - 체크 상태 변경 시 발생
 * */
@customElement('u-checkbox')
export class UCheckbox extends UFormControlElement<string> {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    appearance: enumeratedValues<CheckboxAppearance>()(['solid', 'outlined']),
    color: enumeratedValues<CheckboxColor>()(['primary', 'secondary', 'info', 'success', 'warning', 'danger', 'blue', 'green', 'red', 'orange', 'teal', 'cyan', 'purple', 'pink', 'neutral']),
  };

  static styles = [ super.styles, styles ];

  /** 외형 정도 — `solid`(기본) · `outlined` */
  @property({ type: String, reflect: true }) appearance: CheckboxAppearance = "solid";
  /** 체크박스 강조 색상 — 기본 `primary`(브랜드를 따른다) */
  @property({ type: String, reflect: true }) color: CheckboxColor = "primary";
  /** 중간 상태 */
  @property({ type: Boolean, reflect: true }) indeterminate: boolean = false;
  /** 체크 여부 */
  @property({ type: Boolean, reflect: true }) checked: boolean = false;

  /** `u-form` 의 `model` 에는 제출값(`value`)이 아니라 켬/끔 상태를 싣는다. */
  override get modelValue(): unknown {
    return this.checked;
  }
  override set modelValue(value: unknown) {
    this.checked = Boolean(value);
  }

  /**
   * 네이티브 `defaultChecked` 에 해당하는 값 — **처음 연결될 때의 `checked` 속성**.
   * `checked` 는 반영(reflect)되는 속성이라 사용자가 바꾸면 속성도 바뀐다. 그래서 속성을
   * 리셋 시점에 읽으면 «현재» 가 나온다 — 기본값은 그 전에 붙잡아 둔다.
   */
  private defaultChecked?: boolean;

  connectedCallback(): void {
    this.defaultChecked ??= this.hasAttribute('checked');
    super.connectedCallback();
  }

  protected override restoreDefaults(): void {
    super.restoreDefaults();
    this.checked = this.defaultChecked ?? false;
  }

  @query('input', true) inputEl?: HTMLInputElement;

  protected shouldValidate(changed: PropertyValues): boolean {
    return super.shouldValidate(changed) || changed.has('checked');
  }

  /** `checked`(또는 그 값을 함께 결정하는 `value`)가 바뀌는 모든 경로(초기 속성 설정 ·
   *  프로그램적 대입 · 사용자 클릭)에서 폼 제출값을 동기화한다 — `UInput`/`UTextarea`와
   *  같은 경계. */
  protected updated(changedProperties: PropertyValues): void {
    super.updated(changedProperties);
    if (changedProperties.has('checked') || changedProperties.has('value')) {
      this.internals?.setFormValue(
        this.checked
        ? this.value || String(this.checked)
        : String(this.checked));
    }
  }

  render() {
    return html`
      <label class="wrapper" part="wrapper">
        <input part="input"
          type="checkbox"
          aria-label=${ifDefined(this.contentAriaLabel)}
          ?disabled=${this.effectivelyDisabled || this.readonly}
          ?required=${this.required}
          .checked=${live(this.checked)}
          @change=${this.handleInputChange}
        />
        <span class="checkbox" part="checkbox">
          <u-icon
            lib="internal"
            name=${this.indeterminate ? 'minus' : 'check'}
          ></u-icon>
        </span>
        <span class="label" part="label">
          <bdi><slot @slotchange=${this.handleLabelSlotChange}>${this.label}</slot></bdi>
          <span class="required" ?hidden=${!this.required}>*</span>
        </span>
      </label>

      <div class="description" part="description" ?hidden=${!(this.invalid && this.validationMessage) && !this.description}>
        ${this.invalid && this.validationMessage ? this.validationMessage : this.description}
      </div>
    `;
  }

  protected setValidity(): void {
    const missing = !!this.inputEl?.validity.valueMissing;
    this.commit(
      missing ? { valueMissing: true } : {},
      missing ? Locale.getValue('valueMissing') : '',
      this.shadowRoot?.querySelector('.checkbox') as HTMLElement ?? undefined,
    );
  }

  public reset(): void {
    this.checked = false;
    this.indeterminate = false;
    this.invalid = false;
  }

  public override focus(options?: FocusOptions): void {
    this.renderForFocus();
    this.inputEl?.focus(options);
  }

  public blur(): void {
    this.inputEl?.blur();
  }

  private handleInputChange = (e: Event) => {
    e.stopImmediatePropagation();

    if (this.readonly || this.effectivelyDisabled) {
      return;
    }

    const input = e.target as HTMLInputElement;
    this.indeterminate = false;
    this.checked = input.checked;

    if (!this.novalidate) {
      this.validate();
    }
    this.relay(e);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-checkbox': UCheckbox;
  }
}

