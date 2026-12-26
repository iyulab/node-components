import { css } from "lit";

export const styles = css`
  :host {
    position: relative;
    display: block;
    color: var(--u-txt-color, #212121);
    font-family: var(--u-font-base);
  }

  /* 여러 달은 나란히 두되, 한 달이 최소 폭(칸 7개 × 32px)을 못 받으면 다음 줄로 내린다 —
     좁은 화면에서 칸을 줄이는 대신 쌓는다(칸이 24px 아래로 내려가면 SC 2.5.8 미달이다). */
  .months {
    display: flex;
    flex-direction: row;
    flex-wrap: wrap;
    gap: 16px;
  }
  .month {
    flex: 1 1 max(224px, calc(7 * var(--u-target-size, 0px)));
    min-width: 0;
    max-inline-size: var(--calendar-month-max-width, 24rem);
  }

  .open-ends {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 4px;
    padding-top: 4px;
  }

  .calendar-header {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding: 0 4px 8px;
  }
  /* 이전/다음 달 셰브론은 LTR 모양이다 — RTL 에서는 이전 달 단추가 오른쪽에 놓이므로 글리프도 뒤집는다. */
  :host(:dir(rtl)) .calendar-header u-icon-button::part(icon) {
    transform: scaleX(-1);
  }
  /* Keeps the title centered when a month in a multi-month view shows only one of the two
     navigation buttons — the missing one leaves a same-sized gap instead of collapsing. */
  .nav-spacer {
    width: 2em;
  }
  .calendar-title {
    font-size: var(--u-text-label-size, 13px);
    font-weight: var(--u-text-label-weight, 600);
  }

  .calendar-weekdays,
  .calendar-grid {
    display: grid;
    /* 칸 하한은 32px — 호스트 하한(--u-target-size)이 더 크면 그 값. */
    grid-template-columns: repeat(7, minmax(max(32px, var(--u-target-size, 0px)), 1fr));
  }
  .calendar-weekdays {
    padding-bottom: 4px;
  }
  /* role="row" wrapper for APG grid semantics — display:contents keeps it out of the
     CSS grid track so its day cells still lay out as direct grid items. */
  .calendar-week {
    display: contents;
  }
  .weekday {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--u-text-caption-size, 12px);
    color: var(--u-txt-color-weak, #616161);
  }

  .day,
  .day-empty {
    aspect-ratio: 1;
  }
  .day {
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: var(--u-radius-circle, 50%);
    background: transparent;
    color: var(--u-txt-color, #212121);
    font-size: 1em;
    font-family: inherit;
    cursor: pointer;
  }
  /* 글자가 흰 칸(고른 날 · 범위의 양 끝)은 뺀다 — 옅은 hover 바탕이 그 위에 서면 글자가 보이지 않는다. */
  .day:hover:not([aria-disabled="true"], [aria-selected="true"]:not([data-in-range]), [aria-selected="true"][data-preview],
    [data-range-start]:not([data-preview]), [data-range-end]:not([data-preview])) {
    background-color: var(--u-bg-color-hover, #F5F5F5);
  }
  .day:focus-visible {
    outline: none;
    box-shadow: 0 0 0 2px var(--u-focus-ring-color, #1565C0);
    /* 링은 상자 바깥에 그려지므로, 문서 순서에서 뒤에 오는 이웃 날(범위의 띠 배경 · 선택 원)이 링 한 변을 덮는다 — 초점 날을 이웃 위로 올린다. */
    position: relative;
    z-index: 1;
  }
  .day[data-today] {
    font-weight: 700;
    color: var(--u-primary-color-strong, #1565C0);
  }
  /* 앱이 준 뜻(휴일 등)의 색 — 오늘의 색보다 뒤, 고른 날의 글자색보다 앞. */
  .day[data-tone="danger"] {
    color: var(--u-danger-color-strong, #C62828);
  }
  .day[data-tone="info"] {
    color: var(--u-info-color-strong, #1565C0);
  }
  .day[aria-selected="true"] {
    background-color: var(--_chosen, var(--u-primary-color, #1976D2));
    color: var(--u-primary-txt-color, #FFFFFF);
  }
  /* 고른 칸의 hover — 여러 날 고르기에서는 다시 누르면 빠지므로 눌리는 자리임이 보여야 한다. */
  .day:hover,
  .month-cell:hover {
    --_chosen: color-mix(in srgb, var(--u-primary-color, #1976D2) 85%, black);
  }
  /* 범위 — 안쪽 날은 띠로 잇고(모서리 없음), 양 끝은 선택 원으로 둔다. 미리 표시(앵커를 고른 뒤
     두 번째 날을 고르기 전)는 띠 대신 위아래 점선으로 그려 아직 확정 전임을 구분한다. */
  .day[data-in-range] {
    border-radius: var(--u-radius-none, 0);
    background-color: var(--u-primary-bg-color, #E3F2FD);
    color: var(--u-txt-color, #212121);
  }
  .day[data-in-range][data-preview] {
    background-color: transparent;
    border-block: 1px dashed var(--u-primary-color, #1976D2);
  }
  .day[data-range-start] {
    border-start-start-radius: var(--u-radius-circle, 50%);
    border-end-start-radius: var(--u-radius-circle, 50%);
  }
  .day[data-range-end] {
    border-start-end-radius: var(--u-radius-circle, 50%);
    border-end-end-radius: var(--u-radius-circle, 50%);
  }
  .day[data-range-start]:not([data-preview]),
  .day[data-range-end]:not([data-preview]),
  .day[aria-selected="true"][data-preview] {
    background-color: var(--_chosen, var(--u-primary-color, #1976D2));
    color: var(--u-primary-txt-color, #FFFFFF);
  }
  /* 앱의 표시 — 숫자 아래 점. 배경이 아니라 테두리로 그려 강제 색 모드에서도 남고, 글자색을 따라 고른 날 위에서도 보인다. */
  .day[data-marked] {
    position: relative;
  }
  .day[data-marked]::after {
    content: '';
    position: absolute;
    inset-block-end: 8%;
    inset-inline-start: calc(50% - 3px);
    border: 3px solid currentColor;
    border-radius: var(--u-radius-circle, 50%);
  }
  .day[aria-disabled="true"] {
    color: var(--u-txt-color-disabled, #BDBDBD);
    cursor: not-allowed;
  }

  /* 달 보기 — 한 해를 세 칸 네 줄로. 칸은 글자(«12월» · «Dec»)라 원이 아니라 둥근 상자다. */
  .months-grid {
    grid-template-columns: repeat(3, 1fr);
    gap: 4px;
  }
  .month-cell {
    min-block-size: max(40px, var(--u-target-size, 0px));
    border: none;
    border-radius: var(--u-radius-md, 4px);
    background: transparent;
    color: var(--u-txt-color, #212121);
    font-size: 1em;
    font-family: inherit;
    cursor: pointer;
  }
  .month-cell:hover:not([aria-disabled="true"], [aria-selected="true"]) {
    background-color: var(--u-bg-color-hover, #F5F5F5);
  }
  .month-cell:focus-visible {
    outline: none;
    box-shadow: 0 0 0 2px var(--u-focus-ring-color, #1565C0);
  }
  .month-cell[data-today] {
    font-weight: 700;
    color: var(--u-primary-color-strong, #1565C0);
  }
  .month-cell[aria-selected="true"] {
    background-color: var(--_chosen, var(--u-primary-color, #1976D2));
    color: var(--u-primary-txt-color, #FFFFFF);
  }
  .month-cell[aria-disabled="true"] {
    color: var(--u-txt-color-disabled, #BDBDBD);
    cursor: not-allowed;
  }

  /* 상태 공지 — 화면에는 없고 보조기술만 읽는다. 영역은 늘 DOM 에 있어야 바뀐 내용이 읽힌다. */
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
  /* 강제 색 모드(Windows 고대비)는 box-shadow 를 지운다 - 포커스를 box-shadow 로만 그리면 그 모드에서 포커스가 보이지 않는다(WCAG 2.4.7).
     시스템 색 Highlight 의 outline 으로 같은 자리에 링을 그린다. */
  @media (forced-colors: active) {
    .day:focus-visible,
    .month-cell:focus-visible {
      outline: 2px solid Highlight;
      outline-offset: -2px;
    }
    /* 고른 날은 면으로만 그려져 있다 — 이 모드는 그 면을 지우므로 시스템의 선택 색으로 다시 칠한다. */
    .day[aria-selected="true"],
    .month-cell[aria-selected="true"] {
      forced-color-adjust: none;
      background-color: Highlight;
      color: HighlightText;
    }
    .day[aria-selected="true"]:focus-visible,
    .month-cell[aria-selected="true"]:focus-visible {
      outline-color: ButtonText;
      outline-offset: 2px;
    }
  }

`;
