import { css } from "lit";

export const styles = css`
  :host {
    flex-shrink: 0;
    position: relative;
    display: inline-flex;
    font-size: 0.9em;
    font-weight: 500;
    color: var(--u-txt-color-weak, #616161);
    white-space: nowrap;
    user-select: none;
    cursor: pointer;

    --tab-padding-block: 0.5em;
    --tab-padding-inline: 0.75em;
  }

  /* 여백은 내부 요소가 진다 — :host 에 두면 소비 앱 CSS 리셋에 지워진다. */
  .base {
    box-sizing: border-box;
    width: 100%;
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    padding: var(--tab-padding-block) var(--tab-padding-inline);
    /* 호스트 하한(--u-target-size, 미설정 = 0). */
    min-height: var(--u-target-size, 0px);
    border-radius: inherit;
    /* 테두리는 담는 쪽(u-tab-panel 의 card · pill)이 사용자 정의 속성으로 정하고 여기서 그린다 — 꽂힌 탭에 ::slotted 로 준 테두리는
       문서의 전역 리셋(Tailwind preflight 류)에 진다. */
    border-style: solid;
    border-width: var(--_tab-border-width, 0);
    border-color: var(--_tab-border-color, transparent);
    /* 면도 담는 쪽(u-tab-nav 의 tiles)이 정하고 여기서 그린다 — 같은 이유. */
    background: var(--_tab-bg, transparent);
  }
  /* 큰 숫자 — 레이블 위, 숫자 아래로 세로로 선다. */
  .base.stacked {
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
  }

  :host(:hover:not([disabled])) {
    color: var(--u-txt-color, #212121);
  }
  :host([disabled]) {
    color: var(--u-txt-color-disabled, #BDBDBD);
    cursor: not-allowed;
  }

  /* 라벨 슬롯의 값 격리 상자 — 슬롯의 아이콘과 글자는 상자의 형제 flex 아이템이었으므로 같은 가운데 정렬을 이어받는다
     (맨 인라인 bdi 는 둘을 한 줄로 합쳐 아이콘을 글자 기준선에 앉힌다). */
  .base > bdi {
    display: inline-flex;
    align-items: center;
  }

  /* 접두 · 접미 옆 간격은 섀도 안 상자가 갖는다 — ::slotted 의 여백은 문서의 전역 리셋(Tailwind preflight 류)에 진다. */
  .affix {
    display: inline-flex;
    align-items: center;
    flex: none;
  }
  .affix[hidden] {
    display: none;
  }
  .affix-prefix {
    margin-inline-end: 0.2em;
  }
  .affix-suffix {
    margin-inline-start: 0.2em;
  }

  /* 링크 탭 — 탭처럼 보이고(글자 상속 · 밑줄 없음) 포커스 링은 안쪽에 그린다: 담는 띠가 가로로 스크롤하며 넘침을 자른다. */
  a.base {
    color: inherit;
    text-decoration: none;
    cursor: inherit;
  }
  a.base:focus-visible {
    outline-offset: -2px;
  }
  a.base:not([href]) {
    cursor: not-allowed;
  }

  /* 조용한 개수 — 레이블보다 작고 약한 표 숫자. 알약 면은 띠 위에서 개수를 레이블과 가른다. */
  .count {
    flex-shrink: 0;
    margin-inline-start: 0.45em;
    min-width: 1.8em;
    padding: 0 0.5em;
    box-sizing: border-box;
    border-radius: var(--u-radius-pill, 9999px);
    background-color: var(--u-bg-color-raised, #FAFAFA);
    color: var(--u-txt-color-weak, #616161);
    font-size: var(--u-text-overline-size, 11px);
    line-height: calc(var(--u-text-overline-leading, 1.45) * 1em);
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
  /* 보조 숫자 — 면 없이 레이블보다 작고 약한 글자. 탭이 많은 상세 화면에서 숫자가 레이블보다 먼저 읽히지 않게. */
  .count.plain {
    margin-inline-start: 0.35em;
    min-width: 0;
    padding: 0;
    background-color: transparent;
    font-size: 0.9em;
    line-height: inherit;
    font-weight: 400;
  }

  /* 큰 숫자 — 레이블 아래, 탭을 고르는 이유가 숫자일 때(칸형 탭 띠). 글자색은 탭을 따른다. */
  .count.figure {
    margin: 0;
    min-width: 0;
    padding: 0;
    background-color: transparent;
    color: inherit;
    font-size: var(--u-text-display-size, 26px);
    line-height: var(--u-text-display-leading, 1.4);
    font-weight: var(--u-text-display-weight, 700);
    text-align: start;
  }
  .count.badge.warning {
    background-color: var(--u-warning-color, #FDD835);
    color: var(--u-warning-txt-color, #000000);
  }
  .count.badge.negative {
    background-color: var(--u-danger-color, #D32F2F);
    color: var(--u-danger-txt-color, #FFFFFF);
  }
  .count.plain.warning, .count.figure.warning {
    color: var(--u-warning-color-strong, #8A4A00);
  }
  .count.plain.negative, .count.figure.negative {
    color: var(--u-danger-color-strong, #C62828);
  }

  .remove-btn {
    flex-shrink: 0;
    margin-inline-start: 0.2em;
    font-size: 0.75em;
    color: inherit;
    opacity: 0.5;
    transition: opacity var(--u-duration-fast, 140ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }
  .remove-btn:hover {
    opacity: 1;
  }
`;
