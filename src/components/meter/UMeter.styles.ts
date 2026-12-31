import { css } from 'lit';

export const styles = css`
  :host {
    --meter-height: 0.5em;
    --meter-color: var(--u-primary-color-strong, #1565C0);
    --meter-range-color: color-mix(in srgb, var(--meter-color) 35%, var(--u-bg-color, #FFFFFF));
    --meter-track-color: var(--u-neutral-200, #EEEEEE);
    --meter-mark-color: var(--u-txt-color, #212121);
  }

  :host([status="success"]) { --meter-color: var(--u-success-color-strong, #1B5E20); }
  :host([status="warning"]) { --meter-color: var(--u-warning-color-strong, #8A4A00); }
  :host([status="error"]) { --meter-color: var(--u-danger-color-strong, #C62828); }
  :host([status="info"]) { --meter-color: var(--u-info-color-strong, #1565C0); }

  :host {
    display: block;
    width: 100%;
  }

  /* 점과 기준선이 막대 위아래로 나오는 만큼 자리를 둔다 — 호스트를 잘라 쓰지 않아도 이웃 글과 겹치지 않는다. */
  .scale {
    position: relative;
    height: var(--meter-height);
    margin-block: 0.25em;
  }

  .track {
    display: flex;
    position: absolute;
    inset: 0;
    border-radius: var(--u-radius-pill, 9999px);
    background-color: var(--meter-track-color);
    overflow: hidden;
  }
  .fill {
    height: 100%;
    background-color: var(--meter-color);
    transition: width var(--u-duration-slow, 320ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }

  /* 조각 — 맞닿은 둘은 바탕색 선으로 가른다. 하나뿐인 불량도 보이게 최소 폭을 준다. */
  .segment {
    flex: 0 1 auto;
    box-sizing: border-box;
    min-width: 4px;
    height: 100%;
    background-color: var(--meter-color);
    transition: flex-basis var(--u-duration-slow, 320ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }
  .segment + .segment {
    border-inline-start: 1px solid var(--u-bg-color, #FFFFFF);
  }
  .segment[data-status="muted"] { background-color: var(--u-neutral-500, #9E9E9E); }
  .segment[data-status="default"] { background-color: var(--u-primary-color-strong, #1565C0); }
  .segment[data-status="success"] { background-color: var(--u-success-color-strong, #1B5E20); }
  .segment[data-status="warning"] { background-color: var(--u-warning-color-strong, #8A4A00); }
  .segment[data-status="error"] { background-color: var(--u-danger-color-strong, #C62828); }
  .segment[data-status="info"] { background-color: var(--u-info-color-strong, #1565C0); }
  /* 아직 정해지지 않은 몫 — 제 색과 바탕을 번갈아 긋는다. */
  .segment[data-hatched] {
    background-image: repeating-linear-gradient(135deg in srgb, transparent 0 3px, var(--u-bg-color, #FFFFFF) 3px 6px);
  }

  /* 구간의 두 끝이 읽히는 자리다 — 옅은 띠만으로는 어디서 끝나는지 안 보여 끝마다 진한 선을 둔다. */
  .range {
    position: absolute;
    inset-block: 0;
    min-width: 2px;
    background-color: var(--meter-range-color);
    border-inline: 2px solid var(--meter-color);
  }
  .point {
    position: absolute;
    top: 50%;
    width: calc(var(--meter-height) + 0.375em);
    height: calc(var(--meter-height) + 0.375em);
    margin-top: calc((var(--meter-height) + 0.375em) / -2);
    margin-inline-start: calc((var(--meter-height) + 0.375em) / -2);
    border: 2px solid var(--u-bg-color, #FFFFFF);
    border-radius: var(--u-radius-pill, 9999px);
    background-color: var(--meter-color);
  }
  .mark {
    position: absolute;
    inset-block: -0.25em;
    width: 2px;
    margin-inline-start: -1px;
    background-color: var(--meter-mark-color);
  }

  .labels {
    position: relative;
    margin-top: 0.375em;
    color: var(--u-txt-color-weak, #616161);
    font-size: var(--u-text-caption-size, 12px);
    line-height: 1.4;
  }
  .label {
    position: absolute;
    top: 0;
    inset-inline-start: 0;
    width: max-content;
    max-width: 100%;
  }

  @media (prefers-reduced-motion: reduce) {
    .fill, .segment { transition: none; }
  }

  /* 강제 색에서는 배경색이 지워져 막대 · 띠 · 선이 모두 사라진다 — 시스템 색으로 칠한다. */
  @media (forced-colors: active) {
    .track { border: 1px solid CanvasText; }
    .fill, .point { background-color: Highlight; }
    .segment { background-color: Highlight; }
    .segment[data-status="muted"] { background-color: GrayText; }
    .segment[data-status="error"], .segment[data-status="warning"] { background-color: CanvasText; }
    .segment + .segment { border-color: Canvas; }
    .range { background-color: Canvas; border: 2px solid Highlight; }
    .point { border-color: Canvas; }
    .mark { background-color: CanvasText; }
  }
`;
