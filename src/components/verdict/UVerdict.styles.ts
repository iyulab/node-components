import { css } from 'lit';

export const styles = css`
  :host {
    --verdict-color: var(--u-txt-color, #212121);
    --verdict-surface: var(--u-panel-bg-color, #FFFFFF);
    --verdict-edge: var(--u-border-color, #E0E0E0);
  }
  :host([tone="info"]) {
    --verdict-color: var(--u-info-color-strong, #1565C0);
    --verdict-surface: var(--u-info-bg-color, #E3F2FD);
    --verdict-edge: color-mix(in srgb, var(--u-info-color, #1976D2) 40%, var(--u-border-color, #E0E0E0));
  }
  :host([tone="success"]) {
    --verdict-color: var(--u-success-color-strong, #1B5E20);
    --verdict-surface: var(--u-success-bg-color, #E8F5E9);
    --verdict-edge: color-mix(in srgb, var(--u-success-color, #2E7D32) 40%, var(--u-border-color, #E0E0E0));
  }
  :host([tone="warning"]) {
    --verdict-color: var(--u-warning-color-strong, #8A4A00);
    --verdict-surface: var(--u-warning-bg-color, #FFF59D);
    --verdict-edge: color-mix(in srgb, var(--u-warning-color, #FDD835) 60%, var(--u-border-color, #E0E0E0));
  }
  :host([tone="danger"]) {
    --verdict-color: var(--u-danger-color-strong, #C62828);
    --verdict-surface: var(--u-danger-bg-color, #FFEBEE);
    --verdict-edge: color-mix(in srgb, var(--u-danger-color, #D32F2F) 40%, var(--u-border-color, #E0E0E0));
  }
  :host([tone="pending"]) {
    --verdict-color: var(--u-txt-color-weak, #616161);
    --verdict-edge: var(--u-border-color-strong, #BDBDBD);
  }

  /* 크기는 화면이 아니라 면의 폭을 따른다 — 같은 판정이 넓은 작업대에도 목록 옆 좁은 자리에도 선다. */
  :host {
    display: grid;
    container-type: inline-size;
    color: var(--u-txt-color, #212121);
    font-family: var(--u-font-base);
  }

  .face {
    --_mark: 56px;
    --_heading: 30px;
    --_code: 24px;
    --_stripe: 8px;
    --_inset: var(--u-space-lg, 16px);
    position: relative;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-rows: auto auto 1fr auto;
    align-content: start;
    column-gap: var(--_inset);
    box-sizing: border-box;
    min-width: 0;
    padding: var(--_inset);
    padding-inline-start: calc(var(--_inset) + var(--_stripe));
    border: 1px solid var(--verdict-edge);
    border-radius: var(--u-radius-xl, 8px);
    background-color: var(--verdict-surface);
  }
  @container (min-width: 520px) {
    .face { --_mark: 96px; --_heading: 44px; --_code: 34px; --_stripe: 12px; --_inset: 24px; }
  }
  @container (min-width: 800px) {
    .face { --_mark: 144px; --_heading: 64px; --_code: 46px; --_inset: 28px; }
  }
  :host([tone="pending"]) .face {
    border-style: dashed;
  }

  .stripe {
    position: absolute;
    inset-block: -1px;
    inset-inline-start: -1px;
    width: var(--_stripe);
    border-start-start-radius: var(--u-radius-xl, 8px);
    border-end-start-radius: var(--u-radius-xl, 8px);
    background-color: var(--verdict-color);
  }
  :host([tone="neutral"]) .stripe {
    display: none;
  }

  .mark {
    grid-column: 1;
    display: grid;
    place-items: center;
    width: var(--verdict-mark-size, var(--_mark));
    height: var(--verdict-mark-size, var(--_mark));
    color: var(--verdict-color);
    font-size: var(--verdict-mark-size, var(--_mark));
    line-height: 1;
  }
  /* 앱이 준 그림은 채운 원 위에 놓는다 — 아직 판정이 없는 톤에서는 빈 원이다. */
  .mark.own {
    border-radius: var(--u-radius-circle, 50%);
    background-color: var(--verdict-color);
    color: var(--verdict-surface);
  }
  :host(:is([tone="neutral"], [tone="pending"])) .mark.own {
    box-sizing: border-box;
    border: 3px solid var(--u-border-color-strong, #BDBDBD);
    background-color: transparent;
    color: var(--u-txt-color-weak, #616161);
  }
  .mark ::slotted(*) {
    font-size: 0.54em;
  }

  .said {
    grid-column: 2;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .no-mark .said {
    grid-column: 1 / -1;
  }
  .eyebrow {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--u-space-sm, 8px);
    color: var(--u-txt-color-weak, #616161);
    font-size: var(--u-text-body-size, 14px);
    font-weight: 600;
  }
  .heading {
    color: var(--verdict-color);
    font-size: var(--verdict-heading-size, var(--_heading));
    font-weight: 800;
    line-height: 1.15;
    letter-spacing: -0.02em;
    /* 큰 한마디가 한글 낱말 가운데에서 꺾이지 않게 — 한 줄에 못 드는 긴 낱말만 자른다. */
    word-break: keep-all;
  }
  .code {
    margin-block-start: var(--u-space-2xs, 4px);
    font-size: var(--verdict-code-size, var(--_code));
    font-weight: 700;
    line-height: 1.15;
    font-variant-numeric: tabular-nums;
  }
  .body {
    margin-block-start: var(--u-space-sm, 8px);
  }
  .detail {
    grid-column: 1 / -1;
    grid-row: 2;
    min-width: 0;
    margin-block-start: var(--_inset);
  }
  .foot {
    grid-column: 1 / -1;
    grid-row: 4;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--u-space-sm, 8px) var(--u-space-lg, 16px);
    margin-block-start: var(--_inset);
    padding-block-start: var(--u-space-lg, 16px);
    border-block-start: 1px solid var(--verdict-edge);
  }
  .note {
    flex: 1 1 12em;
    min-width: 0;
    color: var(--u-txt-color-weak, #616161);
    font-size: var(--u-text-caption-size, 12px);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--u-space-sm, 8px);
    margin-inline-start: auto;
  }
  [hidden] {
    display: none;
  }

  /* 강제 색에서는 면과 띠의 배경이 지워진다 — 띠와 원은 톤을 나르므로 시스템 색으로 칠한다. */
  @media (forced-colors: active) {
    .stripe, .mark.own { background-color: CanvasText; }
    .mark.own { color: Canvas; forced-color-adjust: none; }
    :host(:is([tone="neutral"], [tone="pending"])) .mark.own { background-color: Canvas; color: CanvasText; border-color: CanvasText; }
  }
`;
