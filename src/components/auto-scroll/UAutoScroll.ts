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
/** 한 프레임(ms). */
const FRAME_MS = 16;

/** `range-change` 의 detail — 온전히 보이는 항목의 순번(1부터)과 모두 몇인지. */
export interface UAutoScrollRangeDetail {
  /** 온전히 보이는 첫 항목 (1부터) */
  first: number;
  /** 온전히 보이는 마지막 항목 */
  last: number;
  /** 항목 수 */
  total: number;
}

/**
 * 넘치는 내용을 스스로 천천히 굴리는 상자 — 아무도 손대지 않는 화면(벽걸이 보드, 키오스크)에서 한 화면보다 긴 목록을
 * 끝까지 보이게 한다.
 *
 * 한 바퀴: 맨 위에서 `pause` 만큼 멈춤 → `speed`(px/초)로 끝까지 → 끝에서 `pause` 만큼 멈춤 → 맨 위로. 내용이 넘치지 않으면
 * 움직이지 않는다. 사람이 손을 대면 비킨다 — 포인터가 위에 있거나 초점이 안에 있으면 멈추고, 직접 굴리는 것은 언제나 된다.
 * 동작 줄이기(`prefers-reduced-motion: reduce`)를 켠 사용자에게는 움직이지 않는다(WCAG 2.2.2 — 손으로 굴리면 된다). `unattended` 면
 * 손으로 굴릴 사람이 없으므로 미끄러지지 않고 한 화면씩 바뀐다 — 화면마다 거기까지 굴러갔을 시간만큼 서 있다.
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
 * `once` 면 끝에 이르러 그대로 선다 — 다시 보이거나 `restart()` 를 부르면 처음부터다. `u-carousel` 의 `autoplay-wait` 는 장 안의
 * 이 상자가 끝까지 보일 때까지 그 장을 붙들어 둔다.
 *
 * @slot - 굴릴 내용
 *
 * @event range-change - 온전히 보이는 항목이 바뀌었다(«6–12 / 22»). 한 항목씩 넘길 때는 멈춰 선 자리에서만 낸다
 * @event complete - 한 바퀴가 끝났다 — 끝까지 보이고 `pause` 만큼 머물렀다. 넘치지 않는 내용에는 나지 않는다
 */
@customElement('u-auto-scroll')
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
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
  /** `item` 에서 한 항목마다 멈추는 시간 (ms) — 비우면 `pause` */
  @property({ type: Number, attribute: 'item-pause' }) itemPause?: number;
  /** 굴리지 않는다 — 손으로만 굴린다 */
  @property({ type: Boolean, reflect: true }) paused = false;
  /** 끝에 이르면 맨 위로 돌아가지 않고 거기 선다 */
  @property({ type: Boolean, reflect: true }) once = false;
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
  /** 한 바퀴의 자리 — 맨 위에서 멈춤 · 굴림 · 끝에서 멈춤 · 끝에 섬(`once`). */
  private phase: 'top' | 'down' | 'end' | 'done' = 'top';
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
  /** 마지막으로 알린 범위 — 같으면 다시 알리지 않는다. */
  private range?: UAutoScrollRangeDetail;
  private rangeFrame?: number;

  connectedCallback(): void {
    super.connectedCallback();
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.addEventListener('pointerenter', this.onPointerEnter);
    this.addEventListener('pointerleave', this.onPointerLeave);
    this.addEventListener('focusin', this.onFocusIn);
    this.addEventListener('focusout', this.onFocusOut);
    this.addEventListener('keydown', this.onActivity);
    this.addEventListener('pointerdown', this.onActivity);
    this.addEventListener('scroll', this.queueRange);
    // 레이아웃이 없는 시험 환경(jsdom)에는 관찰자가 없다 — 굴릴 내용도 없으니 멈춘 채로 둔다.
    if (typeof IntersectionObserver === 'undefined' || typeof ResizeObserver === 'undefined') return;
    this.intersection = new IntersectionObserver((entries) => {
      const now = entries.some((e) => e.isIntersecting);
      // 떠날 때도 되돌려 둔다 — 돌아온 첫 프레임에 지난번의 끝이 비치지 않게.
      if (now !== this.visible) this.restart();
      this.visible = now;
    });
    this.intersection.observe(this);
    this.resize = new ResizeObserver(this.handleLayout);
    this.resize.observe(this);
    this.frame = requestAnimationFrame(this.tick);
  }

  disconnectedCallback(): void {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = undefined;
    if (this.rangeFrame) cancelAnimationFrame(this.rangeFrame);
    this.rangeFrame = undefined;
    this.visible = false;
    this.intersection?.disconnect();
    this.resize?.disconnect();
    this.removeEventListener('pointerenter', this.onPointerEnter);
    this.removeEventListener('pointerleave', this.onPointerLeave);
    this.removeEventListener('focusin', this.onFocusIn);
    this.removeEventListener('focusout', this.onFocusOut);
    this.removeEventListener('keydown', this.onActivity);
    this.removeEventListener('pointerdown', this.onActivity);
    this.removeEventListener('scroll', this.queueRange);
    super.disconnectedCallback();
  }

  /** 맨 위로 돌아가 한 바퀴를 처음부터 시작한다. */
  public restart(): void {
    this.scrollTop = 0;
    this.legStart = undefined;
    this.phase = 'top';
    this.waitUntil = performance.now() + this.pause;
    this.queueRange();
  }

  /**
   * 이 바퀴가 끝날 때까지 남은 시간 (ms) — 끝에서 머무는 `pause` 까지. 넘치지 않거나, 스스로 굴리지 않거나(`paused` · 손으로 굴리는
   * 화면의 동작 줄이기), `once` 로 끝에 섰으면 0. 사람이 붙들고 있는 동안은 줄지 않는다.
   */
  public get remaining(): number {
    if (!this.overflowing || this.paused || (this.calm && !this.unattended) || this.phase === 'done') return 0;
    const now = performance.now();
    const wait = Math.max(0, this.waitUntil - now);
    // `complete` 은 다음 프레임에 난다 — 그 전에 0 이라고 하면 듣는 쪽이 끝을 앞질러 간다.
    if (this.phase === 'end') return wait || FRAME_MS;
    if (this.calm) return wait + this.travel(this.phase === 'top' ? this.scrollTop : this.nextPageTop()) + this.pause;
    if (this.legStart === undefined) return wait + this.travel(this.scrollTop) + this.pause;
    if (this.stepping) {
      const rest = this.travel(this.legTo ?? this.end);
      return Math.max(0, this.legStart + ITEM_GLIDE_MS - now) + (rest > 0 ? this.rest + rest : 0) + this.pause;
    }
    return this.travel(this.legFrom) - (now - this.legStart) + this.pause;
  }

  protected render() {
    return html`<slot @slotchange=${this.handleLayout}></slot>`;
  }

  private get end() {
    return this.scrollHeight - this.clientHeight;
  }

  private get overflowing() {
    return this.end > 1;
  }

  private get calm() {
    return !!this.reducedMotion?.matches;
  }

  /** 한 자리에서 다음 자리로 끊어 가는가 — 흐르지 않는다. */
  private get stepping() {
    return this.mode === 'item';
  }

  private get moving() {
    const held = this.unattended
      ? this.focused && performance.now() - this.lastActivity < this.resumeDelay
      : this.hovered || this.focused;
    return !this.paused && !held && this.visible && (this.unattended || !this.calm);
  }

  private tick = (time: number) => {
    this.frame = requestAnimationFrame(this.tick);
    if (!this.moving || !this.overflowing) {
      // 멈춘 동안 사람이 굴린 자리에서 다시 이어 간다 — 다시 움직일 때 기준점을 새로 잡는다.
      this.legStart = undefined;
      return;
    }
    if (time < this.waitUntil || this.phase === 'done') return;
    if (this.phase === 'end') {
      if (this.once) this.phase = 'done';
      else this.restart();
      this.fire('complete');
      return;
    }
    if (this.calm) {
      this.turnPage(time);
      return;
    }
    this.phase = 'down';
    // 위치는 이 구간을 시작한 시각에서 계산한다 — 프레임 간격(느린 기기 · 스로틀)이 속도를 바꾸지 않는다.
    if (this.legStart === undefined) {
      this.legStart = time;
      this.legFrom = this.scrollTop;
      if (this.stepping) this.legTo = this.nextItemTop();
    }
    const end = this.end;
    if (this.stepping) {
      const to = Math.min(end, this.legTo ?? end);
      const t = Math.min(1, (time - this.legStart) / ITEM_GLIDE_MS);
      const eased = 1 - (1 - t) ** 3;
      this.scrollTop = this.legFrom + (to - this.legFrom) * eased;
      if (t >= 1) {
        this.scrollTop = to;
        this.legStart = undefined;
        if (to >= end - 1) this.phase = 'end';
        this.waitUntil = time + (this.phase === 'end' ? this.pause : this.rest);
        this.queueRange();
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

  /**
   * 동작 줄이기의 한 화면씩 — 다음 화면까지 굴러갔을 시간만큼 서 있다가 미끄러지지 않고 바뀐다. 한 줄씩 넘기던 상자가 화면 하나를
   * 한 줄의 시간만 보이면 아무도 다 읽지 못한다.
   */
  private turnPage(time: number) {
    const to = this.nextPageTop();
    if (this.phase === 'top') {
      this.phase = 'down';
      this.waitUntil = time + this.travel(this.scrollTop, to);
      return;
    }
    this.scrollTop = to;
    if (to >= this.end - 1) {
      this.phase = 'end';
      this.waitUntil = time + this.pause;
    } else {
      this.waitUntil = time + this.travel(to, this.nextPageTop());
    }
    this.queueRange();
  }

  /** `from` 에서 `to`(없으면 끝)까지 굴러가는 데 드는 시간 (ms) — 한 항목씩이면 항목마다의 멈춤을 담는다. */
  private travel(from: number, to = this.end): number {
    if (!this.stepping) return (Math.max(0, to - from) / this.pace(this.end - this.legBase)) * 1000;
    const tops = this.itemBoxes().map((box) => box.top).filter((top) => top > from + 1 && top < to - 1);
    if (to <= from + 1) return 0;
    return (tops.length + 1) * (ITEM_GLIDE_MS + this.rest) - (to >= this.end - 1 ? this.rest : 0);
  }

  /** 한 항목을 넘긴 뒤 멈추는 시간. */
  private get rest() {
    return this.itemPause ?? this.pause;
  }

  /** 흐름의 속도를 정하는 거리의 시작 — 굴리는 중이면 그 구간이 시작한 자리. */
  private get legBase() {
    return this.legStart === undefined ? (this.calm ? 0 : this.scrollTop) : this.legFrom;
  }

  /** 항목들 — 꽂힌 요소가 하나뿐이면(목록 하나를 감싼 경우) 그 자식들로 내려간다. */
  private items(): Element[] {
    let items = (this.renderRoot.querySelector('slot') as HTMLSlotElement | null)?.assignedElements({ flatten: true }) ?? [];
    while (items.length === 1 && items[0].children.length > 0) items = [...items[0].children];
    return items;
  }

  /** 항목마다의 위아래 변(스크롤 좌표), 위에서부터. */
  private itemBoxes(): { top: number; bottom: number }[] {
    const origin = this.getBoundingClientRect().top - this.scrollTop + this.clientTop;
    return this.items()
      .map((el) => el.getBoundingClientRect())
      .map((box) => ({ top: box.top - origin, bottom: box.bottom - origin }))
      .sort((a, b) => a.top - b.top);
  }

  /** 지금 위치 다음 항목의 윗변(스크롤 좌표). 없으면 끝. */
  private nextItemTop(): number {
    const next = this.itemBoxes().find((box) => box.top > this.scrollTop + 1);
    return next === undefined ? this.end : Math.min(this.end, next.top);
  }

  /** 다음 화면의 맨 위 — 지금 온전히 보이지 않는 첫 항목의 윗변. 항목이 화면보다 크면 화면 높이만큼. */
  private nextPageTop(): number {
    const page = this.scrollTop + this.clientHeight;
    const next = this.itemBoxes().find((box) => box.bottom > page + 1);
    return Math.min(this.end, next && next.top > this.scrollTop + 1 ? next.top : page);
  }

  /** 다음 프레임에 한 번 범위를 잰다 — 구르는 동안 프레임마다 여러 번 재지 않는다. */
  private queueRange = () => {
    if (this.rangeFrame || !this.isConnected) return;
    this.rangeFrame = requestAnimationFrame(() => {
      this.rangeFrame = undefined;
      this.reportRange();
    });
  };

  private reportRange() {
    // 한 항목씩 미끄러지는 동안은 걸친 줄이 많아 수가 깜빡인다 — 선 자리에서 말한다.
    if (this.stepping && this.legStart !== undefined) return;
    const boxes = this.itemBoxes();
    const total = boxes.length;
    const top = this.scrollTop - 1;
    const bottom = this.scrollTop + this.clientHeight + 1;
    const whole = boxes.map((box, i) => (box.top >= top && box.bottom <= bottom ? i + 1 : 0)).filter(Boolean);
    // 화면보다 큰 항목은 온전히 보일 수 없다 — 걸쳐 있는 것을 말한다.
    const shown = whole.length > 0 ? whole : boxes.map((box, i) => (box.bottom > top && box.top < bottom ? i + 1 : 0)).filter(Boolean);
    if (this.clientHeight === 0 || shown.length === 0) return;
    const next = { first: shown[0], last: shown[shown.length - 1], total };
    if (this.range && this.range.first === next.first && this.range.last === next.last && this.range.total === total) return;
    this.range = next;
    this.fire<UAutoScrollRangeDetail>('range-change', { detail: next });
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

  private handleLayout = () => {
    this.syncTabStop();
    this.queueRange();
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

/** Events `<u-auto-scroll>` dispatches. */
export interface UAutoScrollEventMap {
  /** The items in full view changed ("6–12 of 22"). With `mode="item"`, only where it stands still. */
  'range-change': CustomEvent<UAutoScrollRangeDetail>;
  /** A round ended: the end was shown for `pause`. Not for content that fits. */
  'complete': CustomEvent<void>;
}

/** Typed listeners for {@link UAutoScrollEventMap} — element-scoped, the DOM's own pattern (`HTMLMediaElementEventMap`). */
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
export interface UAutoScroll {
  addEventListener<K extends keyof UAutoScrollEventMap>(type: K, listener: (this: UAutoScroll, ev: UAutoScrollEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void;
  addEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: UAutoScroll, ev: HTMLElementEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
  removeEventListener<K extends keyof UAutoScrollEventMap>(type: K, listener: (this: UAutoScroll, ev: UAutoScrollEventMap[K]) => unknown, options?: boolean | EventListenerOptions): void;
  removeEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: UAutoScroll, ev: HTMLElementEventMap[K]) => unknown, options?: boolean | EventListenerOptions): void;
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void;
}

declare global {
  interface HTMLElementTagNameMap {
    'u-auto-scroll': UAutoScroll;
  }
}
