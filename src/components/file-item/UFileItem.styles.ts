import { css } from "lit";

export const styles = css`
  :host {
    display: block;
    color: var(--u-txt-color, #212121);
    font-family: var(--u-font-base);
    font-size: var(--u-density, 14px);
  }
  :host([hidden]) {
    display: none;
  }

  /* 여백 · 테두리는 섀도 안 상자가 갖는다 — 호스트에 두면 소비 앱의 전역 리셋에 진다. */
  .base {
    display: flex;
    align-items: center;
    gap: var(--u-space-sm, 8px);
    padding-block: var(--u-space-xs, 6px);
    padding-inline: var(--u-space-sm, 8px);
    border: 1px solid var(--u-border-color, #E0E0E0);
    border-radius: var(--u-radius-md, 4px);
    background-color: var(--u-panel-bg-color, #FFFFFF);
  }

  .badge {
    flex: none;
    min-width: 3.5em;
    box-sizing: border-box;
    padding: 0.35em 0.4em;
    border-radius: var(--u-radius-sm, 3px);
    background-color: var(--u-bg-color-hover, #F5F5F5);
    color: var(--u-txt-color-weak, #616161);
    font-size: 0.75em;
    font-weight: 600;
    text-align: center;
  }

  .text {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: var(--u-space-sm, 8px);
  }
  /* 긴 이름은 말줄임이 아니라 줄 바꿈 — 전문을 볼 길이 늘 있어야 한다. */
  .name {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  a.name {
    color: var(--u-link-txt-color, #1565C0);
  }
  .size {
    color: var(--u-txt-color-weak, #616161);
    font-size: 0.85em;
    white-space: nowrap;
  }
  /* 한 줄 높이에 맞는 작은 지우기 — 받는 영역은 24px 이상(글리프 + 단추 여백). */
  .remove {
    flex: none;
    font-size: 1.05em;
    margin-block: -4px;
    --btn-padding-block: 0px;
    --btn-padding-inline: 0px;
  }
  /* 받는 영역의 하한 — 단추 자신의 여백이 아니라 이 값이 24px 를 지킨다(SC 2.5.8). 호스트 하한 토큰은 건드리지 않아 더 큰 값은 그대로 이긴다. */
  .remove::part(button) {
    min-inline-size: 24px;
    min-block-size: 24px;
  }
`;
