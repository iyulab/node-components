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
  /** 속이 빈 표로 그린다 — 색 말고 모양으로도 갈려야 하는 묶음. `'dashed'` 면 점선 테두리(남겨 둔 것 · 아직 정하지 않은 것) */
  hollow?: boolean | 'dashed';
  /** 건마다의 이름, 차례대로 — `selectable` 에서 표의 도움말과 읽히는 이름이 되고 `unit-select` 에 실린다 */
  names?: string[];
}

/** `unit-select` 의 내용 */
export interface UnitChartSelectDetail {
  /** 고른 건의 자리(0부터, 묶음을 이어 센다). 고름을 풀면 `-1` */
  index: number;
  /** 고른 건의 이름(`names`). 없으면 `undefined` */
  name?: string;
}

/** 그려진 표 하나 — 어느 묶음의 것인가 */
interface DrawnMark {
  tone: UnitChartTone;
  hollow: '' | 'solid' | 'dashed';
  /** 보조기기가 읽는 이름과 도움말 — `selectable` 에서만 쓴다 */
  name?: string;
  label?: string;
}

/**
 * 건수를 표의 더미로 그리는 컴포넌트입니다 — 표 하나가 한 건(또는 `per` 건)이고, 묶음마다 색이 다릅니다.
 *
 * 막대가 «얼마나 많은가» 만 말한다면 이것은 «그중 몇이 문제인가» 를 함께 말합니다. 묶음은 준 순서대로 놓입니다.
 * 많으면 `per` 로 표 하나가 여러 건을 뜻하게 하고, 그 사실은 곁의 글로 적습니다(요소는 범례를 그리지 않습니다).
 *
 * 표 하나가 이름 있는 한 건이면(`names`) `selectable` 로 고를 수 있게 한다 — 곁의 표나 목록에서 그 건으로 가는 길이다.
 * Tab 은 한 번 멈추고 화살표가 옮긴다.
 *
 * @event unit-select - `selectable` 에서 고른 표가 바뀌었다(`{ index, name }`, 고른 것을 다시 누르면 `index` 가 `-1`)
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

  /** 표를 하나 고를 수 있게 한다. 표 하나가 한 건일 때만 뜻이 있다(`per` 가 1 보다 크면 고를 수 없다) */
  @property({ type: Boolean, reflect: true }) selectable: boolean = false;
  /** 고른 표의 자리(0부터, 묶음을 이어 센다). 없으면 `-1` */
  @property({ type: Number }) selected: number = -1;

  private readonly aria = new HostAria(this);

  /** 고를 수 있으면 읽히는 목록은 안쪽의 `listbox` 다 — 호스트는 그림이 아니다. */
  private get picking(): boolean {
    return this.selectable && this.unit() === 1;
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    this.aria.set('role', this.picking ? null : 'img');
    this.aria.set('aria-label', this.picking ? null : this.summary());
  }

  render() {
    const { marks, hidden } = this.drawn();
    const more = hidden > 0 ? html`<span class="more" part="more">+${this.format(hidden)}</span>` : nothing;
    if (this.picking && marks.length > 0) {
      const stop = marks[this.selected] ? this.selected : 0;
      const label = (this.aria.isAuthored('aria-label') && this.getAttribute('aria-label')) || this.summary();
      return html`
        <div class="marks" part="marks" role="listbox" aria-label=${label} @click=${this.handleClick} @keydown=${this.handleKeyDown}>
          ${marks.map((m, i) => html`<span class="mark" part="mark" data-tone=${m.tone} data-hollow=${m.hollow || nothing}
            role="option" tabindex=${i === stop ? 0 : -1} aria-selected=${i === this.selected ? 'true' : 'false'}
            aria-label=${[m.name ?? this.format(i + 1), m.label].filter(Boolean).join(', ')} title=${m.name ?? nothing}></span>`)}
          ${more}
        </div>
      `;
    }
    return html`
      <div class="marks" part="marks" aria-hidden="true">
        ${marks.map((m) => html`<span class="mark" part="mark" data-tone=${m.tone} data-hollow=${m.hollow || nothing}></span>`)}
        ${more}
      </div>
    `;
  }

  private get markElements(): HTMLElement[] {
    return [...this.renderRoot.querySelectorAll<HTMLElement>('.mark')];
  }

  /** 고르고 알린다 — 이미 그 표면 아무 일도 없다. */
  private select(index: number): void {
    if (index === this.selected) return;
    this.selected = index;
    this.fire<UnitChartSelectDetail>('unit-select', { detail: { index, name: this.drawn().marks[index]?.name }, cancelable: false });
  }

  private handleClick = (e: MouseEvent): void => {
    const index = this.markElements.indexOf(e.target as HTMLElement);
    if (index >= 0) this.select(index === this.selected ? -1 : index);
  };

  /** 화살표 · Home · End 는 초점과 고름을 함께 옮긴다. 위아래는 한 줄씩이다. Enter · 스페이스는 고르거나 푼다. */
  private handleKeyDown = (e: KeyboardEvent): void => {
    const all = this.markElements, at = all.indexOf(e.target as HTMLElement);
    if (at < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.select(at === this.selected ? -1 : at);
      return;
    }
    const row = all.filter((m) => m.offsetTop === all[0].offsetTop).length * (this.flow === 'up' ? -1 : 1);
    const step = { ArrowRight: this.isRtl ? -1 : 1, ArrowLeft: this.isRtl ? 1 : -1, ArrowDown: row, ArrowUp: -row }[e.key];
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : step === undefined ? undefined : at + step;
    if (to === undefined) return;
    e.preventDefault();
    if (!all[to]) return;
    all[to].focus();
    this.select(to);
  };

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
      for (let i = 0; i < room; i++) {
        marks.push({ tone: group.tone ?? 'neutral', hollow: group.hollow === 'dashed' ? 'dashed' : group.hollow ? 'solid' : '', name: group.names?.[i], label: group.label });
      }
      if (room < wanted) hidden += Math.round((group.count * (wanted - room)) / wanted);
    }
    return { marks, hidden };
  }

  /** 보조기기가 읽는 글 — 합, 그리고 이름마다 건수. 흩어져 있어도 같은 이름은 한 번만 읽는다. */
  private summary(): string {
    const groups = this.counted();
    const total = groups.reduce((sum, g) => sum + g.count, 0);
    const named = new Map<string, number>();
    for (const g of groups) if (g.label) named.set(g.label, (named.get(g.label) ?? 0) + g.count);
    return [this.format(total), ...[...named].map(([label, count]) => `${label} ${this.format(count)}`)].join(', ');
  }

  private format(value: number): string {
    return formatNumber(value, this.numberFormat);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-unit-chart': UUnitChart;
  }
  interface HTMLElementEventMap {
    'unit-select': CustomEvent<UnitChartSelectDetail>;
  }
}
