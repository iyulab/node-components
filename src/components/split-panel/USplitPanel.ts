import { html, PropertyValues } from "lit";
import { customElement, property, query } from "lit/decorators.js";

import { arrayAttrConverter } from "../../utilities/converters.js";
import { Locale } from "../../utilities/Locale.js";
import { devWarnOnce } from "../../utilities/devWarning.js";
import { UElement } from "../UElement.js";
import { styles } from "./USplitPanel.styles.js";
import { type ShiftEventDetail } from "../../events/ShiftEvent.js";
import { enumeratedValues } from "../../utilities/enumerated.js";

/**
 * 두 패널을 분할하고 크기를 조절할 수 있는 레이아웃 컴포넌트입니다.
 *
 * @slot - 분할된 패널 요소들
 * @slot splitter - 핸들(스플리터) UI
 *
 * @cssprop --splitter-size - 보이는 구분선 두께 (default: 4px)
 * @cssprop --splitter-hit-size - 포인터를 받는 핸들 영역의 두께 — 레이아웃 공간을 차지하므로 패널을
 *   가리지 않는다. 실제 핸들 두께는 이 값과 `--splitter-size` 중 큰 쪽 (default: 24px — WCAG 2.5.8)
 * @cssprop --splitter-color - 스플리터 색상
 * @cssprop --splitter-color-hover - 스플리터 호버 색상
 * @cssprop --splitter-color-active - 스플리터 활성 색상
 *
 * @event shift-start - 구분선 이동 시작 시 발생
 * @event shift - 구분선 이동 중 발생
 * @event shift-end - 구분선 이동 완료 시 발생 (포인터·키보드 공통)
 *
 * 크기의 한도는 패널 자신의 CSS 다 — 패널에 `min-inline-size` · `max-inline-size`(세로 분할이면
 * `min-block-size` · `max-block-size`)를 주면 끌기 · 키보드 · 창 크기 변화가 모두 그 안에 머문다(패널은
 * flex 항목이라 창 크기 변화는 브라우저가 지키고, 끌기와 키는 그 계산값을 읽는다). 단위 · 미디어 쿼리가 그대로다.
 *
 * 키보드(WAI-ARIA APG «Window Splitter»): 분할 핸들은 `role="separator"` 로 포커스를 받는다.
 * 방향키(가로 배치는 ←/→, 세로 배치는 ↑/↓)로 앞 패널을 줄이거나 늘리고, Home/End 는 앞 패널을
 * 최소/최대로, Enter 는 앞 패널을 접거나 접기 전 크기로 되돌린다. 키 입력 한 번은 하나의 완결된
 * 이동이라 `shift-start`·`shift`·`shift-end` 를 연달아 낸다 — 비율을 저장하는 소비자는 포인터든
 * 키보드든 `shift-end` 하나만 들으면 된다.
 */
@customElement('u-split-panel')
export class USplitPanel extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    orientation: enumeratedValues<'horizontal' | 'vertical'>()(['horizontal', 'vertical']),
    fixed: enumeratedValues<'start' | 'end'>()(['start', 'end']),
  };

  static styles = [super.styles, styles];

  /** 리사이즈 비활성화 여부 */
  @property({ type: Boolean, reflect: true }) disabled = false;
  /** 분할 방향 */
  @property({ type: String, reflect: true }) orientation: 'horizontal' | 'vertical' = "horizontal";
  /** 가상 스플리터를 보여주면서 마우스 놓을 지점에 업데이트 */
  @property({ type: Boolean, reflect: true }) lazy = false;
  /** 기본(초기) 패널 비율 */
  @property({
    type: Array,
    reflect: true,
    attribute: 'default-ratio',
    converter: arrayAttrConverter(parseFloat)
  })
  defaultRatio: number[] = [];
  /**
   * 고정 패널 — 첫(`start`) 또는 마지막(`end`) 패널이 px 로 서고 나머지 패널이 늘고 준다(목록 | 읽기 패널).
   * 창이 좁아지면 고정 패널이 자기 한도(최소 크기) 안에서 먼저 양보한다. 끌거나 키로 옮기면 px 가 바뀐다.
   */
  @property({ type: String, reflect: true }) fixed?: 'start' | 'end';
  /** 고정 패널의 처음 크기(px). 비우면 비율(`default-ratio`)로 잰 크기에서 시작한다. */
  @property({ type: Number, attribute: 'fixed-size' }) fixedSize?: number;
  /**
   * 이 기기(localStorage)에 이 이름으로 크기를 기억하고 첫 그리기 전에 되살린다 — 같은 화면을 다시 열면
   * 같은 크기다. 저장은 `shift-end` 마다 한 번, 핸들 두 번 누르기(처음대로)는 기억도 지운다.
   */
  @property({ type: String }) autosave?: string;
  /** 현재 패널 크기 비율 상태 — 고정 패널이 있으면 그것을 뺀 나머지 공간의 몫이다. */
  @property({
    type: Array,
    reflect: true,
    converter: arrayAttrConverter(parseFloat)
  })
  ratio: number[] = [];

  @query('.splitter-ghost') private ghost?: HTMLElement;

  private panels: HTMLElement[] = [];
  private splitter?: Node;
  /** 끌거나 키로 옮긴 고정 패널의 지금 크기(px) — `fixed-size` 는 처음 크기로 남는다. */
  private fixedPx?: number;
  /** Enter 로 접은 핸들별 «접기 전 앞 패널 크기(px)» — 다시 Enter 를 누르면 여기로 돌아간다. */
  private collapsedFrom = new Map<number, number>();
  private dragState = {
    index: -1,
    startPoint: 0,
    /** 끌기를 시작할 때 앞 · 뒤 패널의 크기(px)와 앞 패널이 머물 수 있는 범위. */
    a: 0,
    b: 0,
    lo: 0,
    hi: 0,
    percentages: [] as number[],
    /** 끌기 한 번 동안 «논리» 이동량(px) — 앞 패널이 커지는 쪽이 양수다. */
    ghostDelta: 0,
    /** 포인터 좌표 → 논리 이동량 부호. RTL 가로 배치는 앞 패널이 오른쪽에 있어 오른쪽으로 끌면 줄어든다. */
    sign: 1 as 1 | -1,
  };
  /** 창 크기가 바뀌면 패널이 한도에 닿을 수 있다 — 핸들의 값을 다시 쓴다. */
  private readonly resizeObserver = new ResizeObserver(() => this.syncSplitterAria());

  connectedCallback(): void {
    super.connectedCallback();
    this.resizeObserver.observe(this);
  }

  disconnectedCallback(): void {
    this.resizeObserver.disconnect();
    super.disconnectedCallback();
  }

  /** 고정 패널의 자리 — 패널이 둘 이상일 때만. */
  private get fixedIndex(): number {
    if (!this.fixed || this.panels.length < 2) return -1;
    return this.fixed === 'start' ? 0 : this.panels.length - 1;
  }

  private get horizontal(): boolean {
    return this.orientation === 'horizontal';
  }

  /** 요소 하나의 크기(px) — 분할 축 방향. */
  private sizeOf(el: Element): number {
    const r = el.getBoundingClientRect();
    return this.horizontal ? r.width : r.height;
  }

  /** 핸들을 뺀, 패널들이 나눠 갖는 공간(px). */
  private get available(): number {
    return this.sizeOf(this) - this.splitterSize * this.splitterCount;
  }

  /** 비율이 나누는 공간(px) — 고정 패널이 있으면 그 크기를 뺀다. */
  private get flexibleSpace(): number {
    const f = this.fixedIndex;
    return this.available - (f >= 0 ? this.sizeOf(this.panels[f]) : 0);
  }

  /**
   * 패널의 한도(px) — 패널 자신의 최소 · 최대 크기 계산값. `%` 는 호스트 크기에 대고 푼다(flex 항목의
   * 퍼센트 한도가 그렇다). 선언이 없으면 0 · 무한이다.
   */
  private limitsOf(panel: HTMLElement): [number, number] {
    const cs = getComputedStyle(panel);
    const [min, max] = this.horizontal ? [cs.minWidth, cs.maxWidth] : [cs.minHeight, cs.maxHeight];
    const base = this.sizeOf(this);
    const px = (v: string, fallback: number) =>
      v.endsWith('px') ? parseFloat(v) : v.endsWith('%') ? (parseFloat(v) / 100) * base : fallback;
    return [Math.max(0, px(min, 0)), px(max, Infinity)];
  }

  /** 핸들 `i` 를 옮길 때 앞 패널이 머물 수 있는 범위(px) — 두 패널의 한도가 함께 정한다. */
  private pairBounds(i: number, a: number, b: number): [number, number] {
    const [minA, maxA] = this.limitsOf(this.panels[i]);
    const [minB, maxB] = this.limitsOf(this.panels[i + 1]);
    const pair = a + b;
    const lo = Math.max(0, minA, pair - maxB);
    const hi = Math.min(pair, maxA, pair - minB);
    return lo <= hi ? [lo, hi] : [a, a];
  }

  /**
   * 핸들 `i` 의 앞 패널을 `next`(px)로 — 두 패널의 합은 그대로다. 고정 패널이 걸리면 그 px 를, 아니면 두 패널의
   * 비율을 고친다(0.01% 로 반올림 — 반영되는 `ratio` 에 부동소수 꼬리가 붙지 않게).
   */
  private setPair(i: number, next: number, pair: number, base: number[]) {
    const f = this.fixedIndex;
    if (f === i) this.fixedPx = next;
    else if (f === i + 1) this.fixedPx = pair - next;
    else {
      const space = this.flexibleSpace;
      if (space <= 0) return;
      const round = (v: number) => Math.round(v * 100) / 100;
      const ratio = [...base];
      ratio[i] = round((next / space) * 100);
      ratio[i + 1] = round(((pair - next) / space) * 100);
      this.ratio = ratio;
    }
    this.updatePanelLayout();
  }

  private detail(index: number): ShiftEventDetail {
    // 비율을 합 100 으로 맞추는 나눗셈의 부동소수 꼬리(55.00000000000001)를 걷는다.
    const ratio = this.percentages.map((v) => Math.round(v * 1e6) / 1e6);
    return { index, ratio, sizes: this.panels.map((p) => this.sizeOf(p)) };
  }

  private get storageKey(): string | null {
    return this.autosave ? `u-split-panel:${this.autosave}` : null;
  }

  private restore() {
    const key = this.storageKey;
    if (!key) return;
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as { ratio?: unknown; fixed?: unknown } | null;
      if (!saved) return;
      if (Array.isArray(saved.ratio) && saved.ratio.every((v) => typeof v === 'number' && Number.isFinite(v))) {
        this.ratio = saved.ratio as number[];
      }
      if (typeof saved.fixed === 'number' && Number.isFinite(saved.fixed)) this.fixedPx = saved.fixed;
    } catch {
      // 저장소를 못 읽으면(사생활 모드 · 깨진 값) 처음 크기로 선다.
    }
  }

  private save() {
    const key = this.storageKey;
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify({ ratio: this.ratio, fixed: this.fixedPx }));
    } catch {
      // 저장소가 막혀 있으면 이번 화면에서만 기억한다.
    }
  }

  private get percentages(): number[] {
    // 숫자가 아닌 값(예: `default-ratio="[30,70]"` → `[NaN, 70]`)이 섞인 비율은 쓰지 않는다 —
    // 그대로 쓰면 `calc(NaN% …)` 가 무효가 되어 패널 크기가 통째로 무너진다.
    const usable = (r: number[]) =>
      r.length === this.panels.length && r.every((v) => Number.isFinite(v) && v >= 0) && r.some((v) => v > 0);
    const source = usable(this.ratio) ? this.ratio
      : usable(this.defaultRatio) ? this.defaultRatio
      : [];

    if (source.length === this.panels.length) {
      const total = source.reduce((sum, s) => sum + s, 0);
      return source.map(s => (s / total) * 100);
    }
    const equals = 100 / this.panels.length;
    return this.panels.map(() => equals);
  }

  /**
   * 핸들 하나가 레이아웃에서 차지하는 두께(px). 렌더된 핸들을 재는 것이 정본이다 — CSS 가
   * `max(--splitter-size, --splitter-hit-size)` 로 정하고 `rem` 등 어떤 단위든 올 수 있다.
   * 아직 렌더되지 않았거나 숨겨져 0 이면 두 변수를 읽어 같은 규칙을 흉내 낸다.
   */
  private get splitterSize(): number {
    const el = this.renderRoot?.querySelector<HTMLElement>('.splitter');
    if (el) {
      const r = el.getBoundingClientRect();
      const measured = this.orientation === 'horizontal' ? r.width : r.height;
      if (measured > 0) return measured;
    }
    const style = getComputedStyle(this);
    const read = (name: string, fallback: number) =>
      parseFloat(style.getPropertyValue(name).trim()) || fallback;
    return Math.max(read('--splitter-size', 4), read('--splitter-hit-size', 24));
  }

  /** 가로 배치가 오른쪽→왼쪽으로 흐르는가 — 앞 패널이 오른쪽에 선다. 세로 배치는 방향과 무관하다. */
  private get rtl(): boolean {
    return this.orientation === 'horizontal' && this.isRtl;
  }

  private get splitterCount(): number {
    return Math.max(0, this.panels.length - 1);
  }

  protected willUpdate(changedProperties: PropertyValues): void {
    super.willUpdate(changedProperties);

    // 고정 설정이 바뀌면 끌어 정한 px 를 버린다 — 그다음에 기억을 되살린다(첫 갱신은 둘이 함께 온다).
    if (changedProperties.has('fixed') || changedProperties.has('fixedSize')) this.fixedPx = undefined;
    if (changedProperties.has('autosave')) this.restore();
    if (['orientation','defaultRatio','ratio','fixed','fixedSize','autosave'].some(k => changedProperties.has(k))) {
      this.updatePanelLayout();
    } else if (changedProperties.has('disabled')) {
      this.syncSplitterAria();
    }
  }

  render() {
    return html`
      <slot @slotchange=${this.handleSlotChange}></slot>

      <div class="splitter-ghost"></div>
      <div hidden aria-hidden="true">
        <slot name="splitter" @slotchange=${this.handleSplitterSlotChange}></slot>
      </div>
    `;
  }

  private handleSlotChange = (e: Event) => {
    const slot = e.target as HTMLSlotElement;
    this.panels = slot.assignedElements({ flatten: true })
      .filter((el): el is HTMLElement => el instanceof HTMLElement);
    this.appendSplitters();
    this.updatePanelLayout();
    this.warnIfCollapsed();
  }

  /**
   * 호스트에 높이(또는 세로 분할이면 폭) 제약이 없으면 이 컴포넌트는 손잡이 두께로 붕괴한다 —
   * 실측 18px. 호스트가 `overflow: hidden` 이라 패널 내용에 닿을 방법이 없고,
   * 오류도 없다. 첫 배치 뒤 한 번 재서 개발 모드에서 알린다.
   */
  private warnIfCollapsed() {
    if (process.env.NODE_ENV === 'production' || this.panels.length === 0 || !this.isConnected) return;
    // slotchange 는 렌더 뒤에 오므로 여기서 재면 배치가 서 있다(getBoundingClientRect 가 레이아웃을 강제한다).
    {
      // 호스트에 높이가 없으면 패널의 높이 선언은 지워지고(updatePanelLayout) 호스트는 패널 «내용의
      // 한 줄» 높이로 내려앉는다 — 실측 18px. 그 상태에서는 패널 안의 height:100% 가
      // 전부 0 이 되고 호스트가 overflow 를 자른다. «분할 패널이 한 줄보다 낮다» 를 신호로 삼는다 —
      // 임계값은 규칙이라 손으로 쓴다(한 줄 ≈ 18px · 여유를 둬 40px).
      const height = this.getBoundingClientRect().height;
      if (height >= 40) return;
      devWarnOnce(`split-panel:${this.id || 'height'}`,
        `u-split-panel is only ${Math.round(height)}px tall — it has no height of its own (its height: 100% found no sized parent), ` +
        'so its panels take one line of content and anything sized 100% inside them collapses to nothing. ' +
        'Give the host or its parent a height (e.g. height: 400px, or flex: 1 1 auto inside a sized parent).');
    }
  }

  private handleSplitterSlotChange = (e: Event) => {
    const slot = e.target as HTMLSlotElement;
    this.splitter = slot.assignedNodes({ flatten: true }).at(0);
    this.appendSplitters();
  }

  private appendSplitters() {
    const root = this.renderRoot;
    if (!root) return;

    root.querySelectorAll('.splitter').forEach(el => el.remove());

    const ref = this.ghost ?? null;
    for (let i = 0; i < this.splitterCount; i++) {
      const splitter = this.createSplitter(i);
      root.insertBefore(splitter, ref);
    }
    this.syncSplitterAria();
  }

  private createSplitter(index: number) {
    const el = document.createElement('div');
    el.setAttribute('class', 'splitter');
    el.setAttribute('part', 'splitter');
    el.style.order = String(index * 2 + 1);
    el.dataset.index = String(index);

    if (this.splitter) {
      el.appendChild(this.splitter.cloneNode(true));
    }

    el.setAttribute('role', 'separator');
    el.addEventListener('pointerdown', this.handlePointerDown);
    el.addEventListener('dblclick', this.handleDblClick);
    el.addEventListener('keydown', this.handleKeyDown);

    return el;
  }

  /**
   * 분할 핸들의 접근성 상태 — APG «Window Splitter». 핸들은 명령형으로 만들어 Lit 템플릿 밖에
   * 있으므로, 비율·방향·비활성이 바뀔 때마다 여기서 다시 쓴다.
   *
   * 값은 **앞 패널(primary pane)의 몫**이다. 패널이 셋 이상이면 한 핸들은 이웃한 두 패널 사이만
   * 옮기므로 최대값은 100 이 아니라 그 두 패널의 몫의 합이다.
   */
  /** 핸들 이름(«패널 크기 조절»)은 템플릿 밖에 적어 둔 로케일 문장이다 — 새 로케일로 다시 적는다. */
  protected override localeChanged(): void {
    this.syncSplitterAria();
    super.localeChanged();
  }

  private syncSplitterAria() {
    const root = this.renderRoot;
    if (!root) return;
    const p = this.percentages;
    const round = (v: number) => String(Math.round(v * 10) / 10);
    const label = Locale.getValue('resizePanels');
    // 값은 배치에서 잰다 — 한도와 고정 패널 때문에 패널은 비율과 다른 크기로 설 수 있다. 아직 배치 전이면 비율로.
    const available = this.panels.length ? this.available : 0;
    root.querySelectorAll<HTMLElement>('.splitter').forEach((el) => {
      const i = Number(el.dataset.index);
      if (available > 0 && this.panels[i + 1]) {
        const a = this.sizeOf(this.panels[i]);
        const [lo, hi] = this.pairBounds(i, a, this.sizeOf(this.panels[i + 1]));
        const share = (v: number) => round((v / available) * 100);
        el.setAttribute('aria-valuenow', share(a));
        el.setAttribute('aria-valuemin', share(lo));
        el.setAttribute('aria-valuemax', share(hi));
      } else {
        el.setAttribute('aria-valuenow', round(p[i] ?? 0));
        el.setAttribute('aria-valuemin', '0');
        el.setAttribute('aria-valuemax', round((p[i] ?? 0) + (p[i + 1] ?? 0)));
      }
      // 분할선은 패널 배치와 수직이다 — 나란히(horizontal) 놓인 패널 사이의 선은 세로다.
      el.setAttribute('aria-orientation', this.orientation === 'horizontal' ? 'vertical' : 'horizontal');
      el.setAttribute('aria-label', label);
      el.tabIndex = this.disabled ? -1 : 0;
      if (this.disabled) el.setAttribute('aria-disabled', 'true');
      else el.removeAttribute('aria-disabled');
      // `aria-controls` 의 IDREF 는 섀도 경계를 넘지 못한다 — 요소 참조 반사로 앞 패널을 가리킨다.
      const reflect = el as HTMLElement & { ariaControlsElements?: Element[] | null };
      if ('ariaControlsElements' in reflect && this.panels[i]) reflect.ariaControlsElements = [this.panels[i]];
    });
  }

  /** 방향키 한 번이 옮기는 앞 패널의 크기 — 비율 패널은 나머지 공간의 %, 고정 패널이 걸리면 px. */
  private static readonly KEY_STEP = 5;
  private static readonly KEY_STEP_PX = 16;

  private handleKeyDown = (e: KeyboardEvent) => {
    if (this.disabled) return;
    const i = Number((e.currentTarget as HTMLElement).dataset.index);
    if (!this.panels[i] || !this.panels[i + 1]) return;
    const horizontal = this.horizontal;
    // RTL 가로 배치에서는 앞 패널이 오른쪽에 있다 — «←» 는 여전히 «선을 왼쪽으로» 다(APG).
    const rtl = this.rtl;
    const shrink = horizontal ? (rtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp';
    const grow = horizontal ? (rtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown';

    const a = this.sizeOf(this.panels[i]);
    const pair = a + this.sizeOf(this.panels[i + 1]);
    const [lo, hi] = this.pairBounds(i, a, pair - a);
    const f = this.fixedIndex;
    const step = f === i || f === i + 1 ? USplitPanel.KEY_STEP_PX : (this.flexibleSpace * USplitPanel.KEY_STEP) / 100;

    let next: number;
    if (e.key === shrink) next = a - step;
    else if (e.key === grow) next = a + step;
    else if (e.key === 'Home') next = lo;
    else if (e.key === 'End') next = hi;
    else if (e.key === 'Enter') {
      const restore = this.collapsedFrom.get(i);
      if (a - lo > 0.5) {
        this.collapsedFrom.set(i, a);
        next = lo;
      } else {
        next = restore ?? pair / 2;
        this.collapsedFrom.delete(i);
      }
    } else return;

    e.preventDefault();
    next = Math.min(hi, Math.max(lo, next));
    if (Math.abs(next - a) < 0.5) return;
    if (e.key !== 'Enter') this.collapsedFrom.delete(i);

    // 이벤트명은 리터럴로 둔다 — React 래퍼의 이벤트 수집이 소스를 정적으로 읽는다.
    const init = () => ({ bubbles: false, composed: false, detail: this.detail(i) });
    this.fire<ShiftEventDetail>('shift-start', init());
    this.setPair(i, next, pair, this.percentages);
    this.fire<ShiftEventDetail>('shift', init());
    this.fire<ShiftEventDetail>('shift-end', init());
    this.save();
  }

  private updatePanelLayout() {
    if (this.panels.length === 0) return;
    const percentages = this.percentages;
    const f = this.fixedIndex;
    // 비율 패널은 flex 무게로 나머지 공간을 나눈다 — 패널의 CSS 한도(min · max)를 브라우저가 지킨다.
    const weights = percentages.reduce((sum, v, k) => (k === f ? sum : sum + v), 0) || 1;

    this.panels.forEach((panel, index) => {
      panel.style.width = '';
      panel.style.height = '';
      panel.style.flex = index === f
        ? `0 1 ${this.fixedBasis(percentages[index])}`
        : `${(percentages[index] / weights) * 100} 1 0px`;
      panel.style.order = String(index * 2);
      panel.style.boxSizing = 'border-box';
      panel.style.overflow = 'auto';
    });
    this.syncSplitterAria();
  }

  private handleDblClick = () => {
    if (this.disabled) return;
    this.ratio = this.defaultRatio.length === this.panels.length ? [...this.defaultRatio] : [];
    this.fixedPx = undefined;
    const key = this.storageKey;
    if (key) {
      try { localStorage.removeItem(key); } catch { /* 저장소가 막혀 있으면 지울 것도 없다 */ }
    }
    this.updatePanelLayout();
  }

  private handlePointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || this.disabled) return;
    e.preventDefault();

    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    target.addEventListener('pointermove', this.handlePointerMove);
    target.addEventListener('pointerup', this.handlePointerUp);
    target.addEventListener('pointercancel', this.handlePointerUp);

    const hostRect = this.getBoundingClientRect();
    const splitterRect = target.getBoundingClientRect();
    const splitterPos = this.orientation === 'horizontal'
      ? splitterRect.left - hostRect.left
      : splitterRect.top - hostRect.top;

    const index = parseInt(target.dataset.index || '-1');
    const a = this.sizeOf(this.panels[index]);
    const b = this.sizeOf(this.panels[index + 1]);
    const [lo, hi] = this.pairBounds(index, a, b);
    this.dragState = {
      index,
      startPoint: this.orientation === 'horizontal' ? e.clientX : e.clientY,
      a, b, lo, hi,
      percentages: this.percentages,
      ghostDelta: 0,
      sign: this.rtl ? -1 : 1,
    };

    if (this.lazy && this.ghost) {
      this.ghost.style.left = '';
      this.ghost.style.top = '';
      this.ghost.style.transform = '';
      const prop = this.orientation === 'horizontal' ? 'left' : 'top';
      this.ghost.style[prop] = `${splitterPos}px`;
      this.ghost.setAttribute('active', '');
    }

    document.body.style.userSelect = 'none';
    document.body.style.cursor = this.orientation === 'horizontal' ? 'col-resize' : 'row-resize';

    this.fire<ShiftEventDetail>('shift-start', { bubbles: false, composed: false, detail: this.detail(index) });
  }

  private handlePointerMove = (e: PointerEvent) => {
    e.preventDefault();

    const current = this.orientation === 'horizontal' ? e.clientX : e.clientY;
    // 포인터는 화면 좌표로 움직이고 앞 패널은 문서 방향의 «앞» 에 있다 — 부호가 둘을 잇는다.
    const deltaPixel = (current - this.dragState.startPoint) * this.dragState.sign;
    const { index, a, b, lo, hi, percentages } = this.dragState;
    const next = Math.min(hi, Math.max(lo, a + deltaPixel));

    if (this.lazy && this.ghost) {
      this.dragState.ghostDelta = next - a;
      const axis = this.orientation === 'horizontal' ? 'X' : 'Y';
      // 막대는 화면 좌표로 움직인다 — 논리 이동량을 부호로 되돌려 포인터를 따라가게 한다.
      this.ghost.style.transform = `translate${axis}(${this.dragState.ghostDelta * this.dragState.sign}px)`;
    } else {
      this.setPair(index, next, a + b, percentages);
    }

    this.fire<ShiftEventDetail>('shift', { bubbles: false, composed: false, detail: this.detail(index) });
  }

  private handlePointerUp = (e: PointerEvent) => {
    const target = e.currentTarget as HTMLElement;
    target.releasePointerCapture(e.pointerId);
    target.removeEventListener('pointermove', this.handlePointerMove);
    target.removeEventListener('pointerup', this.handlePointerUp);
    target.removeEventListener('pointercancel', this.handlePointerUp);

    const { index, a, b, percentages, ghostDelta } = this.dragState;
    if (this.lazy && this.ghost) {
      this.ghost.removeAttribute('active');
      this.ghost.style.transform = '';
      this.setPair(index, a + ghostDelta, a + b, percentages);
    }

    document.body.style.userSelect = '';
    document.body.style.cursor = '';

    this.fire<ShiftEventDetail>('shift-end', { bubbles: false, composed: false, detail: this.detail(index) });
    this.save();
  }

  /**
   * 고정 패널의 flex 기준 크기 — 끌어 정한 px, 아니면 `fixed-size`, 둘 다 없으면 비율로 잰 크기.
   *
   * 🔴비율은 «핸들을 뺀 나머지 공간» 의 몫이다 — 퍼센트 기준(호스트 크기)에서 핸들 두께 중 자기 몫만큼을 뺀다.
   */
  private fixedBasis(percent: number): string {
    const px = this.fixedPx ?? this.fixedSize;
    if (px !== undefined && Number.isFinite(px)) return `${Math.max(0, px)}px`;
    const handles = this.splitterSize * this.splitterCount;
    return `calc(${percent}% - ${(handles * percent) / 100}px)`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-split-panel': USplitPanel;
  }
}
