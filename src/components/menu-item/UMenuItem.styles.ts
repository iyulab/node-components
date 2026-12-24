import { css } from "lit";

export const styles = css`
  :host {
    --menu-item-depth: 0;
    --menu-item-color: var(--u-primary-color, #1976D2);
  }

  :host {
    position: relative;
    display: block;
  }
  :host(:focus-visible) {
    outline: none;
  }
  :host([disabled]:not([disabled-reason])),
  :host([disabled][disabled-reason=""]) {
    opacity: 0.5;
    pointer-events: none;
  }
  /* 이유가 있는 꺼진 항목은 닿아야 이유를 보인다 — 흐림은 머리에만 둔다(도움말까지 흐려지지 않게). */
  :host([disabled][disabled-reason]:not([disabled-reason=""])) .header {
    opacity: 0.5;
    cursor: default;
  }
  :host([disabled][disabled-reason]:not([disabled-reason=""]):focus-visible) .header {
    background-color: var(--u-bg-color-hover, #F5F5F5);
  }

  .header {
    display: flex;
    flex-direction: row;
    align-items: center;
    padding: 0.25em 0.5em;
    padding-inline-start: calc(var(--menu-indent-size) * var(--menu-item-depth) + 0.5em);
    /* 호스트 하한(--u-target-size, 미설정 = 0). */
    box-sizing: border-box;
    min-height: var(--u-target-size, 0px);
    background-color: transparent;
    transition: background-color var(--u-duration-fast, 140ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1)), color var(--u-duration-fast, 140ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
    user-select: none;
    cursor: pointer;
  }

  /* align */
  :host([align="left"]) .header { 
    justify-content: flex-start; 
  }
  :host([align="center"]) .header { 
    justify-content: center; 
  }
  :host([align="right"]) .header { 
    justify-content: flex-end; 
  }

  :host([align="center"]) .content { text-align: center; }
  :host([align="right"]) .content { text-align: end; }

  /* hover & focus */
  :host(:not([disabled])) .header:hover,
  :host(:not([disabled]):focus-visible) .header {
    background-color: var(--u-bg-color-hover, #F5F5F5);
  }

  /* indicator: highlight */
  :host([selected][indicator="highlight"]) .header {
    font-weight: 600;
    /* 어두운 화면에서 검정을 섞으면 바탕에 묻힌다 — 그때는 흰색 쪽으로. */
    color: light-dark(color-mix(in srgb, var(--menu-item-color) 85%, black), color-mix(in srgb, var(--menu-item-color) 55%, white));
    background-color: color-mix(in srgb, var(--menu-item-color) 15%, var(--u-bg-color, #FFFFFF));
  }
  :host([selected][indicator="highlight"]) .header:hover,
  :host([selected][indicator="highlight"]:focus-visible) .header {
    background-color: color-mix(in srgb, var(--menu-item-color) 25%, var(--u-bg-color, #FFFFFF));
  }

  .prefix-checker {
    margin-inline-end: 0.25em;
    font-size: 1em;
  }

  .suffix-toggler {
    flex-shrink: 0;
    position: relative;
    display: inline-block;
    margin-inline-start: 0.25em;
    width: 1em;
    height: 1em;
  }
  .suffix-toggler::before,
  .suffix-toggler::after {
    content: '';
    position: absolute;
    border-radius: 1px;
    background-color: currentColor;
    transition: transform var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }
  /* physical-ok: the chevron is centred with translate and is symmetric left to right */
  /* 기본: 위 방향 chevron (∧) */
  .suffix-toggler::before {
    width: 0.5em;
    height: 0.1em;
    top: 50%;
    left: 50%;
    transform: translate(-75%, -25%) rotate(45deg);
  }
  .suffix-toggler::after {
    width: 0.5em;
    height: 0.1em;
    top: 50%;
    left: 50%;
    transform: translate(-25%, -25%) rotate(-45deg);
  }
  /* expanded 상태: 아래 방향 chevron (∨) */
  .suffix-toggler[expanded]::before {
    transform: translate(-75%, 25%) rotate(-45deg);
  }
  .suffix-toggler[expanded]::after {
    transform: translate(-25%, 25%) rotate(45deg);
  }

  .suffix-chevron {
    font-size: 1em;
    margin-inline-start: 0.25em;
  }
  /* 하위 메뉴 표시(chevron-right)는 LTR 모양이다 — RTL 에서는 끝 쪽(왼쪽)을 가리켜야 한다. */
  :host(:dir(rtl)) .suffix-chevron {
    transform: scaleX(-1);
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

  .content {
    flex: 1 1 auto;
    /* The reflected align attribute is also HTML's legacy alignment attribute: the browser turns align=left on the host
       into a physical text-align: left that the text inherits. Say it here, in logical terms, so RTL mirrors. */
    text-align: start;
    line-height: 1.5;
    display: inline-block;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  /* inline submenu */
  .submenu {
    display: none;
  }
  .submenu[open] {
    display: block;
  }

  /* floating submenu (popover) */
  .popover {
    display: flex;
    flex-direction: column;
    padding: 4px;
    border: 1px solid var(--u-border-color, #E0E0E0);
    border-radius: var(--u-radius-md, 4px);
    background-color: var(--u-panel-bg-color, #FFFFFF);
    box-shadow: var(--u-shadow-md, 0 2px 8px rgba(0, 0, 0, 0.12), 0 1px 2px rgba(0, 0, 0, 0.05));
    transform: scale(0.8);
    transition: opacity var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1)), visibility 0s var(--u-duration-normal, 220ms), transform var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }
  .popover[open] {
    transform: scale(1);
    transition-delay: 0s;
  }
`;
