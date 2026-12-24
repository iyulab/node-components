import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';

import { UElement } from '../UElement.js';
import { Locale } from '../../utilities/Locale.js';
import { enumeratedValues } from '../../utilities/enumerated.js';
import { formatDate, formatDuration, formatRelativeTime } from '../../utilities/format.js';
import { calendarDays, minuteChangesIn, relativeChangesIn, resolveMoment } from '../../utilities/relativeTime.js';
import { styles } from './URelativeTime.styles.js';

/** `u-relative-time` 이 적는 말 — `relative` «2시간 후» · `duration` «1시간 52분». */
export type RelativeTimeFormat = 'relative' | 'duration';

/**
 * 어떤 시각이 지금에서 얼마나 떨어졌는지 로케일의 말로 적는 컴포넌트입니다 («3분 전» · «어제» · «2시간 후»).
 *
 * 화면에 보이는 동안 말이 바뀌는 순간에 맞춰 스스로 다시 적고, 가리키면 정확한 날짜와 시각을 보여 줍니다.
 * 글자는 주변 글의 색 · 크기를 잇습니다.
 *
 * `format="duration"` 은 앞뒤를 말하지 않고 길이만 분까지 적습니다 — «택배 기사가 오기까지 4시간 52분» 처럼 말이 옆에 있는
 * 마감이나, 값이 온 지 몇 분째인지. 앞으로 올 시각은 분을 올려 적어 그 순간까지 «0분» 이 되지 않습니다.
 *
 * 시각이 지나면 호스트에 `past` 속성이 섭니다 — 옆의 말을 CSS 로 바꾸거나 `pass` 를 들어 바꿉니다.
 *
 * @event pass - 보이는 동안 시각이 막 지났다 — 이미 지난 시각을 준 것에는 나지 않는다
 *
 * @csspart time - 안쪽 `<time>` 요소
 */
@customElement('u-relative-time')
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
export class URelativeTime extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    format: enumeratedValues<RelativeTimeFormat>()(['relative', 'duration']),
  };

  static styles = [super.styles, styles];

  /** 시각 — `Date` 또는 ISO 문자열. `YYYY-MM-DD` 는 시각이 아니라 «날» 이라 오늘 · 어제 · 3일 후로 적는다 */
  @property() datetime?: Date | string;
  /** 적는 말 — `relative`(기본 — «2시간 후») · `duration`(길이만, 분까지 — «1시간 52분») */
  @property({ type: String, reflect: true }) format: RelativeTimeFormat = 'relative';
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
    const past = this.isPast();
    const passed = past && !this.hasAttribute('past') && !changed.has('datetime');
    this.toggleAttribute('past', past);
    if (passed) this.fire('pass');
    this.schedule();
  }

  render() {
    const value = this.datetime;
    if (value === undefined || value === null || value === '') return nothing;
    const { date, dayOnly } = resolveMoment(value);
    const text = this.format === 'duration' ? this.duration(date, dayOnly)
      : formatRelativeTime(value, { maxDays: this.maxDays, absolute: this.absolute });
    if (Number.isNaN(date.getTime())) return html`<time part="time">${text}</time>`;

    const exact = formatDate(value, dayOnly ? { dateStyle: 'full' } : { dateStyle: 'full', timeStyle: 'short' });
    return html`<time part="time" datetime=${dayOnly ? String(value).trim() : date.toISOString()} title=${exact}>${text}</time>`;
  }

  /** 지금과의 거리 — 하루짜리 값은 날을 센다. 앞으로 올 시각은 분을 올려 적는다. */
  private duration(date: Date, dayOnly: boolean): string {
    if (Number.isNaN(date.getTime())) return String(this.datetime);
    if (dayOnly) {
      const days = Math.abs(calendarDays(date, new Date()));
      return new Intl.NumberFormat(Locale.get(), { style: 'unit', unit: 'day', unitDisplay: 'long' }).format(days);
    }
    const diff = date.getTime() - Date.now();
    return formatDuration(diff > 0 ? Math.ceil(diff / 60_000) * 60_000 : diff);
  }

  private isPast(): boolean {
    if (!this.datetime) return false;
    const { date, dayOnly } = resolveMoment(this.datetime);
    return dayOnly ? calendarDays(date, new Date()) < 0 : date.getTime() <= Date.now();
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
    const now = new Date();
    const words = this.format === 'duration' && !dayOnly ? minuteChangesIn(date, now) : relativeChangesIn(date, dayOnly, now);
    // 상대 표현은 1분 안쪽을 «지금» 으로 묶어 시각이 지나는 순간에는 말이 그대로다 — `past` 는 그 순간에 바뀐다.
    const until = date.getTime() - now.getTime();
    this.timer = setTimeout(() => this.requestUpdate(), !dayOnly && until > 0 ? Math.min(words, until) : words);
  }
}

/** Events `<u-relative-time>` dispatches. */
export interface URelativeTimeEventMap {
  /** The moment has just passed while on screen. Not for a moment that was already past when given. */
  'pass': CustomEvent<void>;
}

/** Typed listeners for {@link URelativeTimeEventMap} — element-scoped, the DOM's own pattern (`HTMLMediaElementEventMap`). */
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
export interface URelativeTime {
  addEventListener<K extends keyof URelativeTimeEventMap>(type: K, listener: (this: URelativeTime, ev: URelativeTimeEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void;
  addEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: URelativeTime, ev: HTMLElementEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
  removeEventListener<K extends keyof URelativeTimeEventMap>(type: K, listener: (this: URelativeTime, ev: URelativeTimeEventMap[K]) => unknown, options?: boolean | EventListenerOptions): void;
  removeEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: URelativeTime, ev: HTMLElementEventMap[K]) => unknown, options?: boolean | EventListenerOptions): void;
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void;
}

declare global {
  interface HTMLElementTagNameMap {
    'u-relative-time': URelativeTime;
  }
}
