import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';

import { UElement } from '../UElement.js';
import { HostAria } from '../../utilities/hostAria.js';
import { jsonAttrConverter } from '../../utilities/converters.js';
import { enumeratedValues } from '../../utilities/enumerated.js';
import { formatNumber } from '../../utilities/format.js';
import { styles } from './UUnitChart.styles.js';

export type UnitChartTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';
export type UnitChartFlow = 'row' | 'up';

/** 한 묶음 — 같은 색 · 같은 모양으로 그리는 건수 */
export interface UnitChartGroup {
  /** 이 묶음의 건수 */
  count: number;
  /** 표의 색. 없으면 중립 */
  tone?: UnitChartTone;
  /** 보조기기에 건수와 함께 읽히는 이름. 없으면 이 묶음은 합에만 든다 */
  label?: string;
  /** 속이 빈 표로 그린다 — 색 말고 모양으로도 갈려야 하는 묶음 */
  hollow?: boolean;
}

/** 그려진 표 하나 — 어느 묶음의 것인가 */
interface DrawnMark {
  tone: UnitChartTone;
  hollow: boolean;
}

/**
 * 건수를 표의 더미로 그리는 컴포넌트입니다 — 표 하나가 한 건(또는 `per` 건)이고, 묶음마다 색이 다릅니다.
 *
 * 막대가 «얼마나 많은가» 만 말한다면 이것은 «그중 몇이 문제인가» 를 함께 말합니다. 묶음은 준 순서대로 놓입니다.
 * 많으면 `per` 로 표 하나가 여러 건을 뜻하게 하고, 그 사실은 곁의 글로 적습니다(요소는 범례를 그리지 않습니다).
 *
 * @csspart marks - 표가 놓이는 자리
 * @csspart mark - 표 하나
 * @csspart more - 그리지 못한 건수(«+n»)
 *
 * @cssprop --unit-chart-mark-size - 표 하나의 크기 (기본: 8px)
 * @cssprop --unit-chart-gap - 표 사이 (기본: 2px)
 * @cssprop --unit-chart-radius - 표의 모서리 (기본: 2px)
 * @cssprop --unit-chart-color - 중립 묶음의 색
 */
@customElement('u-unit-chart')
export class UUnitChart extends UElement {
  static override enumerated = {
    ...super.enumerated,
    flow: enumeratedValues<UnitChartFlow>()(['row', 'up']),
  };

  static styles = [super.styles, styles];

  /** 묶음 목록 — 속성으로는 JSON. 준 순서대로 놓인다 */
  @property({ converter: jsonAttrConverter<UnitChartGroup[]>() }) groups: UnitChartGroup[] = [];
  /** 표 하나가 뜻하는 건수. 건수가 있는 묶음은 적어도 표 하나를 갖는다 */
  @property({ type: Number }) per: number = 1;
  /** 그리는 표의 상한. 넘는 만큼은 끝에 «+n»(건수)으로 적는다 */
  @property({ type: Number, attribute: 'max-marks' }) maxMarks?: number;
  /** 놓는 방향 — `row`: 위에서 줄을 채운다 · `up`: 호스트의 높이 안에서 바닥부터 쌓는다 */
  @property({ type: String, reflect: true }) flow: UnitChartFlow = 'row';
  /** 보조기기에 읽히는 글의 건수 모양 */
  @property({ attribute: false }) numberFormat?: Intl.NumberFormatOptions;

  private readonly aria = new HostAria(this);

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    this.aria.set('role', 'img');
    this.aria.set('aria-label', this.summary());
  }

  render() {
    const { marks, hidden } = this.drawn();
    return html`
      <div class="marks" part="marks" aria-hidden="true">
        ${marks.map((m) => html`<span class="mark" part="mark" data-tone=${m.tone} ?data-hollow=${m.hollow}></span>`)}
        ${hidden > 0 ? html`<span class="more" part="more">+${this.format(hidden)}</span>` : nothing}
      </div>
    `;
  }

  /** 표 하나가 뜻하는 건수 — 1 보다 작거나 숫자가 아니면 1. */
  private unit(): number {
    return Number.isFinite(this.per) && this.per >= 1 ? this.per : 1;
  }

  private counted(): UnitChartGroup[] {
    return (Array.isArray(this.groups) ? this.groups : []).filter((g) => Number.isFinite(g?.count) && g.count > 0);
  }

  /** 그릴 표와, 상한 때문에 그리지 못한 건수. */
  private drawn(): { marks: DrawnMark[]; hidden: number } {
    const unit = this.unit();
    const limit = Number.isFinite(this.maxMarks) && this.maxMarks! >= 0 ? Math.floor(this.maxMarks!) : Infinity;
    const marks: DrawnMark[] = [];
    let hidden = 0;
    for (const group of this.counted()) {
      const wanted = Math.max(1, Math.round(group.count / unit));
      const room = Math.max(0, Math.min(wanted, limit - marks.length));
      for (let i = 0; i < room; i++) marks.push({ tone: group.tone ?? 'neutral', hollow: !!group.hollow });
      if (room < wanted) hidden += Math.round((group.count * (wanted - room)) / wanted);
    }
    return { marks, hidden };
  }

  /** 보조기기가 읽는 글 — 합, 그리고 이름 있는 묶음마다 이름과 건수. */
  private summary(): string {
    const groups = this.counted();
    const total = groups.reduce((sum, g) => sum + g.count, 0);
    const named = groups.filter((g) => g.label).map((g) => `${g.label} ${this.format(g.count)}`);
    return [this.format(total), ...named].join(', ');
  }

  private format(value: number): string {
    return formatNumber(value, this.numberFormat);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-unit-chart': UUnitChart;
  }
}
