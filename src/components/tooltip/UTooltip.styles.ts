import { css } from "lit";

export const styles = css`
  :host {
    --tooltip-bridge-area: 0px;
  }

  :host {
    color: var(--u-tooltip-txt-color, #FFFFFF);
    font-family: var(--u-font-display, inherit);
    font-size: var(--u-text-caption-size, 12px);
    line-height: 1.25;
    border-radius: var(--u-radius-md, 4px);
    background-color: var(--u-tooltip-bg-color, rgba(0, 0, 0, 0.75));
    box-shadow: var(--u-shadow-xl, 0 6px 18px rgba(0, 0, 0, 0.24), 0 2px 6px rgba(0, 0, 0, 0.08));
    transform: scale(0.9);
    transition: opacity var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1)), transform var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1)), visibility 0s var(--u-duration-normal, 220ms);

    --tooltip-padding-block: var(--u-space-xs, 6px);
    --tooltip-padding-inline: var(--u-space-sm, 8px);
  }

  /* 여백은 내부 요소가 진다 — :host 에 두면 소비 앱 CSS 리셋에 지워진다. */
  .base {
    box-sizing: border-box;
    width: 100%;
    padding: var(--tooltip-padding-block) var(--tooltip-padding-inline);
    border-radius: inherit;
  }
  :host([open]) {
    transform: scale(1);
  }
  /* 비대화형 도움말은 글이라 클릭을 먹지 않는다 — 초점으로 열린 도움말은 초점이 남은 동안 떠 있어 밑의 컨트롤을
     가렸다. 포인터는 앵커를 떠나는 순간 도움말을 닫으므로 포인터를 받아 얻는 것도 없다. */
  :host(:not([interactive])) {
    pointer-events: none;
  }

  /* 툴팁을 offset만큼 감싸는 보이지 않는 영역 */
  :host([interactive])::before {
    content: '';
    position: absolute;
    inset: calc(var(--tooltip-bridge-area) * -1);
    background: transparent;
    pointer-events: auto;
    z-index: -1;
  }
`;
