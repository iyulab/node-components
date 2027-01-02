import { css } from "lit";
import { styles as fieldAppearanceStyles } from "../field/field-appearance.styles.js";

export const styles = css`
  :host {
    --input-popover-min-height: 0px;
    --input-popover-max-height: 50vh;
  }

  :host {
    position: relative;
    /* 폼/그리드 셀에서 컨테이너 폭을 채우려면 소비자가 --u-input-display: block 을 준다.
       flex 컨테이너처럼 block 만으로 늘어나지 않는 맥락을 위해 width 경로도 함께 연다. */
    display: var(--u-input-display, inline-block);
    width: var(--u-input-width, auto);
    color: var(--u-txt-color, #212121);
    font-family: var(--u-font-base);
  }

  /* 입력 래퍼 */
  .container {
    display: flex;
    flex-direction: row;
    align-items: center;
    padding: var(--u-field-padding-block, 0.3em) var(--u-field-padding-inline, 0.6em);
    /* 호스트 하한(--u-target-size, 미설정 = 0) — 글자와 독립된 터치 하한. */
    box-sizing: border-box;
    min-height: var(--u-target-size, 0px);
    /* 맨 뒤 접미 아이콘이 오른쪽으로 넓힐 자리 — 호스트 하한이 있을 때만 종전 여백보다 커진다. */
    padding-inline-end: max(var(--u-field-padding-inline, 0.6em), calc(var(--u-target-size, 0px) / 2 - 0.5em));
    border: 1px solid var(--u-input-border-color, #E0E0E0);
    border-radius: var(--u-field-radius, 0.25em);
    background-color: var(--u-input-bg-color, #FFFFFF);
    transition: border-color var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1)), box-shadow var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
    /* 잘라 내는 경계를 테두리 바깥선까지 — 호스트 하한(--u-target-size)으로 커진 접미 아이콘은 필드 높이를 채우고
       테두리 1px 위까지 닿는다. 패딩 상자에서 자르면 그 1px 이 눌리지 않는다(hidden 은 여백을 받지 않는다). */
    overflow: clip;
    overflow-clip-margin: 1px;
    /* 글자 영역의 하한 — 고정 크기 접미 아이콘(스테퍼 둘 · 지우기 · 비밀번호 토글, 각 상자 = max(1.5em, 24px, 호스트 하한))이
       한 줄을 나눌 때, 주어진 폭이 좁으면 입력이 0 까지 접혀 값도 커서도 «보이지 않는» 채 정상처럼 그려졌다.
       하한 아래로는 칸이 호스트 밖으로 넘친다 — 보이는 실패다. 아이콘 수(--_icons)는 렌더가 정한다.
       입력의 고유 폭(size 기본 20자)이 intrinsic 계산을 지배하므로 min-content 로는 낼 수 없어 기하를 직접 더한다.
       접두·접미 슬롯 내용은 세지 않는다(폭을 모른다). 글자 하한은 --input-min-text 로 바꾼다. */
    --_icon-box: max(1.5em, 24px, var(--u-target-size, 0px));
    min-inline-size: calc(
      2px + var(--u-field-padding-inline, 0.6em) + var(--input-min-text, 4ch)
      + var(--_icons, 0) * var(--_icon-box)
      + max(var(--u-field-padding-inline, 0.6em), calc(var(--u-target-size, 0px) / 2 - 0.5em))
    );
  }
  :host([readonly]) .container,
  :host(:disabled) .container {
    border-color: var(--u-border-color-weak, #EEEEEE);
    background-color: var(--u-bg-color-disabled, #FAFAFA);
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

  ${fieldAppearanceStyles}

  /* 네이티브 input */
  input {
    all: unset;
    /* 줄어들 수 있어야 한다 — 수축 0 이면 min-width: 0 이 무력해 입력이 자기 고유 폭(size 속성 기본 20자)
       아래로 줄지 않고, 좁은 필드에서는 뒤따르는 접미 아이콘(지우기·토글·스테퍼)이 컨테이너 밖으로 밀려나
       overflow 에 잘린다 — 보이지도 눌리지도 않는다. */
    flex: 1 1 auto;
    min-width: 0;
    font-size: 1em;
    line-height: 1.5;
  }
  input::placeholder {
    color: var(--u-txt-color-weak, #616161);
  }
  input:disabled {
    cursor: not-allowed;
  }
  input:read-only {
    cursor: default;
  }
  input:focus-visible {
    outline: none;
  }
  /* Edge · WebView2 는 비밀번호 입력에 제 눈 단추를 그린다 — 우리 단추 옆에 눈이 둘 선다. 다른 브라우저는 모르는 선택자라 규칙을 따로 둔다. */
  input::-ms-reveal {
    display: none;
  }
  input[type="search"]::-webkit-search-cancel-button {
    -webkit-appearance: none;
    appearance: none;
  }
  input[type="number"] {
    -moz-appearance: textfield;
  }
  /* 숫자 값은 방향이 고정된 텍스트다 — 부호·소수점은 숫자의 왼쪽·사이에 선다(-1234.5). 오른쪽에서 왼쪽으로 쓰는 페이지의 문단 방향을
     그대로 받으면 약한 문자인 «-» 가 줄 끝으로 가 «1234.5-» 로 읽힌다. 입력 자체를 왼쪽에서 오른쪽으로 두고(내부 입력은
     type=text 라 브라우저 기본도 못 받는다), 정렬만 페이지를 따른다 — 입력의 방향이 ltr 이면 end 가 오른쪽이다. */
  :host([type="number"]) input {
    direction: ltr;
  }
  :host([type="number"]:dir(rtl)) input {
    text-align: end;
  }
  input[type="number"]::-webkit-inner-spin-button,
  input[type="number"]::-webkit-outer-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  /* 슬롯에 내용이 있을 때 gap 적용 */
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

  /* 아이콘 영역 (clear, password toggle 등). ⚠포인터를 받는 아이콘(role=button)의 간격은 이 값이 아니라 아래
     [role="button"] 규칙이 정한다 — 그 규칙의 margin 단축 선언이 이 margin-left 를 덮는다. */
  .suffix-item {
    margin-inline-start: 0.25em;
    color: var(--u-icon-color, #616161);
    font-size: 1em;
    transition: color var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
    cursor: pointer;
  }
  .suffix-item:hover {
    color: var(--u-icon-color-hover, #1565C0);
  }
  .suffix-item:active {
    color: var(--u-icon-color-active, #1565C0);
  }
  .stepper-btn[aria-disabled="true"] {
    opacity: 0.35;
    pointer-events: none;
  }

  /* 포인터를 받는 접미 아이콘(지우기 · 비밀번호 토글 · 스테퍼) — 글리프는 1em 그대로, 받는 영역은 **모두** 24px(1.5em)다
     (WCAG 2.2 SC 2.5.8). 기전: 좌우 0.25em 패딩으로 1em 글리프를 1.5em(24px) 상자로 감싸고,
     왼쪽 여백 0.25em · 오른쪽 여백 -0.25em 으로 이웃과 **맞닿되 겹치지 않게** 놓는다 — 그 결과 글리프 사이가 0.5em(8px)이 된다.
     세로는 음수 여백으로 컨테이너 높이를 그대로 둔다.
     ⚠종전에는 간격이 0.25em 이라 «맨 뒤 아이콘만» 24 였고 나란히 놓인 쌍·스테퍼는 24 에 못 미쳤다 — 그것을 고치는 대가가
     아이콘 사이가 4px 벌어지는 것이다(스테퍼 글리프도 0.85em → 1em).
     content-box 는 아이콘 자신의 box-sizing 과 무관하게 글리프를 1em 로 둔다. */
  /* ★받는 여백 P = max(0.25em, 12px − 0.5em) — 글리프(1em) + 2P 가 **글자 크기와 무관하게 ≥ 24px** 다.
     16px 에서는 종전과 같은 0.25em(4px)이고, 14px(md 기본)에서 5px, 12px(sm)에서 6px 로 늘어난다.
     2.0 전에는 0.25em 고정이라 16px 에서만 24 였다 — 14px 본문을 쓰는 앱에서는 21px(미달)이었다. */
  .suffix-item[role="button"] {
    /* 호스트 하한(--u-target-size)이 있으면 상자가 그 값이 되도록 — 미설정이면 0 이라 종전 24px 그대로. */
    --_target-pad: max(0.25em, calc(12px - 0.5em), calc(var(--u-target-size, 0px) / 2 - 0.5em));
    box-sizing: content-box;
    margin-block: calc(-1 * var(--_target-pad));
    margin-inline: var(--_target-pad) calc(-1 * var(--_target-pad));
    padding: var(--_target-pad);
  }
  /* 좌우 여백이 0 인 변형(underlined · plain)은 맨 뒤 아이콘이 오른쪽으로 넓힐 자리가 없다 — 컨테이너에 그만큼만 준다. */
  :host([appearance="underlined"]) .container,
  :host([appearance="plain"]) .container {
    padding-inline-end: max(0.25em, calc(12px - 0.5em), calc(var(--u-target-size, 0px) / 2 - 0.5em));
  }

  /* 단추로 바꾼 값을 말하는 자리 — 보이지 않는다. */
  .stepped {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* === 양옆 증감 단추 === 상자의 안쪽 여백을 입력이 갖고 단추는 테두리까지 찬다 — 칸의 높이는 그대로다. */
  :host([stepper="sides"]) input {
    /* 수는 스무 자가 필요 없다 — 입력의 고유 폭(20자)이 큰 글자에서 휴대폰 폭을 넘긴다. 남는 폭은 늘어나 채운다. */
    inline-size: 6ch;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }
  :host([stepper="sides"]) .container.sides {
    --_side: var(--input-stepper-width, max(2.5em, var(--u-target-size, 0px)));
    align-items: stretch;
    padding: 0;
    /* 자르지 않는다 — 단추가 모서리를 스스로 둥글린다. 칸의 높이가 소수이면 자르는 경계가 단추의 끝 줄을 먹는다. */
    overflow: visible;
    min-inline-size: calc(2px + 2 * var(--_side) + var(--input-min-text, 4ch) + var(--_icons, 0) * var(--_icon-box));
  }
  .sides input {
    padding-block: var(--u-field-padding-block, 0.3em);
  }
  .sides .affix,
  .sides .suffix-item {
    align-self: center;
  }
  .sides .affix-prefix {
    margin-inline-start: var(--u-field-padding-inline, 0.6em);
  }
  .sides .affix-suffix {
    margin-inline-end: var(--u-field-padding-inline, 0.6em);
  }
  .side {
    display: grid;
    place-items: center;
    flex: none;
    box-sizing: border-box;
    width: var(--_side);
    /* 누르는 높이는 칸의 테두리까지다(호스트 하한을 1px 도 잃지 않는다) — 그 1px 은 투명해 칸의 테두리가 비친다. */
    margin: -1px 0;
    padding: 0;
    border: 1px solid transparent;
    border-inline-width: 0;
    background-clip: padding-box;
    background-color: var(--u-bg-color-raised, #FAFAFA);
    color: var(--u-txt-color, #212121);
    font: inherit;
    font-size: 1em;
    cursor: pointer;
    user-select: none;
    /* 연달아 누르는 단추다 — 두 번 누름 확대가 끼어들지 않게. */
    touch-action: manipulation;
    transition: background-color var(--u-duration-fast, 140ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }
  .side.decrement {
    border-inline-end: 1px solid var(--u-border-color-weak, #EEEEEE);
    border-start-start-radius: var(--u-field-radius, 0.25em);
    border-end-start-radius: var(--u-field-radius, 0.25em);
  }
  .side.increment {
    border-inline-start: 1px solid var(--u-border-color-weak, #EEEEEE);
    border-start-end-radius: var(--u-field-radius, 0.25em);
    border-end-end-radius: var(--u-field-radius, 0.25em);
  }
  .side u-icon {
    font-size: 1.25em;
  }
  .side:hover {
    background-color: var(--u-bg-color-active, #EEEEEE);
  }
  .side:active {
    background-color: color-mix(in srgb, var(--u-bg-color-active, #EEEEEE) 88%, var(--u-txt-color, #212121));
  }
  .side[aria-disabled="true"] {
    background-color: transparent;
    color: var(--u-txt-color-disabled, #BDBDBD);
    cursor: default;
  }
  /* 칸의 초점 테두리와 겹치지 않게 링을 안쪽에 그린다. */
  .side:focus-visible {
    outline: 2px solid var(--u-focus-ring-color, #1565C0);
    outline-offset: -2px;
  }

  u-popover {
    width: var(--input-popover-width, var(--anchor-width, 100%));
    min-height: var(--input-popover-min-height);
    max-height: var(--input-popover-max-height);
    padding: 4px;
    border: 1px solid var(--u-border-color, #E0E0E0);
    border-radius: var(--u-radius-lg, 6px);
    background-color: var(--u-panel-bg-color, #FFFFFF);
    box-shadow: var(--u-shadow-lg, 0 4px 12px rgba(0, 0, 0, 0.16), 0 2px 4px rgba(0, 0, 0, 0.06));
    overflow-x: auto;
    overflow-y: auto;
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
  /* 강제 색 모드(Windows 고대비)는 box-shadow 를 지운다 - 포커스를 box-shadow 로만 그리면 그 모드에서 포커스가 보이지 않는다(WCAG 2.4.7).
     시스템 색 Highlight 의 outline 으로 같은 자리에 링을 그린다. */
  @media (forced-colors: active) {
    /* 무효 표시도 box-shadow 라 지워진다 - 점선 outline 으로(포커스의 실선과 구분). 아래 포커스 규칙이 뒤에 와 포커스가 이긴다. */
    :host([invalid]:not([readonly]):not(:disabled)) .container {
      outline: 2px dashed CanvasText;
      outline-offset: 1px;
    }
    :host(:not([readonly]):not(:disabled)) .container:focus-within {
      outline: 2px solid Highlight;
      outline-offset: 1px;
    }
  }


  /* 종이에서는 누를 것이 없다 — 단추를 걷고 그 몫의 자리(--_icons 는 렌더가 요소에 쓴다)도 비우지 않는다. */
  @media print {
    .suffix-item, .side { display: none; }
    .container { --_icons: 0 !important; }
    :host([stepper="sides"]) .container.sides { --_side: 0px; }
  }
`;
