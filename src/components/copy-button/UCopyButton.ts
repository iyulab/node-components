import { html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { Placement, OffsetOptions } from '@floating-ui/dom';

import '../icon-button/UIconButton.js';
import '../button/UButton.js';
import '../icon/UIcon.js';
import { UElement } from '../UElement.js';
import { type ButtonAppearance } from '../button/UButton.js';
import { styles } from './UCopyButton.styles.js';
import { Locale } from '../../utilities/Locale.js';

/** 실패는 읽을 시간을 준다 — `delay` 가 짧아도 이만큼은 보인다(그동안에도 다시 누를 수 있다). */
const FAILED_MIN_MS = 3_000;

import { delegate } from "../../utilities/listenInShadow.js";
import { enumeratedValues } from "../../utilities/enumerated.js";

export interface UCopyButtonCopiedDetail {
  /** 클립보드에 쓴 글 */
  text: string;
}

export interface UCopyButtonErrorDetail {
  /** 실패한 동작 — 이 요소에서는 언제나 `copy` */
  action: 'copy';
  /** 쓰지 못한 까닭 */
  error: unknown;
}

/**
 * 클릭 시 클립보드에 텍스트를 복사하는 버튼입니다. 쓰기가 끝나면 잠시 결과를 말합니다 — 성공이면 `copied`, 실패면 `failed`:
 * 아이콘과 색이 바뀌고, 라벨 형태는 글자도 바뀌며, 보조기기에는 상태 영역으로 안내됩니다.
 *
 * 두 가지 형태를 지원합니다:
 * - **아이콘 전용**(기본): 아이콘만 표시하고, 기본 슬롯 콘텐츠는 툴팁으로 사용됩니다.
 * - **아이콘 + 라벨**: `label`을 지정하면 아이콘 옆에 보이는 텍스트 라벨을 렌더합니다
 *   (예: "결과 복사"). 클립보드 로직은 두 형태에서 동일합니다.
 *
 * @slot - (아이콘 전용 형태에서) 툴팁에 표시할 콘텐츠. `label` 지정 시에는 사용되지 않습니다.
 *
 * @event copy - 클립보드에 실제로 쓰기 전에 발생하는 네이티브 ClipboardEvent.
 * `preventDefault()`로 복사를 취소하거나, `clipboardData.setData('text/plain', ...)`로 복사될 값을 바꿀 수 있음
 * @event copied - 글이 클립보드에 들어간 뒤 발생(`detail: { text }`)
 * @event clipboard-error - 클립보드에 쓰지 못했을 때 발생(`detail: { action: 'copy', error }`) — 권한 거부, 또는 보안 컨텍스트가
 * 아니라(HTTPS · localhost 밖) 클립보드 API 가 없는 페이지
 *
 * @csspart button - 내부 버튼 요소
 * @csspart icon - 아이콘 요소
 * @csspart tooltip - 툴팁 요소 (아이콘 전용 형태)
 */
@customElement('u-copy-button')
export class UCopyButton extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    appearance: enumeratedValues<ButtonAppearance>()(['solid', 'soft', 'outlined', 'plain', 'link']),
  };

  static styles = [ super.styles, styles ];
  /** 호스트의 `.focus()` 를 안쪽 컨트롤로 위임한다 — `UButton` 과 같은 계약(호스트는 포커스 가능하지 않다). */
  static shadowRootOptions: ShadowRootInit = { ...UElement.shadowRootOptions, delegatesFocus: true };

  /** 버튼 스타일 변형 */
  @property({ type: String, reflect: true }) appearance: ButtonAppearance = 'plain';
  /** 원형 표시 여부 */
  @property({ type: Boolean, reflect: true }) rounded = false;
  /** 비활성화 여부 */
  @property({ type: Boolean, reflect: true }) disabled = false;
  /** 클립보드 복사 상태를 나타냅니다. */
  @property({ type: Boolean, reflect: true }) copied: boolean = false;
  /** 복사에 실패한 상태를 나타냅니다. 이 상태에서 다시 누르면 다시 시도합니다. */
  @property({ type: Boolean, reflect: true }) failed: boolean = false;
  /** 툴팁 위치 */
  @property({ type: String, attribute: 'tooltip-placement' }) tooltipPlacement: Placement = "top";
  /** 툴팁 거리 */
  @property({ type: Number, attribute: 'tooltip-offset' }) tooltipOffset: OffsetOptions = 4;
  /** 결과(`copied` · `failed`)를 보이는 시간 (ms). 실패는 적어도 3초 보입니다. 0 이하이면 스스로 되돌아가지 않습니다. */
  @property({ type: Number }) delay: number = 1_000;
  /** 복사할 텍스트를 설정합니다. */
  @property({ type: String }) value?: string;
  /**
   * 아이콘 옆에 표시할 인라인 텍스트 라벨. 지정하면 아이콘 전용에서 아이콘+라벨 형태로 전환됩니다.
   * 미지정(기본)이면 아이콘 전용 형태를 유지합니다.
   */
  @property({ type: String }) label?: string;

  private timer?: ReturnType<typeof setTimeout>;
  /** 라벨 형태의 평소 너비 — 결과 글이 더 짧아도 옆의 것이 움직이지 않게 지킨다. */
  private restingWidth = 0;

  render() {
    const iconName = this.failed ? 'alert-circle-fill' : this.copied ? 'check' : 'copy';
    const outcome = this.failed ? Locale.getValue('copyFailed') : this.copied ? Locale.getValue('copied') : undefined;
    // 늘 그려 둔다 — 글과 함께 생기는 상태 영역은 안내되지 않는다.
    const status = html`<span class="status" role="status">${outcome}</span>`;

    if (this.label != null && this.label !== '') {
      return html`
        <u-button part="button"
          exportparts="icon"
          style=${outcome ? `min-width:${this.restingWidth}px` : nothing}
          ?disabled=${this.disabled}
          .appearance=${this.appearance}
          .rounded=${this.rounded}
          ${delegate('click', this.handleButtonClick)}
        >
          <u-icon slot="prefix" part="icon" lib="internal" name=${iconName}></u-icon>
          ${outcome ?? this.label}
        </u-button>
        ${status}
      `;
    }

    return html`
      <u-icon-button part="button"
        exportparts="icon,tooltip"
        ?disabled=${this.disabled}
        .appearance=${this.appearance}
        .rounded=${this.rounded}
        .tooltipPlacement=${this.tooltipPlacement}
        .tooltipOffset=${this.tooltipOffset}
        lib="internal"
        name=${iconName}
        aria-label=${outcome ?? Locale.getValue('copy')}
        ${delegate('click', this.handleButtonClick)}
      >
        ${this.failed ? outcome : html`<slot></slot>`}
      </u-icon-button>
      ${status}
    `;
  }

  /**
   * 클립보드에 텍스트를 복사하는 메서드입니다.
   * 실제 쓰기 전에 취소 가능한 네이티브 `copy` 이벤트를 발행하여, 리스너가 복사를 취소하거나
   * `clipboardData`를 통해 복사될 값을 바꿀 수 있게 합니다.
   * 쓰기가 끝나면 `copied` 또는 `clipboard-error` 를 내고, `delay` 동안 결과를 보인 뒤 되돌립니다.
   */
  private handleButtonClick = async () => {
    if (!this.value) return;
    if (this.copied) return;

    const clipboard = new DataTransfer();
    clipboard.setData('text/plain', this.value);

    const event = new ClipboardEvent('copy', {
      bubbles: false,
      composed: false,
      cancelable: true,
      clipboardData: clipboard,
    });

    const ok = this.dispatchEvent(event);
    if (!ok) return;

    const text = event.clipboardData?.getData('text/plain') || this.value;
    try {
      // 보안 컨텍스트가 아닌 페이지에는 `navigator.clipboard` 자체가 없다.
      if (!navigator.clipboard) throw new Error('The Clipboard API is not available — it needs a secure context (HTTPS or localhost)');
      await navigator.clipboard.writeText(text);
    } catch (error) {
      console.error('[@iyulab/components] u-copy-button: failed to copy text to the clipboard:', error);
      this.show('failed');
      this.fire<UCopyButtonErrorDetail>('clipboard-error', { cancelable: false, detail: { action: 'copy', error } });
      return;
    }
    this.show('copied');
    this.fire<UCopyButtonCopiedDetail>('copied', { cancelable: false, detail: { text } });
  }

  /** 결과를 보이고 `delay` 뒤에 되돌린다. */
  private show(outcome: 'copied' | 'failed') {
    clearTimeout(this.timer);
    if (!this.copied && !this.failed) {
      this.restingWidth = this.renderRoot.querySelector('u-button')?.getBoundingClientRect().width ?? 0;
    }
    this.copied = outcome === 'copied';
    this.failed = outcome === 'failed';
    if (this.delay <= 0) return;
    this.timer = setTimeout(() => {
      this.copied = false;
      this.failed = false;
    }, outcome === 'failed' ? Math.max(this.delay, FAILED_MIN_MS) : this.delay);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "u-copy-button": UCopyButton;
  }
  interface GlobalEventHandlersEventMap {
    'copied': CustomEvent<UCopyButtonCopiedDetail>;
    'clipboard-error': CustomEvent<UCopyButtonErrorDetail>;
  }
}
