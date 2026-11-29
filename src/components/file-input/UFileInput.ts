import { html, nothing, PropertyValues } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";
import '../field/UField.js';
import '../icon/UIcon.js';

import { UFormControlElement } from "../UFormControlElement.js";
import { Locale } from "../../utilities/Locale.js";
import { styles } from "./UFileInput.styles.js";
import { formatFileSize } from "../../utilities/fileSize.js";
import { setCustomState } from "../../utilities/customState.js";

import { delegate } from "../../utilities/listenInShadow.js";
/**
 * 파일 선택 입력 컴포넌트입니다. 네이티브 `<input type="file">`를 감싸
 * 디자인시스템 톤의 트리거 버튼 + 선택 결과 표시로 렌더링합니다.
 *
 * 값은 항상 `File[] | null`입니다 — `multiple`이 꺼져 있어도 선택된 파일은
 * 배열(0개 또는 1개)로 담깁니다. 폼 제출 시 파일이 1개면 그 `File`을,
 * 여러 개면 같은 `name`으로 반복 append한 `FormData`를 `ElementInternals`에
 * 전달합니다 — 네이티브 `<input type="file" multiple>`과 같은 제출 형태입니다.
 *
 * @csspart field - u-field 요소
 * @csspart container - 트리거·상태 텍스트·지우기 버튼을 감싸는 컨테이너
 * @csspart trigger - 파일 선택 트리거 버튼
 * @csspart status - 선택 상태 텍스트("선택된 파일 없음" · 파일명 · "N개 파일 선택됨")
 * @csspart clear-button - 선택 해제 버튼(u-icon)
 * @csspart input - 숨겨진 네이티브 `<input type="file">`
 * @csspart dropzone - `dropzone` 일 때 파일을 놓는 칸(트리거와 상태 줄을 담는다)
 * @csspart hint - `dropzone` 의 «여기에 끌어 놓기» 안내
 * @csspart rejected - 받지 않은 파일과 사유를 알리는 상태 줄
 *
 * `dropzone` 에 파일을 끌어 오는 동안 `:state(dragover)` 를 노출한다.
 *
 * @cssprop --u-file-input-display - 호스트의 display (기본값: inline-block)
 * @cssprop --u-file-input-width - 호스트의 width (기본값: auto)
 *
 * @event change - 선택된 파일이 바뀔 때 발생(선택·지우기 공통)
 * @event reject - 고르거나 놓은 파일 중 받지 않은 것이 있을 때 발생(`detail: { files: [{ file, reason }] }`)
 */
@customElement('u-file-input')
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
export class UFileInput extends UFormControlElement<File[] | null> {
  static styles = [ super.styles, styles ];
  protected static override fieldBox = true;

  /** 값은 attribute로 표현될 수 없다 — 항상 프로그램적으로만 설정된다. */
  @property({ attribute: false }) value: File[] | null = null;
  /** 선택 가능한 파일 형식을 제한한다(네이티브 `accept` 속성 그대로 통과). */
  @property({ type: String }) accept?: string;
  /** 여러 파일을 한 번에 선택할 수 있는지 여부. */
  @property({ type: Boolean, reflect: true }) multiple: boolean = false;
  /**
   * 파일 대신 폴더를 고른다 — 안쪽 입력에 `webkitdirectory` 를 건다(모든 주요 브라우저가 지원). 고른 폴더 아래 파일 전부가
   * `value` 에 담기고 각 `File` 의 `webkitRelativePath` 가 폴더 기준 상대 경로다. 폴더 하나가 여러 파일이므로 `multiple` 을
   * 함의한다. 브라우저는 폴더 모드에서 `accept` 를 쓰지 않는다 — 걸러야 하면 `change` 에서 `value` 를 거른다.
   */
  @property({ type: Boolean, reflect: true }) directory: boolean = false;
  /**
   * 파일을 끌어 놓는 칸을 그린다 — 놓은 파일은 고른 것과 같게 처리한다(`value` 는 통째로 바뀐다. `multiple` 이 아니면
   * 첫 파일). 칸은 포인터 보조 수단이라 Tab 정지점을 늘리지 않는다. 폴더(`directory`)는 놓기를 받지 않고 고르기만 한다.
   */
  @property({ type: Boolean, reflect: true }) dropzone: boolean = false;
  /** 파일 하나의 최대 크기(바이트) — 넘는 파일은 고르기에서도 놓기에서도 받지 않고 `reject` 로 알린다. */
  @property({ type: Number, attribute: 'max-size' }) maxSize?: number;

  /** 방금 받지 않은 파일 — 상태 줄이 알린다. 다음 고르기 · 놓기 · 지우기가 걷는다. */
  @state() private refused: UFileInputRejection[] = [];

  @query('.trigger', true) triggerEl?: HTMLButtonElement;
  @query('input[type="file"]', true) inputEl?: HTMLInputElement;

  /** `value`가 바뀌는 모든 경로(선택·지우기)에서 폼 제출값을 동기화한다 —
   *  `UInput`/`UCheckbox`와 같은 경계. 파일은 문자열로 표현할 수
   *  없으므로 1개면 `File`을, 여러 개면 같은 키로 반복 append한 `FormData`를
   *  넘긴다 — 네이티브 `<input type="file" multiple>`의 제출 형태와 동일하다. */
  protected updated(changedProperties: PropertyValues): void {
    super.updated(changedProperties);
    if (changedProperties.has('value')) {
      this.syncFormValue();
      // 바깥에서 비우면(`value = null`·빈 배열) 안쪽 입력도 비운다 — `reset()` 과 같은 결과. 남겨 두면 같은 파일을 다시
      // 고를 때 브라우저가 `change` 를 내지 않아 아무 일도 일어나지 않는다. 반대 방향(코드가 파일을 넣기)은 브라우저가 막는다.
      if ((!this.value || this.value.length === 0) && this.inputEl?.value) this.inputEl.value = '';
    }
  }

  private syncFormValue(): void {
    const files = this.value ?? [];
    if (files.length === 0) {
      this.internals?.setFormValue(null);
    } else if (files.length === 1) {
      this.internals?.setFormValue(files[0]);
    } else {
      const fd = new FormData();
      for (const file of files) {
        fd.append(this.name ?? '', file);
      }
      this.internals?.setFormValue(fd);
    }
  }

  /**
   * 이 컨트롤의 포커스 대상은 값을 담는 입력이 아니라 **파일 선택 버튼**이다. 그래서 바깥
   * 라벨을 그대로 `aria-label` 로 얹으면 버튼의 보이는 글자("파일 선택")가 접근성 이름에서
   * 사라진다 — WCAG SC 2.5.3 Label in Name 위반이고, 음성 조작 사용자가 보이는 글자로
   * 그 버튼을 부를 수 없게 된다. ⇒ **덮지 않고 합성한다**: 보이는 글자를 **앞에** 두고
   * 라벨을 맥락으로 덧붙인다(이름이 보이는 글자를 담으므로 2.5.3 을 만족하고, 같은 화면에
   * 파일 선택 버튼이 여럿일 때 서로 구분된다).
   *
   * 라벨이 없으면 아무것도 얹지 않는다 — 버튼의 보이는 글자가 곧 이름이다.
   */
  private get triggerAriaLabel(): string | undefined {
    const label = this.resolvedAriaLabel;
    return label ? `${this.triggerText}, ${label}` : undefined;
  }

  private get triggerText(): string {
    return Locale.getValue(this.directory ? 'chooseFolder' : 'chooseFile');
  }

  /** 폴더 모드의 상태 글자 — 고른 폴더 이름(상대 경로의 첫 마디)과 파일 수. 경로가 없으면(코드가 넣은 값) 파일 모드의 글자로. */
  private statusText(files: File[]): string {
    if (files.length === 0) return Locale.getValue('noFileChosen');
    const folder = this.directory ? files[0].webkitRelativePath?.split('/')[0] : '';
    if (folder) return Locale.getValue('folderSelected', { name: folder, count: files.length });
    return files.length === 1 ? files[0].name : Locale.getValue('filesSelected', { count: files.length });
  }

  render() {
    const files = this.value ?? [];
    const hasFiles = files.length > 0;
    const status = this.statusText(files);

    const blocked = this.effectivelyDisabled || this.readonly;

    const container = html`
        <div class="container" part="container">
          <button class="trigger" part="trigger"
            type="button"
            aria-label=${ifDefined(this.triggerAriaLabel)}
            ?disabled=${blocked}
            @click=${this.handleTriggerClick}
          >${this.triggerText}</button>

          <span class="status" part="status" ?data-empty=${!hasFiles}>${status}</span>

          <u-icon class="clear-btn" part="clear-button"
            ?hidden=${!hasFiles || blocked}
            role="button"
            tabindex="0"
            aria-label=${Locale.getValue('clear')}
            lib="internal"
            name="x"
            ${delegate('click', this.handleClearButtonClick)}
            @keydown=${this.handleClearButtonKeydown}
          ></u-icon>

          <input class="native-input" part="input"
            type="file"
            hidden
            name=${ifDefined(this.name)}
            accept=${ifDefined(this.accept)}
            ?multiple=${this.multiple || this.directory}
            ?webkitdirectory=${this.directory}
            ?disabled=${blocked}
            @change=${this.handleInputChange}
          />
        </div>`;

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
        ${this.dropzone
          ? html`<div class="dropzone" part="dropzone"
              @dragenter=${this.handleDragOver}
              @dragover=${this.handleDragOver}
              @dragleave=${this.handleDragLeave}
              @drop=${this.handleDrop}>
              ${container}
              ${blocked || this.directory ? nothing : html`<span class="hint" part="hint">${Locale.getValue(this.multiple ? 'dropFiles' : 'dropFile')}</span>`}
            </div>`
          : container}
        <div class="rejected" part="rejected" role="status">${this.refused.map((r) => html`<div>${this.refusalText(r)}</div>`)}</div>
      </u-field>
    `;
  }

  protected setValidity(): void {
    const missing = this.required && (!this.value || this.value.length === 0);
    this.commit(
      missing ? { valueMissing: true } : {},
      missing ? Locale.getValue('valueMissing') : '',
      this.triggerEl ?? undefined,
    );
  }

  public reset(): void {
    this.value = null;
    this.refused = [];
    this.invalid = false;
    if (this.inputEl) this.inputEl.value = '';
  }

  public focus(options?: FocusOptions): void {
    this.triggerEl?.focus(options);
  }

  public blur(): void {
    this.triggerEl?.blur();
  }

  private handleTriggerClick = (e: MouseEvent) => {
    e.stopImmediatePropagation();
    if (this.effectivelyDisabled || this.readonly) return;
    this.inputEl?.click();
  }

  private handleInputChange = (e: Event) => {
    const input = e.target as HTMLInputElement;
    const chosen = input.files ? Array.from(input.files) : [];
    const accepted = this.screen(chosen, false);
    // 전부 걸렸으면 앞서 고른 값을 남긴다. 안쪽 입력은 비워 같은 파일을 다시 골라도 `change` 가 나게 한다.
    if (chosen.length > 0 && accepted.length === 0) {
      e.stopPropagation();
      input.value = '';
      return;
    }
    this.value = accepted.length > 0 ? accepted : null;

    if (!this.novalidate) {
      this.validate();
    }
    this.relay(e);
  }

  /**
   * 받을 파일을 가르고 걸린 것을 알린다. 형식(`accept`)은 놓기에만 본다 — 고르기 창의 거르기는 브라우저의 것이다.
   */
  private screen(files: File[], dropped: boolean): File[] {
    const accepted: File[] = [];
    const refused: UFileInputRejection[] = [];
    for (const file of files) {
      if (dropped && !matchesAccept(file, this.accept)) refused.push({ file, reason: 'type' });
      else if (this.maxSize !== undefined && file.size > this.maxSize) refused.push({ file, reason: 'size' });
      else if (!this.multiple && !this.directory && accepted.length > 0) refused.push({ file, reason: 'count' });
      else accepted.push(file);
    }
    this.refused = refused;
    if (refused.length > 0) this.fire<UFileInputRejectDetail>('reject', { detail: { files: refused }, cancelable: false });
    return accepted;
  }

  private refusalText({ file, reason }: UFileInputRejection): string {
    const key = reason === 'type' ? 'fileRejectedType' : reason === 'size' ? 'fileRejectedSize' : 'fileRejectedCount';
    return Locale.getValue(key, { name: file.name, max: formatFileSize(this.maxSize ?? 0) });
  }

  /** 지금 놓기를 받는가 — 비활성 · 읽기 전용 · 폴더 칸은 받지 않는다. */
  private get takesDrop(): boolean {
    return !this.effectivelyDisabled && !this.readonly && !this.directory;
  }

  private handleDragOver = (e: DragEvent) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    // 받지 않는 칸도 기본 동작은 막는다 — 막지 않으면 브라우저가 놓은 파일을 열어 화면을 떠난다.
    e.preventDefault();
    e.dataTransfer.dropEffect = this.takesDrop ? 'copy' : 'none';
    setCustomState(this.internals, 'dragover', this.takesDrop);
  };

  private handleDragLeave = (e: DragEvent) => {
    // 칸 안의 자식으로 옮겨 갈 때도 `dragleave` 가 난다.
    if (e.relatedTarget instanceof Node && (e.currentTarget as Node).contains(e.relatedTarget)) return;
    setCustomState(this.internals, 'dragover', false);
  };

  private handleDrop = (e: DragEvent) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    setCustomState(this.internals, 'dragover', false);
    if (!this.takesDrop) return;
    const accepted = this.screen(Array.from(e.dataTransfer.files), true);
    if (accepted.length === 0) return;
    if (this.inputEl) this.inputEl.value = '';
    this.value = accepted;
    if (!this.novalidate) {
      this.validate();
    }
    this.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
    this.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
  };

  private handleClearButtonClick = (e: PointerEvent) => {
    e.stopImmediatePropagation();
    this.reset();
    // 선택 경로(handleInputChange)와 같은 "값이 바뀌었다" 신호를 여기서도 낸다 —
    // input 이벤트 하나만 구독하는 소비자도 클리어를 감지한다(UInput 의 clearable 과
    // 같은 경계). change는 그 위에 "상호작용이 끝났다"는 신호로 겸용 유지.
    this.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
    this.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    this.focus();
  }

  /** `clear-btn`은 순수 표시 요소(`u-icon`)라 네이티브 키보드 활성화가 없다 —
   *  `role="button"`+`tabindex="0"`로 포커스 가능하게 한 뒤, Enter/Space를 같은
   *  클릭 핸들러로 릴레이한다(`UInput.handleSuffixIconKeydown`과 같은 패턴). */
  private handleClearButtonKeydown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    this.handleClearButtonClick(e as unknown as PointerEvent);
  }
}

/** Whether `file` is one the `accept` list allows — extensions (`.pdf`), `type/*` and exact MIME types. */
function matchesAccept(file: File, accept: string | undefined): boolean {
  const tokens = (accept ?? '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
  if (tokens.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return tokens.some((t) =>
    t.startsWith('.') ? name.endsWith(t) : t.endsWith('/*') ? type.startsWith(t.slice(0, -1)) : type === t);
}

/** One file `<u-file-input>` did not take, and why. */
export interface UFileInputRejection {
  file: File;
  /** `type` — not allowed by `accept` (drop only); `size` — larger than `maxSize`; `count` — a second file without `multiple`. */
  reason: 'type' | 'size' | 'count';
}

/** Detail of `<u-file-input>`'s `reject` event. */
export interface UFileInputRejectDetail {
  files: UFileInputRejection[];
}

/** Custom events `<u-file-input>` dispatches (its `change`/`input` are the native form-control events). */
export interface UFileInputEventMap {
  /** Files that were chosen or dropped and not taken. */
  'reject': CustomEvent<UFileInputRejectDetail>;
}

/** Typed listeners for {@link UFileInputEventMap} — element-scoped, the DOM's own pattern (`HTMLMediaElementEventMap`). */
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
export interface UFileInput {
  addEventListener<K extends keyof UFileInputEventMap>(type: K, listener: (this: UFileInput, ev: UFileInputEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void;
  addEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: UFileInput, ev: HTMLElementEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
  removeEventListener<K extends keyof UFileInputEventMap>(type: K, listener: (this: UFileInput, ev: UFileInputEventMap[K]) => unknown, options?: boolean | EventListenerOptions): void;
  removeEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: UFileInput, ev: HTMLElementEventMap[K]) => unknown, options?: boolean | EventListenerOptions): void;
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void;
}

declare global {
  interface HTMLElementTagNameMap {
    'u-file-input': UFileInput;
  }
}
