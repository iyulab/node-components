import type { AlertAppearance, AlertStatus } from "../components/alert/UAlert.js";
import type { AlertHideDetail } from "../components/alert/UAlert.js";
import { UAlert } from "../components/alert/UAlert.js";
import { UButton } from "../components/button/UButton.js";
import { OverlayManager } from "./OverlayManager.js";

/** 토스트 알림의 화면 위치 타입 */
export type ToastPosition =
  | "top-left" | "top-center" | "top-right"
  | "middle-left" | "middle-center" | "middle-right"
  | "bottom-left" | "bottom-center" | "bottom-right";

/** 토스트 안의 작업 단추 하나 — «실행 취소» · «열기». */
export interface ToastAction {
  /** 단추 글자 */
  label: string;
  /** 눌렀을 때. 토스트는 그 앞에 닫힌다. */
  onClick?: () => void;
}

/** 토스트가 끝난 까닭 — `action` 작업 단추 · `timeout` 시간이 다 됨 · `closed` 닫기 단추나 `close()`. */
export type ToastResult = 'action' | 'timeout' | 'closed';

/** 띄운 토스트. */
export interface ToastHandle {
  /** 토스트가 닫힐 때 그 까닭으로 풀린다. */
  readonly closed: Promise<ToastResult>;
  /** 지금 닫는다. */
  close(): void;
}

/** 작업이 있는 토스트의 기본 표시 시간(ms) — 읽고 단추까지 가야 해서 보통 토스트(4초)보다 길다. */
const ACTION_DURATION = 8000;

/** 토스트 알림 옵션 */
export interface ToastOptions {
  /** 토스트를 표시할 대상 엘리먼트 (기본: document.body) */
  target?: HTMLElement;
  /** 형태 스타일 */
  appearance?: AlertAppearance;
  /** 알림 제목 */
  title?: string;
  /** 표시 화면 위치 */
  position?: ToastPosition;
  /**
   * 알림 표시 시간 (밀리초 단위, 0 이하면 자동으로 닫히지 않는다). 기본 4000, `actions` 가 있으면 8000 이상.
   * 마우스를 올렸거나 초점이 안에 있는 동안은 세지 않는다.
   */
  duration?: number;
  /** 닫기 버튼 표시 여부 */
  closable?: boolean;
  /** 작업 단추 — «저장했습니다 · 실행 취소». 하나를 누르면 토스트가 닫힌다. */
  actions?: ToastAction[];
}

/**
 * 토스트 알림 유틸리티 클래스입니다.
 */
export class Toast {
  /**
   * 위치별 컨테이너를 **타깃 엘리먼트 자신에 키잉**한다.
   *
   * 종전에는 `"<position>@<id>"` 문자열이 키였고, 그 파생이 세 가지를 동시에 깨뜨렸다:
   * ⑴같은 `id`를 가진 «다른» 엘리먼트가 같은 키로 충돌한다(SPA 라우트 교체가 화면
   * 엘리먼트를 같은 `id`로 다시 만드는 것은 평범한 패턴이다) ⑵`id`가 없으면 폴백이
   * `el-${Date.now()}` 라 호출마다 키가 달라져 캐시가 성립하지 않고 컨테이너가 쌓인다
   * ⑶그 불안정한 키를 `hide` 정리 경로가 **다시 계산**하므로 `containers.delete()` 가
   * 빗나가 항목이 영구히 남는다.
   *
   * `WeakMap` 은 셋을 전부 구조적으로 없앤다 — 엘리먼트 동일성이 곧 키라 충돌이 불가능하고,
   * `id` 유무에 의존하지 않으며, 타깃이 버려지면 그 항목도 함께 수거된다.
   */
  private static containers = new WeakMap<HTMLElement, Map<ToastPosition, HTMLDivElement>>();

  /**
   * 모든 Toast 호출에 적용될 전역 기본 옵션입니다. 개별 호출의 `options`가 우선합니다.
   *
   * @example
   * ```ts
   * Toast.DefaultOptions = { position: 'bottom-center', duration: 3000 };
   * ```
   */
  public static DefaultOptions: Partial<ToastOptions> = {};

  /** 개별 인스턴스 생성을 방지합니다. */
  private constructor() {}

  /** 기본 메시지 알림 */
  public static async message(content: string, options?: ToastOptions): Promise<ToastHandle> {
    return this.show(undefined, content, options);
  }

  /** 일반 알림 */
  public static async notice(content: string, options?: ToastOptions): Promise<ToastHandle> {
    return this.show('notice', content, options);
  }

  /** 정보 알림 */
  public static async info(content: string, options?: ToastOptions): Promise<ToastHandle> {
    return this.show('info', content, options);
  }

  /** 성공 알림 */
  public static async success(content: string, options?: ToastOptions): Promise<ToastHandle> {
    return this.show('success', content, options);
  }

  /** 경고 알림 */
  public static async warning(content: string, options?: ToastOptions): Promise<ToastHandle> {
    return this.show('warning', content, options);
  }

  /** 에러 알림 */
  public static async error(content: string, options?: ToastOptions): Promise<ToastHandle> {
    return this.show('error', content, options);
  }

  /**
   * 토스트 알림을 생성합니다. 화면에 보이면 풀리고, 닫히는 것은 돌려준 핸들의 `closed` 로 기다립니다.
   *
   * @example
   * ```ts
   * const toast = await Toast.success('Saved', { actions: [{ label: 'Undo', onClick: () => restore() }] });
   * if (await toast.closed !== 'action') commit();
   * ```
   */
  public static async show(status?: AlertStatus, content?: string, options?: ToastOptions): Promise<ToastHandle> {
    // 매 호출 시점의 DefaultOptions를 반영해야 하므로(런타임에 재설정 가능) 여기서 병합한다.
    const merged: ToastOptions = { ...this.DefaultOptions, ...options };

    const el = new UAlert();
    el.floating = true;
    el.status = status;
    // 글자다 — 토스트는 서버 오류 문장과 사용자 데이터를 싣는 자리라, HTML 로 해석하면 그 속 마크업이 요소가 된다(`#820` 부류).
    el.textContent = content || '';
    el.appearance = merged.appearance || 'soft';
    el.title = merged.title || '';
    el.closable = merged.closable ?? true;
    // duration 0 이하는 "자동으로 안 닫힘"을 의미(UAlert 자체 계약) — 필터링하지 않고 그대로 전달.
    const actions = merged.actions ?? [];
    el.duration = merged.duration ?? 4000;
    // 전역 기본 시간은 보통 토스트를 위한 값이다 — 그 호출이 시간을 직접 정하지 않았으면 작업 단추에 닿을 시간을 지킨다.
    if (actions.length && options?.duration === undefined && el.duration > 0) el.duration = Math.max(el.duration, ACTION_DURATION);

    let picked = false;
    if (actions.length) el.appendChild(this.createActions(actions, (action) => {
      if (picked || !el.open) return;
      picked = true;
      if (el.hide()) action.onClick?.();
      else picked = false;
    }));

    // 토스트 알림을 컨테이너에 추가합니다.
    const position = merged.position || "top-right";
    const target = merged.target || document.body;
    const container = this.getOrCreateContainer(position, target);
    container.appendChild(el);

    // 🔴 연결되지 않은 엘리먼트의 `updateComplete` 는 **영원히 해소되지 않는다** — Lit 은 첫
    // 업데이트를 `connectedCallback` 에서 돌리기 때문이다. 그대로 await 하면 이 Promise 를
    // 기다린 소비앱 코드가 예외도 로그도 없이 «멈춘다». 위 컨테이너 캐시 수정이 그 경로
    // 대부분을 없앴지만, 호출자가 **분리된 `target`** 을 직접 넘기는 경우는 남는다 ⇒ 조용한
    // 무한 대기 대신 소리 나는 no-op 으로 바꾼다.
    if (!el.isConnected) {
      container.removeChild(el);
      console.warn(
        '[@iyulab/components] Toast was not shown: the target element is not in the document.\n' +
        '  A toast can only render inside a connected element — pass a target that is attached,\n' +
        '  or omit `target` to use document.body.'
      );
      return { closed: Promise.resolve('closed'), close: () => {} };
    }

    // 초점이 토스트 안에 있을 때 닫히면 초점이 문서 맨 앞으로 떨어진다 — 들어오기 전 자리로 돌려준다.
    let cameFrom: HTMLElement | null = null;
    el.addEventListener('focusin', (e) => {
      const from = e.relatedTarget;
      if (from instanceof HTMLElement && !el.contains(from)) cameFrom = from;
    });
    // Safari 는 누른 단추에 초점을 주지 않고 원래 초점만 푼다 — `focusin` 이 오지 않으니 누르는 순간의 자리를 적어 둔다.
    el.addEventListener('pointerdown', () => {
      const at = document.activeElement;
      if (at instanceof HTMLElement && at !== document.body && !el.contains(at)) cameFrom = at;
    });

    await el.updateComplete;
    el.show();

    let settle!: (result: ToastResult) => void;
    const closed = new Promise<ToastResult>((resolve) => { settle = resolve; });

    // UAlert 내장 duration으로 자동 hide 후, DOM에서 제거합니다.
    // content가 임의의 HTML이라 내부에 자체 hide를 쏘는 엘리먼트가 섞여있을 수 있어 target을 확인한다.
    el.addEventListener('hide', async (e) => {
      if (e.target !== el) return;
      const { reason } = (e as CustomEvent<AlertHideDetail>).detail;
      settle(picked ? 'action' : reason);
      // 시간이 다 되어 닫힐 때 문서 맨 앞에 있는 초점은 사용자가 푼 것이다 — 그때는 옮기지 않는다.
      const lost = el.matches(':focus-within') || (reason === 'closed' && document.activeElement === document.body);
      if (lost && cameFrom?.isConnected) cameFrom.focus();
      await new Promise((resolve) => setTimeout(resolve, 200));
      el.remove();

      // 엘리먼트가 없는 컨테이너는 제거합니다.
      // 키가 «엘리먼트 자신»이라 정리 경로가 키를 다시 계산하지 않는다 — 종전 문자열 키는
      // 여기서 재계산되며 빗나갈 수 있었다(위 `containers` 주석 ⑶).
      if (!container.hasChildNodes()) {
        container.remove();
        this.containers.get(target)?.delete(position);
      }
    });

    return { closed, close: () => { el.hide(); } };
  }

  /** 작업 단추 줄 — 알림의 `footer` 슬롯에 선다. 글자는 글자로 넣는다(본문과 같은 이유). */
  private static createActions(actions: readonly ToastAction[], pick: (action: ToastAction) => void): HTMLDivElement {
    const row = document.createElement('div');
    row.slot = 'footer';
    row.style.cssText = 'display: flex; flex-wrap: wrap; gap: var(--u-space-sm, 8px); margin-top: var(--u-space-sm, 8px);';
    for (const action of actions) {
      const button = new UButton();
      button.appearance = 'outlined';
      button.color = 'neutral';
      button.size = 'sm';
      button.textContent = action.label;
      button.addEventListener('click', () => pick(action));
      row.appendChild(button);
    }
    return row;
  }

  /**
   * 위치에 맞는 컨테이너 엘리먼트를 가져오거나, 생성합니다.
   *
   * ⚠**캐시 적중은 그 컨테이너가 «여전히 쓸 수 있는가»를 확인한 뒤에만 유효하다.** 호스트가
   * 갈아끼워지면(`body.innerHTML = ''`, 셸 재구축) 캐시된 컨테이너는 문서에서 떨어진 채
   * 남는데, 거기에 append 된 엘리먼트는 **연결되지 않아 `updateComplete` 가 영원히 해소되지
   * 않는다**. 낡은 항목은 버리고 새로 만든다.
   */
  private static getOrCreateContainer(position: ToastPosition, target: HTMLElement) {
    let byPosition = this.containers.get(target);
    if (!byPosition) {
      byPosition = new Map<ToastPosition, HTMLDivElement>();
      this.containers.set(target, byPosition);
    }

    const cached = byPosition.get(position);
    if (cached && cached.isConnected && cached.parentNode === target) return cached;
    if (cached) byPosition.delete(position);

    const container = document.createElement("div");
    // 🔴 상수를 박지 않는다 — 겹침의 소유자는 `OverlayManager` 다. 종전에는 여기가 `9999` 로
    // 박혀 있었고 그 매니저가 오버레이에 9999 «초과» 를 주고 있어, ***모달 안에서 띄운 오류
    // 토스트가 구조적으로 항상 가려졌다.*** 알림은 오버레이의 형제가 아니라 그 위 채널이다.
    container.style.zIndex = String(OverlayManager.notificationZIndex);
    container.style.display = "flex";
    container.style.gap = "10px";
    // 상자는 놓는 자리일 뿐이다 — 토스트 사이 · 좁은 토스트 옆 · 닫히는 중인 자리의 누름은 아래 화면의 것이다.
    // 열린 토스트는 자기 스타일이 `pointer-events: auto` 를 갖는다.
    container.style.pointerEvents = "none";

    const isTargeted = target !== document.body;

    // ⚠**배치보다 «먼저»** 해야 한다 — UA 의 `[popover]` 기본값을 걷는 데 `inset: auto` 가
    // 들어가는데, 아래 배치가 설정하는 `top`/`right`/… 를 나중에 쓰면 지워 버린다.
    const popoverReady = isTargeted ? false : this.preparePopover(container);

    if (isTargeted) {
      // 아래 `preparePopover` 참조 — 타깃 기준 컨테이너는 top layer 로 올리지 않는다.
      // target 기준 포지셔닝
      container.style.position = "absolute";

      // target에 position이 static이면 relative로 변경
      const targetPosition = getComputedStyle(target).position;
      if (targetPosition === 'static') {
        target.style.position = 'relative';
      }
    } else {
      // document.body 기준 고정 포지셔닝
      container.style.position = "fixed";
    }

    // 기본값 초기화
    const transformParts: string[] = [];

    // 세로 축: top / middle / bottom
    if (position.startsWith("top")) {
      // 컨테이너는 캐시되므로 높이를 읽어 박지 않는다 — 머리 줄 · 막대가 생기고 사라지면 떠 있는 토스트도 따라간다.
      container.style.top = isTargeted ? "8px" : "calc(20px + var(--u-viewport-inset-top, env(safe-area-inset-top, 0px)))";
      container.style.flexDirection = "column";
    } else if (position.startsWith("bottom")) {
      container.style.bottom = isTargeted ? "8px" : "calc(20px + var(--u-viewport-inset-bottom, env(safe-area-inset-bottom, 0px)))";
      container.style.flexDirection = "column-reverse";
    } else {
      // middle
      container.style.top = "50%";
      container.style.flexDirection = "column";
      transformParts.push("translateY(-50%)");
    }

    // 가로 축: left / center / right
    if (position.endsWith("left")) {
      container.style.left = isTargeted ? "8px" : "20px";
      container.style.alignItems = "flex-start";
    } else if (position.endsWith("right")) {
      container.style.right = isTargeted ? "8px" : "20px";
      container.style.alignItems = "flex-end";
    } else {
      // *-center
      container.style.left = "50%";
      container.style.alignItems = "center";
      transformParts.unshift("translateX(-50%)");
    }

    // transform이 필요한 경우 설정
    container.style.transform = transformParts.length ? transformParts.join(" ") : "";

    target.appendChild(container);
    if (popoverReady) this.showTopLayer(container);
    byPosition.set(position, container);
    return container;
  }

  /**
   * 알림 컨테이너를 **네이티브 top layer** 로 올린다(`popover="manual"`).
   *
   * ## 왜 — z-index 로는 원리적으로 닿지 않는 자리가 있다
   *
   * `OverlayManager` 의 «이름 있는 띠» 계약은 **우리 오버레이보다 위**를 보장한다(실측:
   * 컨테이너 `z-index: 11000`). 그러나 ***top layer 는 z-index 축 밖에 있다*** — 소비앱이
   * 네이티브 `<dialog>.showModal()` 을 열면 그 다이얼로그는 **어떤 z-index 보다도 위**에
   * 서고, 우리 토스트는 가려진다. 실측(크로미움 `elementFromPoint`):
   *
   * ```
   * containerZIndex 11000 · notificationZIndex 11000 · hitTag "DIALOG" · toastReachable false
   * ```
   *
   * 알림 채널의 제1원칙이 ***«지각되지 않는 경보는 경보가 아니다»*** 이므로, 그 채널은 겹침을
   * **다투지 않고** 전용 층을 가져야 한다. `popover="manual"` 은 dismiss 계약도 포커스 트랩도
   * 걸지 않고 **top layer 승격만** 하므로 이 표면에 정확히 맞는다.
   *
   * ## ⚠ 범위 — `document.body` 컨테이너만이다
   *
   * `target` 이 주어진 컨테이너는 `position: absolute` 로 **그 엘리먼트 기준**으로 놓인다.
   * top layer 원소는 조상의 배치 문맥에서 떨어져 나오므로 그 좌표계가 통째로 깨진다 ⇒
   * 타깃 기준 컨테이너는 **종전 z-index 경로를 그대로 쓴다.** 이것이 시범 범위이고,
   * 오버레이 전면 전환(`u-dialog`·`u-drawer` 등)은 별개 결정이다.
   *
   * ## ⚠ z-index 를 지우지 않는다
   *
   * `showPopover` 가 없는 브라우저(또는 호출이 거부되는 상태)에서는 **아무 일도 일어나지
   * 않고 종전 동작이 그대로 남아야** 한다 — 그래서 승격은 순수 «추가»이고, 실패는 조용히
   * 삼킨다(알림을 띄우려다 예외를 던지는 것은 이 표면에서 최악의 실패다).
   */
  private static preparePopover(container: HTMLDivElement): boolean {
    if (typeof container.showPopover !== 'function') return false;
    container.setAttribute('popover', 'manual');
    // UA 의 `[popover]` 기본 스타일을 걷어낸다 — 그대로 두면 `inset: 0` 이 컨테이너를 화면
    // 전체로 늘리고 테두리·패딩·불투명 배경이 붙는다. ⚠**호출자가 배치보다 먼저 부른다**
    // (`inset: auto` 가 뒤에 오면 `top`/`right` 를 지운다).
    container.style.inset = 'auto';
    container.style.margin = '0';
    container.style.border = 'none';
    container.style.padding = '0';
    container.style.background = 'transparent';
    container.style.color = 'inherit';
    container.style.overflow = 'visible';
    container.style.width = 'auto';
    container.style.height = 'auto';
    container.style.maxWidth = 'none';
    container.style.maxHeight = 'none';
    return true;
  }

  /** 연결된 뒤에만 부를 수 있다 — 실패하면 종전 동작(z-index 띠)으로 조용히 돌아간다. */
  private static showTopLayer(container: HTMLDivElement) {
    try {
      container.showPopover();
    } catch {
      // 알림을 띄우려다 예외를 던지는 것은 이 표면에서 최악의 실패다. 속성을 걷고 넘어간다
      // — 인라인 스타일 리셋은 남지만 전부 «기본값으로 되돌리는» 값이라 무해하다.
      container.removeAttribute('popover');
    }
  }
}
