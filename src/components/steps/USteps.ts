import { html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { PropertyValues } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";

import { UElement } from "../UElement.js";
import { Locale } from "../../utilities/Locale.js";
import { styles } from "./USteps.styles.js";
import { enumeratedValues } from "../../utilities/enumerated.js";

/**
 * 단계의 상태.
 * - `complete` 끝난 단계
 * - `current`  지금 단계 (하나)
 * - `hold`     멈춘 단계 — 진행이 막혀 사람의 손이 필요하다
 * - `upcoming` 아직 오지 않은 단계
 * - `skipped`  이 건의 경로에 없는 단계 — 지나갔지만 한 일이 없다(예: 시안이 없는 주문의 «시안»)
 */
export type StepStatus = 'complete' | 'current' | 'hold' | 'upcoming' | 'skipped';

/**
 * 단계 줄의 모양 — `line`(표식과 연결선) · `bars`(단계마다 막대, 그 아래 이름과 보조 문구) ·
 * `compact`(단계마다 작은 칸 하나와 지금 단계의 이름 — 표 칸 · 미리보기 · 카드 머리처럼 한 줄 높이에).
 */
export type StepsAppearance = 'line' | 'bars' | 'compact' | 'cells';

/** 설명 한 줄 — 글자만, 또는 글자와 색(`tone`). 색은 강조일 뿐이고 뜻은 글이 말한다. */
export type StepLine = string | { text: string; tone?: 'warning' | 'danger' };

/** `step-highlight` 의 detail — 가리킨(올리거나 초점을 둔) 단계의 번호, 떠나면 `null`. */
export interface StepHighlightDetail {
  index: number | null;
}

export interface StepItem {
  /** 단계 이름 */
  label: string;
  /** 이름 옆의 짧은 보조 문구 — 완료 날짜, 담당 등. 배열이면 줄마다(`cells` 는 줄을 나눠 쌓고, 줄에 `tone` 을 줄 수 있다). */
  description?: string | StepLine[];
  /** 표식의 색 — 지금 단계가 눈길을 받아야 할 때(`cells` 의 표식 · `bars` · `compact` 의 지금 칸). 상태가 아니다: 멈춘 단계는 `hold`, 계획을 넘긴 단계는 `overdue`(둘 다 주면 `overdue` 가 이긴다). */
  tone?: 'warning' | 'danger';
  /** 지정하면 `current` 로부터의 추론보다 우선한다 */
  status?: StepStatus;
  /** 이 단계가 얼마나 왔는가(0~1) — 지금(`current`) · 보류(`hold`) 단계에서만 읽는다. 없으면 종전처럼 꽉 찬 표식이다. */
  progress?: number;
  /** 계획한 끝을 넘겼는가 — 상태와 따로다(진행 중이면서 늦을 수 있다). 끝난 단계와 건너뛴 단계에서는 읽지 않는다. */
  overdue?: boolean;
}

/**
 * 진행 단계를 한 줄로 보여 주는 **표시 전용** 컴포넌트입니다(마법사가 아니다 — 단계를 옮기는
 * 동작은 소비자가 옆에 둔다). 여러 트랙(예: 제작·정산)은 인스턴스를 줄지어 둔다.
 *
 * 단계 상태는 `items[].status` 로 주거나, `current`(지금 단계의 번호)만 주면 앞은 `complete`,
 * 뒤는 `upcoming` 으로 정해진다. 상태는 표식 모양으로도 갈린다(색만으로 구분하지 않는다):
 * 완료 = 체크 · 지금 = 굵은 고리 · 보류 = 경고 면 · 예정 = 빈 고리 · 건너뜀 = 점선 고리.
 * `appearance="bars"` 면 단계마다 막대가 칸을 고르게 나눠 갖고, 그 아래에 이름과 보조 문구(날짜 등)가 선다 —
 * 지나온 칸과 지금 칸은 채운 막대, 예정 · 건너뜀은 빈 막대, 지금 단계의 이름은 굵게, 보류는 경고 막대.
 * `appearance="compact"` 면 단계마다 작은 칸만 그리고(지나온 칸은 채우고 지금 칸은 주 색, 보류는 경고 칸) 그 옆에 지금
 * 단계의 이름 하나를 쓴다 — 나머지 단계 이름은 화면에서 숨지만 목록에는 남아 보조기기가 전부 읽는다. 지금 단계가 없으면
 * 마지막으로 지나온 단계의 이름을 쓴다.
 * `appearance="cells"` 면 단계마다 고른 칸 — 작은 표식과 이름, 그 아래 설명 줄들(`description` 이 배열이면 줄마다). 지금 칸은
 * 위에 굵은 선이 서고, 건너뛴 단계의 이름은 줄이 그어진다. `stack-below` 를 주면 요소가 그 폭보다 좁을 때 칸이 세로 목록이 된다.
 * `interactive` 면 단계가 초점을 받는다(Tab 은 지금 단계에 한 번, 방향키 · Home · End 로 옮긴다) — 올리거나 초점을 둔 단계를
 * `step-highlight` 로 알려, 옆의 그림(달력 · 지도 · 미리보기)이 그 부분을 보이게 한다. 누르는 동작은 없다.
 * 기본(`line`)은 단계가 자기 폭에 다 들어가지 않으면 세로로 접힌다 — 단계마다 한 줄, 연결선은 표식 아래로. 폭이 다시 넉넉해지면
 * 가로로 돌아온다(단계 수를 CSS 가 알 수 없어 가로 배치의 실제 폭을 재서 가른다).
 * `items[].progress` 를 주면 지금(보류) 단계의 막대 · 칸 · 고리가 그 비율만큼만 찬다. `items[].overdue` 는 계획한 끝을 넘긴
 * 단계다 — 위험 색과 함께 이름 앞에 시계 표식이 선다(`compact` 의 칸은 테두리로도).
 * 보조기기에는 지금 단계를 `aria-current="step"` 으로, 완료 · 보류 · 늦음 · 진행 비율을 숨은 글자로 전한다.
 *
 * @fires step-highlight - `interactive` 에서 가리킨 단계가 바뀔 때 — detail `{ index }`, 떠나면 `{ index: null }`
 *
 * @csspart base - 바깥 상자
 * @csspart label - 트랙 이름 (`label` 을 줄 때만)
 * @csspart list - 단계 목록(`ol`)
 * @csspart step - 단계 하나 — `step-complete`·`step-current`·`step-hold`·`step-upcoming`·`step-skipped`, 늦은 단계는 `step-overdue` 도 함께 붙는다
 * @csspart marker - 단계 표식(고리·체크)
 * @csspart title - 단계 이름
 * @csspart overdue - 늦은 단계의 이름 앞 시계 표식
 * @csspart description - 단계 보조 문구
 * @csspart connector - 단계 사이의 선
 * @csspart summary - `compact` 에서 칸 옆에 쓰는 지금 단계 이름
 *
 * @cssprop --steps-marker-size - 표식 지름 (기본 18px)
 * @cssprop --steps-connector-color - 아직 지나지 않은 연결선 색
 * @cssprop --steps-connector-done-color - 지나온 연결선·완료 표식 색
 * @cssprop --steps-label-width - 트랙 이름 칸 폭 (기본 56px)
 * @cssprop --steps-bar-height - `bars` 의 막대 두께 (기본 6px)
 * @cssprop --steps-bar-color - `bars` 의 채운 막대 색 (기본 주 색)
 * @cssprop --steps-overdue-color - 늦은 지금 단계의 채운 색 (기본 위험 색)
 * @cssprop --steps-segment-width - `compact` 의 칸 폭 (기본 0.875rem)
 * @cssprop --steps-cell-padding - `cells` 의 칸 안 여백
 * @cssprop --steps-stack-title-width - `cells` 가 세로 목록일 때 이름 칸의 폭 (기본 6rem)
 * @cssprop --steps-current-color - `compact` 의 지금 칸 색 (기본 `--steps-bar-color`) — 주 색이 잉크인 테마에서 지나온 칸과 가르려고
 * @cssprop --steps-current-bar-height - `bars` · `compact` 의 지금 칸 두께 (기본 `--steps-bar-height`) — 색 말고 모양으로도 지금을 세우려고. 넘친 두께는 위아래로 고르게 나가 이웃의 이름 줄을 밀지 않는다
 * @cssprop --steps-current-title-weight - `bars` 의 지금 칸 이름 굵기 (기본 `--u-text-subtitle-weight`)
 */
@customElement('u-steps')
export class USteps extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    appearance: enumeratedValues<StepsAppearance>()(['line', 'bars', 'compact', 'cells']),
  };

  static styles = [ super.styles, styles ];

  /** 단계 목록 */
  @property({ attribute: false }) items: StepItem[] = [];
  /** 지금 단계의 번호(0부터). `items[].status` 가 없는 단계의 상태를 여기서 추론한다. */
  @property({ type: Number }) current?: number;
  /** 트랙 이름 — 여러 트랙을 줄지어 둘 때 앞머리에 보인다. 목록의 접근 가능한 이름이기도 하다. */
  @property({ type: String }) label?: string;

  /** 호스트의 `aria-label` 은 안쪽 목록의 이름이 된다 — 이름을 그리지 않고 주는 길(보이는 이름은 `label`). */
  static override forwardedAttributes: readonly string[] = ['aria-label'];
  /** 모양 — `line`(기본) · `bars` · `compact` */
  @property({ type: String, reflect: true }) appearance: StepsAppearance = 'line';
  /** 단계가 초점을 받고, 가리킨 단계를 `step-highlight` 로 알린다 — 누르는 동작은 없다. */
  @property({ type: Boolean, reflect: true }) interactive = false;
  /** `cells` 가 세로 목록으로 바뀌는 폭(px) — 요소가 이보다 좁으면 단계마다 한 줄. 없으면 늘 가로. */
  @property({ type: Number, attribute: 'stack-below' }) stackBelow?: number;

  /** Tab 이 서는 단계 — 방향키로 옮긴 자리를 기억한다. 없으면 지금(보류) 단계, 그것도 없으면 마지막으로 지나온 단계. */
  @state() private tabStop?: number;
  private highlighted: number | null = null;

  /** `line` 이 자기 폭에 들어가지 않아 세로로 접혔는가 — 배치만 바꾸므로 다시 그리지 않고 목록의 클래스로 건다. */
  private folded = false;
  /** 가로로 놓였을 때 목록이 필요로 하는 폭 — 접힌 뒤 펼칠지를 이것과 지금 폭으로 가른다. */
  private naturalWidth = 0;
  private resizeObserver?: ResizeObserver;

  connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver ??= new ResizeObserver(() => this.measureFold());
      this.resizeObserver.observe(this);
    }
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.resizeObserver?.disconnect();
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    // 단계나 모양이 바뀌면 가로 폭을 다시 잰다 — 일단 펼쳐 그린 뒤 updated 에서.
    if (changed.has('items') || changed.has('appearance') || changed.has('label')) this.setFolded(false);
  }

  protected updated(): void {
    this.measureFold();
  }

  private measureFold() {
    const list = this.renderRoot.querySelector<HTMLElement>('.list');
    if (!list) return;
    list.classList.toggle('stacked', this.appearance === 'cells' && this.stackBelow !== undefined
      && this.getBoundingClientRect().width < this.stackBelow);
    if (this.appearance !== 'line') return this.setFolded(false);
    if (!this.folded) {
      if (list.scrollWidth > list.clientWidth + 1) {
        this.naturalWidth = list.scrollWidth;
        this.setFolded(true);
      }
    } else if (list.clientWidth >= this.naturalWidth) {
      this.setFolded(false);
    }
  }

  private setFolded(folded: boolean) {
    this.folded = folded;
    if (!folded) this.naturalWidth = 0;
    this.renderRoot?.querySelector('.list')?.classList.toggle('folded', folded);
  }

  /** 단계의 실효 상태. */
  statusOf(index: number): StepStatus {
    const own = this.items[index]?.status;
    if (own) return own;
    if (this.current === undefined) return 'upcoming';
    if (index < this.current) return 'complete';
    if (index === this.current) return 'current';
    return 'upcoming';
  }

  /** 그릴 진행 비율(0~1) — 지금 · 보류 단계에 수를 줬을 때만. */
  private progressOf(index: number): number | undefined {
    const status = this.statusOf(index);
    const value = this.items[index].progress;
    if ((status !== 'current' && status !== 'hold') || typeof value !== 'number' || !Number.isFinite(value)) return undefined;
    return Math.min(1, Math.max(0, value));
  }

  /** 늦은 단계인가 — 끝났거나 건너뛴 단계는 늦지 않는다. */
  private overdueAt(index: number): boolean {
    const status = this.statusOf(index);
    return !!this.items[index]?.overdue && status !== 'complete' && status !== 'skipped';
  }

  /** 보조기기가 이름 뒤에 듣는 말 — 화면은 표식의 모양 · 색 · 찬 정도로 말한다. */
  private spokenState(index: number): string {
    const status = this.statusOf(index);
    const progress = this.progressOf(index);
    const words: string[] = [];
    if (status === 'complete' || status === 'hold' || status === 'skipped') words.push(Locale.getValue(STATUS_WORD[status]));
    if (this.overdueAt(index)) words.push(Locale.getValue('stepOverdue'));
    if (progress !== undefined) {
      const percent = new Intl.NumberFormat(Locale.get(), { style: 'percent', maximumFractionDigits: 0 }).format(progress);
      words.push(Locale.getValue('stepProgress', { percent }));
    }
    return words.join(', ');
  }

  /** `compact` 가 칸 옆에 이름을 쓰는 단계 — 지금(또는 보류) 단계, 없으면 마지막으로 지나온 단계(없으면 -1). */
  private summaryIndex(): number {
    const statuses = this.items.map((_, i) => this.statusOf(i));
    let at = statuses.findIndex((st) => st === 'current' || st === 'hold');
    if (at < 0) at = statuses.lastIndexOf('complete');
    return at;
  }

  /** Tab 이 서는 단계의 번호. */
  private homeIndex(): number {
    if (this.tabStop !== undefined && this.tabStop < this.items.length) return this.tabStop;
    return Math.max(0, this.summaryIndex());
  }

  private highlight(index: number | null) {
    if (this.highlighted === index) return;
    this.highlighted = index;
    this.fire<StepHighlightDetail>('step-highlight', { detail: { index } });
  }

  private onStepKeydown(e: KeyboardEvent, index: number) {
    const rtl = getComputedStyle(this).direction === 'rtl';
    const last = this.items.length - 1;
    let to: number;
    if (e.key === 'ArrowDown' || e.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) to = Math.min(last, index + 1);
    else if (e.key === 'ArrowUp' || e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) to = Math.max(0, index - 1);
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = last;
    else return;
    e.preventDefault();
    this.tabStop = to;
    this.renderRoot.querySelectorAll<HTMLElement>('.step')[to]?.focus();
  }

  private renderLines(description: StepItem['description']) {
    if (!description) return nothing;
    const lines = Array.isArray(description) ? description : [description];
    return lines.map((line) => {
      const text = typeof line === 'string' ? line : line.text;
      const tone = typeof line === 'string' ? undefined : line.tone;
      return html`<span class="description" part="description" data-tone=${ifDefined(tone)}>${text}</span>`;
    });
  }

  protected render() {
    const last = this.items.length - 1;
    const cells = this.appearance === 'cells';
    const bars = this.appearance === 'bars';
    const compact = this.appearance === 'compact';
    const plain = bars || compact || cells;
    const home = this.interactive ? this.homeIndex() : -1;
    const summary = compact ? this.summaryIndex() : -1;
    const name = this.getAttribute('aria-label') || this.label;
    return html`
      <div class="base" part="base">
        ${this.label ? html`<span class="label" part="label" aria-hidden="true">${this.label}</span>` : nothing}
        <ol class="list" part="list" aria-label=${ifDefined(name)}
          .style=${bars ? `grid-template-columns: repeat(${Math.max(1, this.items.length)}, minmax(0, 1fr))`
            : cells ? `--_count: ${Math.max(1, this.items.length)}` : ''}>
          ${this.items.map((item, i) => {
            const status = this.statusOf(i);
            const travelled = i < last && status === 'complete';
            const progress = this.progressOf(i);
            const overdue = this.overdueAt(i);
            const spoken = this.spokenState(i);
            return html`
              <li class="step" part="step step-${status}${overdue ? ' step-overdue' : ''}" data-status=${status}
                ?data-overdue=${overdue} ?data-progress=${progress !== undefined} data-tone=${ifDefined(item.tone)}
                tabindex=${ifDefined(this.interactive ? (i === home ? 0 : -1) : undefined)}
                @focus=${this.interactive ? () => this.highlight(i) : undefined}
                @blur=${this.interactive ? () => this.highlight(null) : undefined}
                @pointerenter=${this.interactive ? () => this.highlight(i) : undefined}
                @pointerleave=${this.interactive ? () => this.highlight(null) : undefined}
                @keydown=${this.interactive ? (e: KeyboardEvent) => this.onStepKeydown(e, i) : undefined}
                .style=${progress === undefined ? '' : `--_progress: ${progress * 100}%`}
                aria-current=${ifDefined(status === 'current' ? 'step' : undefined)}>
                <span class="marker" part="marker" aria-hidden="true">${status === 'complete' && !plain ? CHECK : nothing}</span>
                <span class="title" part="title">${overdue ? OVERDUE : nothing}<bdi>${item.label}</bdi></span>
                ${this.renderLines(item.description)}
                ${spoken ? html`<span class="sr-only">${spoken}</span>` : nothing}
              </li>
              ${i < last && !plain
                ? html`<li class="connector ${travelled ? 'travelled' : ''}" part="connector" aria-hidden="true"></li>`
                : nothing}
            `;
          })}
        </ol>
        ${compact ? html`<span class="summary" part="summary" aria-hidden="true">${this.overdueAt(summary) ? OVERDUE : nothing}${this.items[summary]?.label ?? ''}</span>` : nothing}
      </div>
    `;
  }
}

const STATUS_WORD = { complete: 'stepComplete', hold: 'stepOnHold', skipped: 'stepSkipped' } as const;

const CHECK = html`<svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.2 5 8.5 9.5 3.5"/></svg>`;

const OVERDUE = html`<span class="overdue" part="overdue" aria-hidden="true"><svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="4.75"/><path d="M6 3.5V6l1.75 1.25"/></svg></span>`;

declare global {
  interface HTMLElementTagNameMap {
    'u-steps': USteps;
  }
  interface HTMLElementEventMap {
    'step-highlight': CustomEvent<StepHighlightDetail>;
  }
}
