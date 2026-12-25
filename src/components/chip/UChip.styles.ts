import { css } from "lit";

export const styles = css`
  :host {
    display: inline-flex;
    user-select: none;
    cursor: default;
  }
  :host([selectable]) {
    cursor: pointer;
  }

  :host([disabled]) {
    opacity: var(--_disabled-opacity, 0.5);
    cursor: not-allowed;
  }
  /* 고르는 조각은 누르는 대상이다 — 한 글자 조각도 24px(WCAG 2.2 SC 2.5.8), 호스트 하한(--u-target-size)이 있으면 그만큼. */
  :host([selectable]) u-tag {
    min-block-size: max(24px, var(--u-target-size, 0px));
    min-inline-size: max(24px, var(--u-target-size, 0px));
  }
  :host([selectable]) u-tag::part(base) {
    justify-content: center;
  }

  :host([selectable]:not([disabled]):hover) u-tag {
    filter: brightness(0.95);
  }
  :host([selectable][selected]) u-tag {
    outline: 2px solid currentColor;
    outline-offset: -1px;
    font-weight: 600;
  }

  /* 채운 면 — 글자 굵기와 아이콘을 바꾸지 않아 폭이 그대로다. */
  :host([selectable][selected][indicator="highlight"]) u-tag {
    --tag-bg-color: var(--u-selection-color, #1976D2);
    --tag-border-color: var(--u-selection-color, #1976D2);
    --tag-color: var(--u-selection-txt-color, #FFFFFF);
    outline: none;
    font-weight: 500;
  }
  @media (forced-colors: active) {
    :host([selectable][selected][indicator="highlight"]) u-tag {
      background-color: Highlight;
      color: HighlightText;
      forced-color-adjust: none;
    }
    :host([disabled]) { opacity: 1; }
    :host([disabled]) u-tag { color: GrayText; }
  }

  .check-icon {
    font-size: 1em;
  }

  .remove-btn {
    font-size: 0.7em;
    /* WCAG 2.2 SC 2.5.8 — 제거 버튼은 포인터 타깃이고 실측 27x23 으로 **1px 미달**이었다.
       checkbox·switch 와 같은 처방(글리프가 아니라 타깃을 넓힌다) —
       아이콘 크기(0.7em)는 그대로다.
       ⚠실측: 버튼 27x23 → 27x24, 그리고 **칩 자신이 31 → 32px 로 1px 늘어난다.**
       («늘지 않는다»가 아니다 — 24px 타깃은 그만한 공간을 요구한다.) */
    min-block-size: 24px;
    min-inline-size: 24px;
  }
`;
