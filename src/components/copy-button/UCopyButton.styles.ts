import { css } from "lit";

export const styles = css`
  :host {
    display: inline-flex;
    /* 글리프는 밀도 단에 비례한다(기본 밀도 14px 에서 18px). */
    font-size: calc(var(--u-density, 14px) * 9 / 7);
  }

  u-icon-button {
    font-size: inherit;
  }
  u-icon-button::part(button) {
    padding: 0.2em;
  }

  /* 결과는 아이콘 · 글과 함께 바탕 위 글자색으로 강조한다. solid 는 면이 색이라 그 위에 역할 글자를 얹으면 읽히지 않는다 —
     아이콘과 글이 말하고 글자색은 면의 짝을 그대로 쓴다. */
  :host([copied]:not([appearance="solid"])) :is(u-icon-button, u-button) {
    color: var(--u-success-color-strong, #1B5E20);
  }
  :host([failed]:not([appearance="solid"])) :is(u-icon-button, u-button) {
    color: var(--u-danger-color-strong, #C62828);
  }

  /* 보이지 않는 상태 영역 — 호스트 밖으로 자리를 차지하지 않게 호스트를 기준으로 둔다. */
  :host {
    position: relative;
  }
  .status {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }
`;
