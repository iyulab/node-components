import { html, PropertyValues, TemplateResult } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import '../field/UField.js';
import '../tooltip/UTooltip.js';

import { UFormControlElement } from "../UFormControlElement.js";
import { Locale } from "../../utilities/Locale.js";
import { styles } from "./USlider.styles.js";

export interface SliderMark {
  value: number;
  label?: string;
}

export type SliderFormatter = (value: number) => string;

type ThumbId = 'min' | 'max';

/**
 * 범위 내에서 값을 선택하는 슬라이더 컴포넌트입니다.
 * 단일 thumb 및 range(dual-thumb) 모드를 지원합니다.
 *
 * @slot thumb - 커스텀 thumb 콘텐츠
 * @slot thumb-end - range 모드에서 끝 커스텀 thumb
 *
 * @csspart field - u-field 요소
 * @csspart container - 슬라이더 전체 컨테이너
 * @csspart track - 트랙 영역
 * @csspart fill - 활성화 영역
 * @csspart thumb - 첫 번째 thumb
 * @csspart thumb-end - range 모드의 끝 thumb
 * @csspart thumb-tooltip - thumb에 표시되는 툴팁
 * @csspart mark - 마크 요소
 * @csspart mark-label - 마크 라벨
 *
 * @cssprop --slider-fill-color - 활성화 영역 색상
 * @cssprop --slider-track-height - 트랙 높이
 * @cssprop --slider-track-color - 트랙 배경 색상
 * @cssprop --slider-thumb-size - thumb 크기 (**보이는 원의 지름**. 잡히는 영역은 이것과
 *   별개로 24×24 하한을 가진다 — WCAG 2.2 SC 2.5.8. 이 값을 24px 아래로 낮춰도 포인터 타깃은
 *   줄지 않는다.)
 * @cssprop --slider-thumb-color - thumb 색상
 * @cssprop --slider-thumb-border-color - thumb 테두리 색상
 * @cssprop --slider-mark-size - 마크 크기
 * @cssprop --slider-mark-color - 마크 색상
 * @cssprop --slider-mark-border-color - 마크 테두리 색상
 *
 * @event input - 사용자 상호작용으로 값이 바뀔 때마다 발생 — 드래그하는 동안 값이 바뀔 때마다, 키보드는 조작마다
 *   (`change` 바로 앞). 프로그램적 value 세팅으로는 발화하지 않는다.
 * @event change - 사용자 상호작용으로 값이 확정됐을 때 발생 — 드래그는 완료(pointerup) 시,
 *   키보드는 조작마다. 프로그램적 value 세팅으로는 발화하지 않는다.
 */
@customElement('u-slider')
export class USlider extends UFormControlElement<number | number[]> {
  static styles = [super.styles, styles];

  /** range 모드 (dual-thumb) */
  @property({ type: Boolean, reflect: true }) range: boolean = false;
  /** 슬라이더 옆에 현재 값 표시 여부 */
  @property({ type: Boolean, attribute: 'show-value' }) showValue: boolean = false;
  /** 드래그 시 마우스 위치 값 표시 여부 */
  @property({ type: Boolean, attribute: 'show-tooltip' }) showTooltip: boolean = false;
  /** 커스텀 포매터 */
  @property({ attribute: false }) formatter?: SliderFormatter;
  /** 마크 설정 */
  @property({ attribute: false }) marks?: SliderMark[];
  /** 손잡이가 `marks` 의 값에만 선다 — 간격이 고르지 않은 자리(값이 바뀐 날 · 요금 구간의 경계). `step` 은 쓰지 않는다. */
  @property({ type: Boolean, reflect: true, attribute: 'marks-only' }) marksOnly: boolean = false;
  /** 시작값 오프셋 (single value only) */
  @property({ type: Number }) offset?: number;
  /** 최솟값 */
  @property({ type: Number }) min: number = 0;
  /** 최댓값 */
  @property({ type: Number }) max: number = 100;
  /** 값 변경 단위 */
  @property({ type: Number }) step: number = 1;

  /** 슬라이더 값. attribute로는 숫자 또는 range용 JSON 배열(`value='[10,20]'`)을 지원한다. */
  @property({
    converter: {
      fromAttribute: (value: string | null): number | number[] | undefined => {
        if (value == null) return undefined;
        if (value.trim().startsWith('[')) {
          try { return JSON.parse(value); } catch { return undefined; }
        }
        const n = Number(value);
        return Number.isNaN(n) ? undefined : n;
      },
    },
  }) value?: number | number[];

  @state() private dragging: ThumbId | null = null;
  @query('.track') private trackEl!: HTMLElement;
  @query('.container') private containerEl?: HTMLElement;
  /** `.container`는 포인터 이벤트 좌표 계산용 래퍼일 뿐 tabindex가 없다 — 실제
   *  포커스 가능한 대상은 min thumb(단일 모드의 유일한 thumb, range 모드의 시작값)다. */
  @query('.thumb[data-thumb="min"]') private minThumbEl?: HTMLElement;

  protected shouldValidate(changed: PropertyValues): boolean {
    return super.shouldValidate(changed) || changed.has('min') || changed.has('max');
  }

  public get valueAsNumber(): number {
    return Array.isArray(this.value) ? this.value[0] : this.value || 0;
  }

  public get valueAsArray(): number[] {
    return Array.isArray(this.value) ? this.value : [this.value || 0, this.value || 0];
  }

  private get minVal(): number {
    return Array.isArray(this.value) ? this.value[0] : this.min;
  }
  private set minVal(v: number) {
    this.value = [v, this.maxVal];
  }

  private get maxVal(): number {
    return Array.isArray(this.value) ? this.value[1] : this.max;
  }
  private set maxVal(v: number) {
    this.value = [this.minVal, v];
  }

  private get fillStart(): number {
    if (this.range) return this.valToPercent(Math.min(this.minVal, this.maxVal));
    if (this.offset !== undefined) return this.valToPercent(Math.min(this.offset, this.valueAsNumber));
    return 0;
  }

  private get fillEnd(): number {
    if (this.range) return this.valToPercent(Math.max(this.minVal, this.maxVal));
    if (this.offset !== undefined) return this.valToPercent(Math.max(this.offset, this.valueAsNumber));
    return this.valToPercent(this.valueAsNumber);
  }

  private get hasMarks(): boolean {
    return !!this.marks && this.marks.length > 0;
  }

  protected willUpdate(changedProperties: PropertyValues) {
    super.willUpdate(changedProperties);

    if (changedProperties.has('value') || changedProperties.has('marksOnly') || (this.marksOnly && changedProperties.has('marks'))) {
      this.onChangeValue();
    }
  }

  render() {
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
        <span slot="label-aside" ?hidden=${!this.showValue}>
          ${this.formatDisplay()}
        </span>

        <div class="container" part="container"
          @pointerdown=${this.handleContainerPointerDown}
        >
          <div class="track" part="track">
            <div class="fill" part="fill"
              .style=${`inset-inline-start: ${this.fillStart}%; width: ${this.fillEnd - this.fillStart}%`}>
            </div>
          </div>

          <div class="marks" ?hidden=${!this.hasMarks}>
            ${this.marks?.map(m => html`
                <span class="mark" part="mark" 
                  .style=${`inset-inline-start: ${this.valToPercent(m.value)}%`}
                ></span>`
              )}
          </div>

          ${this.renderThumb('min')}
          ${this.renderThumb('max')}
        </div>

        <div class="mark-labels" ?hidden=${!this.hasMarks}>
          ${this.marks?.map(m => html`
              <span class="mark-label" part="mark-label"
                .style=${`inset-inline-start: ${this.valToPercent(m.value)}%`}>
                ${m.label}
              </span>`
            )}
        </div>
      </u-field>
    `;
  }

  protected setValidity(): void {
    const v = this.valueAsNumber;
    let flags: ValidityStateFlags = {};
    let message = '';

    if (this.required && !v) {
      flags = { valueMissing: true };
      message = Locale.getValue('valueMissing');
    } else if (v < this.min) {
      flags = { rangeUnderflow: true };
      message = Locale.getValue('rangeUnderflow', { min: this.min });
    } else if (v > this.max) {
      flags = { rangeOverflow: true };
      message = Locale.getValue('rangeOverflow', { max: this.max });
    }

    this.commit(flags, message, this.containerEl ?? undefined);
  }

  public reset(): void {
    if (this.range) {
      this.value = [this.min, this.max];
    } else {
      this.value = this.offset ?? this.min;
    }
    this.invalid = false;
  }

  /** thumb는 div라 네이티브 `disabled`가 없다 — disabled일 때 `tabindex="-1"`로만 Tab
   *  순서에서 빠지고 프로그램적 `.focus()`는 여전히 통과하므로, `UInput.focus()`가
   *  네이티브 `disabled` `<input>`에서 얻는 것과 같은 no-op을 여기서 직접 재현한다. */
  public override focus(options?: FocusOptions): void {
    this.renderForFocus();
    if (this.effectivelyDisabled) return;
    this.minThumbEl?.focus(options);
  }

  public blur(): void {
    this.minThumbEl?.blur();
  }

  private onChangeValue() {
    if (Array.isArray(this.value)) {
      this.value = [this.snap(this.value[0]), this.snap(this.value[1])];
    } else if (typeof this.value === 'number') {
      this.value = this.snap(this.value);
    }

    this.internals?.setFormValue(this.valueAsNumber.toString());
  }

  /** 사용자 상호작용으로 값이 확정된 경로에서만 호출한다 — 프로그램적 value 세팅은
   *  네이티브 폼 컨트롤과 동일하게 change를 발화하지 않는다. */
  private emitChange(): void {
    this.dispatchEvent(new Event('change', {
      bubbles: true,
      composed: true
    }));
  }

  /** 드래그 중간을 포함해 사용자가 값을 바꾼 때마다 — 네이티브 `<input type="range">` 의 `input`. */
  private emitInput(): void {
    this.dispatchEvent(new Event('input', {
      bubbles: true,
      composed: true
    }));
  }

  private renderThumb(thumb: ThumbId): TemplateResult {
    const isEnd = thumb === 'max';
    const val = this.getThumbValue(thumb);
    const pct = this.valToPercent(val);

    return html`
      <div class="thumb" part=${isEnd ? 'thumb-end' : 'thumb'}
        role="slider"
        aria-label=${ifDefined(this.resolvedAriaLabel)}
        aria-valuenow=${val}
        aria-valuemin=${this.min}
        aria-valuemax=${this.max}
        aria-valuetext=${this.formatValue(val)}
        aria-orientation="horizontal"
        aria-disabled=${this.effectivelyDisabled ? 'true' : 'false'}
        ?hidden=${isEnd && !this.range}
        .style=${`inset-inline-start: ${pct}%`}
        tabindex=${this.effectivelyDisabled || (isEnd && !this.range) ? -1 : 0}
        data-thumb=${thumb}
        @keydown=${this.handleThumbKeyDown}
      >
        <div class="thumb-content">
          <slot name=${isEnd ? 'thumb-end' : 'thumb'}></slot>
        </div>
        <u-tooltip part="thumb-tooltip"
          ?disabled=${!this.showTooltip} 
          placement="top"
          offset="8"
        >
          ${this.formatValue(val)}
        </u-tooltip>
      </div>
    `;
  }

  private formatDisplay(): string {
    if (this.range) {
      return `${this.formatValue(this.minVal)} ~ ${this.formatValue(this.maxVal)}`;
    } else {
      return this.formatValue(this.valueAsNumber);
    }
  }

  private formatValue(val: number): string {
    return this.formatter ? this.formatter(val) : `${val}`;
  }

  private valToPercent(val: number): number {
    const range = this.max - this.min;
    return range === 0 ? 0 : ((val - this.min) / range) * 100;
  }

  private percentToVal(pct: number): number {
    return this.snap(this.min + (pct / 100) * (this.max - this.min));
  }

  /** `marks-only` 일 때 손잡이가 설 수 있는 값(작은 것부터). 아니면 `null` — `step` 의 격자를 쓴다. */
  private get stops(): number[] | null {
    if (!this.marksOnly || !this.marks) return null;
    const stops = this.marks.map(m => m.value).filter(v => v >= this.min && v <= this.max).sort((a, b) => a - b);
    return stops.length > 0 ? stops : null;
  }

  private snap(val: number): number {
    const stops = this.stops;
    if (stops) return stops.reduce((near, v) => Math.abs(v - val) < Math.abs(near - val) ? v : near);
    const stepped = Math.round((val - this.min) / this.step) * this.step + this.min;
    return Math.min(this.max, Math.max(this.min, parseFloat(stepped.toFixed(10))));
  }

  private getThumbValue(thumb: ThumbId): number {
    if (thumb === 'max') return this.maxVal;
    return this.range ? this.minVal : this.valueAsNumber;
  }

  private handleContainerPointerDown = (e: PointerEvent) => {
    if (this.effectivelyDisabled || this.readonly) return;

    const getPointerValue = (ev: PointerEvent) => {
      if (!this.trackEl) return 0;
      const rect = this.trackEl.getBoundingClientRect();
      // The value grows from the start side: from the right edge in a right-to-left document.
      const x = this.isRtl ? rect.right - ev.clientX : ev.clientX - rect.left;
      const pct = (Math.max(0, Math.min(rect.width, x)) / rect.width) * 100;
      return this.percentToVal(pct);
    }

    // 드래그 시작 시점 값을 기억해 pointerup에서 실제로 바뀐 경우에만 change를 발화한다.
    const before = JSON.stringify(this.value);
    let last = before;
    const emitMoved = () => {
      const now = JSON.stringify(this.value);
      if (now === last) return;
      last = now;
      this.emitInput();
    };

    const val = getPointerValue(e);
    if (this.range) {
      const closer = Math.abs(val - this.minVal) <= Math.abs(val - this.maxVal) ? 'min' : 'max';
      this.dragging = closer;
      if (closer === 'min') this.minVal = val; 
      else this.maxVal = val;
    } else {
      this.dragging = 'min';
      this.value = val;
    }
    // 네이티브 range 처럼 트랙 어디를 눌러도 초점은 손잡이에 — 누른 뒤 곧바로 화살표로 다듬는다.
    this.renderRoot.querySelector<HTMLElement>(`.thumb[data-thumb="${this.dragging}"]`)?.focus({ preventScroll: true });
    emitMoved();

    const handleDocumentMove = (ev: PointerEvent) => {
      ev.preventDefault();
      const val = getPointerValue(ev);
      if (this.dragging === 'min') {
        if (this.range) this.minVal = Math.min(val, this.maxVal);
        else this.value = val;
      } else if (this.dragging === 'max') {
        this.maxVal = Math.max(val, this.minVal);
      }
      emitMoved();
    };

    // 트랙은 초점을 받지 않으므로 mousedown 의 기본 동작이 방금 준 초점을 거둔다. 요소에 달면 낭독기가 트랙을 «누를 수 있음» 으로
    // 읽는다 — 끄는 동안만 document 에 단다.
    const keepThumbFocus = (ev: MouseEvent) => ev.preventDefault();

    const handleDocumentUp = () => {
      document.removeEventListener('mousedown', keepThumbFocus);
      document.removeEventListener('pointermove', handleDocumentMove);
      document.removeEventListener('pointerup', handleDocumentUp);
      document.removeEventListener('pointercancel', handleDocumentUp);
      this.dragging = null;
      if (JSON.stringify(this.value) !== before) this.emitChange();
    };

    document.addEventListener('mousedown', keepThumbFocus);
    document.addEventListener('pointermove', handleDocumentMove);
    document.addEventListener('pointerup', handleDocumentUp);
    // 브라우저가 터치를 가져가면(스크롤 · 시스템 제스처) pointerup 은 오지 않는다 — 여기서 끝내지 않으면 다음 손짓이 손잡이를 끈다.
    document.addEventListener('pointercancel', handleDocumentUp);
  };

  private handleThumbKeyDown = (e: KeyboardEvent) => {
    if (this.effectivelyDisabled || this.readonly) return;

    const thumb = (e.currentTarget as HTMLElement).dataset.thumb as ThumbId;
    const currentVal = this.getThumbValue(thumb);
    const bigStep = (this.max - this.min) / 10;

    let delta: number;
    switch (e.key) {
      // Like a native range input: in a right-to-left document the left arrow raises the value.
      case 'ArrowRight':
        delta = this.isRtl ? -this.step : this.step;
        break;
      case 'ArrowLeft':
        delta = this.isRtl ? this.step : -this.step;
        break;
      case 'ArrowUp':
        delta = this.step;
        break;
      case 'ArrowDown':
        delta = -this.step;
        break;
      case 'PageUp':
        delta = bigStep;
        break;
      case 'PageDown':
        delta = -bigStep;              
        break;
      case 'Home':
        delta = this.min - currentVal; 
        break;
      case 'End':
        delta = this.max - currentVal; 
        break;
      default:
        return;
    }

    e.preventDefault();
    const newVal = this.stops ? this.nextStop(this.stops, currentVal, delta) : this.snap(currentVal + delta);
    const before = JSON.stringify(this.value);

    if (thumb === 'min') {
      if (this.range) this.minVal = Math.min(newVal, this.maxVal);
      else this.value = newVal;
    } else {
      this.maxVal = Math.max(newVal, this.minVal);
    }
    if (JSON.stringify(this.value) !== before) {
      this.emitInput();
      this.emitChange();
    }
  };

  /** 눌린 키가 데려갈 자리 — 한 번에 적어도 한 자리는 가고(간격이 `step` 보다 넓어도), Page 키는 그 폭에 가까운 자리까지 간다. */
  private nextStop(stops: number[], from: number, delta: number): number {
    const ahead = delta > 0 ? stops.filter(v => v > from) : stops.filter(v => v < from).reverse();
    if (ahead.length === 0 || delta === 0) return from;
    return ahead.reduce((near, v) => Math.abs(v - from) <= Math.abs(delta) ? v : near);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-slider': USlider;
  }
}