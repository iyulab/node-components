import { css } from 'lit';

export const styles = css`
  :host {
    --unit-chart-mark-size: 8px;
    --unit-chart-gap: 2px;
    --unit-chart-radius: 2px;
    --unit-chart-color: color-mix(in srgb, var(--u-txt-color, #212121) 24%, transparent);
    display: block;
  }

  .marks {
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    align-items: center;
    gap: var(--unit-chart-gap);
  }
  /* 바닥에서 쌓는다 — 높이는 호스트가 정하고(이웃 더미와 같은 눈금), 줄은 아래에서 위로 찬다. */
  :host([flow="up"]) .marks {
    flex-wrap: wrap-reverse;
    block-size: 100%;
    overflow: hidden;
  }

  .mark {
    flex: none;
    box-sizing: border-box;
    inline-size: var(--unit-chart-mark-size);
    block-size: var(--unit-chart-mark-size);
    border-radius: var(--unit-chart-radius);
    background-color: var(--mark-color, var(--unit-chart-color));
  }
  .mark[data-tone="info"] { --mark-color: var(--u-info-color, #1976D2); }
  .mark[data-tone="success"] { --mark-color: var(--u-success-color, #2E7D32); }
  .mark[data-tone="warning"] { --mark-color: var(--u-warning-color, #FDD835); }
  .mark[data-tone="danger"] { --mark-color: var(--u-danger-color, #D32F2F); }
  /* 속이 빈 표 — 색 말고 모양으로도 갈리는 묶음(멈춘 것 · 아직 아닌 것). */
  .mark[data-hollow] {
    border: 1.5px solid var(--mark-color, var(--u-txt-color-weak, #616161));
    background-color: transparent;
  }

  .mark[data-hollow="dashed"] { border-style: dashed; }

  /* 고를 수 있는 표 — 고른 것은 색이 아니라 둘레로 말한다(색은 묶음의 뜻이다). */
  .mark[role="option"] { cursor: pointer; }
  .mark[aria-selected="true"] {
    outline: 2px solid var(--u-primary-color, #1976D2);
    outline-offset: 1px;
  }
  .mark:focus-visible {
    outline: 2px solid var(--u-focus-ring-color, #1565C0);
    outline-offset: 2px;
  }

  .more {
    margin-inline-start: 2px;
    font-size: var(--u-text-overline-size, 11px);
    font-weight: 600;
    line-height: 1;
    color: var(--u-txt-color-weak, #616161);
  }

  @media (forced-colors: active) {
    .mark { background-color: CanvasText; forced-color-adjust: none; }
    .mark[data-hollow] { border-color: CanvasText; background-color: Canvas; }
  }
`;
