import { html, PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../button/UButton.js';
import '../icon/UIcon.js';

import { UElement } from '../UElement.js';
import { styles } from './UAlert.styles.js';
import { ShowEventDetail } from '../../events/ShowEvent.js';
import { Locale } from '../../utilities/Locale.js';
import { devWarnOnce } from '../../utilities/devWarning.js';
import { HostAria } from '../../utilities/hostAria.js';

import { delegate } from "../../utilities/listenInShadow.js";
import { enumeratedValues } from "../../utilities/enumerated.js";
/** 유효한 `u-alert` 상태 — 런타임 검증과 타입이 **같은 목록**을 보게 둔다. */
export const ALERT_STATUSES = ["error", "warning", "success", "info", "notice"] as const;
export type AlertStatus = (typeof ALERT_STATUSES)[number];

/**
 * 다른 축의 낱말로 쓴 `status` → 이 축의 낱말. `status` 는 **결과 상태**(alert · progress · Toast 가 `error`)이고,
 * 버튼·배지·태그의 `color` 는 **팔레트 역할**(`danger`)이다 — 두 축이 다른 낱말을 쓰는 것은 의도지만, 소비자가
 * `color` 의 낱말을 그대로 옮겨 `status="danger"` 로 화면 셋을 내보낸 실측이 있어 경고가 맞는 낱말을 함께 말한다.
 */
const STATUS_SYNONYMS: Readonly<Record<string, AlertStatus>> = {
  danger: 'error',
  critical: 'error',
  negative: 'error',
  warn: 'warning',
  positive: 'success',
  information: 'info',
};
/**
 * 외형 정도 — `soft` 상태색 틴트 면(기본) · `outlined` 상태색 테두리.
 * (2.0 전의 `solid` 는 꽉 찬 면이 아니라 «틴트 + 테두리» 였고 `filled` 는 «틴트» 였다 — 공통 어휘의
 * `solid`(꽉 찬 면)와 뜻이 달라 둘 다 `soft` 로 합쳤다. `glass` 는 외형 정도가 아니라 장식이라 폐지.)
 */
export type AlertAppearance = "soft" | "outlined";

/** 알림이 닫힌 까닭 — `timeout` 자동 닫힘(`duration`) · `closed` 닫기 단추나 `hide()`. */
export type AlertHideReason = 'timeout' | 'closed';

/** `u-alert` 의 `hide` 이벤트 detail. */
export interface AlertHideDetail {
  reason: AlertHideReason;
}

/**
 * 사용자에게 메시지를 표시하는 Alert 컴포넌트입니다.
 * 자동 닫힘 타이머, 닫기 버튼, 다양한 상태(status) 및 외형(appearance)을 지원합니다.
 * open 속성이 토글될 때 opacity/scale 트랜지션으로 표시·숨김 처리됩니다.
 *
 * @slot - Alert 본문 콘텐츠
 * @slot footer - Alert 하단 콘텐츠 (예: 액션 버튼)
 * @slot icon - 상태 아이콘을 대신할 아이콘 (예: 메모의 연필). 비우면 `status` 의 아이콘
 *
 * @csspart container - 전체 Alert 컨테이너 (flex column)
 * @csspart header - 아이콘·타이틀·닫기 버튼을 포함하는 상단 행
 * @csspart icon - 상태 아이콘 (status 없으면 hidden)
 * @csspart title - 타이틀 텍스트 (title 미지정 시 현재 로케일의 상태 이름)
 * @csspart close-btn - 닫기 버튼 (closable=true 일 때만 표시)
 * @csspart content - 스크롤 가능한 본문 영역
 * @csspart footer - 하단 슬롯 영역
 *
 * @cssprop --alert-background-color - 배경색 (status에 따라 자동 설정, appearance="outlined"는 transparent)
 * @cssprop --alert-border-color - 테두리 색상 (status에 따라 자동 설정, appearance="soft"는 transparent)
 * @cssprop --alert-icon-color - 아이콘 색상 (status에 따라 자동 설정)
 * @cssprop --alert-padding-block - 세로 여백
 * @cssprop --alert-padding-inline - 가로 여백
 * @cssprop --alert-border-width - 테두리 두께 (appearance 가 정한다)
 *
 * @event show - Alert가 표시되기 직전 발생 (취소 가능)
 * @event hide - Alert가 닫히기 직전 발생 (취소 가능). `detail.reason`: `'timeout'`(자동 닫힘) · `'closed'`
 */
@customElement('u-alert')
export class UAlert extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    appearance: enumeratedValues<AlertAppearance>()(['soft', 'outlined']),
  };

  static styles = [ super.styles, styles ];

  /** 표시 여부 */
  @property({ type: Boolean, reflect: true }) open: boolean = false;
  /** 닫기 버튼 표시 여부 */
  @property({ type: Boolean, reflect: true }) closable: boolean = false;
  /** 외형 정도 — `soft`(기본) · `outlined` */
  @property({ type: String, reflect: true }) appearance: AlertAppearance = 'soft';
  /** 상태 (warning, error, info, success, notice) */
  @property({ type: String, reflect: true }) status?: AlertStatus;
  /** 타이틀 라벨 */
  @property({ type: String }) override title: string = '';
  /**
   * 자동 닫힘 타이머 (밀리초 단위, 0이하면 비활성화). 마우스를 올렸거나 초점이 안에 있는 동안은 멈추고, 떠나면 처음부터 다시
   * 센다 — 읽거나 단추로 가는 사이에 사라지지 않게(WCAG 2.2.1).
   */
  @property({ type: Number }) duration: number = 0;
  /**
   * 떠 있는 알림(토스트)의 모양 — 내용 폭, 큰 그림자, 확대 전환이고 닫혀도 자리를 지킨다. `Toast` 가 붙인다.
   * 기본(속성 없음)은 페이지 흐름 안의 알림이다: 그 자리의 폭을 채우고, 그림자와 확대 전환이 없고, 닫히면 자리를 비운다.
   */
  @property({ type: Boolean, reflect: true }) floating: boolean = false;

  /** 역할·`aria-atomic` — 작성자가 단 값(정적 메모의 `role="note"` 등)은 덮지 않는다. */
  private readonly aria = new HostAria(this);

  /** 자동 닫힘 타이머 ID */
  private timeoutId?: number;
  /** 포인터가 위에 있는가 · 초점이 안에 있는가 — 어느 하나라도 참이면 타이머가 멈춘다. */
  private hovered = false;
  private focused = false;

  constructor() {
    super();
    // 터치는 누르는 동안만 «위» 다 — 떼면 pointerleave 가 온다.
    this.addEventListener('pointerenter', () => { this.hovered = true; this.setTimer(this.open); });
    this.addEventListener('pointerleave', () => { this.hovered = false; this.setTimer(this.open); });
    this.addEventListener('focusin', () => { this.focused = true; this.setTimer(this.open); });
    this.addEventListener('focusout', () => { this.focused = false; this.setTimer(this.open); });
  }

  protected updated(changedProperties: PropertyValues) {
    super.updated(changedProperties);

    if (changedProperties.has('open')) {
      this.setTimer(this.open);
    }

    // status가 이미 심각도를 표현하므로 role/aria-live는 소비자가 매 사용처마다 반복
    // 부착할 것이 아니라 컴포넌트가 스스로 안다 — WAI-ARIA Alert/Status 패턴.
    this.aria.set('role', this.mapRole(this.status));
    this.aria.set('aria-atomic', 'true');

    if (changedProperties.has('status')) this.warnUnknownStatus();
  }

  render() {
    return html`
      <div class="container" part="container">
        <div class="header" part="header">
          <slot name="icon" class="icon-slot">
            <u-icon class="icon" part="icon"
              ?hidden=${!this.status}
              lib="internal"
              name=${this.mapIcon(this.status)}
            ></u-icon>
          </slot>
          <div class="title" part="title">
            ${this.title || this.defaultTitle()}
          </div>
          <u-button class="close-btn" part="close-btn"
            appearance="plain"
            ?hidden=${!this.closable}
            aria-label=${Locale.getValue('close')}
            ${delegate('click', this.hide)}>
            <u-icon lib="internal" name="x"></u-icon>
          </u-button>
        </div>
        <div class="content" part="content" scrollable>
          <slot></slot>
        </div>
        <div class="footer" part="footer">
          <slot name="footer"></slot>
        </div>
      </div>
    `;
  }

  /**
   * Alert를 표시합니다. 
   */
  public show(): boolean {
    if (this.open) return true;

    if(this.fire<ShowEventDetail>("show", { bubbles: false, composed: false })) {
      this.open = true;
      return true;
    }
    return false;
  }

  /**
   * Alert를 숨깁니다.
   */
  public hide(): boolean {
    return this.dismiss('closed');
  }

  // 까닭을 `hide()` 의 인자로 받지 않는다 — `@click=${alert.hide}` 로 걸면 첫 인자가 이벤트다.
  private dismiss(reason: AlertHideReason): boolean {
    if (!this.open) return true;

    if(this.fire<AlertHideDetail>("hide", { detail: { reason }, bubbles: false, composed: false })) {
      this.open = false;
      return true;
    }
    return false;
  }

  /**
   * `title` 을 주지 않았을 때 쓰는 제목 — **현재 로케일의 상태 이름**.
   *
   * 종전에는 `status` 를 대문자로 올려 썼다(`ERROR`·`WARNING` …). 그것은 **어느 로케일의
   * 낱말도 아니어서**, 한국어 화면에 영문 대문자가 그대로 찍혔다(소비자 실측 — 이미 고객에게
   * 전달된 매뉴얼 캡처 한 장에 그 상태로 실렸다). 같은 컴포넌트의 닫기 버튼은 처음부터
   * `Locale` 을 탔으므로, 빠져 있던 것은 인프라가 아니라 **이 한 자리**였다.
   *
   * ⚠알 수 없는 `status` 는 여기서 조용히 «메시지» 로 떨어진다 — 그 사실 자체는
   * `warnUnknownStatus` 가 개발 모드에서 알린다.
   */
  private defaultTitle(): string {
    switch (this.status) {
      case 'error': return Locale.getValue('alertError');
      case 'warning': return Locale.getValue('alertWarning');
      case 'success': return Locale.getValue('alertSuccess');
      case 'info': return Locale.getValue('alertInfo');
      case 'notice': return Locale.getValue('alertNotice');
      default: return Locale.getValue('alertMessage');
    }
  }

  /**
   * 유효하지 않은 `status` 를 개발 모드에서 한 번 알린다.
   *
   * ★왜 필요한가: 이 컴포넌트는 알 수 없는 값을 **에러 없이** 받아 중립 알림(종 아이콘 ·
   * `role="status"`)으로 그린다. 즉 `status="danger"` 는 *오류처럼 보이지 않는 오류 알림*이
   * 되고 아무 신호도 나지 않는다 — 소비자가 실제로 화면 셋을 그 상태로 내보냈다.
   * 타입은 이것을 막지 못한다(HTML 속성·서버가 만든 마크업에는 타입이 없다).
   */
  private warnUnknownStatus(): void {
    const status = this.status as string | undefined;
    if (!status || ALERT_STATUSES.includes(status as AlertStatus)) return;
    const suggestion = STATUS_SYNONYMS[status.toLowerCase()];
    devWarnOnce(
      `u-alert:status:${status}`,
      // html-sink: not HTML — a console diagnostic that names the tag
      `<u-alert status="${status}"> is not a known status, so it renders as a neutral notice. ` +
      (suggestion ? `Did you mean status="${suggestion}"? ` : '') +
      `Use one of: ${ALERT_STATUSES.join(', ')}.`,
    );
  }

  /** Alert 상태에 따른 아이콘 이름을 반환합니다. */
  private mapIcon(status?: AlertStatus): string {
    switch (status) {
      case 'error': return 'alert-circle-fill';
      case 'warning': return 'alert-triangle-fill';
      case 'success': return 'circle-check-fill';
      case 'info': return 'info-circle-fill';
      case 'notice': return 'bell-fill';
      default: return 'bell-fill';
    }
  }

  /**
   * Alert 상태에 따른 ARIA role을 반환합니다 — `error`/`warning`은 시간에 민감한 방해로
   * `alert`(암묵적 `aria-live="assertive"`), 그 외(`success`/`info`/`notice`/상태 없음)는
   * `status`(암묵적 `aria-live="polite"`)로 안내됩니다.
   */
  private mapRole(status?: AlertStatus): 'alert' | 'status' {
    switch (status) {
      case 'error':
      case 'warning':
        return 'alert';
      default:
        return 'status';
    }
  }

  /** 자동 닫힘 타이머를 설정하거나 해제합니다. */
  private setTimer(open: boolean) {
    clearTimeout(this.timeoutId);
    if (!open) this.hovered = this.focused = false;
    if (!open || this.hovered || this.focused || !(this.duration > 0)) return;
    this.timeoutId = window.setTimeout(() => this.dismiss('timeout'), this.duration);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-alert': UAlert;
  }
}