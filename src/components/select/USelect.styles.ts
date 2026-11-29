import { css } from "lit";

export const styles = css`
  :host {
    /* --anchor-width는 u-popover(자식) 자신에게 JS로 설정되므로 여기서는 참조할 수 없다
       (커스텀 프로퍼티는 조상→자손으로만 상속). 실제 폴백은 아래 u-popover 규칙에서 처리. */
    --select-popover-min-height: 0px;
    --select-popover-max-height: 50vh;
  }

  :host {
    position: relative;
    /* 폼/그리드 셀에서 컨테이너 폭을 채우려면 소비자가 --u-select-display: block 을 준다.
       flex 컨테이너처럼 block 만으로 늘어나지 않는 맥락을 위해 width 경로도 함께 연다. */
    display: var(--u-select-display, inline-block);
    width: var(--u-select-width, auto);
    color: var(--u-txt-color, #212121);
    font-family: var(--u-font-base);
  }

  .container {
    display: flex;
    flex-direction: row;
    align-items: center;
    padding: var(--u-field-padding-block, 0.3em) var(--u-field-padding-inline, 0.6em);
    /* 호스트 하한(--u-target-size, 미설정 = 0) — 글자와 독립된 터치 하한. */
    box-sizing: border-box;
    min-height: var(--u-target-size, 0px);
    border: 1px solid var(--u-input-border-color, #E0E0E0);
    border-radius: var(--u-field-radius, 0.25em);
    background-color: var(--u-input-bg-color, #FFFFFF);
    transition: border-color var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1)), box-shadow var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
    /* 잘라 내는 경계를 테두리 바깥선까지 — 호스트 하한(--u-target-size)으로 커진 접미 아이콘은 필드 높이를 채우고
       테두리 1px 위까지 닿는다. 패딩 상자에서 자르면 그 1px 이 눌리지 않는다(hidden 은 여백을 받지 않는다). */
    overflow: clip;
    overflow-clip-margin: 1px;
    user-select: none;
    cursor: pointer;
    /* 지우기 «x» 의 받는 여백 — 아래 접미 버튼 규칙과 글자 하한이 함께 읽는다. */
    --_target-pad: max(0.25em, calc(12px - 0.5em), calc(var(--u-target-size, 0px) / 2 - 0.5em));
    /* 글자 영역의 하한 — 지우기(받는 상자) · 펼침 화살표가 한 줄을 나눌 때 주어진 폭이 좁으면 표시 글자가 0 까지 접혀
       «무엇이 골라졌는지 보이지 않는» 채 정상처럼 그려졌다. 하한 아래로는 칸이 호스트 밖으로 넘친다 — 보이는 실패다.
       지우기 몫 = 글리프 1em + 받는 여백(왼쪽은 표시 글자 쪽으로 넓히고 오른쪽은 화살표 간격과 맞댄다) · 화살표(또는 스피너) 몫 =
       1em + 앞 간격 0.25em. 지우기가 보이는지(--_clear)는 렌더가 정한다. */
    min-inline-size: calc(
      2px + 2 * var(--u-field-padding-inline, 0.6em) + var(--select-min-text, 4ch)
      + var(--_clear, 0) * (1em + var(--_target-pad)) + 1.25em
    );
  }
  :host([readonly]) .container,
  :host(:disabled) .container {
    border-color: var(--u-border-color-weak, #EEEEEE);
    background-color: var(--u-bg-color-disabled, #FAFAFA);
  }
  :host(:disabled) .container {
    cursor: not-allowed;
  }
  :host([readonly]) .container {
    cursor: default;
  }
  :host(:not([readonly]):not(:disabled)) .container:hover {
    box-shadow: 0 0 0 1px var(--u-input-border-color-hover, #BDBDBD);
  }
  :host(:not([readonly]):not(:disabled)) .container:focus-within {
    box-shadow: 0 0 0 1px var(--u-input-border-color-focus, #1565C0);
  }
  :host([invalid]:not([readonly]):not(:disabled)) .container {
    box-shadow: 0 0 0 1px var(--u-input-border-color-invalid, #C62828);
  }

  /* ===== Appearance: soft (중립 틴트 면) ===== */
  :host([appearance="soft"]) .container {
    border: none;
    border-radius: var(--u-field-radius, 0.25em) var(--u-field-radius, 0.25em) 0 0;
    border-bottom: 2px solid var(--u-input-border-color, #E0E0E0);
    background-color: var(--u-neutral-200, #EEEEEE);
  }
  :host([appearance="soft"][readonly]) .container,
  :host([appearance="soft"]:disabled) .container {
    background-color: var(--u-bg-color-disabled, #FAFAFA);
    border-bottom-color: var(--u-border-color-weak, #EEEEEE);
  }
  :host([appearance="soft"]:not([readonly]):not(:disabled)) .container:hover {
    box-shadow: none;
    background-color: var(--u-neutral-300, #E0E0E0);
    border-bottom-color: var(--u-input-border-color-hover, #BDBDBD);
  }
  :host([appearance="soft"]:not([readonly]):not(:disabled)) .container:focus-within {
    box-shadow: none;
    border-bottom-color: var(--u-input-border-color-focus, #1565C0);
  }
  :host([appearance="soft"][invalid]:not([readonly]):not(:disabled)) .container {
    box-shadow: none;
    border-bottom-color: var(--u-input-border-color-invalid, #C62828);
  }

  /* ===== Appearance: underlined ===== */
  :host([appearance="underlined"]) .container {
    border: none;
    border-radius: var(--u-radius-none, 0);
    background-color: transparent;
    padding-inline-start: 0;
    padding-inline-end: 0;
    border-bottom: 1px solid var(--u-input-border-color, #E0E0E0);
  }
  :host([appearance="underlined"][readonly]) .container,
  :host([appearance="underlined"]:disabled) .container {
    background-color: transparent;
    border-bottom-color: var(--u-border-color-weak, #EEEEEE);
  }
  :host([appearance="underlined"]:not([readonly]):not(:disabled)) .container:hover {
    box-shadow: none;
    border-bottom-color: var(--u-input-border-color-hover, #BDBDBD);
  }
  :host([appearance="underlined"]:not([readonly]):not(:disabled)) .container:focus-within {
    box-shadow: none;
    border-bottom-color: var(--u-input-border-color-focus, #1565C0);
    border-bottom-width: 2px;
  }
  :host([appearance="underlined"][invalid]:not([readonly]):not(:disabled)) .container {
    box-shadow: none;
    border-bottom-color: var(--u-input-border-color-invalid, #C62828);
  }

  /* ===== Appearance: plain (외형 없음) ===== */
  :host([appearance="plain"]) .container {
    border: none;
    border-radius: var(--u-radius-none, 0);
    background-color: transparent;
    padding: 0;
    box-shadow: none;
  }
  :host([appearance="plain"]:not([readonly]):not(:disabled)) .container:hover,
  :host([appearance="plain"]:not([readonly]):not(:disabled)) .container:focus-within {
    box-shadow: none;
  }
  /* 외형이 없어도 포커스는 보여야 한다(WCAG 2.4.7) — 쉬는 동안은 아무것도 그리지 않고, 포커스가
     들어오면 링을 그린다. 깜박이는 캐럿만으로는 «어디에 포커스가 있는가» 를 알리기 어렵다. */
  :host([appearance="plain"]:not(:disabled)) .container:focus-within {
    outline: 2px solid var(--u-focus-ring-color, #1565C0);
    outline-offset: 2px;
  }

  .count {
    color: var(--u-txt-color-weak, #616161);
    line-height: 1.25;
    /* n / m 은 제자리에서 n 이 바뀐다 — 비례폭이면 선택할 때마다 라벨 줄이 흔들린다 */
    font-variant-numeric: tabular-nums;
  }

  .text-content {
    flex: 1;
    min-width: 0;
    line-height: 1.5;
    /* 비어 있어도(값 없음 · 플레이스홀더 없음) 한 줄 높이 — 종전에는 줄 상자가 없어 빈 선택이
       값이 있는 선택보다, 그리고 같은 행의 u-input 보다 낮았고 라벨 기준선이 어긋났다. */
    min-block-size: 1.5em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis; /* ellipsis-ok: opening the list shows the full text (options wrap) */
  }
  .text-content.placeholder {
    color: var(--u-txt-color-weak, #616161);
  }

  /* chars — 표시 글자 요소의 폭을 N자로(렌더가 --_chars 를 준다). 고유 폭 계산에서 고른 값의 길이 대신 이 값이 쓰여
     칸이 값마다 흔들리지 않고, 폭을 받은 칸에서는 flex: 1 이 그대로 채운다. 없으면 종전 auto. */
  .text-content,
  .chips-content {
    inline-size: var(--_chars, auto);
  }

  /* 표시 글자(또는 칩)와 검색 가능일 때의 검색 입력이 함께 서는 자리. */
  .value-area {
    position: relative;
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;
  }

  /* 검색 입력 — 트리거 안의 편집 칸(검색 가능일 때의 콤보박스). 단일 선택이면 표시 글자 위에 겹쳐 서고, 글자를 치는 동안만
     표시 글자를 가린다. 다중 선택이면 칩 뒤에 이어 선다. */
  input.search {
    all: unset;
    box-sizing: border-box;
    min-width: 0;
    line-height: 1.5;
    min-block-size: 1.5em;
    color: inherit;
    cursor: inherit;
  }
  :host(:not([multiple])) input.search {
    position: absolute;
    inset: 0;
    width: 100%;
  }
  :host([multiple]) input.search {
    flex: 1 1 2ch;
  }
  /* 단일 선택의 입력은 고른 값의 글자를 값으로 갖지만(보조기술이 읽는 값), 치기 전에는 표시 요소(옵션의 내용 —
     아이콘 등)가 그린다. 글자만 투명하게 하고 색은 남겨 캐럿 · 고름 표시는 보인다. */
  :host(:not([multiple])) .container:not(.typing) input.search {
    -webkit-text-fill-color: transparent;
  }
  /* 칩 묶음은 제 폭(칩들의 한 줄)을 지키고 입력이 남는 폭을 쓴다 — 둘이 폭을 나누면(flex: 1 끼리) 칩 묶음이 0 쪽으로 줄어
     칩이 한 줄에 하나씩 쌓인다. 칩이 넘치면 입력이 다음 줄로 간다. */
  :host([multiple][searchable]) .chips-content {
    flex: 0 1 auto;
  }
  .container.typing slot[name="display"] {
    visibility: hidden;
  }
  :host([multiple]) .container.typing slot[name="display"] {
    visibility: visible;
  }
  /* 값이 없는 다중 선택(검색 가능)은 자리표시가 서 있는 동안 입력이 그 위에 겹친다 — 단일 선택과 같은 모양. 둘이 한 줄의 폭을
     나누면(flex: 1 끼리) 폭이 남아도 자리표시가 반만 보이고 «…» 로 잘렸다. 칩이 생기면 종전대로 칩 뒤에 이어 선다. */
  :host([multiple]) .container.no-chips input.search {
    position: absolute;
    inset: 0;
    width: 100%;
  }
  /* 다중 선택에서 글자를 치는 동안 «선택하세요» 는 친 글자와 겹친다 — 자리표시만 가린다. 자리를 지킨 채 가린다(visibility):
     입력이 그 위에 겹쳐 서므로 자리표시가 빠지면 값 영역이 접힌다. */
  :host([multiple]) .container.typing .placeholder {
    visibility: hidden;
  }

  .chips-content {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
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
    margin-inline-end: 0.25em;
  }
  .affix-suffix {
    margin-inline-start: 0.25em;
  }

  .suffix-item {
    /* 표시 영역(.value-area — 검색 입력을 겹쳐 세우려고 위치를 잡는다)보다 뒤에 칠한다: 지우기의 받는 상자는 음수 여백으로
       표시 영역 쪽으로 넓어지는데, 위치 잡은 표시 영역이 그 위를 덮으면 그 자리를 누른 것이 지우기에 닿지 않는다. */
    position: relative;
    margin-inline-start: 0.25em;
    font-size: 1em;
    color: var(--u-icon-color, #616161);
    transition: color var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
    cursor: pointer;
  }
  .suffix-item:hover {
    color: var(--u-icon-color-hover, #1565C0);
  }
  .suffix-item:active {
    color: var(--u-icon-color-active, #1565C0);
  }

  /* 지우기 «x» — 글리프는 1em 그대로, 받는 영역만 24px(1.5em)로 넓힌다(WCAG 2.2 SC 2.5.8). 왼쪽은 자기 앞
     간격을 패딩으로, 오른쪽은 뒤따르는 펼침 화살표(트리거의 일부인 장식 — 별도 타깃이 아니다)의 간격으로,
     위아래는 컨테이너 여백(0.3em) 쪽으로 넓힌다. 음수 여백이라 배치·트리거 높이는 그대로다 — 트리거의 줄은
     1em 이라 세로 패딩만 주면 트리거가 8px 커진다. */
  .suffix-item[role="button"] {
    /* 받는 여백(--_target-pad)은 컨테이너가 정한다 — u-input 과 같은 식: 글자 크기와 무관하게 ≥ 24px,
       호스트 하한(--u-target-size)이 있으면 상자가 그 값. */
    box-sizing: content-box;
    /* 오른쪽은 펼침 화살표와 종전처럼 0.25em 만 맞댄다 — 글자가 작아 늘어난 폭은 왼쪽(값 글자 쪽, 타깃 아님)으로 넓힌다.
       16px 에서는 P = 0.25em 이라 종전 배치와 같다. */
    margin-block: calc(-1 * var(--_target-pad));
    margin-inline: calc(0.25em - var(--_target-pad)) -0.25em;
    padding: var(--_target-pad);
  }

  /* 드롭다운 패널 — 옵션 텍스트가 길어도 팝오버가 앵커보다 넓어지지 않도록 고정 너비로
     맞춘다(긴 텍스트는 UOption 자체의 ellipsis로 처리). */
  u-popover {
    width: var(--select-popover-width, var(--anchor-width, 100%));
    min-height: var(--select-popover-min-height);
    max-height: var(--select-popover-max-height);
    padding: 4px;
    border: 1px solid var(--u-border-color, #E0E0E0);
    border-radius: var(--u-radius-lg, 6px);
    background-color: var(--u-panel-bg-color, #FFFFFF);
    box-shadow: var(--u-shadow-lg, 0 4px 12px rgba(0, 0, 0, 0.16), 0 2px 4px rgba(0, 0, 0, 0.06));
    overflow-x: hidden;
    overflow-y: auto;
  }

  /* 결과 0건 — 비어 있을 때는 자리를 차지하지 않는다(상태 영역은 늘 있어야 바뀐 문구가 읽힌다). */
  .no-matches:empty,
  .search-error:empty {
    display: none;
  }
  .no-matches,
  .search-error {
    padding: var(--u-field-padding-block, 0.3em) var(--u-field-padding-inline, 0.6em);
    color: var(--u-txt-color-weak, #616161);
  }

  /* === Size — 버튼과 같은 세 단. md 는 주변 글자 크기를 상속하지 않는다(버튼과 높이가 갈렸다). === */
  :host {
    font-size: var(--u-density, 14px);
  }
  :host([size="sm"]) {
    /* 밀도 단에 비례 — 기본 밀도 14px 에서 12px. */
    font-size: calc(var(--u-density, 14px) * 6 / 7);
  }
  :host([size="lg"]) {
    /* 밀도 단에 비례 — 기본 밀도 14px 에서 16px. */
    font-size: calc(var(--u-density, 14px) * 8 / 7);
  }
  /* 강제 색 모드(Windows 고대비)는 box-shadow 를 지운다 - 무효 표시를 점선 outline 으로 그린다(포커스는 이미 outline 이다). */
  @media (forced-colors: active) {
    /* 무효 표시도 box-shadow 라 지워진다 - 점선 outline 으로(포커스의 실선과 구분). 아래 포커스 규칙이 뒤에 와 포커스가 이긴다. */
    :host([invalid]:not([readonly]):not(:disabled)) .container {
      outline: 2px dashed CanvasText;
      outline-offset: 1px;
    }
  }

`;
