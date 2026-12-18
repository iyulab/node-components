import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { autoUpdate, computePosition, flip, offset, shift, type Placement, type VirtualElement } from '@floating-ui/dom';
import { createFocusTrap, type FocusTrap } from 'focus-trap';

import '../button/UButton.js';
import { UElement } from '../UElement.js';
import { UFloatingElement } from '../UFloatingElement.js';
import { styles } from './UTour.styles.js';
import { Locale } from '../../utilities/Locale.js';
import { OverlayManager } from '../../utilities/OverlayManager.js';
import { querySelectorDeep } from '../../utilities/elements.js';
import { devWarnOnce } from '../../utilities/devWarning.js';
import { delegate } from '../../utilities/listenInShadow.js';

/**
 * 단계가 넘어가는 조건.
 * - `'next'` — 사용자가 카드의 «다음» / «끝내기» 를 누른다(기본).
 * - `'click'` — 사용자가 **대상을 실제로** 누른다. 대상의 자기 핸들러가 먼저 돌고 그 뒤에 넘어간다.
 * - `() => boolean` — 앱 조건. 단계가 보이는 순간부터 참이 되면(처음부터 참이어도) 넘어간다. 단 «이전» 으로 **돌아온** 단계가 이미 참이면
 *   튕겨 나가지 않고 머문다 — 카드에 «다음» 이 서고, 조건이 한 번 거짓이 됐다가 다시 참이 될 때 종전처럼 넘어간다(`{ appears }` · `{ gone }` 도 같다).
 * - `{ appears }` — 이 선택자에 맞는 **보이는** 요소가 생기면 넘어간다.
 * - `{ gone }` — 이 선택자에 맞는 보이는 요소가 없으면 넘어간다.
 */
export type TourAdvance = 'next' | 'click' | (() => boolean) | { appears: string } | { gone: string };

/** 둘러보기의 한 단계. */
export interface TourStep {
  /**
   * 강조할 요소 — CSS 선택자(열린 섀도 루트 안까지 찾는다) 또는 요소를 돌려주는 함수. 생략하면 대상 없이 화면 가운데에 카드만 뜬다.
   * 대상이 보이지 않으면(없거나 `display: none`) `timeout` 동안 기다리고, 끝내 없으면 그 단계를 건너뛴다.
   */
  target?: string | (() => Element | null | undefined);
  /** 카드의 제목 — 카드의 접근성 이름이 된다. */
  title?: string;
  /** 카드의 내용 — 글자 또는 Lit 렌더 값. */
  content?: unknown;
  /** 카드가 대상에 붙는 변. 기본 `bottom` — 자리가 없으면 반대 변으로 뒤집힌다. */
  placement?: Placement;
  /** 강조 상자가 대상보다 바깥으로 나오는 여유(px). 기본 6. */
  padding?: number;
  /**
   * 대상이 보이기를 기다리는 시간(ms). 기본 3000 — 지나면 `step-skip` 을 내고 건너뛴다(`missing` 이 있으면 건너뛰지 않고 그 안내를 보인다).
   * `0` 이면 기다리지 않는다.
   */
  timeout?: number;
  /** 단계가 넘어가는 조건. 기본 `'next'`. */
  advance?: TourAdvance;
  /**
   * «다음» · «끝내기» 를 누를 수 있는가 — 거짓인 동안 그 단추가 꺼진다. `advance` 의 함수 조건과 다르다: 그것은 처음 참이 되는 순간
   * 넘어가지만, 이것은 사용자가 여러 칸을 채우고 스스로 «다음» 을 누르게 한다. «다음» 이 있는 단계(`advance` 기본값)에만 쓰인다.
   * 입력 · 변경 · DOM 변화와 250ms 주기로 다시 보고, 앱 상태가 바뀐 곳에서는 `check()` 를 부른다. 던지면 거짓으로 본다.
   */
  ready?: () => boolean;
  /** `ready` 가 거짓인 동안 카드에 보이는 이유(글자 또는 Lit 렌더 값) — 보조기술에는 알림으로 읽힌다. 예: «출장 목적과 기간을 넣어 주세요». */
  needs?: unknown;
  /**
   * 단계에 **들어올 때** 한 번 본다 — 참이면 대상이 화면에 있어도 기다림 없이 건너뛴다(`step-skip`). 이미 된 단계를 넘기는 데 쓴다.
   * 가던 방향으로 건너뛴다. 던지면 거짓으로 본다.
   */
  skip?: () => boolean;
  /**
   * 대상이 끝내 보이지 않을 때 건너뛰는 대신 보이는 안내(글자 또는 Lit 렌더 값) — 카드가 내용 자리에 이것을 보이고 «다음» 은 사라지며
   * «이전» · «둘러보기 종료» 는 남는다(`step-missing`). 대상이 다시 보이면 그 단계가 이어진다. 없으면 종전대로 건너뛴다.
   * 예: «창이 닫혔습니다 — "이전" 으로 돌아가세요».
   */
  missing?: unknown;
}

/** `finish` 의 사유 — 끝까지 했다 · 사용자가 Esc 나 종료로 닫았다 · 코드가(또는 요소가 사라져) 끝냈다. */
export type TourFinishReason = 'completed' | 'dismissed' | 'cancelled';

/** `step` · `step-skip` 의 detail. */
export interface UTourStepDetail {
  index: number;
  step: TourStep;
}

/** `finish` 의 detail. `index` 는 끝났을 때의 단계다. */
export interface UTourFinishDetail {
  reason: TourFinishReason;
  index: number;
}

const DEFAULT_TIMEOUT = 3000;
const DEFAULT_PADDING = 6;
/** 함수 · 선택자 조건과 대상 대기를 다시 보는 주기 — DOM 변화로 잡히지 않는 앱 상태를 위한 안전망이다. */
const POLL_MS = 250;

/**
 * 가둠이 Tab 대상을 찾는 규칙. `includeContainer`: 대상 자신이 단추 · 입력이면 «컨테이너 안» 에 Tab 대상이 없어 대상이 가둠에서
 * 빠진다. tabbable 의 옵션인데 focus-trap 의 `tabbableOptions` 타입(`CheckOptions`)에는 없어, 리터럴이 아닌 값으로 넘긴다.
 */
const TABBABLE_OPTIONS = { getShadowRoot: true, includeContainer: true };

/**
 * 레이아웃에 있고 보이는가. `visibility: hidden` 도 «안 보임» 이다 — 닫힌 `u-dialog` 가 이 모양이라 인자 없는 `checkVisibility()` 는
 * 그것을 보인다고 답한다(`{ appears: '#dialog' }` 가 열기 전에 참이 된다).
 */
function isShown(el: Element): boolean {
  return typeof el.checkVisibility === 'function' ? el.checkVisibility({ visibilityProperty: true }) : el.getClientRects().length > 0;
}

interface Box { x: number; y: number; width: number; height: number }

/** 겹치거나 맞닿는 상자를 하나로 묶는다 — 막의 구멍은 even-odd 로 파므로 겹친 구멍이 도로 막히면 안 된다. */
function mergeBoxes(boxes: Box[]): Box[] {
  const out = boxes.map((b) => ({ ...b }));
  for (let merged = true; merged;) {
    merged = false;
    outer: for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        if (a.x > b.x + b.width || b.x > a.x + a.width || a.y > b.y + b.height || b.y > a.y + a.height) continue;
        const x = Math.min(a.x, b.x);
        const y = Math.min(a.y, b.y);
        out[i] = { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
        out.splice(j, 1);
        merged = true;
        break outer;
      }
    }
  }
  return out;
}

/** `node` 가 `root` 의 안쪽인가 — 섀도 경계를 넘어 올라간다. */
function isInside(root: Element, node: Node | null): boolean {
  for (let n: Node | null = node; n; n = n.parentNode ?? (n instanceof ShadowRoot ? n.host : null)) if (n === root) return true;
  return false;
}

/**
 * 지금 열려 있는 떠 있는 요소(선택 목록 · 팝오버 · 메뉴) 가운데 **대상에 속한 것** — 대상 안에 있거나, 대상(또는 그 안의 요소)을 앵커로 삼는다.
 * 대상이 연 띄움은 대상의 일부다: 구멍 밖으로 나온 부분도 눌려야 한다. 문서 전체를 훑으므로 상호작용 뒤에만 부른다.
 */
function findOwnedFloating(target: Element): UFloatingElement[] {
  const found: UFloatingElement[] = [];
  const visit = (start: Element) => {
    const walker = document.createTreeWalker(start, NodeFilter.SHOW_ELEMENT);
    for (let el = walker.currentNode as Element | null; el; el = walker.nextNode() as Element | null) {
      if (el instanceof UFloatingElement && el.open && (isInside(target, el) || (el.anchors ?? []).some((a) => isInside(target, a)))) found.push(el);
      if (el.shadowRoot) for (const child of Array.from(el.shadowRoot.children)) visit(child);
    }
  };
  visit(document.body);
  return found;
}

function find(selector: string): Element | null {
  try {
    const shown = (el: Element) => isShown(el);
    for (const el of Array.from(document.querySelectorAll(selector))) if (shown(el)) return el;
    return querySelectorDeep([document.body], selector, shown);
  } catch {
    return null;
  }
}

/** 앱이 준 조건 함수를 부른다 — 던지면 `fallback`. */
function safely(fn: () => boolean, fallback: boolean): boolean {
  try { return Boolean(fn()); } catch { return fallback; }
}

function deepActiveElement(): HTMLElement | null {
  let el: Element | null = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el instanceof HTMLElement ? el : null;
}

/**
 * 화면 위에서 사용자가 **실제 단추를 눌러 가며** 한 일을 끝까지 해 보게 하는 둘러보기. 단계마다 대상 하나를 밝히고(둘레는 어둡게,
 * 구멍 안의 대상은 그대로 눌린다) 그 옆에 안내 카드를 붙인다. 단계 정의(`steps`)와 넘어가는 조건은 앱의 것이고, 이 요소는 강조 ·
 * 카드 위치 · 초점 · 보조기술 알림을 맡는다. 화면별 원고, 연습 자료 처리, «한 번 끝냈는가» 의 기억은 하지 않는다.
 *
 * 층은 열린 `u-dialog` · `u-drawer` 위, 알림 아래다 — 단계가 대화상자를 여는 일이 흔해서 그 안의 대상도 강조된다.
 * 카드는 비모달 `dialog` 로, 단계가 바뀔 때마다 초점이 오고 «단계 N/M» 과 내용이 알림 영역으로 읽힌다. Tab 은 카드와 대상 사이를
 * 돈다. Esc 는 둘러보기를 끝낸다(가장 위 층 하나만 닫는 규칙을 따른다). 끝나면 시작 때 초점이 있던 요소로 돌아간다.
 *
 * @csspart layer - 화면을 덮는 고정 층
 * @csspart scrim - 대상 둘레를 어둡게 하는 막 — 대상(과 대상 안에서 열린 선택 목록 · 팝오버)의 자리는 구멍으로 뚫려 있다
 * @csspart highlight - 대상 둘레의 강조 테두리
 * @csspart card - 안내 카드
 * @csspart progress - «N / M» 글자
 * @csspart title - 카드 제목
 * @csspart body - 카드 내용
 * @csspart footer - 단추 줄
 * @csspart end - «둘러보기 종료» 단추
 * @csspart previous - «이전» 단추
 * @csspart next - «다음» · «끝내기» 단추
 * @csspart cue - «다음» 이 없는 단계에서 그 자리에 서는 말(«강조된 곳을 누르세요») — 그동안 강조 테두리가 맥박친다
 *
 * @slot header - 카드 맨 위(진행 표시 위)에 서는 앱 내용 — 예: 둘러보기 제목. 진행 중에만 그려진다.
 *
 * @event step - 단계가 보였다(대상이 있는 단계는 대상이 보인 뒤). `detail: { index, step }`
 * @event step-skip - 대상이 끝내 보이지 않거나 `skip` 조건이 참이라 단계를 건너뛰었다. `detail: { index, step }`
 * @event step-missing - 대상이 끝내 보이지 않아 `missing` 안내를 보였다(건너뛰지 않았다). `detail: { index, step }`
 *
 * @csspart needs - `ready` 가 거짓인 동안 «다음» 을 막는 이유(알림 영역 — 이유가 없으면 비어 있다)
 * @event finish - 둘러보기가 끝났다. `detail: { reason, index }` — reason 은 completed(끝까지 함) · dismissed(사용자가 닫음) · cancelled(코드가 끝냄)
 */
@customElement('u-tour')
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
export class UTour extends UElement {
  static styles = [super.styles, styles];

  /** 단계 목록. 속성이 아니라 프로퍼티로만 준다. */
  @property({ attribute: false }) steps: TourStep[] = [];

  /** 둘러보기가 진행 중인가. 켜면 `start()` 와 같고 끄면 `cancel()` 과 같다. */
  @property({ type: Boolean, reflect: true }) open = false;

  /** 지금 단계(0부터). 진행 중에 바꾸면 그 단계로 간다. */
  @property({ type: Number, reflect: true }) index = 0;

  /** 제목이 없는 단계의 카드에 붙는 이름. 기본은 로케일의 «둘러보기». */
  @property({ type: String }) label?: string;

  /** `start()` 뒤 `finish`/`cancel` 전까지 참. `open` 은 이것의 반영이다. */
  private running = false;
  /** 지금 단계가 보이는 중인가(대상을 기다리는 동안은 거짓 — 화면을 막지 않는다). */
  private shown = false;
  private direction: 1 | -1 = 1;
  /** 단계마다 하나 올라가 늦게 도착한 타이머 · 렌더를 버리게 한다. */
  private token = 0;
  private shownIndex = -1;
  private stepAnnounced = false;
  private advancing = false;
  /** 조건이 «거짓을 본 뒤» 에야 참이 돼서 넘어간다 — «이전» 으로 돌아온 단계가 이미 참이면 거짓이 될 때까지 머문다. */
  private armed = true;
  private burst: number[] = [];
  /** 대상에 속한 열린 떠 있는 요소 — 상호작용 뒤에 다시 찾는다(문서 전체를 훑는다). */
  private floating: UFloatingElement[] = [];

  private targetEl: Element | null = null;
  private waitTimer?: number;
  private pollTimer?: number;
  private frame = 0;
  private observer?: MutationObserver;
  private stopAutoUpdate?: () => void;
  private trap?: FocusTrap;
  private restoreFocus: HTMLElement | null = null;

  @state() private announcement = '';
  /** `ready` 가 거짓인가 — «다음» 이 꺼지고 `needs` 가 보인다. */
  @state() private blocked = false;
  /** 대상이 끝내 안 보여 `missing` 안내를 보이는 중인가. */
  @state() private missingActive = false;
  /** 조건 단계가 이미 참인 채 «이전» 으로 돌아와 머무는 중인가 — «다음» 이 선다. */
  @state() private holding = false;

  private get step(): TourStep | undefined {
    return this.steps[this.shownIndex];
  }

  private get advanceKind(): 'next' | 'click' | 'condition' {
    const advance = this.step?.advance;
    if (advance === undefined || advance === 'next') return 'next';
    if (advance === 'click') {
      if (this.step?.target === undefined) {
        devWarnOnce(`tour:click-without-target:${this.shownIndex}`, `<u-tour> step ${this.shownIndex}: advance: 'click' needs a target to be clicked — the step advances with «Next» instead.`);
        return 'next';
      }
      return 'click';
    }
    return 'condition';
  }

  /**
   * «다음» 이 없는 단계에서 그 자리에 서는 말 — 사용자가 화면에서 직접 해야 넘어간다는 것을 카드가 말한다. 대상이 있는 단계에만 선다
   * (막이 대상 밖의 클릭을 삼키므로 «강조된 곳» 이 곧 할 수 있는 자리다). «다음» 이 서는 동안(`holding`)과 `missing` 안내 중에는 없다.
   */
  private get cue(): string | undefined {
    if (this.missingActive || this.holding || !this.targetEl) return undefined;
    const kind = this.advanceKind;
    if (kind === 'next') return undefined;
    return Locale.getValue(kind === 'click' ? 'tourActClick' : 'tourActHere');
  }

  // ───────────────────────── 공개 메서드 ─────────────────────────

  /** 둘러보기를 시작한다. `steps` 를 주면 그것으로 바꾼다. 진행 중이면 처음부터 다시 시작한다(앞의 것은 `cancelled`). */
  public start(steps?: TourStep[], index = 0): void {
    if (this.running) this.end('cancelled');
    if (steps) this.steps = steps;
    if (this.steps.length === 0) return;
    this.running = true;
    this.open = true;
    this.restoreFocus = deepActiveElement();
    OverlayManager.openLayer(this, () => this.end('dismissed'));
    document.addEventListener('click', this.onDocumentClick, true);
    for (const type of ['input', 'change', 'submit', 'keyup']) document.addEventListener(type, this.schedule, true);
    for (const type of ['click', 'keydown', 'focusin']) document.addEventListener(type, this.onInteract, true);
    this.observer = new MutationObserver(this.schedule);
    this.observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true });
    this.enter(index, 1);
  }

  /** 다음 단계로 간다. 마지막 단계에서는 끝까지 한 것으로 끝낸다. */
  public next(): void {
    if (this.running) this.enter(this.shownIndex + 1, 1);
  }

  /** 앞 단계로 간다. 첫 단계에서는 아무것도 하지 않는다. */
  public previous(): void {
    if (this.running && this.shownIndex > 0) this.enter(this.shownIndex - 1, -1);
  }

  /** 그 단계로 간다. */
  public goTo(index: number): void {
    if (this.running) this.enter(index, index < this.shownIndex ? -1 : 1);
  }

  /** 끝까지 한 것으로 끝낸다(`finish` 의 `reason: 'completed'`). */
  public finish(): void {
    this.end('completed');
  }

  /** 코드가 끝낸다(`finish` 의 `reason: 'cancelled'`). 요소가 문서에서 빠져도 같다. */
  public cancel(): void {
    this.end('cancelled');
  }

  /** 넘어가는 조건과 대상을 지금 다시 본다 — 앱 상태가 바뀐 곳에서 부른다. */
  public check(): void {
    this.evaluate();
  }

  // ───────────────────────── 수명 ─────────────────────────

  disconnectedCallback(): void {
    if (this.running) this.end('cancelled');
    super.disconnectedCallback();
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    super.willUpdate(changed);
    if (changed.has('open') && changed.get('open') !== undefined) {
      if (this.open && !this.running) this.start();
      else if (!this.open && this.running) this.end('cancelled');
    }
    if (changed.has('index') && this.running && this.index !== this.shownIndex) this.enter(this.index, this.index < this.shownIndex ? -1 : 1);
  }

  connectedCallback(): void {
    super.connectedCallback();
    // `open` 을 속성으로 처음부터 준 경우 — 연결된 뒤 첫 갱신에서 시작한다.
    if (this.open && !this.running) queueMicrotask(() => { if (this.open && !this.running && this.isConnected) this.start(undefined, this.index); });
  }

  // ───────────────────────── 단계 진행 ─────────────────────────

  private enter(index: number, direction: 1 | -1): void {
    if (index >= this.steps.length) { this.end('completed'); return; }
    if (index < 0) index = 0;
    this.clearStep();
    this.token++;
    this.direction = direction;
    this.shownIndex = index;
    this.index = index;
    this.shown = false;
    this.stepAnnounced = false;
    this.advancing = false;
    this.armed = direction === 1;
    this.holding = false;
    this.targetEl = null;
    this.blocked = false;
    this.missingActive = false;
    const step = this.step;
    // 들어올 때 한 번 — 이미 된 단계는 대상이 있어도 기다림 없이 가던 방향으로 건너뛴다.
    if (step?.skip && safely(step.skip, false)) { this.skip(); return; }
    // 이 단계가 보이는 순간부터 조건을 본다 — 조건이 함수 · 선택자면(또 «다음» 을 `ready` 가 막으면) 안전망 주기를 건다.
    if (this.advanceKind === 'condition' || step?.ready) this.pollTimer = window.setInterval(this.schedule, POLL_MS);
    OverlayManager.openLayer(this, () => this.end('dismissed')); // 단계가 연 대화상자보다 위로 — Esc 는 이 층이 먼저 받는다.
    this.requestUpdate();
    this.evaluate();
  }

  private end(reason: TourFinishReason): void {
    if (!this.running) return;
    const index = Math.max(this.shownIndex, 0);
    this.running = false;
    this.clearStep();
    this.token++;
    document.removeEventListener('click', this.onDocumentClick, true);
    for (const type of ['input', 'change', 'submit', 'keyup']) document.removeEventListener(type, this.schedule, true);
    for (const type of ['click', 'keydown', 'focusin']) document.removeEventListener(type, this.onInteract, true);
    this.observer?.disconnect();
    this.observer = undefined;
    OverlayManager.closeLayer(this);
    this.trap?.deactivate({ returnFocus: false });
    this.trap = undefined;
    this.shown = false;
    this.announcement = '';
    this.shownIndex = -1;
    this.open = false;
    const back = this.restoreFocus;
    this.restoreFocus = null;
    this.requestUpdate();
    if (back?.isConnected) back.focus({ preventScroll: true });
    this.fire<UTourFinishDetail>('finish', { detail: { reason, index }, cancelable: false });
  }

  /** 한 단계가 거는 것을 전부 푼다 — 다음 단계(또는 끝)가 새로 건다. */
  private clearStep(): void {
    window.clearTimeout(this.waitTimer);
    window.clearInterval(this.pollTimer);
    this.waitTimer = undefined;
    this.pollTimer = undefined;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    for (const t of this.burst) window.clearTimeout(t);
    this.burst = [];
    this.floating = [];
    this.stopAutoUpdate?.();
    this.stopAutoUpdate = undefined;
  }

  /** DOM 변화 · 입력이 몰려도 한 프레임에 한 번만 판정한다. */
  private schedule = (): void => {
    if (!this.running || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.evaluate();
    });
  };

  private evaluate(): void {
    const step = this.step;
    if (!this.running || !step || this.advancing) return;
    this.blocked = step.ready ? !safely(step.ready, false) : false;
    const met = this.conditionMet(step);
    if (!met) this.armed = true; // 거짓을 봤다 — 이제부터 참이 되면 넘어간다.
    this.holding = met && !this.armed;
    if (met && this.armed) {
      this.advancing = true;
      const token = this.token;
      queueMicrotask(() => { if (token === this.token) this.next(); });
      return;
    }
    const target = this.resolveTarget(step);
    if (step.target !== undefined && !target) {
      if (this.missingActive) return; // 안내를 보이는 중 — 대상이 돌아오는지만 계속 본다.
      if (this.shown) this.hideForWait();
      if (this.waitTimer === undefined) {
        const token = this.token;
        this.waitTimer = window.setTimeout(() => {
          if (token !== this.token) return;
          if (step.missing !== undefined) this.showMissing();
          else this.skip();
        }, step.timeout ?? DEFAULT_TIMEOUT);
        if (this.pollTimer === undefined) this.pollTimer = window.setInterval(this.schedule, POLL_MS);
      }
      return;
    }
    if (this.waitTimer !== undefined) { window.clearTimeout(this.waitTimer); this.waitTimer = undefined; }
    if (this.missingActive) { this.missingActive = false; this.stepAnnounced = false; } // 대상이 돌아왔다 — 단계를 다시 알린다.
    if (!this.shown || this.targetEl !== target) void this.show(target);
  }

  /** 대상이 끝내 안 보였다 — 건너뛰지 않고 대상 없는 카드에 `missing` 안내를 보인다. */
  private showMissing(): void {
    const index = this.shownIndex;
    const step = this.step;
    if (!step) return;
    this.missingActive = true;
    this.fire<UTourStepDetail>('step-missing', { detail: { index, step }, cancelable: false });
    void this.show(null);
  }

  private conditionMet(step: TourStep): boolean {
    const advance = step.advance;
    if (typeof advance === 'function') {
      try { return Boolean(advance()); } catch { return false; }
    }
    if (typeof advance === 'object' && advance !== null) {
      if ('appears' in advance) return find(advance.appears) !== null;
      if ('gone' in advance) return find(advance.gone) === null;
    }
    return false;
  }

  private resolveTarget(step: TourStep): Element | null {
    const t = step.target;
    if (t === undefined) return null;
    let el: Element | null | undefined;
    if (typeof t === 'function') {
      try { el = t(); } catch { el = null; }
      return el && isShown(el) ? el : null;
    }
    return find(t);
  }

  /** 대상이 사라진 동안 — 화면을 막지 않고 기다린다. */
  private hideForWait(): void {
    this.shown = false;
    this.targetEl = null;
    this.stopAutoUpdate?.();
    this.stopAutoUpdate = undefined;
    this.trap?.pause();
    this.requestUpdate();
  }

  private skip(): void {
    const index = this.shownIndex;
    const step = this.step;
    if (!step) return;
    this.fire<UTourStepDetail>('step-skip', { detail: { index, step }, cancelable: false });
    const next = index + this.direction;
    if (next < 0) this.enter(index + 1, 1);
    else this.enter(next, this.direction);
  }

  private async show(target: Element | null): Promise<void> {
    const token = this.token;
    this.targetEl = target;
    this.shown = true;
    this.requestUpdate();
    await this.updateComplete;
    if (token !== this.token || !this.running) return;
    const card = this.card;
    if (!card) return;

    this.stopAutoUpdate?.();
    // 자리를 잡기 전의 카드는 화면 구석(0, 0)에 있다 — 그 자리에서 대상을 가리지 않게 첫 계산이 끝날 때까지 숨긴다.
    card.style.visibility = 'hidden';
    if (target) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    this.floating = target ? findOwnedFloating(target) : [];
    await this.reposition();
    if (token !== this.token || !this.running) return;
    card.style.visibility = '';
    if (target) this.stopAutoUpdate = autoUpdate(target, card, () => void this.reposition());
    this.trapFocus(card, target);
    card.focus({ preventScroll: true });

    const step = this.step;
    if (!step) return;
    if (!this.stepAnnounced) {
      // 대상이 없어 안내를 보이는 동안은 «단계가 보였다» 가 아니다 — 대상이 돌아와 단계가 보일 때 `step` 을 낸다.
      const missing = this.missingActive;
      if (!missing) this.stepAnnounced = true;
      const body = this.renderRoot.querySelector('.body')?.textContent?.trim() ?? '';
      const position = Locale.getValue('tourStepOf', { n: this.shownIndex + 1, total: this.steps.length });
      const cue = this.renderRoot.querySelector('.cue')?.textContent?.trim();
      this.announcement = [position, body, cue].filter(Boolean).join('. ');
      if (!missing) this.fire<UTourStepDetail>('step', { detail: { index: this.shownIndex, step }, cancelable: false });
    }
  }

  // ───────────────────────── 위치 · 초점 ─────────────────────────

  private get card(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.card');
  }

  private reposition = async (): Promise<void> => {
    const card = this.card;
    const layer = this.renderRoot.querySelector<HTMLElement>('.layer');
    const step = this.step;
    if (!card || !layer || !step || !this.shown) return;
    const view = layer.getBoundingClientRect();
    const target = this.targetEl;
    const highlight = this.renderRoot.querySelector<HTMLElement>('.highlight')!;

    // 막에 구멍을 판다 — 대상, 그리고 대상 안에서 열려 구멍 밖으로 나온 선택 목록 · 팝오버(눌려야 한다).
    const holes: Box[] = [];
    let hole: Box | undefined;
    if (target) {
      const pad = step.padding ?? DEFAULT_PADDING;
      const r = target.getBoundingClientRect();
      hole = { x: r.left - view.left - pad, y: r.top - view.top - pad, width: r.width + 2 * pad, height: r.height + 2 * pad };
      this.place(highlight, hole.x, hole.y, hole.width, hole.height);
      highlight.hidden = false;
      holes.push(hole);
      for (const el of this.floating) {
        if (!el.open || el.hasAttribute('anchor-hidden')) continue;
        const f = el.getBoundingClientRect();
        if (f.width > 0 && f.height > 0) holes.push({ x: f.left - view.left, y: f.top - view.top, width: f.width, height: f.height });
      }
    } else {
      highlight.hidden = true;
    }
    const scrim = this.renderRoot.querySelector<HTMLElement>('.scrim');
    if (scrim) {
      const cuts = mergeBoxes(holes).map((b) => `M${b.x} ${b.y}h${b.width}v${b.height}h${-b.width}Z`);
      scrim.style.clipPath = `path(evenodd, "M0 0H${view.width}V${view.height}H0Z${cuts.join('')}")`;
    }

    if (!target || !hole) {
      // 대상이 없는 단계는 가운데에 선다. `missing` 안내는 화면을 조작해야 하는 사용자를 가리지 않게 구석에 선다.
      if (this.missingActive) { card.dataset.docked = ''; delete card.dataset.centered; } else { card.dataset.centered = ''; delete card.dataset.docked; }
      card.style.left = '';
      card.style.top = '';
      return;
    }
    delete card.dataset.centered;
    delete card.dataset.docked;
    // 카드는 대상과 «그 안에서 열린 목록» 을 함께 비껴 선다 — 목록을 덮으면 고를 수 없다.
    const minX = Math.min(...holes.map((b) => b.x));
    const minY = Math.min(...holes.map((b) => b.y));
    const around = { x: minX, y: minY, width: Math.max(...holes.map((b) => b.x + b.width)) - minX, height: Math.max(...holes.map((b) => b.y + b.height)) - minY };
    const reference: VirtualElement = {
      getBoundingClientRect: () => DOMRect.fromRect({ x: around.x + view.left, y: around.y + view.top, width: around.width, height: around.height }),
      contextElement: target,
    };
    const position = await computePosition(reference, card, {
      strategy: 'fixed',
      placement: step.placement ?? 'bottom',
      // 위 · 아래에 자리가 없으면 옆으로, 옆에도 없으면(화면보다 큰 대상) 두 축 모두 화면 안으로 밀어 대상 위에 겹쳐 선다.
      middleware: [offset(12), flip({ padding: 8, crossAxis: false, fallbackAxisSideDirection: 'start' }), shift({ padding: 8, crossAxis: true })],
    });
    if (this.targetEl !== target) return;
    card.style.left = `${position.x}px`;
    card.style.top = `${position.y}px`;
  };

  private place(el: HTMLElement, x: number, y: number, width: number, height: number): void {
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.width = `${width}px`;
    el.style.height = `${height}px`;
  }

  /**
   * 초점을 «카드 + 대상» 둘레에 가둔다. 대상이 모달 대화상자 안이면 그 대화상자의 가둠은 쌓기 순서(`trapStack`)로 일시
   * 정지되고, 둘러보기가 끝나면 돌아온다 — 단계가 대화상자를 연 뒤(그 가둠이 더 위에 선 뒤)에는 다시 맨 위로 올린다.
   */
  private trapFocus(card: HTMLElement, target: Element | null): void {
    const containers = target && !card.contains(target) ? [card, target as HTMLElement] : [card];
    if (!this.trap) {
      this.trap = createFocusTrap(containers, {
        escapeDeactivates: false,
        clickOutsideDeactivates: false,
        allowOutsideClick: true,
        returnFocusOnDeactivate: false,
        fallbackFocus: card,
        initialFocus: () => card,
        trapStack: OverlayManager.trapStack,
        tabbableOptions: TABBABLE_OPTIONS,
      });
    } else {
      this.trap.updateContainerElements(containers);
    }
    const stack = OverlayManager.trapStack;
    if (this.trap.active && stack[stack.length - 1] !== this.trap) this.trap.deactivate({ returnFocus: false });
    if (!this.trap.active) this.trap.activate();
    else this.trap.unpause();
    // 대상이 없어 안내만 보이는 동안은 가두지 않는다 — 사용자가 화면을 조작해 대상을 되살려야 한다.
    if (this.missingActive) this.trap.pause();
  }

  // ───────────────────────── 입력 ─────────────────────────

  private onDocumentClick = (e: MouseEvent): void => {
    if (!this.running || this.advanceKind !== 'click' || !this.targetEl || this.advancing) return;
    if (!e.composedPath().includes(this.targetEl)) return;
    this.advancing = true;
    const token = this.token;
    // 대상의 자기 핸들러(대화상자를 연다 · 값을 저장한다)가 돈 뒤에 넘어간다.
    window.setTimeout(() => { if (token === this.token) this.next(); }, 0);
  };

  /** 대상 안의 조작이 선택 목록 · 팝오버를 열고 닫는다 — 그 자리가 정착할 때까지 몇 번 구멍을 다시 판다. */
  private onInteract = (): void => {
    if (!this.running || !this.shown || !this.targetEl) return;
    const target = this.targetEl;
    const refresh = () => { this.floating = findOwnedFloating(target); void this.reposition(); };
    refresh();
    for (const t of this.burst) window.clearTimeout(t);
    const token = this.token;
    this.burst = [60, 160, 360].map((ms) => window.setTimeout(() => { if (token === this.token) refresh(); }, ms));
  };

  private onPrevious = (): void => this.previous();
  private onNext = (): void => this.next();
  private onEnd = (): void => this.end('dismissed');

  // ───────────────────────── 렌더 ─────────────────────────

  render() {
    if (!this.running) return nothing;
    const step = this.step;
    if (!step) return nothing;
    const total = this.steps.length;
    const last = this.shownIndex === total - 1;
    const manual = this.advanceKind === 'next';
    const missing = this.missingActive;
    const canNext = (manual || this.holding) && !missing;
    const cue = this.cue;
    const title = step.title?.trim();
    return html`<div class="layer" part="layer" .style=${`z-index: ${OverlayManager.tourZIndex}`} ?hidden=${!this.shown} ?data-missing=${missing} ?data-act=${cue !== undefined}>
      <div class="scrim" part="scrim"></div>
      <div class="highlight" part="highlight" hidden></div>
      <div class="card" part="card" role="dialog" tabindex="-1"
        aria-label=${title ? nothing : (this.label ?? Locale.getValue('tour'))}
        aria-labelledby=${title ? 'title' : nothing}>
        <slot name="header"></slot>
        <div class="progress" part="progress" aria-hidden="true">${this.shownIndex + 1} / ${total}</div>
        ${title ? html`<div class="title" part="title" id="title">${title}</div>` : nothing}
        <div class="body" part="body">${missing ? step.missing : step.content}</div>
        ${step.needs === undefined ? nothing : html`<div class="needs" part="needs" role="status">${this.blocked && !missing ? step.needs : nothing}</div>`}
        <div class="footer" part="footer">
          ${last && canNext ? nothing : html`<u-button class="end" part="end" size="sm" appearance="plain" ${delegate('click', this.onEnd)}>${Locale.getValue('tourEnd')}</u-button>`}
          ${this.shownIndex > 0 ? html`<u-button class="previous" part="previous" size="sm" appearance="outlined" ${delegate('click', this.onPrevious)}>${Locale.getValue('tourPrevious')}</u-button>` : nothing}
          ${canNext ? html`<u-button class="next" part="next" size="sm" ?disabled=${this.blocked} ${delegate('click', this.onNext)}>${Locale.getValue(last ? 'tourFinish' : 'tourNext')}</u-button>` : nothing}
          ${cue === undefined ? nothing : html`<span class="cue" part="cue">${cue}</span>`}
        </div>
      </div>
      <div class="live" aria-live="polite" aria-atomic="true">${this.announcement}</div>
    </div>`;
  }
}

/** `<u-tour>` 의 사용자 지정 이벤트. */
export interface UTourEventMap {
  /** 단계가 보였다. */
  'step': CustomEvent<UTourStepDetail>;
  /** 대상이 끝내 보이지 않거나 `skip` 조건이 참이라 단계를 건너뛰었다. */
  'step-skip': CustomEvent<UTourStepDetail>;
  /** 대상이 끝내 보이지 않아 `missing` 안내를 보였다. */
  'step-missing': CustomEvent<UTourStepDetail>;
  /** 둘러보기가 끝났다. */
  'finish': CustomEvent<UTourFinishDetail>;
}

// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
export interface UTour {
  addEventListener<K extends keyof UTourEventMap>(type: K, listener: (this: UTour, ev: UTourEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
  removeEventListener<K extends keyof UTourEventMap>(type: K, listener: (this: UTour, ev: UTourEventMap[K]) => unknown, options?: boolean | EventListenerOptions): void;
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void;
}

declare global {
  interface HTMLElementTagNameMap {
    'u-tour': UTour;
  }
}
