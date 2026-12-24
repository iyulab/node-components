import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../icon/UIcon.js';

import { UElement } from '../UElement.js';
import { formatDate, formatDuration } from '../../utilities/format.js';
import { calendarDays, resolveMoment } from '../../utilities/relativeTime.js';
import { Locale } from '../../utilities/Locale.js';
import { styles } from './UFreshness.styles.js';

const MINUTE = 60_000;

/** `stale-change` 의 detail. */
export interface FreshnessChangeDetail {
  /** 값이 낡았는가 */
  stale: boolean;
}

/**
 * 계속 들어와야 하는 값을 담는 틀 — 새 값이 끊기면 낡은 숫자를 지금 것처럼 보이지 않게 합니다.
 *
 * 마지막 값의 시각(`datetime`)에서 `stale-after` 가 지나면 위에 띠가 서서 언제 멈췄고 몇 분째인지 말하고, 안의 내용이
 * 흐려집니다. 새 시각을 주면 저절로 걷힙니다. 시계는 틀이 스스로 보므로 앱은 값이 올 때 시각만 넘깁니다.
 *
 * 띠가 서는 순간 보조기기가 한 번 읽습니다(`role="alert"`). 몇 분째인지는 조용히 바뀝니다.
 *
 * @slot - 값이 있는 내용
 * @slot title - 띠의 첫 줄을 대신할 말 (기본: «12:08 이후 새 값이 없습니다»). 몇 분째인지는 그 뒤에 그대로 선다
 * @slot message - 띠에 덧붙이는 말 — 이 숫자로 판단하지 말 것, 누구에게 알릴지
 *
 * @csspart band - 띠
 * @csspart title - 언제 멈췄는지
 * @csspart elapsed - 몇 분째인지
 * @csspart content - 내용을 담은 상자
 *
 * @cssprop --freshness-band-size - 띠의 글자 크기 — 여백 · 아이콘이 함께 커진다 (기본: 본문 크기)
 * @cssprop --freshness-stale-opacity - 낡은 내용의 불투명도 (기본 0.5)
 *
 * @event stale-change - 낡았거나 다시 살아났다
 */
@customElement('u-freshness')
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
export class UFreshness extends UElement {
  static styles = [super.styles, styles];

  /** 마지막 값의 시각 — `Date` 또는 ISO 문자열. 없으면(첫 값을 기다리는 중) 낡지 않은 것으로 본다 */
  @property() datetime?: Date | string;
  /** 이 시간(ms)이 지나도록 새 값이 없으면 낡은 것이다 (기본 5분) */
  @property({ type: Number, attribute: 'stale-after' }) staleAfter = 300000;

  /** 값이 끊긴 지 얼마인가(ms) — 낡지 않았으면 없다. */
  @state() private age?: number;
  private timer?: ReturnType<typeof setTimeout>;

  /** 지금 낡았는가 — 같은 값이 `stale` 속성으로도 선다. */
  public get stale(): boolean {
    return this.age !== undefined;
  }

  connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener('visibilitychange', this.look);
    // Lit 은 다시 붙을 때 다시 그리지 않는다 — 떨어져 있던 사이에 낡았을 수 있다.
    if (this.hasUpdated) this.look();
  }

  disconnectedCallback(): void {
    document.removeEventListener('visibilitychange', this.look);
    clearTimeout(this.timer);
    super.disconnectedCallback();
  }

  protected willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    if (changed.has('datetime') || changed.has('staleAfter')) this.look();
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    if (this.stale === this.hasAttribute('stale')) return;
    this.toggleAttribute('stale', this.stale);
    this.fire<FreshnessChangeDetail>('stale-change', { detail: { stale: this.stale } });
  }

  render() {
    return html`
      <div role="alert">
        ${this.stale ? html`
          <div class="band" part="band">
            <u-icon lib="internal" name="alert-triangle-fill" aria-hidden="true"></u-icon>
            <div class="said">
              <div class="title"><span part="title"><slot name="title">${Locale.getValue('noNewValues', { time: this.moment() })}</slot></span>
                <span part="elapsed" aria-live="off">(${formatDuration(this.age!)})</span></div>
              <slot name="message"></slot>
            </div>
          </div>` : nothing}
      </div>
      <div class="content" part="content"><slot></slot></div>
    `;
  }

  /** 마지막 값의 시각 — 오늘이면 시각만, 아니면 날짜까지. */
  private moment(): string {
    const { date } = resolveMoment(this.datetime!);
    return formatDate(date, calendarDays(date, new Date()) === 0 ? { timeStyle: 'short' } : { dateStyle: 'medium', timeStyle: 'short' });
  }

  /** 지금 낡았는지 보고, 다음에 답이 달라지는 순간(낡는 순간 · 다음 분)에 다시 본다. */
  private look = (): void => {
    clearTimeout(this.timer);
    this.timer = undefined;
    const at = this.datetime ? resolveMoment(this.datetime).date.getTime() : NaN;
    if (Number.isNaN(at)) {
      this.age = undefined;
      return;
    }
    const age = Date.now() - at;
    const stale = age >= this.staleAfter;
    this.age = stale ? age : undefined;
    if (!this.isConnected) return;
    // setTimeout 은 약 24.8일을 넘기면 곧바로 울린다.
    const wait = stale ? MINUTE - (age % MINUTE) : Math.min(this.staleAfter - age, 2 ** 31 - 1);
    this.timer = setTimeout(this.look, wait);
  };
}

/** Events `<u-freshness>` dispatches. */
export interface UFreshnessEventMap {
  /** The values went stale, or came back. */
  'stale-change': CustomEvent<FreshnessChangeDetail>;
}

/** Typed listeners for {@link UFreshnessEventMap} — element-scoped, the DOM's own pattern (`HTMLMediaElementEventMap`). */
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
export interface UFreshness {
  addEventListener<K extends keyof UFreshnessEventMap>(type: K, listener: (this: UFreshness, ev: UFreshnessEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void;
  addEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: UFreshness, ev: HTMLElementEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
  removeEventListener<K extends keyof UFreshnessEventMap>(type: K, listener: (this: UFreshness, ev: UFreshnessEventMap[K]) => unknown, options?: boolean | EventListenerOptions): void;
  removeEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: UFreshness, ev: HTMLElementEventMap[K]) => unknown, options?: boolean | EventListenerOptions): void;
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void;
}

declare global {
  interface HTMLElementTagNameMap {
    'u-freshness': UFreshness;
  }
}
