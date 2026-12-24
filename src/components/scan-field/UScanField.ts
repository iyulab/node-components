import { html, nothing } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';

import '../icon/UIcon.js';
import { UElement } from '../UElement.js';
import { styles } from './UScanField.styles.js';
import { Locale } from '../../utilities/Locale.js';
import { isImeComposing } from '../../utilities/keyboard.js';
import { OverlayManager } from '../../utilities/OverlayManager.js';
import { enumeratedValues } from '../../utilities/enumerated.js';

/** 상태 줄의 톤 — 마지막 스캔이 무엇을 했는가. */
export type ScanFieldTone = 'neutral' | 'success' | 'info' | 'warning' | 'danger';

export interface UScanFieldScanDetail {
  /** 읽은 글 — 앞뒤 공백만 걷는다. 대소문자 · 형식은 앱이 정한다. Enter 만 눌렀으면 빈 글이다. */
  code: string;
}

/** 글자를 스스로 쓰는 요소 — 그 안에서 친 글자는 빼앗지 않는다. */
const OWNS_KEYS = [
  'input', 'textarea', 'select', '[contenteditable=""]', '[contenteditable="true"]',
  '[role="textbox"]', '[role="searchbox"]', '[role="combobox"]', '[role="listbox"]', '[role="menu"]', '[role="menubar"]',
  '[role="tree"]', '[role="treegrid"]', '[role="grid"]', '[role="dialog"]', '[role="alertdialog"]', 'dialog',
  // ElementInternals 로 역할을 갖는 요소는 속성 셀렉터로 보이지 않는다 — 태그로 가린다.
  'u-input', 'u-textarea', 'u-select', 'u-menu', 'u-tree', 'u-date-picker', 'u-date-range-picker', 'u-command-palette',
  'u-dialog', 'u-drawer', 'u-scan-field',
].join(', ');

/** 문서의 글자를 받는 스캔 칸 — 화면에 둘이 있으면 가장 나중에 붙은, 보이는 것 하나만 받는다. */
const capturing: UScanField[] = [];

/** 수식키 없이 친, 글자 하나를 내는 키인가(Space 는 단추를 누르는 키라 제외). */
const isCharacterKey = (e: KeyboardEvent) => e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey;

/**
 * 바코드 · QR 리더기를 받는 입력 칸입니다. 리더기는 자판처럼 글자를 치고 Enter 로 끝내므로, Enter 를 누를 때마다 `scan`
 * 이벤트로 읽은 글을 내고 칸을 비웁니다 — 칸은 다음 것을 바로 받습니다. 사람이 번호를 치고 Enter 를 눌러도 같습니다.
 *
 * 작업대처럼 화면이 스캔을 기다리는 곳에서는 `capture-keys` 를 켭니다: 초점이 칸 밖에 있어도(단추를 누른 뒤 등) 친 글자를
 * 칸으로 가져옵니다. 다른 입력 칸 · 목록 · 메뉴 · 열린 대화상자처럼 글자를 스스로 쓰는 곳에서는 가져오지 않습니다.
 *
 * 칸 옆의 표시는 받을 수 있는지를 말합니다 — 초점이 칸에 있으면 «받는 중», 없으면 «멈춤», `offline` 이면 «기기에 쌓는 중».
 * `message` 를 주면 칸 아래 상태 줄에 마지막 스캔의 결과를 보이고 보조기기에 알립니다.
 *
 * @slot end - 칸 끝의 동작(예: 휴대폰의 카메라 스캔 단추)
 *
 * @event scan - Enter 로 한 코드가 끝났을 때(`detail: { code }`). 칸은 이미 비어 있다
 *
 * @csspart field - 칸 테두리
 * @csspart input - 안쪽 입력
 * @csspart ready - 받을 수 있는지의 표시
 * @csspart message - 상태 줄
 *
 * @cssprop --u-scan-field-height - 칸 높이(기본 64px)
 */
@customElement('u-scan-field')
export class UScanField extends UElement {
  static override enumerated = {
    ...super.enumerated,
    tone: enumeratedValues<ScanFieldTone>()(['neutral', 'success', 'info', 'warning', 'danger']),
  };

  static styles = [super.styles, styles];
  static shadowRootOptions: ShadowRootInit = { ...UElement.shadowRootOptions, delegatesFocus: true };

  /** 보조기기가 읽는 칸 이름. 비우면 로케일의 «코드». */
  @property({ type: String }) label?: string;
  /** 비었을 때의 안내 */
  @property({ type: String }) placeholder = '';
  /** 초점이 칸 밖에 있어도 문서에서 친 글자를 칸으로 가져온다 — 화면이 스캔을 기다리는 동안만 켠다. */
  @property({ type: Boolean, reflect: true, attribute: 'capture-keys' }) captureKeys = false;
  /** 서버와 닿지 않는다 — 스캔은 앱이 기기에 쌓는다. 표시만 바꾼다. */
  @property({ type: Boolean, reflect: true }) offline = false;
  @property({ type: Boolean, reflect: true }) disabled = false;
  /** 상태 줄의 글 — 비우면 줄을 그리지 않는다. */
  @property({ type: String }) message = '';
  /** 상태 줄의 톤 */
  @property({ type: String, reflect: true }) tone: ScanFieldTone = 'neutral';

  @state() private focused = false;
  @query('input') private input?: HTMLInputElement;
  @query('.field') private fieldBox?: HTMLElement;

  /** 칸의 지금 글 */
  get value(): string { return this.input?.value ?? ''; }

  /** 칸을 비운다. */
  clear(): void { if (this.input) this.input.value = ''; }

  override connectedCallback() {
    super.connectedCallback();
    capturing.push(this);
    document.addEventListener('keydown', this.onDocumentKey);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    capturing.splice(capturing.indexOf(this), 1);
    document.removeEventListener('keydown', this.onDocumentKey);
  }

  /** 이 칸이 지금 문서의 글자를 받는 칸인가 — 켜진 것 가운데 가장 나중에 붙은, 보이는 것. */
  private get isCapturer(): boolean {
    // 보이는지는 안쪽 칸으로 잰다 — 호스트를 `display: contents` 로 두고 칸을 바깥 격자에 놓는 앱에서는 호스트에 상자가 없다.
    const live = capturing.filter((f) => f.captureKeys && !f.disabled && !!f.fieldBox?.checkVisibility());
    return live[live.length - 1] === this;
  }

  private onDocumentKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || !isCharacterKey(e) || isImeComposing(e) || !this.isCapturer) return;
    const path = e.composedPath();
    if (path.includes(this)) return;
    if (path.some((n) => n instanceof Element && n.matches(OWNS_KEYS))) return;
    // 모달 안의 초점이 몸통으로 빠진 순간의 키는 경로에 모달이 없다 — 층에 묻는다.
    if (OverlayManager.isBehindModal(this)) return;
    // 초점만 옮기면 그 키의 글자가 어디에 들어가는지가 엔진마다 다르다 — 글자를 직접 넣는다.
    e.preventDefault();
    const input = this.input;
    if (!input) return;
    input.focus({ preventScroll: true });
    input.value += e.key;
    input.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, data: e.key, inputType: 'insertText' }));
  };

  private onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && this.value) { e.preventDefault(); this.clear(); return; }
    if (e.key !== 'Enter' || isImeComposing(e)) return;
    e.preventDefault();
    const code = this.value.trim();
    this.clear();
    this.fire<UScanFieldScanDetail>('scan', { detail: { code } });
  };

  render() {
    const ready = this.offline ? 'scanFieldOffline' : this.focused ? 'scanFieldReady' : 'scanFieldPaused';
    return html`
      <label class="field" part="field">
        <u-icon lib="internal" name="scan" aria-hidden="true"></u-icon>
        <input part="input"
          aria-label=${this.label || Locale.getValue('scanFieldLabel')}
          placeholder=${this.placeholder}
          ?disabled=${this.disabled}
          inputmode="text" enterkeyhint="done" autocomplete="off" autocapitalize="characters" spellcheck="false"
          @keydown=${this.onKey}
          @focus=${() => (this.focused = true)}
          @blur=${() => (this.focused = false)}>
        <span class="ready" part="ready" data-state=${this.offline ? 'offline' : this.focused ? 'on' : 'off'}><i></i><span>${Locale.getValue(ready)}</span></span>
        <slot name="end"></slot>
      </label>
      <p class="message" part="message" role="status">${this.message
        ? html`${this.tone === 'success' || this.tone === 'warning' || this.tone === 'danger'
          ? html`<u-icon lib="internal" name=${this.tone === 'success' ? 'circle-check-fill' : 'alert-triangle-fill'} aria-hidden="true"></u-icon>` : nothing}<span>${this.message}</span>`
        : nothing}</p>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-scan-field': UScanField;
  }
  interface HTMLElementEventMap {
    'scan': CustomEvent<UScanFieldScanDetail>;
  }
}
