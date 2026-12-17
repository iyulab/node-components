import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';

import { UElement } from '../UElement.js';
import { HostAria } from '../../utilities/hostAria.js';
import { jsonAttrConverter } from '../../utilities/converters.js';
import { enumeratedValues } from '../../utilities/enumerated.js';
import { formatNumber } from '../../utilities/format.js';
import { Locale } from '../../utilities/Locale.js';
import { styles } from './UMeter.styles.js';

export type MeterStatus = 'default' | 'success' | 'warning' | 'error' | 'info';

/** 눈금 위의 기준선 하나 — 문턱 · 목표 · 한도 */
export interface MeterMark {
  /** 선이 서는 값 */
  value: number;
  /** 선 아래에 값과 함께 적는 이름. 없으면 선만 긋는다(보조기기에는 값이 간다) */
  label?: string;
}

/** 나란한 두 이름표 사이의 최소 간격(px) */
const LABEL_GAP = 8;

/**
 * 정해진 범위 안의 측정값을 가로 한 줄로 그리는 컴포넌트입니다 — 값, 값의 구간(신뢰 구간 · 허용 범위), 이름 있는 기준선.
 *
 * 진행률이 아니라 «지금 얼마인가» 입니다. 끝으로 나아가는 작업은 `u-progress-bar` 를 씁니다.
 * `lower` 나 `upper` 를 주면 채운 막대 대신 구간 띠와 값의 점을 그립니다.
 *
 * @csspart track - 눈금 바탕
 * @csspart fill - 값까지 채운 막대 (구간이 없을 때)
 * @csspart range - 구간 띠
 * @csspart point - 값의 점 (구간이 있을 때)
 * @csspart mark - 기준선
 * @csspart label - 기준선의 이름표
 *
 * @cssprop --meter-height - 막대의 높이 (기본: 0.5em)
 * @cssprop --meter-color - 값과 구간 끝의 색
 * @cssprop --meter-range-color - 구간 띠의 색
 * @cssprop --meter-track-color - 눈금 바탕색
 * @cssprop --meter-mark-color - 기준선의 색
 */
@customElement('u-meter')
export class UMeter extends UElement {
  static override enumerated = {
    ...super.enumerated,
    status: enumeratedValues<MeterStatus>()(['default', 'success', 'warning', 'error', 'info']),
  };

  static styles = [super.styles, styles];

  /** 상태 (색상 변경) — 무엇이 좋은지는 앱이 안다: 기준을 넘었는지로 색을 고르지 않는다 */
  @property({ type: String, reflect: true }) status: MeterStatus = 'default';
  /** 최소값 */
  @property({ type: Number }) min: number = 0;
  /** 최대값 */
  @property({ type: Number }) max: number = 100;
  /** 측정값 */
  @property({ type: Number }) value: number = 0;
  /** 구간의 아래 끝. `upper` 만 주면 `min` 부터다 */
  @property({ type: Number }) lower?: number;
  /** 구간의 위 끝. `lower` 만 주면 `max` 까지다 */
  @property({ type: Number }) upper?: number;
  /** 기준선 목록 — 속성으로는 JSON. 범위 밖의 선은 긋지 않는다 */
  @property({ converter: jsonAttrConverter<MeterMark[]>() }) marks?: MeterMark[];
  /** 이름표와 보조기기에 값을 적는 모양 (예: `{ style: 'percent' }`) */
  @property({ attribute: false }) numberFormat?: Intl.NumberFormatOptions;

  private readonly aria = new HostAria(this);
  private resize?: ResizeObserver;

  connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver === 'undefined') return;
    this.resize = new ResizeObserver(() => this.placeLabels());
    this.watchSizes();
  }

  disconnectedCallback(): void {
    this.resize?.disconnect();
    this.resize = undefined;
    super.disconnectedCallback();
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    this.aria.set('role', 'meter');
    this.aria.set('aria-valuemin', String(this.min));
    this.aria.set('aria-valuemax', String(this.max));
    this.aria.set('aria-valuenow', String(this.clamp(this.value)));
    this.aria.set('aria-valuetext', this.valueText());
    this.placeLabels();
    this.watchSizes();
  }

  /** 막대의 폭과 이름표의 글자 폭(늦게 온 웹폰트)이 바뀌면 다시 놓는다. */
  private watchSizes(): void {
    this.resize?.disconnect();
    this.resize?.observe(this);
    for (const label of this.renderRoot?.querySelectorAll('.label') ?? []) this.resize?.observe(label);
  }

  render() {
    const range = this.range();
    const marks = this.drawnMarks();
    const labelled = marks.filter((m) => m.label);

    return html`
      <div class="scale">
        <div class="track" part="track">
          ${range ? nothing : html`<div class="fill" part="fill" .style=${`width: ${this.percent(this.value)}%`}></div>`}
        </div>
        ${range ? html`
          <div class="range" part="range"
            .style=${`inset-inline-start: ${this.percent(range[0])}%; width: ${this.percent(range[1]) - this.percent(range[0])}%`}></div>
          <div class="point" part="point" .style=${`inset-inline-start: ${this.percent(this.value)}%`}></div>
        ` : nothing}
        ${marks.map((m) => html`<div class="mark" part="mark" .style=${`inset-inline-start: ${this.percent(m.value)}%`}></div>`)}
      </div>
      ${labelled.length ? html`
        <div class="labels">
          ${labelled.map((m) => html`<div class="label" part="label" data-at=${this.percent(m.value)}><bdi>${m.label}</bdi> <bdi>${this.format(m.value)}</bdi></div>`)}
        </div>
      ` : nothing}
    `;
  }

  private clamp(value: number): number {
    return Math.max(this.min, Math.min(this.max, value));
  }

  /** 눈금 위의 자리(0~100). 범위가 비었거나 숫자가 아니면 0. */
  private percent(value: number): number {
    const p = ((this.clamp(value) - this.min) / (this.max - this.min)) * 100;
    return Number.isFinite(p) ? p : 0;
  }

  /** 그릴 구간 — 한쪽만 주면 나머지는 눈금 끝, 거꾸로 주면 바로 놓는다. */
  private range(): [number, number] | undefined {
    const given = (n: number | undefined): n is number => typeof n === 'number' && !Number.isNaN(n);
    if (!given(this.lower) && !given(this.upper)) return undefined;
    const ends = [given(this.lower) ? this.lower : this.min, given(this.upper) ? this.upper : this.max];
    return [Math.min(...ends), Math.max(...ends)];
  }

  /** 눈금 안의 기준선, 값 순서로. 밖의 선을 끝에 붙여 그리면 끝이 기준인 것처럼 읽힌다. */
  private drawnMarks(): MeterMark[] {
    return (this.marks ?? []).filter((m) => m.value >= this.min && m.value <= this.max).sort((a, b) => a.value - b.value);
  }

  private format(value: number): string {
    return formatNumber(value, this.numberFormat);
  }

  /** 그림이 보이는 것을 글로 — 값, 구간, 모든 기준선(눈금 밖의 것도). 판정을 말하려면 앱이 `aria-valuetext` 를 준다. */
  private valueText(): string {
    const parts = [this.format(this.value)];
    const range = this.range();
    if (range) {
      parts.push(range[0] === range[1]
        ? this.format(range[0])
        : new Intl.NumberFormat(Locale.get(), this.numberFormat).formatRange(range[0], range[1]));
    }
    for (const m of this.marks ?? []) parts.push(m.label ? `${m.label} ${this.format(m.value)}` : this.format(m.value));
    return parts.join(', ');
  }

  /**
   * 이름표를 자기 선 아래 가운데에 놓되 막대 밖으로 나가지 않게 하고, 서로 닿으면 다음 줄로 내린다.
   * 글자 폭은 그려 봐야 알므로 그린 뒤에, 그리고 폭이 바뀔 때마다 놓는다.
   */
  private placeLabels(): void {
    const box = this.renderRoot.querySelector<HTMLElement>('.labels');
    if (!box) return;
    const width = box.clientWidth;
    const rows: { end: number; height: number; labels: HTMLElement[] }[] = [];
    for (const label of box.querySelectorAll<HTMLElement>('.label')) {
      const size = Math.ceil(label.getBoundingClientRect().width);
      const start = Math.max(0, Math.min(width - size, (Number(label.dataset.at) / 100) * width - size / 2));
      let row = rows.find((r) => r.end + LABEL_GAP <= start);
      if (!row) rows.push(row = { end: 0, height: 0, labels: [] });
      row.end = start + size;
      row.height = Math.max(row.height, label.offsetHeight);
      row.labels.push(label);
      label.style.insetInlineStart = `${start}px`;
    }
    let top = 0;
    for (const row of rows) {
      for (const label of row.labels) label.style.top = `${top}px`;
      top += row.height;
    }
    box.style.height = `${top}px`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-meter': UMeter;
  }
}
