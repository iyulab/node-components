import { html, PropertyValues } from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { live } from "lit/directives/live.js";
import { ifDefined } from "lit/directives/if-defined.js";

import { UFormControlElement } from "../UFormControlElement.js";
import { Locale } from "../../utilities/Locale.js";
import { styles } from "./USwitch.styles.js";

/**
 * 온/오프 상태를 전환하는 스위치 컴포넌트입니다.
 * font-size로 전체 크기를 지정하고, CSS 변수로 다양한 스타일을 적용할 수 있습니다.
 *
 * @slot - 스위치 옆에 표시될 레이블 텍스트
 * @slot track-checked - 체크 상태에서 트랙에 표시될 콘텐츠
 * @slot track-unchecked - 체크 해제 상태에서 트랙에 표시될 콘텐츠
 * @slot thumb-checked - 체크 상태에서 thumb에 표시될 콘텐츠
 * @slot thumb-unchecked - 체크 해제 상태에서 thumb에 표시될 콘텐츠
 *
 * @csspart wrapper - 스위치 전체 래퍼
 * @csspart track - 트랙 요소
 * @csspart thumb - thumb 요소
 * @csspart label - 레이블 영역
 *
 * @cssprop --switch-track-width - 트랙 너비 (2.4em)
 * @cssprop --switch-track-height - 트랙 높이 (1.4em)
 * @cssprop --switch-track-color - 비활성 트랙 배경색
 * @cssprop --switch-track-color-checked - 활성 트랙 배경색 (기본: --u-selection-color — 테마가 가르지 않으면 --u-primary-color)
 * @cssprop --switch-thumb-size - thumb 크기 (1.1em)
 * @cssprop --switch-thumb-offset - thumb 간격 (0.15em)
 * @cssprop --switch-thumb-color - thumb 색상 (#fff)
 * @cssprop --switch-thumb-color-checked - 활성 thumb 색상 (#fff)
 * @cssprop --switch-radius - border-radius (9999px, pill 형태)
 * @cssprop --switch-duration - 전환 애니메이션 시간 (0.25s)
 *
 * @event change - 스위치 상태 변경 시 발생
 */
@customElement('u-switch')
export class USwitch extends UFormControlElement<string> {
  static styles = [ super.styles, styles ];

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
   *  프로그램적 대입 · 사용자 클릭)에서 폼 제출값을 동기화한다 — `UInput`/`UTextarea`/
   *  `UCheckbox`와 같은 경계. */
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
        <input
          type="checkbox"
          role="switch"
          aria-label=${ifDefined(this.contentAriaLabel)}
          ?disabled=${this.effectivelyDisabled || this.readonly}
          ?required=${this.required}
          .checked=${live(this.checked)}
          @change=${this.handleInputChange}
        />
        <span class="track" part="track">
          <span class="track-checked">
            <slot name="track-checked"></slot>
          </span>
          <span class="track-unchecked">
            <slot name="track-unchecked"></slot>
          </span>
          <span class="thumb" part="thumb">
            <span class="thumb-checked">
              <slot name="thumb-checked"></slot>
            </span>
            <span class="thumb-unchecked">
              <slot name="thumb-unchecked"></slot>
            </span>
          </span>
        </span>
        <span class="label" part="label">
          <!-- 형제 u-checkbox 는 슬롯 폴백으로 label 을 그리는데 여기만 없었다 — 상속받은
               공개 프로퍼티(UFormControlElement.label)를 이 컴포넌트만 한 번도 읽지 않아
               u-switch 에 label 속성을 주면 눈에 보이는 라벨도 접근성 이름도 생기지 않았다
               문서는 기본 슬롯만 가르쳐 왔으므로 문서 위반이
               아니라 «선언은 있는데 동작이 없는» 자리다.
               주의: 이 주석에 백틱을 쓰지 말 것 — html 태그드 템플릿을 그 자리에서 끝낸다. -->
          <bdi><slot @slotchange=${this.handleLabelSlotChange}>${this.label}</slot></bdi>
          <span class="required" ?hidden=${!this.required}>*</span>
        </span>
      </label>

      <div class="description" ?hidden=${!(this.invalid && this.validationMessage) && !this.description}>
        ${this.invalid && this.validationMessage ? this.validationMessage : this.description}
      </div>
    `;
  }

  protected setValidity(): void {
    const missing = !!this.inputEl?.validity.valueMissing;
    this.commit(
      missing ? { valueMissing: true } : {},
      missing ? Locale.getValue('valueMissing') : '',
      this.shadowRoot?.querySelector('.track') as HTMLElement ?? undefined,
    );
  }

  public reset(): void {
    this.checked = false;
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
    this.checked = input.checked;

    if (!this.novalidate) {
      this.validate();
    }
    this.relay(e);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-switch': USwitch;
  }
}
