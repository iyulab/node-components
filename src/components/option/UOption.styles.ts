import { css } from "lit";

export const styles = css`
  :host {
    --option-color: var(--u-primary-color, #1976D2);
    --option-color-interactive: inherit;
    --option-border-color-interactive: var(--u-border-color-hover, #BDBDBD);
    --option-background-color-interactive: var(--u-bg-color-hover, #F5F5F5);

    --option-color-active: inherit;
    --option-border-color-active: var(--option-color);
    --option-background-color-active: color-mix(in srgb, var(--option-color) 15%, var(--u-bg-color, #FFFFFF));

    --option-color-active-interactive: inherit;
    --option-border-color-active-interactive: var(--option-color);
    --option-background-color-active-interactive: color-mix(in srgb, var(--option-color) 25%, var(--u-bg-color, #FFFFFF));
  }

  :host {
    display: flex;
    transition: background-color var(--u-duration-fast, 140ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1)), color var(--u-duration-fast, 140ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
    user-select: none;
    cursor: pointer;

    --option-padding-block: 0.25em;
    --option-padding-inline: 0.5em;
  }

  /* 여백은 내부 요소가 진다 — :host 에 두면 소비 앱 CSS 리셋에 지워진다. */
  .base {
    box-sizing: border-box;
    width: 100%;
    display: flex;
    flex-direction: row;
    align-items: center;
    padding: var(--option-padding-block) var(--option-padding-inline);
    /* 호스트 하한(--u-target-size, 미설정 = 0). */
    min-height: var(--u-target-size, 0px);
    border-radius: inherit;
    /* 단추형 라디오의 칸 구분선 — 담는 쪽(u-radio)이 폭 · 색을 넘기고 여기서 그린다(꽂힌 옵션에 ::slotted 로 준 테두리는 문서의 전역
       리셋에 진다). */
    border-style: solid;
    border-width: var(--_option-frame-width, 0);
    /* 가로 묶음은 칸의 끝 쪽(RTL 에서는 왼쪽), 세로 묶음은 아래쪽에 선을 긋는다 — 담는 쪽이 어느 쪽인지만 고른다. */
    border-inline-end-width: var(--_option-divider-inline-end, var(--_option-frame-width, 0));
    border-block-end-width: var(--_option-divider-block-end, var(--_option-frame-width, 0));
    border-color: var(--_option-frame-color, var(--_option-divider-color, transparent));
    /* 카드형 라디오의 틀 — 담는 쪽(u-radio)이 면 · 고리 · 포커스 고리를 넘기고 여기서 그린다. */
    background-color: var(--_option-frame-background, transparent);
    box-shadow: inset 0 0 0 var(--_option-frame-ring, 0) var(--_option-frame-color, transparent);
    outline: var(--_option-frame-outline, none);
    outline-offset: 2px;
  }
  :host(:focus-visible) {
    outline: none;
  }
  /* 꺼진 것은 표식과 라벨이 흐려진다. 설명과 끝의 글은 «왜 못 고르는가» 를 말하는 자리라 흐리지 않는다. */
  :host([disabled]) {
    pointer-events: none;
  }
  :host([disabled]) :is(.radio-marker, .check-marker, .affix-prefix, .content > bdi) {
    opacity: var(--_disabled-opacity, 0.5);
  }
  :host([disabled]) .affix-suffix {
    color: var(--u-txt-color-weak, #616161);
  }

  :host(:not([disabled]):hover),
  :host(:not([disabled]):focus-visible),
  :host([active]:not([disabled])) {
    color: var(--option-color-interactive);
    border-color: var(--option-border-color-interactive);
    background-color: var(--option-background-color-interactive);
  }
  :host([selected]) {
    font-weight: 600;
    color: var(--option-color-active);
    border-color: var(--option-border-color-active);
    background-color: var(--option-background-color-active);
  }
  :host([selected]:hover),
  :host([selected]:focus-visible),
  :host([selected][active]) {
    color: var(--option-color-active-interactive);
    border-color: var(--option-border-color-active-interactive);
    background-color: var(--option-background-color-active-interactive);
  }

  :host([marker="radio"]:not([disabled]):hover),
  :host([marker="radio"]:not([disabled]):focus-visible) {
    color: inherit;
    border-color: transparent;
    background-color: transparent;
  }
  :host([marker="radio"][selected]) {
    font-weight: inherit;
    color: inherit;
    border-color: transparent;
    background-color: transparent;
  }
  :host([marker="radio"][selected]:hover),
  :host([marker="radio"][selected]:focus-visible) {
    color: inherit;
    border-color: transparent;
    background-color: transparent;
  }

  .content {
    flex-grow: var(--_option-content-grow, 0);
    line-height: 1.5;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  /* 정의되지 않으면 상속(상속 속성의 계산 시점 무효값) — 담는 쪽이 라벨만 굵게 할 때 넘긴다. */
  .content > bdi {
    font-weight: var(--_option-title-weight);
  }
  .description {
    color: var(--u-txt-color-weak, #616161);
    font-size: 0.875em;
    font-weight: 400;
  }

  /* 라디오 마커 (원형) */
  .radio-marker {
    flex-shrink: 0;
    margin-inline-end: 0.5em;
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.25em;
    height: 1.25em;
    border: 2px solid var(--u-neutral-400, #BDBDBD);
    border-radius: var(--u-radius-circle, 50%);
    background-color: var(--u-bg-color, #FFFFFF);
    transition: border-color var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1)), background-color var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }
  :host([marker="radio"]:not([disabled]):hover) .radio-marker,
  :host([marker="radio"]:not([disabled]):focus-visible) .radio-marker {
    border-color: var(--option-border-color-interactive);
  }
  :host([marker="radio"][selected]) .radio-marker {
    border-color: var(--option-border-color-active);
    background-color: var(--option-background-color-active);
  }
  :host([marker="radio"][selected]:hover) .radio-marker,
  :host([marker="radio"][selected]:focus-visible) .radio-marker {
    border-color: var(--option-border-color-active-interactive);
    background-color: var(--option-background-color-active-interactive);
  }

  /* 라디오 마커 내부 원 */
  .radio-marker::after {
    content: '';
    display: block;
    width: 0.45em;
    height: 0.45em;
    border-radius: var(--u-radius-circle, 50%);
    background-color: var(--option-color-active);
    transform: scale(0);
    transition: transform var(--u-duration-fast, 140ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }
  :host([marker="radio"][selected]) .radio-marker::after {
    transform: scale(1);
  }
  /* 강제 색 모드(Windows 고대비)는 배경색을 바탕색으로 덮는다 — 점을 배경으로만 그리면 고른 표식과 안 고른 표식이 같은
     빈 원이 된다(WCAG 1.4.11). 시스템 글자색으로 칠한다. */
  @media (forced-colors: active) {
    .radio-marker::after {
      background-color: CanvasText;
    }
  }

  /* 체크 아이콘 */
  .check-marker {
    flex-shrink: 0;
    margin-inline-end: 0.5em;
    color: var(--option-color-active);
  }

  /* 접두 · 접미 옆 간격은 섀도 안 상자가 갖는다 — ::slotted 의 여백은 문서의 전역 리셋(Tailwind preflight 류)에 진다. */
  .affix {
    display: inline-flex;
    align-items: center;
    flex: none;
  }
  .affix[hidden] {
    display: none;
  }
  .affix-prefix {
    margin-inline-end: 0.25em;
  }
  .affix-suffix {
    margin-inline-start: var(--_option-suffix-gap, 0.25em);
    font-variant-numeric: var(--_option-suffix-numeric, normal);
  }
`;
