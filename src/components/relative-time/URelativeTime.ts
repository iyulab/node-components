import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';

import { UElement } from '../UElement.js';
import { formatDate, formatRelativeTime } from '../../utilities/format.js';
import { relativeChangesIn, resolveMoment } from '../../utilities/relativeTime.js';
import { styles } from './URelativeTime.styles.js';

/**
 * 어떤 시각이 지금에서 얼마나 떨어졌는지 로케일의 말로 적는 컴포넌트입니다 («3분 전» · «어제» · «2시간 후»).
 *
 * 화면에 보이는 동안 말이 바뀌는 순간에 맞춰 스스로 다시 적고, 가리키면 정확한 날짜와 시각을 보여 줍니다.
 * 글자는 주변 글의 색 · 크기를 잇습니다.
 *
 * @csspart time - 안쪽 `<time>` 요소
 */
@customElement('u-relative-time')
export class URelativeTime extends UElement {
  static styles = [super.styles, styles];

  /** 시각 — `Date` 또는 ISO 문자열. `YYYY-MM-DD` 는 시각이 아니라 «날» 이라 오늘 · 어제 · 3일 후로 적는다 */
  @property() datetime?: Date | string;
  /** 이 일수(달력 날)를 넘으면 상대 표현 대신 날짜를 적는다. 없으면 달 · 해까지 상대 표현으로 간다 */
  @property({ type: Number, attribute: 'max-days' }) maxDays?: number;
  /** `maxDays` 를 넘었을 때 날짜를 적는 모양 (기본 `{ dateStyle: 'medium' }`) */
  @property({ attribute: false }) absolute?: Intl.DateTimeFormatOptions;

  private onScreen = false;
  private observer?: IntersectionObserver;
  private timer?: ReturnType<typeof setTimeout>;

  connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener('visibilitychange', this.handleVisibility);
    if (typeof IntersectionObserver === 'undefined') {
      this.onScreen = true;
    } else {
      this.observer = new IntersectionObserver((entries) => {
        this.onScreen = entries[entries.length - 1].isIntersecting;
        // 안 보이는 동안 멈춰 있었으므로 다시 보이면 지금 기준으로 적는다.
        if (this.onScreen) this.requestUpdate();
        else this.stop();
      });
      this.observer.observe(this);
    }
    // Lit 은 다시 붙을 때 다시 그리지 않는다 — 떨어져 있던 사이에 낡은 말을 고친다.
    this.requestUpdate();
  }

  disconnectedCallback(): void {
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.observer?.disconnect();
    this.observer = undefined;
    this.onScreen = false;
    this.stop();
    super.disconnectedCallback();
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    this.schedule();
  }

  render() {
    const value = this.datetime;
    if (value === undefined || value === null || value === '') return nothing;
    const { date, dayOnly } = resolveMoment(value);
    const text = formatRelativeTime(value, { maxDays: this.maxDays, absolute: this.absolute });
    if (Number.isNaN(date.getTime())) return html`<time part="time">${text}</time>`;

    const exact = formatDate(value, dayOnly ? { dateStyle: 'full' } : { dateStyle: 'full', timeStyle: 'short' });
    return html`<time part="time" datetime=${dayOnly ? String(value).trim() : date.toISOString()} title=${exact}>${text}</time>`;
  }

  private readonly handleVisibility = (): void => {
    if (document.hidden) this.stop();
    else if (this.onScreen) this.requestUpdate();
  };

  private stop(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  /** 다음에 말이 바뀌는 순간 하나만 건다 — 초마다 도는 시계가 아니다. */
  private schedule(): void {
    this.stop();
    if (!this.isConnected || !this.onScreen || document.hidden || !this.datetime) return;
    const { date, dayOnly } = resolveMoment(this.datetime);
    if (Number.isNaN(date.getTime())) return;
    this.timer = setTimeout(() => this.requestUpdate(), relativeChangesIn(date, dayOnly, new Date()));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-relative-time': URelativeTime;
  }
}
