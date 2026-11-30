import { css } from "lit";

export const styles = css`
  :host {
    display: inline-flex;
    color: var(--u-icon-color, #616161);
    /* 글리프는 밀도 단에 비례한다(기본 밀도 14px 에서 20px) — 같은 줄의 u-button 글자와 함께 커지고 준다. */
    font-size: calc(var(--u-density, 14px) * 10 / 7);
    /* 가로 여백 — 높이(줄 1.5em + 세로 여백 2 ×)에서 글리프 폭(호스트 글자 크기 = 10em/7)을 뺀 나머지의 절반. 호스트에 둔다:
       밖에서 --btn-padding-inline 을 주면 그것이 이기고(file-item 의 작은 지우기), 안 주면 정사각형이다. */
    --btn-padding-inline: calc((1.5em + 2 * var(--btn-padding-block, 0.5em) - 10em / 7) / 2);
  }

  :host([appearance="solid"]) {
    color: #fff;
  }
  :host([appearance="link"]) {
    color: var(--u-link-txt-color, #1565C0);
  }

  /* ★정사각형 — 호스트의 글자 크기는 글리프 크기다(소비자가 font-size 로 단추를 키우고 줄인다). 단추 자신은 그 7/10, 곧
     글자 단추의 밀도 단에 둔다. 그러면 높이는 글자 단추와 같은 식(줄 높이 1.5em + 세로 여백 2 × + 테두리)이 돌려주고,
     가로 여백(위 호스트)은 그 높이에서 글리프 폭을 뺀 나머지의 절반이라 폭이 높이와 같다. 종전에는 단추가 글리프 크기의
     글자(20px)를 물려받아 줄 높이 · 여백이 같이 부풀고 바깥 0.4em 가 또 겹쳐 78×68 이었다. */
  u-button {
    color: inherit;
    font-size: calc(1em * 7 / 10);
    padding: 0;
  }
  u-icon {
    font-size: calc(1em * 10 / 7);
  }
  :host([disabled][disabled-reason]:not([disabled-reason=""]):not([loading])) {
    cursor: not-allowed;
  }
`;
