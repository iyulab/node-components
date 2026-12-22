import { html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { ifDefined } from "lit/directives/if-defined.js";

import type { Placement, OffsetOptions } from "@floating-ui/dom";
import '../button/UButton.js';
import '../icon/UIcon.js';
import '../tooltip/UTooltip.js';

import { UElement } from "../UElement.js";
import { type ButtonAppearance } from "../button/UButton.js";
import { FORWARDED_ARIA, readForwardedAria } from "../button/forwarded-aria.js";
import { type IconLibrary } from "../icon/UIcon.js";
import { styles } from "./UIconButton.styles.js";
import { enumeratedValues } from "../../utilities/enumerated.js";

/**
 * 아이콘만 표시하는 정사각형 버튼 컴포넌트입니다.
 * 내장 툴팁을 지원하여 접근성을 향상시킵니다.
 *
 * @slot - 툴팁에 표시할 콘텐츠
 *
 * @csspart button - 내부 버튼 요소
 * @csspart icon - 아이콘 요소
 * @csspart tooltip - 툴팁 요소
 */
@customElement('u-icon-button')
export class UIconButton extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    appearance: enumeratedValues<ButtonAppearance>()(['solid', 'soft', 'outlined', 'plain', 'link']),
  };

  static styles = [ super.styles, styles ];
  /** 호스트의 `.focus()` 를 안쪽 컨트롤로 위임한다 — `UButton` 과 같은 계약(호스트는 포커스 가능하지 않다). */
  static shadowRootOptions: ShadowRootInit = { ...UElement.shadowRootOptions, delegatesFocus: true };

  /** 버튼 스타일 변형 */
  @property({ type: String, reflect: true }) appearance: ButtonAppearance = "plain";
  /** 원형 표시 여부 */
  @property({ type: Boolean, reflect: true }) rounded = false;
  /** 비활성화 여부 */
  @property({ type: Boolean, reflect: true }) disabled = false;
  /**
   * 꺼진 이유 — `disabled` 이고 `loading` 이 아닐 때 이름과 함께 도움말로 보이고 접근성 설명이 된다. 그때 단추는 Tab 으로
   * 닿고 누르기는 막힌다(`u-button` 의 `disabled-reason` 과 같다).
   */
  @property({ type: String, attribute: 'disabled-reason', reflect: true }) disabledReason?: string;
  /** 로딩 상태 여부 */
  @property({ type: Boolean, reflect: true }) loading = false;
  /** 링크 URL (설정 시 앵커 태그로 렌더링) */
  @property({ type: String }) href?: string;
  /** 링크 타겟 */
  @property({ type: String }) target?: string;
  /** rel 속성 */
  @property({ type: String }) rel?: string;
  /** 아이콘 SVG 파일의 URL(`u-icon` 의 `src`) — SVG 원문이 아니다 */
  @property({ type: String }) src?: string;
  /** 아이콘 라이브러리 */
  @property({ type: String }) lib?: IconLibrary;
  /** 아이콘 이름 */
  @property({ type: String }) name?: string;
  /** 툴팁 위치 */
  @property({ type: String, attribute: 'tooltip-placement' }) tooltipPlacement: Placement = "top";
  /** 툴팁 거리 */
  @property({ type: Number, attribute: 'tooltip-offset' }) tooltipOffset: OffsetOptions = 4;

  /**
   * 호스트에 세팅된 `aria-label`과 버튼 상태 ARIA(`FORWARDED_ARIA`)를 내부 `<u-button>`으로 옮긴다 —
   * `UButton`과 같은 이유
   * (섀도우 경계 안쪽 엘리먼트가 실제 접근 가능한 이름 대상). 아이콘 전용
   * 버튼이라 텍스트 콘텐츠로 이름이 생기지 않으므로 이 전달이 없으면 접근 가능한 이름이
   * 아예 비게 된다 — 내장 툴팁(`<u-tooltip>`)은 ARIA를 배선하지 않아 대체 경로가 안 된다.
   */
  static override forwardedAttributes: readonly string[] = FORWARDED_ARIA;

  /** 기본 슬롯(툴팁)의 글자 — `aria-label` 이 없을 때 버튼의 이름. */
  @state() private slotText = '';

  private handleSlotChange = (e: Event) => {
    const nodes = (e.target as HTMLSlotElement).assignedNodes({ flatten: true });
    this.slotText = nodes.map(n => n.textContent ?? '').join(' ').replace(/\s+/g, ' ').trim();
  };

  render() {
    // 이름: 호스트 `aria-label`, 없으면 툴팁 글자(기본 슬롯) — 아이콘만 그리는 버튼이라 둘 다 없으면 보조기기에 이름이 없다.
    const ariaLabel = readForwardedAria(this, 'aria-label') ?? (this.slotText || undefined);
    const pressed = readForwardedAria(this, 'aria-pressed');
    const expanded = readForwardedAria(this, 'aria-expanded');
    const haspopup = readForwardedAria(this, 'aria-haspopup');
    const controls = readForwardedAria(this, 'aria-controls');
    const reason = this.disabled && !this.loading ? this.disabledReason || undefined : undefined;
    return html`
      <u-button part="button"
        aria-label=${ifDefined(ariaLabel)}
        aria-pressed=${ifDefined(pressed)}
        aria-expanded=${ifDefined(expanded)}
        aria-haspopup=${ifDefined(haspopup)}
        aria-controls=${ifDefined(controls)}
        .disabled=${this.disabled}
        .disabledReason=${this.disabledReason}
        data-reason-tooltip="host"
        .loading=${this.loading}
        .appearance=${this.appearance}
        .rounded=${this.rounded}
        .href=${this.href}
        .target=${this.target}
        .rel=${this.rel}
      >
        <u-icon part="icon"
          .lib=${this.lib}
          .name=${this.name}
          .src=${this.src}
        ></u-icon>
      </u-button>

      <u-tooltip part="tooltip"
        .placement=${this.tooltipPlacement}
        .offset=${this.tooltipOffset}
      >
        <slot @slotchange=${this.handleSlotChange}></slot>
        ${reason ? html`<div class="reason">${reason}</div>` : nothing}
      </u-tooltip>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-icon-button': UIconButton;
  }
}
