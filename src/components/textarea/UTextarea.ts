import { html, nothing, PropertyValues } from "lit";
import type { FieldAppearance, FieldSize } from '../input/UInput.js';
import { customElement, property, query, state } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import { live } from "lit/directives/live.js";
import '../field/UField.js';

import { UFormControlElement } from "../UFormControlElement.js";
import { Locale } from "../../utilities/Locale.js";
import type { AutoCapitalize, EnterKeyHint, InputModeOption } from "../input/UInput.js";
import { styles } from "./UTextarea.styles.js";
import { fitMarks, markAt, shiftMarks, TextMarkLayer } from "./text-marks.js";
import { enumeratedValues } from "../../utilities/enumerated.js";

/** `info` · `success` 는 바탕색만, `warning` 은 점선 밑줄, `danger` 는 물결 밑줄을 함께 그린다. */
export type TextMarkTone = 'info' | 'success' | 'warning' | 'danger';

/** One marked stretch of a text field's value. */
export interface TextMark {
  /** Position of the first character, counted as in `String#slice`. */
  start: number;
  /** Position after the last character. */
  end: number;
  /** Face of the mark (default `info`). */
  tone?: TextMarkTone;
  /** What the mark means, in words — announced when the caret enters it. */
  label?: string;
  /** The app's own id for the mark — comes back in `mark-select` and is what `selectMark()` takes. */
  key?: string;
}

export interface MarkSelectDetail {
  /** The mark the caret is in now, or `null` after it left one. Its `start`/`end` follow the text as edited so far. */
  mark: TextMark | null;
  /** `mark.key`, or `null`. */
  key: string | null;
}

type TextareaResize = 'none' | 'vertical' | 'horizontal' | 'both' | 'auto';

/**
 * 여러 줄의 텍스트 입력을 지원하는 텍스트에어리어 컴포넌트입니다.
 *
 * @csspart field - u-field 요소
 * @csspart container - 텍스트에어리어를 감싸는 요소
 * @csspart textarea - 실제 텍스트에어리어 요소
 * @csspart counter - 글자 수 표시 영역
 * @csspart mark - `marks` 의 표시 하나(글 뒤의 바탕과 밑줄)
 *
 * @cssprop --u-textarea-display - 호스트의 display (기본값: inline-block). 폼/그리드 셀에서
 *   컨테이너 폭을 채우려면 `block`으로 지정한다.
 * @cssprop --u-textarea-width - 호스트의 width (기본값: auto). flex 컨테이너처럼 block만으로는
 *   늘어나지 않는 맥락에서 `100%`로 지정한다.
 * 
 * @event input - 입력값이 변경될 때 발생
 * @event change - 값이 확정됐을 때 발생
 * @event mark-select - 캐럿이 `marks` 의 표시에 들어가거나(클릭 · 화살표) 거기서 나오면 발생 — `detail.mark` 와 `detail.key`,
 *   나왔으면 둘 다 `null`. `selectMark()` 로는 나지 않는다
 */
@customElement('u-textarea')
export class UTextarea extends UFormControlElement<string> {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    appearance: enumeratedValues<FieldAppearance>()(['outlined', 'soft', 'underlined', 'plain']),
    size: enumeratedValues<FieldSize>()(['sm', 'md', 'lg']),
    resize: enumeratedValues<TextareaResize>()(['none', 'vertical', 'horizontal', 'both', 'auto']),
  };

  static styles = [ super.styles, styles ];
  protected static override fieldBox = true;

  /** 스타일 변형 */
  /** 외형 정도 */
  @property({ type: String, reflect: true }) appearance: FieldAppearance = 'outlined';
  /**
   * 크기 — 버튼의 `size` 와 같은 세 단(`md` 기본 = `--u-density`(14px) · `sm` = 그 6/7(12px) · `lg` = 8/7(16px) — 밀도 단을 바꾸면 셋이 함께 움직인다).
   * 상자 높이는 글자 크기에서 파생된다(1.5em 줄 + 필드 상자 여백 × 2 + 테두리) — 같은 `size` 의 버튼과
   * 한 줄에 서도록. 테마는 필드 상자 토큰(`--u-field-padding-block`)으로 단마다 높이를 다듬는다.
   */
  @property({ type: String, reflect: true }) size: FieldSize = 'md';
  /** 리사이즈 모드 */
  @property({ type: String, reflect: true }) resize: TextareaResize = 'auto';
  /** 최소 행 수 */
  @property({ type: Number, attribute: 'min-rows' }) minRows?: number;
  /** 최대 행 수 */
  @property({ type: Number, attribute: 'max-rows' }) maxRows?: number;
  /** 글자수 표시 여부 */
  @property({ type: Boolean, reflect: true }) counter: boolean = false;
  /** 최소 길이 */
  @property({ type: Number }) minlength?: number;
  /** 최대 길이 */
  @property({ type: Number }) maxlength?: number;
  /** 입력 방향 정보 */
  @property({ type: String }) dirname?: string;
  /** 모바일 가상 키보드 유형 */
  @property({ type: String }) inputmode?: InputModeOption;
  /** 모바일 엔터 키 레이블 */
  @property({ type: String }) enterkeyhint?: EnterKeyHint;
  /** 맞춤법 검사 여부 */
  @property({ type: Boolean }) spellcheck: boolean = false;
  /** 자동 포커스 여부 */
  @property({ type: Boolean }) autofocus: boolean = false;
  /** 자동 교정 기능 설정 (iOS) */
  @property({ type: Boolean }) autocorrect: boolean = false;
  /** 대문자 자동 변환 */
  @property({ type: String }) autocapitalize: AutoCapitalize = 'off';
  /** 자동 완성 기능 설정 */
  @property({ type: String }) autocomplete?: AutoFill;
  /** placeholder 텍스트 */
  @property({ type: String }) placeholder?: string;

  /**
   * 글 안의 표시 — 고치는 동안에도 글자 뒤에 바탕색(`warning` · `danger` 는 밑줄도)을 그린다. 자리는 `value` 의 글자 위치다.
   * 글이 고쳐지면 남은 표시를 옮기고 고친 자리의 표시는 뺀다 — 앱이 새 글로 다시 재어 새 배열을 줄 때까지의 임시다. 속성으로는 못 준다.
   */
  @property({ attribute: false }) marks?: readonly TextMark[];

  @query('textarea', true) textareaEl?: HTMLTextAreaElement;

  /** 지금 글에 맞춰 옮긴 표시 — 그리는 것도 고르는 것도 이것이다. */
  @state() private shownMarks: TextMark[] = [];
  /** 캐럿이 든 표시. */
  @state() private currentMark: TextMark | null = null;
  private readonly markLayer = new TextMarkLayer(this, () => ({
    textarea: this.textareaEl,
    layer: this.renderRoot?.querySelector<HTMLElement>('.marks'),
  }));

  /** 폭이 바뀌면 줄 수가 바뀐다 — `resize="auto"` 의 높이를 다시 맞춘다. 높이만 바뀐 알림(우리가 맞춘 것)은 지나간다. */
  private widthObserver?: ResizeObserver;
  private fittedWidth = -1;
  private fitFrame = 0;

  connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) this.watchWidth();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.widthObserver?.disconnect();
    cancelAnimationFrame(this.fitFrame);
  }

  protected firstUpdated(changedProperties: PropertyValues): void {
    super.firstUpdated(changedProperties);
    this.watchWidth();
  }

  private watchWidth(): void {
    if (!this.textareaEl || typeof ResizeObserver === 'undefined') return;
    this.widthObserver ??= new ResizeObserver(() => {
      if (this.resize === 'auto' && this.textareaEl?.offsetWidth !== this.fittedWidth) this.resizeTextarea();
    });
    this.widthObserver.observe(this.textareaEl);
  }

  protected willUpdate(changedProperties: PropertyValues): void {
    super.willUpdate(changedProperties);
    const text = this.value ?? '';
    if (changedProperties.has('marks')) this.shownMarks = fitMarks(this.marks, text.length);
    else if (changedProperties.has('value') && this.shownMarks.length) {
      this.shownMarks = shiftMarks(this.shownMarks, String(changedProperties.get('value') ?? ''), text);
    } else return;
    // 고른 표시는 이어 간다 — 새 배열이면 같은 key, 옮긴 것이면 같은 차례가 아니라 같은 표시(key · 없으면 자리)로.
    const current = this.currentMark;
    if (current) {
      this.currentMark = this.shownMarks.find(m => current.key !== undefined ? m.key === current.key : m.start === current.start && m.end === current.end) ?? null;
    }
  }

  protected async updated(changedProperties: PropertyValues): Promise<void> {
    super.updated(changedProperties);

    if (changedProperties.has('value')) {
      this.internals?.setFormValue(this.value ?? '');
    }

    await this.updateComplete;

    if (this.resize === 'auto' && (['value','minRows','maxRows','resize']
      .some(k => changedProperties.has(k))
    )) {
      this.resizeTextarea();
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
        <div class="container" part="container">
          ${this.shownMarks.length ? this.renderMarks() : nothing}
          <textarea part="textarea"
            scrollable
            aria-label=${ifDefined(this.resolvedAriaLabel)}
            aria-description=${ifDefined(this.resolvedAriaDescription)}
            ?required=${this.required}
            ?disabled=${this.effectivelyDisabled}
            ?readonly=${this.readonly}
            rows=${this.minRows || 1}
            minlength=${ifDefined(this.minlength)}
            maxlength=${ifDefined(this.maxlength)}
            dirname=${ifDefined(this.dirname)}
            spellcheck=${this.spellcheck}
            ?autofocus=${this.autofocus}
            ?autocorrect=${this.autocorrect}
            autocapitalize=${ifDefined(this.autocapitalize)}
            autocomplete=${ifDefined(this.autocomplete)}
            enterkeyhint=${ifDefined(this.enterkeyhint)}
            inputmode=${ifDefined(this.inputmode)}
            placeholder=${ifDefined(this.placeholder)}
            name=${ifDefined(this.name)}
            .value=${live(this.value || '')}
            @input=${this.handleTextareaInput}
            @change=${this.handleTextareaChange}
            @selectionchange=${this.handleCaret}
            @keyup=${this.handleCaret}
            @pointerup=${this.handleCaret}
          ></textarea>
        </div>
        ${this.marks ? html`<span class="mark-status" role="status">${this.currentMark?.label ?? ''}</span>` : nothing}

        <div class="counter" part="counter" ?hidden=${!this.counter}>
          ${this.value?.length}${this.maxlength ? ` / ${this.maxlength}` : ''}
        </div>
      </u-field>
    `;
  }

  /** 글 뒤의 층 — 같은 글을 투명하게 앉히고 표시만 보인다. 뜻은 상태 영역이 말하므로 보조기술에는 감춘다. */
  private renderMarks() {
    const text = this.value ?? '';
    let at = 0;
    const runs = this.shownMarks.map(mark => {
      const before = text.slice(at, mark.start);
      at = mark.end;
      return html`${before}<span class="mark" part="mark" data-tone=${mark.tone ?? 'info'} ?data-current=${mark === this.currentMark}>${text.slice(mark.start, mark.end)}</span>`;
    });
    // 마지막 줄바꿈 뒤의 빈 줄도 높이를 갖게 한다 — textarea 는 그 줄을 그린다.
    return html`<div class="marks" aria-hidden="true"><div class="marks-text">${runs}${text.slice(at)}${'\u200b'}</div></div>`;
  }

  protected setValidity(): void {
    const v = this.textareaEl?.validity;
    let flags: ValidityStateFlags = {};
    let message = '';

    if (v?.valueMissing) {
      flags = { valueMissing: true };
      message = Locale.getValue('valueMissing');
    } else if (v?.tooShort) {
      flags = { tooShort: true };
      message = Locale.getValue('tooShort', { min: this.minlength ?? 0 });
    } else if (v?.tooLong) {
      flags = { tooLong: true };
      message = Locale.getValue('tooLong', { max: this.maxlength ?? 0 });
    }

    this.commit(flags, message, this.textareaEl ?? undefined);
  }

  public reset(): void {
    this.value = undefined;
    this.invalid = false;
  }

  public override focus(options?: FocusOptions): void {
    this.renderForFocus();
    this.textareaEl?.focus(options);
  }

  public blur(): void {
    this.textareaEl?.blur();
  }

  /**
   * `key` 의 표시를 고르고 보이게 한다 — 그 글자들이 선택되고 입력칸으로 초점이 온다. `focus: false` 면 초점은 두고 표시만
   * 강조한다(옆 표를 화살표로 훑는 동안). 그런 표시가 없으면 `false`. `mark-select` 는 나지 않는다.
   */
  public selectMark(key: string, options: { focus?: boolean } = {}): boolean {
    const mark = this.shownMarks.find(m => m.key === key);
    const textarea = this.textareaEl;
    if (!mark || !textarea) return false;
    if (options.focus !== false) textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(mark.start, mark.end);
    this.currentMark = mark;
    this.revealMark(textarea, this.shownMarks.indexOf(mark));
    return true;
  }

  /** 표시가 보이도록 입력칸을 안에서 스크롤하고, 그다음 페이지를 스크롤한다. */
  private revealMark(textarea: HTMLTextAreaElement, index: number): void {
    const run = this.renderRoot.querySelectorAll<HTMLElement>('.mark')[index];
    if (!run) return;
    const box = textarea.getBoundingClientRect();
    const { top, bottom } = run.getBoundingClientRect();
    if (top < box.top) textarea.scrollTop -= box.top - top;
    else if (bottom > box.bottom) textarea.scrollTop += bottom - box.bottom;
    this.markLayer.hostUpdated();
    run.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /** 캐럿이 든 표시가 바뀌면 알린다. 초점이 없을 때의 선택 변경(폼 초기화 등)은 사람이 옮긴 것이 아니다. */
  private handleCaret = (): void => {
    const textarea = this.textareaEl;
    if (!textarea || !this.marks || (this.renderRoot as ShadowRoot).activeElement !== textarea) return;
    const mark = this.shownMarks[markAt(this.shownMarks, textarea.selectionStart, textarea.selectionEnd)] ?? null;
    if (mark === this.currentMark) return;
    this.currentMark = mark;
    this.fire<MarkSelectDetail>('mark-select', { detail: { mark, key: mark?.key ?? null }, cancelable: false });
  };

  /** 다음 프레임에 높이를 글에 맞춘다 — 한 프레임 안에서 비우고 재고 채워야 중간 높이가 화면에 서지 않는다. */
  private resizeTextarea(): void {
    cancelAnimationFrame(this.fitFrame);
    this.fitFrame = requestAnimationFrame(() => this.fitHeight());
  }

  private fitHeight(): void {
    const textarea = this.textareaEl;
    if (!textarea || this.resize !== 'auto') return;
    this.fittedWidth = textarea.offsetWidth;

    const computed = getComputedStyle(textarea);
    const lineHeight = parseFloat(computed.lineHeight) || parseFloat(computed.fontSize) * 1.5;
    const paddingY = parseFloat(computed.paddingTop) + parseFloat(computed.paddingBottom);
    const borderY = parseFloat(computed.borderTopWidth) + parseFloat(computed.borderBottomWidth);
    const extra = paddingY + borderY;

    const minHeight = this.minRows
      ? lineHeight * this.minRows + extra
      : lineHeight + extra;
    const maxHeight = this.maxRows
      ? lineHeight * this.maxRows + extra
      : Infinity;

    textarea.style.height = 'auto';
    const scrollHeight = textarea.scrollHeight;
    textarea.style.height = `${Math.min(Math.max(scrollHeight, minHeight), maxHeight)}px`;
    textarea.style.overflowY = scrollHeight > maxHeight ? 'auto' : 'hidden';
  }

  private handleTextareaInput = (e: InputEvent) => {
    this.value = this.textareaEl?.value;
    this.relay(e);
  }

  private handleTextareaChange = (e: Event) => {
    this.value = this.textareaEl?.value;

    if (!this.novalidate) {
      this.validate();
    }
    this.relay(e);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-textarea': UTextarea;
  }
  interface HTMLElementEventMap {
    'mark-select': CustomEvent<MarkSelectDetail>;
  }
}
