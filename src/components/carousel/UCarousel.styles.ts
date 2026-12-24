import { css } from "lit";

export const styles = css`
  :host {
    --slide-gap: 0px;
    --slides-per-view: 1;
  }

  :host {
    position: relative;
    display: block;
    width: 100%;
    overflow: hidden;
  }
  :host([draggable]) .slides-wrapper {
    user-select: none;
    cursor: grab;
  }
  :host([draggable]) .slides-wrapper:active {
    cursor: grabbing;
  }
  :host([draggable]) ::slotted(*) {
    -webkit-user-drag: none;
    user-select: none;
  }

  /* ── Slides ── */
  .slides-wrapper {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    touch-action: pan-y;
  }

  .slides {
    display: flex;
    flex-direction: row;
    width: 100%;
    height: 100%;
    gap: var(--slide-gap, 0px);
    transition: transform var(--u-duration-slow, 320ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }

  ::slotted(*) {
    flex: 0 0 calc(
      (100% - (var(--slides-per-view) - 1) * var(--slide-gap, 0px)) / var(--slides-per-view)
    );
    min-width: 0;
    height: 100%;
  }

  /* ── Navigation ── */
  .nav-button {
    position: absolute;
    z-index: 10;
    top: 50%;
    transform: translateY(-50%);
    padding: var(--u-space-sm, 8px);
    font-size: 20px;
    color: var(--u-neutral-900, #212121);
    background-color: var(--u-neutral-100, #F5F5F5);
    box-shadow: var(--u-shadow-md, 0 2px 8px rgba(0, 0, 0, 0.12), 0 1px 2px rgba(0, 0, 0, 0.05));
  }
  .nav-button:hover {
    background-color: var(--u-neutral-200, #EEEEEE);
    box-shadow: var(--u-shadow-lg, 0 4px 12px rgba(0, 0, 0, 0.16), 0 2px 4px rgba(0, 0, 0, 0.06));
    transform: translateY(-50%) scale(1.1);
  }
  .nav-button:active {
    background-color: var(--u-neutral-300, #E0E0E0);
    transform: translateY(-50%) scale(0.95);
  }

  /* ── Rotation control (autoplay) ── */
  .rotation-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    /* 글자 단계를 따른다(13px 에서 24px — 큰 글자 화면에서 함께 커진다). 호스트 하한(--u-target-size)이 더 크면 그 값. */
    width: max(calc(var(--u-text-label-size, 13px) * 24 / 13), var(--u-target-size, 0px));
    height: max(calc(var(--u-text-label-size, 13px) * 24 / 13), var(--u-target-size, 0px));
    padding: 0;
    border: none;
    border-radius: var(--u-radius-circle, 50%);
    font-size: calc(var(--u-text-label-size, 13px) * 12 / 13);
    color: var(--u-neutral-900, #212121);
    background-color: var(--u-neutral-100, #F5F5F5);
    box-shadow: var(--u-shadow-md, 0 2px 8px rgba(0, 0, 0, 0.12), 0 1px 2px rgba(0, 0, 0, 0.05));
    cursor: pointer;
  }
  .rotation-button:hover {
    background-color: var(--u-neutral-200, #EEEEEE);
  }

  .nav-button.prev { inset-inline-start: 12px; }
  .nav-button.next { inset-inline-end: 12px; }
  /* The chevrons point left and right; in a right-to-left page previous is on the right, so they swap. */
  :host(:dir(rtl)) { --_dir: -1; }
  :host(:dir(rtl)) .nav-button u-icon { transform: scaleX(-1); }

  /* ── Pagination ── */
  .indicator {
    position: absolute;
    z-index: 10;
    bottom: 16px;
    /* physical-ok: centred with translateX(-50%) — symmetric, a logical inset would shift it by half its width in RTL */
    left: 50%;
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    gap: var(--u-space-sm, 8px);
    transform: translateX(-50%);
  }

  /* 호스트 하한(--u-target-size)이 있으면 보이는 점은 그대로 두고 누르는 상자만 그 값으로 —
     투명 테두리가 상자를 채우고 배경은 안쪽(padding-box)에만 칠한다. 미설정이면 테두리 0 이라 종전과 같다. */
  .dot {
    --_dot-w: 10px;
    --_dot-bb: max(0px, calc((var(--u-target-size, 0px) - 10px) / 2));
    --_dot-bi: max(0px, calc((var(--u-target-size, 0px) - var(--_dot-w)) / 2));
    box-sizing: content-box;
    width: var(--_dot-w);
    height: 10px;
    padding: 0;
    border-style: solid;
    border-color: transparent;
    border-width: var(--_dot-bb) var(--_dot-bi);
    background-clip: padding-box;
    border-radius: var(--u-radius-circle, 50%);
    background-color: var(--u-neutral-400, #BDBDBD);
    cursor: pointer;
    transition: all var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }
  .dot:hover {
    background-color: var(--u-neutral-200, #EEEEEE);
  }
  /* ── Labels (pagination-style="labels") — 슬라이드 아래 줄: 이름과 진행 막대 ── */
  :host([pagination-style="labels"]) {
    display: flex;
    flex-direction: column;
  }
  :host([pagination-style="labels"]) .slides-wrapper {
    flex: 1 1 auto;
    min-height: 0;
  }
  :host([pagination-style="labels"]) .indicator {
    position: static;
    transform: none;
    display: flex;
    align-items: end;
    gap: var(--u-space-lg, 16px);
    padding-top: var(--u-space-lg, 16px);
  }
  .tab {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--u-space-sm, 8px);
    padding: var(--u-space-xs, 6px) 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: var(--u-text-label-size, 13px);
    text-align: start;
    color: var(--u-txt-color-weak, #616161);
    cursor: pointer;
  }
  /* 이름 칸 줄은 호스트 폭을 다 쓰고 호스트 아래 끝에 붙는다 — 호스트가 슬라이드를 자르므로 링은 안쪽에 그린다. */
  .tab:focus-visible {
    outline-offset: -2px;
  }
  .tab[active] {
    font-weight: 700;
    color: var(--u-txt-color, #212121);
  }
  .tab-label {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .tab-track {
    display: block;
    height: 6px;
    border-radius: var(--u-radius-pill, 9999px);
    background: var(--u-border-color, #E0E0E0);
    overflow: hidden;
  }
  .tab-fill {
    display: block;
    width: 0;
    height: 100%;
    background: currentColor;
  }
  .tab-fill[full] {
    width: 100%;
  }
  .tab-fill.running {
    animation-name: u-carousel-progress;
    animation-timing-function: linear;
    animation-fill-mode: forwards;
  }
  /* 자리를 넉넉히 잡아 초가 줄어드는 동안 이름 칸의 폭이 흔들리지 않게 한다. */
  .countdown {
    flex: none;
    min-width: 9em;
    padding-block: var(--u-space-xs, 6px);
    font-size: var(--u-text-label-size, 13px);
    font-variant-numeric: tabular-nums;
    text-align: end;
    color: var(--u-txt-color-weak, #616161);
  }
  @keyframes u-carousel-progress {
    from { width: 0; }
    to { width: 100%; }
  }

  .dot[active] {
    --_dot-w: 24px;
    /* 안쪽 모서리가 5px 이 되도록 테두리 두께만큼 바깥 반지름을 키운다(축마다). */
    border-radius: calc(5px + var(--_dot-bi)) / calc(5px + var(--_dot-bb));
    background-color: var(--u-neutral-100, #F5F5F5);
  }
`;
