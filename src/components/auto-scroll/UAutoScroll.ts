import { html } from "lit";
import { customElement, property } from "lit/decorators.js";

import { UElement } from "../UElement.js";
import { HostAria } from "../../utilities/hostAria.js";
import { styles } from "./UAutoScroll.styles.js";
import { UNATTENDED_IDLE_MS } from "../../utilities/unattended.js";
import { enumeratedValues } from "../../utilities/enumerated.js";

/** `u-auto-scroll` 의 움직임 — `continuous` 흐름 · `item` 한 항목씩. */
export type AutoScrollMode = 'continuous' | 'item';

/** `item` 에서 다음 항목까지 미끄러지는 시간(ms) — 읽히는 것은 멈춘 동안이라 짧고 일정하게 둔다. */
const ITEM_GLIDE_MS = 600;

/**
 * 넘치는 내용을 스스로 천천히 굴리는 상자 — 아무도 손대지 않는 화면(벽걸이 보드, 키오스크)에서 한 화면보다 긴 목록을
 * 끝까지 보이게 한다.
 *
 * 한 바퀴: 맨 위에서 `pause` 만큼 멈춤 → `speed`(px/초)로 끝까지 → 끝에서 `pause` 만큼 멈춤 → 맨 위로. 내용이 넘치지 않으면
 * 움직이지 않는다. 사람이 손을 대면 비킨다 — 포인터가 위에 있거나 초점이 안에 있으면 멈추고, 직접 굴리는 것은 언제나 된다.
 * 동작 줄이기(`prefers-reduced-motion: reduce`)를 켠 사용자에게는 움직이지 않는다(WCAG 2.2.2 — 손으로 굴리면 된다).
 * 화면에서 사라졌다가 다시 보이면(캐러셀이 그 장으로 돌아오면) 맨 위부터 다시 시작한다.
 *
 * `unattended` 는 아무도 앞에서 조작하지 않는 화면이다 — 포인터가 위에 있어도 멈추지 않고(전체 화면이면 커서가 늘 위에 있다),
 * 눌러서 들어온 초점으로도 멈추지 않는다. 키보드 초점으로 멈춘 것은 `resume-delay`(기본 30초) 동안 손대지 않으면 다시 움직인다. `paused` 는 그대로다.
 *
 * `mode="item"` 은 흐르지 않고 한 항목씩 넘긴다 — 다음 항목의 윗변까지 짧게 미끄러지고 `pause` 만큼 멈춘다. 멀리서 읽는 보드에서
 * 줄이 움직이는 동안에는 읽히지 않으므로, 멈춰 있는 시간이 읽는 시간이다. 항목은 꽂힌 요소들이다 — 꽂힌 요소가 하나면(목록 하나를
 * 감싼 경우) 그 자식들로, 다시 하나면 또 그 자식들로 내려간다.
 *
 * 넘치는 동안 호스트는 키보드로 닿는 스크롤 영역이다(`tabindex="0"` — 소비자가 단 값은 덮지 않는다).
 *
 * @slot - 굴릴 내용
 */
@customElement('u-auto-scroll')
export class UAutoScroll extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    mode: enumeratedValues<AutoScrollMode>()(['continuous', 'item']),
  };

  static styles = [super.styles, styles];

  /** 움직임 — `continuous`(기본 — 끝까지 흐른다) · `item`(한 항목씩 넘기고 `pause` 만큼 멈춘다) */
  @property({ type: String, reflect: true }) mode: AutoScrollMode = 'continuous';
  /** 굴리는 속도 (px/초) — `duration` 을 주면 그것이 정한다 */
  @property({ type: Number }) speed = 30;
  /**
   * 한 바퀴(위에서 멈춤 + 굴림 + 끝에서 멈춤)에 쓸 시간 (ms). 주면 속도는 남은 거리와 이 시간에서 나온다 — 캐러셀의 한 장처럼
   * 보이는 시간이 정해진 자리에서, 목록 길이와 상관없이 그 시간 안에 끝까지 보이게 한다. 0 이면 `speed` 를 쓴다.
   */
  @property({ type: Number }) duration = 0;
  /** 맨 위와 끝에서 멈추는 시간 (ms) */
  @property({ type: Number }) pause = 3000;
  /** 굴리지 않는다 — 손으로만 굴린다 */
  @property({ type: Boolean, reflect: true }) paused = false;
  /**
   * 아무도 조작하지 않는 화면 — 포인터가 위에 있거나 눌러서 초점이 들어와도 멈추지 않고, 키보드 초점으로 멈춘 것은 `resume-delay`(기본 30초)
   * 동안 손대지 않으면 다시 움직인다. `u-carousel` 의 같은 속성과 짝이다.
   */
  @property({ type: Boolean, reflect: true }) unattended = false;
  /** `unattended` 에서 키보드 초점으로 멈춘 굴림이 다시 움직이기까지 손대지 않은 시간 (ms). */
  @property({ type: Number, attribute: 'resume-delay' }) resumeDelay = UNATTENDED_IDLE_MS;

  private readonly aria = new HostAria(this);
  private frame?: number;
  private waitUntil = 0;
  /** 한 바퀴의 자리 — 맨 위에서 멈춤 · 굴림 · 끝에서 멈춤. */
  private phase: 'top' | 'down' | 'end' = 'top';
  /** 지금 굴리는 구간을 시작한 시각과 그때의 위치 — 소수 픽셀도 잃지 않는다(scrollTop 만 더하면 느린 속도에서 0 이 된다). */
  private legStart?: number;
  private legFrom = 0;
  /** `item` 에서 이번 구간이 닿을 위치. */
  private legTo?: number;
  private hovered = false;
  private focused = false;
  /** 마지막으로 키 · 포인터를 누른 시각 — `unattended` 의 초점 멈춤이 풀리는 기준. */
  private lastActivity = 0;
  private visible = false;
  private reducedMotion?: MediaQueryList;
  private intersection?: IntersectionObserver;
  private resize?: ResizeObserver;

  connectedCallback(): void {
    super.connectedCallback();
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.addEventListener('pointerenter', this.onPointerEnter);
    this.addEventListener('pointerleave', this.onPointerLeave);
    this.addEventListener('focusin', this.onFocusIn);
    this.addEventListener('focusout', this.onFocusOut);
    this.addEventListener('keydown', this.onActivity);
    this.addEventListener('pointerdown', this.onActivity);
    // 레이아웃이 없는 시험 환경(jsdom)에는 관찰자가 없다 — 굴릴 내용도 없으니 멈춘 채로 둔다.
    if (typeof IntersectionObserver === 'undefined' || typeof ResizeObserver === 'undefined') return;
    this.intersection = new IntersectionObserver((entries) => {
      const now = entries.some((e) => e.isIntersecting);
      if (now && !this.visible) this.restart();
      this.visible = now;
    });
    this.intersection.observe(this);
    this.resize = new ResizeObserver(() => this.syncTabStop());
    this.resize.observe(this);
    this.frame = requestAnimationFrame(this.tick);
  }

  disconnectedCallback(): void {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = undefined;
    this.intersection?.disconnect();
    this.resize?.disconnect();
    this.removeEventListener('pointerenter', this.onPointerEnter);
    this.removeEventListener('pointerleave', this.onPointerLeave);
    this.removeEventListener('focusin', this.onFocusIn);
    this.removeEventListener('focusout', this.onFocusOut);
    this.removeEventListener('keydown', this.onActivity);
    this.removeEventListener('pointerdown', this.onActivity);
    super.disconnectedCallback();
  }

  /** 맨 위로 돌아가 한 바퀴를 처음부터 시작한다. */
  public restart(): void {
    this.scrollTop = 0;
    this.legStart = undefined;
    this.phase = 'top';
    this.waitUntil = performance.now() + this.pause;
  }

  protected render() {
    return html`<slot @slotchange=${this.syncTabStop}></slot>`;
  }

  private get overflowing() {
    return this.scrollHeight - this.clientHeight > 1;
  }

  private get moving() {
    const held = this.unattended
      ? this.focused && performance.now() - this.lastActivity < this.resumeDelay
      : this.hovered || this.focused;
    return !this.paused && !held && this.visible && !this.reducedMotion?.matches;
  }

  private tick = (time: number) => {
    this.frame = requestAnimationFrame(this.tick);
    if (!this.moving || !this.overflowing) {
      // 멈춘 동안 사람이 굴린 자리에서 다시 이어 간다 — 다시 움직일 때 기준점을 새로 잡는다.
      this.legStart = undefined;
      return;
    }
    if (time < this.waitUntil) return;
    if (this.phase === 'top') this.phase = 'down';
    if (this.phase === 'end') {
      this.restart();
      return;
    }
    // 위치는 이 구간을 시작한 시각에서 계산한다 — 프레임 간격(느린 기기 · 스로틀)이 속도를 바꾸지 않는다.
    if (this.legStart === undefined) {
      this.legStart = time;
      this.legFrom = this.scrollTop;
      if (this.mode === 'item') this.legTo = this.nextItemTop();
    }
    const end = this.scrollHeight - this.clientHeight;
    if (this.mode === 'item') {
      const to = Math.min(end, this.legTo ?? end);
      const t = Math.min(1, (time - this.legStart) / ITEM_GLIDE_MS);
      const eased = 1 - (1 - t) ** 3;
      this.scrollTop = this.legFrom + (to - this.legFrom) * eased;
      if (t >= 1) {
        this.scrollTop = to;
        this.legStart = undefined;
        this.waitUntil = time + this.pause;
        if (to >= end - 1) this.phase = 'end';
      }
      return;
    }
    const position = Math.min(end, this.legFrom + (this.pace(end - this.legFrom) * (time - this.legStart)) / 1000);
    this.scrollTop = position;
    if (position >= end) {
      this.phase = 'end';
      this.legStart = undefined;
      this.waitUntil = time + this.pause;
    }
  };

  /** 지금 위치 다음 항목의 윗변(스크롤 좌표). 없으면 끝. */
  private nextItemTop(): number {
    const end = this.scrollHeight - this.clientHeight;
    let items = (this.renderRoot.querySelector('slot') as HTMLSlotElement | null)?.assignedElements({ flatten: true }) ?? [];
    while (items.length === 1 && items[0].children.length > 0) items = [...items[0].children];
    const origin = this.getBoundingClientRect().top - this.scrollTop + this.clientTop;
    const tops = items.map((el) => el.getBoundingClientRect().top - origin).sort((a, b) => a - b);
    const next = tops.find((top) => top > this.scrollTop + 1);
    return next === undefined ? end : Math.min(end, next);
  }

  /** px/초 — `duration` 이 있으면 남은 거리를 그 시간에서 두 번의 멈춤을 뺀 동안에 간다(최소 1초). */
  private pace(distance: number): number {
    if (!(this.duration > 0)) return this.speed;
    const travel = Math.max(1000, this.duration - 2 * this.pause);
    return Math.max(1, distance) / (travel / 1000);
  }

  private syncTabStop = () => {
    this.aria.set('tabindex', this.overflowing ? '0' : null);
  };

  private onPointerEnter = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') this.hovered = true;
  };
  private onPointerLeave = () => {
    this.hovered = false;
  };
  /** `unattended` 에서는 키보드 초점만 멈춘다 — 줄을 눌러 들어온 초점은 아무도 앞에 없는 화면에 남아 굴림을 영영 세운다. */
  private onFocusIn = (e: FocusEvent) => {
    const origin = e.composedPath()[0];
    if (this.unattended && !(origin instanceof Element && origin.matches(':focus-visible'))) return;
    this.focused = true;
    this.lastActivity = performance.now();
  };
  private onActivity = () => {
    this.lastActivity = performance.now();
  };
  private onFocusOut = (e: FocusEvent) => {
    if (!this.contains(e.relatedTarget as Node | null)) this.focused = false;
  };
}

declare global {
  interface HTMLElementTagNameMap {
    'u-auto-scroll': UAutoScroll;
  }
}
