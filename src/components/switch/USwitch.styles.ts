import { css } from "lit";

export const styles = css`
  :host {
    --switch-track-width: 2.4em;
    --switch-track-height: 1.4em;
    --switch-track-color: var(--u-neutral-300, #E0E0E0);
    --switch-track-color-checked: var(--u-selection-color, #1976D2);
    --switch-thumb-size: 1.1em;
    --switch-thumb-offset: 0.15em;
    --switch-thumb-color: #fff;
    --switch-thumb-color-checked: #fff;
    --switch-radius: 9999px;
    /* ★로컬 축이지만 **기본값은 공용 축에서 파생**한다 — 그러지 않으면
       prefers-reduced-motion 이 이 컴포넌트만 비껴간다(축을 경유해야 함께 멈춘다).
       소비자가 --switch-duration 을 덮으면 그 값이 이긴다(로컬 축의 존재 이유). */
    --switch-duration: var(--u-duration-normal, 220ms);
    --switch-move-width: calc(var(--switch-track-width) - var(--switch-thumb-size) - var(--switch-thumb-offset) * 2);
  }

  :host {
    display: inline-flex;
    flex-direction: column;
    /* WCAG 2.2 SC 2.5.8 — 트랙(--switch-track-height)의 시각 치수는 그대로 두고
       포인터 타깃만 24px 하한을 갖는다. UCheckbox 와 같은 처방이다.
       ⚠이 주석에 백틱을 쓰면 css 템플릿이 그 자리에서 끝난다(sweep 의 「css 백틱」). */
    min-block-size: max(24px, var(--u-target-size, 0px));
    /* 호스트 하한(--u-target-size, 미설정 = 0)이 있으면 폭도 — 라벨 없는 단독 컨트롤이 그 값보다 좁다. */
    min-inline-size: var(--u-target-size, 0px);
    justify-content: center;
    color: var(--u-txt-color, #212121);
    font-size: inherit;
    font-family: var(--u-font-base);
    user-select: none;
    cursor: pointer;
  }

  /* === 상태 스타일 === */
  :host(:disabled) {
    opacity: var(--_disabled-opacity, 0.6);
    cursor: not-allowed;
  }
  :host([readonly]) {
    cursor: default;
  }
  :host([invalid]) .track {
    outline: 2px solid var(--u-danger-color, #D32F2F);
    outline-offset: 1px;
  }
  :host(:not(:disabled):not([readonly]):hover) .track {
    filter: brightness(0.95);
  }

  .wrapper {
    /* 숨긴 input 의 기준 상자 — 밖에 있으면 스크롤 칸이 input 을 제 내용으로 보지 않아, 초점이 가도 따라 구르지 않는다. */
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 0.6em;
    cursor: inherit;
    /* 눌리는 것은 이 label 이다 — 호스트와 같은 하한을 여기에도(UCheckbox 와 같은 처방). */
    min-block-size: max(24px, var(--u-target-size, 0px));
  }

  /* === 네이티브 input === */
  input {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }
  input:focus-visible ~ .track {
    box-shadow:
      0 0 0 1px var(--u-focus-ring-color, #1565C0),
      0 0 0 3px color-mix(in srgb, var(--u-focus-ring-color, #1565C0) 22%, transparent);
  }

  /* === 트랙 === */
  .track {
    position: relative;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    width: var(--switch-track-width);
    height: var(--switch-track-height);
    border-radius: var(--switch-radius);
    background: var(--switch-track-color);
    transition: background var(--switch-duration) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }
  :host([checked]) .track {
    background: var(--switch-track-color-checked);
  }

  /* === 트랙 인디케이터(슬롯) === */
  .track-checked,
  .track-unchecked {
    position: absolute;
    z-index: 0;
    top: 0;
    bottom: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: calc(50% - var(--switch-thumb-offset));
    font-size: 0.5em;
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    pointer-events: none;
    transition: opacity var(--switch-duration) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }
  .track-checked {
    opacity: 0;
    inset-inline-start: var(--switch-thumb-offset);
    color: #fff;
  }
  :host([checked]) .track-checked {
    opacity: 1;
  }
  .track-unchecked {
    opacity: 1;
    inset-inline-end: var(--switch-thumb-offset);
    color: var(--u-txt-color-weak, #616161);
  }
  :host([checked]) .track-unchecked {
    opacity: 0;
  }

  :host(:dir(rtl)) { --_dir: -1; }

  /* === 핸들 === */
  .thumb {
    position: absolute;
    z-index: 1;
    inset-inline-start: var(--switch-thumb-offset);
    display: flex;
    align-items: center;
    justify-content: center;
    width: var(--switch-thumb-size);
    height: var(--switch-thumb-size);
    border-radius: var(--switch-radius);
    background: var(--switch-thumb-color);
    box-shadow: var(--u-shadow-sm, 0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 1px rgba(0, 0, 0, 0.04));
    overflow: hidden;
    transition:
      transform var(--switch-duration) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1)),
      background var(--switch-duration) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }
  :host([checked]) .thumb {
    /* The thumb travels toward the end side: the offset flips sign in a right-to-left document. */
    transform: translateX(calc(var(--switch-move-width) * var(--_dir, 1)));
    background: var(--switch-thumb-color-checked);
  }

  /* === 핸들 인디케이터(슬롯) === */
  .thumb-checked,
  .thumb-unchecked {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    font-size: 0.5em;
    font-weight: 600;
    line-height: 1;
    pointer-events: none;
    transition:
      opacity var(--switch-duration) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1)),
      transform var(--switch-duration) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }
  .thumb-checked {
    opacity: 0;
    transform: scale(0.5) rotate(-90deg);
    color: var(--switch-track-color-checked);
  }
  :host([checked]) .thumb-checked {
    opacity: 1;
    transform: scale(1) rotate(0deg);
  }
  .thumb-unchecked {
    opacity: 1;
    transform: scale(1) rotate(0deg);
    color: var(--u-txt-color-weak, #616161);
  }
  :host([checked]) .thumb-unchecked {
    opacity: 0;
    transform: scale(0.5) rotate(90deg);
  }

  .label {
    font-size: 1em;
    line-height: var(--switch-track-height);
  }

  .required {
    color: var(--u-danger-color-strong, #C62828);
    font-weight: 500;
  }

  .description {
    margin-top: 0.5em;
    color: var(--u-txt-color-weak, #616161);
    font-size: 0.75em;
    line-height: 1.3;
  }

  :host([invalid]) .description {
    color: var(--u-danger-color-strong, #C62828);
  }
  /* 강제 색 모드(Windows 고대비)는 box-shadow 를 지운다 - 포커스를 box-shadow 로만 그리면 그 모드에서 포커스가 보이지 않는다(WCAG 2.4.7).
     시스템 색 Highlight 의 outline 으로 같은 자리에 링을 그린다. */
  @media (forced-colors: active) {
    /* 트랙과 손잡이를 배경색만으로 가르면 강제 색 모드가 둘을 같은 색으로 덮어 켬/끔이 같은 화면이 된다 - 시스템 색으로 칠한다. */
    .track {
      border: 1px solid CanvasText;
    }
    .thumb {
      background: CanvasText;
    }
    :host([checked]) .track {
      background: Highlight;
      border-color: Highlight;
    }
    :host([checked]) .thumb {
      background: HighlightText;
    }
    input:focus-visible ~ .track {
      outline: 2px solid Highlight;
      outline-offset: 2px;
    }
  }

`;
