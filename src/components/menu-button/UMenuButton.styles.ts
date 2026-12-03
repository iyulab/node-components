import { css } from "lit";

export const styles = css`
  :host {
    display: inline-flex;
    vertical-align: middle;
  }
  :host([hidden]) {
    display: none !important;
  }

  /* 패널의 그림자 — 면과 테두리는 안의 u-menu(outlined)가 갖는다. 넘침을 여기서 자르지 않는다(하위 메뉴가 잘린다). */
  u-menu {
    min-width: var(--menu-button-min-width, 160px);
    box-shadow: var(--u-shadow-lg, 0 4px 12px rgba(0, 0, 0, 0.16), 0 2px 4px rgba(0, 0, 0, 0.06));
  }
`;
