import { css } from "lit";

export const styles = css`
  :host {
    display: block;
    /* 위치 지정 — 안의 숨김 문구(절대 위치 · 1px)의 포함 블록이 이 요소가 된다. 없으면 포함 블록이 문서 전체라 호스트의
       overflow 감싸개를 건너뛰고 그 정적 위치에서 문서를 늘렸다(위치 지정되지 않은 스크롤 상자 안에서). */
    position: relative;
    font-size: var(--u-text-label-size, 13px);
    line-height: var(--u-text-label-leading, 1.5);
    color: var(--u-txt-color-weaker, #757575);
  }

  .base {
    display: flex;
    align-items: center;
    gap: var(--u-space-md, 12px);
  }

  .label {
    flex: none;
    width: var(--steps-label-width, 56px);
    font-weight: var(--u-text-label-weight, 600);
    color: var(--u-txt-color-weak, #616161);
  }

  .list {
    flex: 1;
    display: flex;
    align-items: center;
    min-width: 0;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .step {
    display: flex;
    align-items: center;
    gap: var(--u-space-xs, 6px);
    white-space: nowrap;
  }

  .marker {
    flex: none;
    display: inline-grid;
    place-items: center;
    box-sizing: border-box;
    width: var(--steps-marker-size, 18px);
    height: var(--steps-marker-size, 18px);
    border: 1.5px solid var(--u-border-color-strong, #BDBDBD);
    border-radius: var(--u-radius-circle, 50%);
    background: var(--u-bg-color, #FFFFFF);
  }

  .description {
    color: var(--u-txt-color-weaker, #757575);
  }

  /* 완료 — 지나온 색의 채운 체크, 이름은 한 단 물러선다 */
  .step[data-status="complete"] {
    color: var(--u-txt-color-weak, #616161);
  }
  .step[data-status="complete"] .marker {
    border-color: var(--steps-connector-done-color, var(--u-txt-color-weak, #616161));
    background: var(--steps-connector-done-color, var(--u-txt-color-weak, #616161));
    color: var(--u-bg-color, #FFFFFF);
  }

  /* 지금 — 굵은 고리, 이름은 본문 잉크 */
  .step[data-status="current"] {
    color: var(--u-txt-color, #212121);
    font-weight: var(--u-text-subtitle-weight, 600);
  }
  .step[data-status="current"] .marker {
    border: calc(var(--steps-marker-size, 18px) * 0.28) solid var(--u-txt-color, #212121);
  }

  /* 보류 — 경고 면이라 막힌 단계가 이웃보다 먼저 읽힌다 */
  .step[data-status="hold"] {
    color: var(--u-warning-color-strong, #8A4A00);
    font-weight: var(--u-text-subtitle-weight, 600);
  }
  .step[data-status="hold"] .marker {
    border-color: var(--u-warning-color-strong, #8A4A00);
    background: var(--u-warning-bg-color, #FFF59D);
  }

  .connector {
    flex: 1;
    min-width: 16px;
    height: 1.5px;
    margin: 0 var(--u-space-sm, 8px);
    background: var(--steps-connector-color, var(--u-border-color, #E0E0E0));
  }
  .connector.travelled {
    background: var(--steps-connector-done-color, var(--u-txt-color-weak, #616161));
  }

  /* 세로로 접힘(line 이 자기 폭에 들어가지 않을 때) — 단계마다 한 줄, 연결선은 표식 가운데 아래로 */
  .list.folded {
    flex-direction: column;
    align-items: flex-start;
  }
  .list.folded .step {
    white-space: normal;
  }
  .list.folded .connector {
    flex: none;
    min-width: 0;
    width: 1.5px;
    height: var(--u-space-sm, 8px);
    margin-block: 2px;
    margin-inline: calc(var(--steps-marker-size, 18px) / 2 - 0.75px) 0;
  }

  /* 건너뜀 — 지나갔지만 한 일이 없다: 점선 고리, 이름은 물러선다 */
  .step[data-status="skipped"] {
    color: var(--u-txt-color-weaker, #757575);
  }
  .step[data-status="skipped"] .marker {
    border-style: dashed;
  }

  /* ── 막대(appearance="bars") — 단계마다 칸을 고르게, 막대 아래 이름과 보조 문구 ── */
  :host([appearance="bars"]) .base {
    align-items: flex-start;
  }
  :host([appearance="bars"]) .list {
    display: grid;
    align-items: start;
    gap: var(--u-space-sm, 8px);
  }
  :host([appearance="bars"]) .step {
    flex-direction: column;
    align-items: stretch;
    gap: 2px;
    min-width: 0;
    white-space: normal;
  }
  :host([appearance="bars"]) .marker {
    width: auto;
    height: var(--steps-bar-height, 6px);
    margin-bottom: var(--u-space-xs, 6px);
    border: 0;
    border-radius: var(--u-radius-pill, 9999px);
    background: var(--u-border-color, #E0E0E0);
  }
  :host([appearance="bars"]) .step[data-status="complete"] .marker,
  :host([appearance="bars"]) .step[data-status="current"] .marker {
    border: 0;
    background: var(--steps-bar-color, var(--u-primary-color, #1976D2));
  }
  :host([appearance="bars"]) .step[data-status="hold"] .marker {
    border: 0;
    background: var(--u-warning-color, #FDD835);
  }
  :host([appearance="bars"]) .step[data-status="skipped"] .marker {
    border: 0;
    background: var(--u-border-color, #E0E0E0);
  }
  :host([appearance="bars"]) .title {
    font-size: var(--u-text-body-size, 14px);
    color: var(--u-txt-color, #212121);
  }
  :host([appearance="bars"]) .step[data-status="upcoming"] .title,
  :host([appearance="bars"]) .step[data-status="skipped"] .title {
    color: var(--u-txt-color-weak, #616161);
  }
  :host([appearance="bars"]) .step[data-status="current"] .title {
    font-weight: var(--steps-current-title-weight, var(--u-text-subtitle-weight, 600));
  }
  :host([appearance="bars"]) .description {
    font-variant-numeric: tabular-nums;
  }

  /* ── 압축(appearance="compact") — 단계마다 작은 칸, 옆에 지금 단계 이름 하나 ── */
  :host([appearance="compact"]) .base {
    gap: var(--u-space-sm, 8px);
  }
  :host([appearance="compact"]) .list {
    flex: none;
    gap: var(--u-space-3xs, 2px);
  }
  :host([appearance="compact"]) .step {
    position: relative;
  }
  :host([appearance="compact"]) .label,
  :host([appearance="compact"]) .title,
  :host([appearance="compact"]) .description {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  :host([appearance="compact"]) .marker {
    width: var(--steps-segment-width, 0.875rem);
    height: var(--steps-bar-height, 6px);
    border: 0;
    border-radius: var(--u-radius-sm, 3px);
    background: var(--u-border-color, #E0E0E0);
  }
  :host([appearance="compact"]) .step[data-status="complete"] .marker {
    border: 0;
    background: var(--steps-connector-done-color, var(--u-txt-color, #212121));
  }
  :host([appearance="compact"]) .step[data-status="current"] .marker {
    border: 0;
    background: var(--steps-current-color, var(--steps-bar-color, var(--u-primary-color, #1976D2)));
  }
  :host([appearance="compact"]) .step[data-status="hold"] .marker {
    border: 0;
    background: var(--u-warning-color, #FDD835);
  }
  :host([appearance="compact"]) .step[data-status="skipped"] .marker {
    border: 0;
    background: repeating-linear-gradient(90deg in srgb, var(--u-border-color, #E0E0E0) 0 0.125rem, transparent 0.125rem 0.25rem);
  }
  .summary {
    min-width: 0;
    color: var(--u-txt-color-weak, #616161);
    overflow-wrap: anywhere;
  }

  /* ── 칸(appearance="cells") — 단계마다 고른 칸: 작은 표식과 이름, 그 아래 설명 줄들. 지금 칸은 위에 굵은 선 ── */
  :host([appearance="cells"]) .base {
    align-items: stretch;
  }
  :host([appearance="cells"]) .list {
    display: grid;
    grid-template-columns: repeat(var(--_count, 1), minmax(0, 1fr));
    align-items: stretch;
  }
  :host([appearance="cells"]) .step {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-content: start;
    align-items: center;
    gap: 0 var(--u-space-xs, 6px);
    box-sizing: border-box;
    min-width: 0;
    padding: var(--steps-cell-padding, var(--u-space-sm, 8px) var(--u-space-md, 12px));
    border-block-start: 2px solid transparent;
    border-inline-end: 1px solid var(--u-border-color-weak, #EEEEEE);
    font-weight: 600;
    color: var(--u-txt-color, #212121);
    white-space: normal;
    overflow-wrap: anywhere;
  }
  :host([appearance="cells"]) .step:last-of-type {
    border-inline-end: 0;
  }
  :host([appearance="cells"]) .marker {
    width: 8px;
    height: 8px;
    border: 4px solid var(--u-txt-color, #212121);
    background: none;
  }
  :host([appearance="cells"]) .description {
    grid-column: 1 / -1;
    font-size: var(--u-text-caption-size, 12px);
    line-height: var(--u-text-caption-leading, 1.5);
    font-weight: 400;
    color: var(--u-txt-color-weak, #616161);
  }
  .step .description[data-tone] {
    font-weight: 600;
  }
  .step .description[data-tone="danger"] {
    color: var(--u-danger-color-strong, #C62828);
  }
  .step .description[data-tone="warning"] {
    color: var(--u-warning-color-strong, #8A4A00);
  }
  :host([appearance="cells"]) .step:is([data-status="upcoming"], [data-status="skipped"]) {
    font-weight: 500;
    color: var(--u-txt-color-weak, #616161);
  }
  :host([appearance="cells"]) .step[data-status="upcoming"] .marker {
    border: 1.5px solid var(--u-border-color-strong, #BDBDBD);
  }
  :host([appearance="cells"]) .step[data-status="skipped"] .marker {
    border: 4px solid var(--u-border-color-strong, #BDBDBD);
  }
  :host([appearance="cells"]) .step[data-status="skipped"] .title {
    text-decoration: line-through;
  }
  :host([appearance="cells"]) .step:is([data-status="current"], [data-status="hold"]) {
    border-block-start-color: var(--u-txt-color, #212121);
    background: var(--u-canvas-bg-color, #F5F5F5);
  }
  :host([appearance="cells"]) .step[data-status="current"] .marker {
    border: 4px solid var(--u-txt-color, #212121);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--u-txt-color, #212121) 22%, transparent);
  }
  :host([appearance="cells"]) .step[data-status="hold"] .marker,
  :host([appearance="cells"]) .step[data-tone="warning"]:is([data-status="current"], [data-status="hold"]) .marker {
    border: 4px solid var(--u-warning-color, #FDD835);
    box-shadow: 0 0 0 3px var(--u-warning-bg-color, #FFF59D);
  }
  :host([appearance="cells"]) .step[data-tone="danger"]:is([data-status="current"], [data-status="hold"]) .marker {
    border: 4px solid var(--u-danger-color, #D32F2F);
    box-shadow: 0 0 0 3px var(--u-danger-bg-color, #FFEBEE);
  }
  /* 세로 목록(stack-below) — 단계마다 한 줄: 이름 칸과 설명 칸. 지금 단계의 굵은 선은 앞쪽 변으로 */
  :host([appearance="cells"]) .list.stacked {
    grid-template-columns: minmax(0, 1fr);
  }
  :host([appearance="cells"]) .list.stacked .step {
    grid-template-columns: auto calc(var(--steps-stack-title-width, 6rem) - 14px) minmax(0, 1fr);
    align-items: start;
    border-block-start: 0;
    border-inline-end: 0;
    border-inline-start: 3px solid transparent;
    border-block-end: 1px solid var(--u-border-color-weak, #EEEEEE);
  }
  :host([appearance="cells"]) .list.stacked .step:last-of-type {
    border-block-end: 0;
  }
  :host([appearance="cells"]) .list.stacked .marker {
    margin-block-start: 0.4em;
  }
  :host([appearance="cells"]) .list.stacked .description {
    grid-column: 3;
  }
  :host([appearance="cells"]) .list.stacked .step:is([data-status="current"], [data-status="hold"]) {
    border-inline-start-color: var(--u-txt-color, #212121);
  }

  /* ── 초점 받는 단계(interactive) ── */
  :host([interactive]) .step {
    cursor: default;
    outline: none;
  }
  :host([interactive]) .step:hover {
    background: var(--u-canvas-bg-color, #F5F5F5);
  }
  :host([interactive]) .step:focus-visible {
    outline: 2px solid var(--u-focus-ring-color, #1565C0);
    outline-offset: -2px;
    background: var(--u-canvas-bg-color, #F5F5F5);
  }

  /* ── 진행 비율(items[].progress) — 찬 쪽은 상태의 색, 남은 쪽은 그 색을 옅게 섞은 바탕이라 0% 인 지금 칸도 예정 칸과 갈린다 ── */
  .step[data-progress] {
    --_fill: var(--u-txt-color, #212121);
    --_rest: color-mix(in srgb, var(--_fill) 25%, var(--u-bg-color, #FFFFFF));
  }
  .step[data-progress][data-status="hold"] {
    --_fill: var(--u-warning-color-strong, #8A4A00);
  }
  .step[data-progress][data-status] .marker {
    border: 0;
    background:
      radial-gradient(closest-side, var(--u-bg-color, #FFFFFF) 42%, transparent 46%),
      conic-gradient(var(--_fill) var(--_progress, 100%), var(--_rest) 0);
  }
  :host(:is([appearance="bars"], [appearance="compact"])) .step[data-progress] {
    --_fill: var(--steps-bar-color, var(--u-primary-color, #1976D2));
  }
  :host([appearance="compact"]) .step[data-progress] {
    --_fill: var(--steps-current-color, var(--steps-bar-color, var(--u-primary-color, #1976D2)));
  }
  :host(:is([appearance="bars"], [appearance="compact"])) .step[data-progress][data-status="hold"] {
    --_fill: var(--u-warning-color, #FDD835);
  }
  :host(:is([appearance="bars"], [appearance="compact"])) .step[data-progress][data-status] .marker {
    background: linear-gradient(to right, var(--_fill) var(--_progress, 100%), var(--_rest) 0);
  }
  :host(:is([appearance="bars"], [appearance="compact"])) .step[data-progress][data-status] .marker:dir(rtl) {
    background: linear-gradient(to left, var(--_fill) var(--_progress, 100%), var(--_rest) 0);
  }

  /* ── 늦음(items[].overdue) — 이름 앞의 시계와 위험 색. 상태의 표식은 그대로 둔다 ── */
  /* 지금 단계가 눈길을 받아야 할 때(tone) — 막대 · 칸도 cells 처럼 그 색으로. 늦음(overdue)이 아래에서 이긴다: 그것은 상태이고 말이 붙는다. */
  :host(:is([appearance="bars"], [appearance="compact"])) .step[data-tone="warning"][data-status="current"] {
    --_fill: var(--u-warning-color, #FDD835);
  }
  :host(:is([appearance="bars"], [appearance="compact"])) .step[data-tone="danger"][data-status="current"] {
    --_fill: var(--u-danger-color, #D32F2F);
  }
  :host(:is([appearance="bars"], [appearance="compact"])) .step:is([data-tone="warning"], [data-tone="danger"])[data-status="current"]:not([data-progress]) .marker {
    background: var(--_fill);
  }
  /* 지금 칸을 모양으로도 — 두께를 따로 줄 수 있다(기본은 같은 두께). 더 두꺼운 칸은 위아래로 고르게 넘쳐 이웃의 이름 줄을 밀지 않는다. */
  :host(:is([appearance="bars"], [appearance="compact"])) .step[data-status="current"] .marker {
    --_grow: calc((var(--steps-current-bar-height, var(--steps-bar-height, 6px)) - var(--steps-bar-height, 6px)) / 2);
    height: var(--steps-current-bar-height, var(--steps-bar-height, 6px));
    margin-block: calc(-1 * var(--_grow));
  }
  :host([appearance="bars"]) .step[data-status="current"] .marker {
    margin-block-end: calc(var(--u-space-xs, 6px) - var(--_grow));
  }

  .overdue {
    display: inline-block;
    margin-inline-end: var(--u-space-3xs, 2px);
    vertical-align: -0.125em;
    line-height: 0;
    color: var(--u-danger-color-strong, #C62828);
  }
  .step[data-overdue][data-status] .title,
  :host([appearance="bars"]) .step[data-overdue][data-status] .title {
    color: var(--u-danger-color-strong, #C62828);
  }
  .step[data-overdue]:is([data-status="current"], [data-status="upcoming"]) .marker {
    border-color: var(--steps-overdue-color, var(--u-danger-color-strong, #C62828));
  }
  .step[data-overdue][data-status="current"][data-progress] {
    --_fill: var(--steps-overdue-color, var(--u-danger-color-strong, #C62828));
  }
  :host(:is([appearance="bars"], [appearance="compact"])) .step[data-overdue][data-status="current"][data-progress] {
    --_fill: var(--steps-overdue-color, var(--u-danger-color, #D32F2F));
  }
  :host(:is([appearance="bars"], [appearance="compact"])) .step[data-overdue][data-status="current"]:not([data-progress]) .marker {
    background: var(--steps-overdue-color, var(--u-danger-color, #D32F2F));
  }
  /* 압축은 이름을 하나만 보이므로 칸 자신도 모양으로 말한다 — 두른 선. */
  :host([appearance="compact"]) .step[data-overdue] .marker {
    outline: 1px solid var(--u-danger-color-strong, #C62828);
    outline-offset: 1px;
  }

  /* 강제 색 — 막대와 칸은 배경만으로 그려져 사라진다. 찬 칸은 글자색, 지금 칸은 강조색, 빈 칸은 테두리로. */
  @media (forced-colors: active) {
    :host(:is([appearance="bars"], [appearance="compact"])) .step[data-status] .marker {
      forced-color-adjust: none;
      border: 1px solid CanvasText;
      background: Canvas;
    }
    :host(:is([appearance="bars"], [appearance="compact"])) .step[data-status="complete"] .marker {
      background: CanvasText;
    }
    :host(:is([appearance="bars"], [appearance="compact"])) .step:is([data-status="current"], [data-status="hold"]):not([data-progress]) .marker,
    :host(:is([appearance="bars"], [appearance="compact"])) .step[data-status="current"]:is([data-tone], [data-overdue]):not([data-progress]) .marker {
      background: Highlight;
    }
    .step[data-progress][data-status] {
      --_fill: Highlight !important;
      --_rest: Canvas !important;
    }
    .step[data-progress][data-status] .marker {
      forced-color-adjust: none;
      border: 1px solid CanvasText;
    }
    :host([appearance="compact"]) .step[data-overdue] .marker {
      outline-color: CanvasText;
    }
    /* 칸의 굵은 선 자리(투명 테두리)는 강제 색에서 칠해진다 — 지금 칸에만 서도록 나머지는 바탕색으로. */
    :host([appearance="cells"]) .step {
      border-block-start-color: Canvas;
    }
    :host([appearance="cells"]) .list.stacked .step {
      border-inline-start-color: Canvas;
    }
    :host([appearance="cells"]) .step:is([data-status="current"], [data-status="hold"]) {
      border-block-start-color: CanvasText;
    }
    :host([appearance="cells"]) .list.stacked .step:is([data-status="current"], [data-status="hold"]) {
      border-inline-start-color: CanvasText;
    }
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }
`;
