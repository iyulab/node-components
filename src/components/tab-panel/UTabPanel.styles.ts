import { css } from "lit";

export const styles = css`
  :host {
    --tab-panel-color: var(--u-primary-color-strong, #1565C0);
  }

  :host {
    display: flex;
    color: var(--u-txt-color, #212121);
    font-size: inherit;
    font-family: var(--u-font-base);
  }
  :host([disabled]) {
    pointer-events: none;
    opacity: 0.6;
  }
  :host([placement="top"]) { flex-direction: column; }
  :host([placement="bottom"]) { flex-direction: column-reverse; }
  :host([placement="left"]) { flex-direction: row; }
  :host([placement="right"]) { flex-direction: row-reverse; }

  .header {
    min-height: 0;
    display: flex;
    align-items: stretch;
  }
  :host([placement="top"]) .header,
  :host([placement="bottom"]) .header {
    flex-direction: row;
  }
  :host([placement="left"]) .header,
  :host([placement="right"]) .header {
    flex-direction: column;
  }

  .nav {
    position: relative;
    background-color: transparent;
    display: flex;
    align-items: stretch;
    flex: 0 1 auto;
    min-width: 0;
    min-height: 0;
    scrollbar-width: none;
    scrollbar-color: transparent transparent;
  }
  :host([placement="top"]) .nav,
  :host([placement="bottom"]) .nav {
    flex-direction: row;
    overflow-x: auto;
    overflow-y: hidden;
  }
  :host([placement="left"]) .nav,
  :host([placement="right"]) .nav {
    flex-direction: column;
    overflow-x: hidden;
    overflow-y: auto;
  }

  .toolbar {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex: 1 0 auto;
  }
  :host([placement="top"]) .toolbar,
  :host([placement="bottom"]) .toolbar {
    flex-direction: row;
  }
  :host([placement="left"]) .toolbar,
  :host([placement="right"]) .toolbar {
    flex-direction: column;
  }

  .content {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }

  /* Appearance: line */

  :host([appearance="line"]) ::slotted(u-tab[active]) {
    position: relative;
    color: var(--tab-panel-color);
  }
  :host([appearance="line"]) ::slotted(u-tab[active])::after {
    content: '';
    position: absolute;
    background-color: var(--tab-panel-color);
  }

  :host([appearance="line"][placement="top"]) .header {
    border-bottom: 1px solid var(--u-border-color, #E0E0E0);
  }
  :host([appearance="line"][placement="top"]) ::slotted(u-tab[active])::after {
    height: 2px;
    bottom: 0;
    inset-inline: 0;
  }

  :host([appearance="line"][placement="bottom"]) .header {
    border-top: 1px solid var(--u-border-color, #E0E0E0);
  }
  :host([appearance="line"][placement="bottom"]) ::slotted(u-tab[active])::after {
    height: 2px;
    top: 0;
    inset-inline: 0;
  }

  /* physical-ok: placement names a screen side (left / right), not a reading direction */
  :host([appearance="line"][placement="left"]) .header {
    border-right: 1px solid var(--u-border-color, #E0E0E0);
  }
  :host([appearance="line"][placement="left"]) ::slotted(u-tab[active])::after {
    width: 2px;
    right: 0;
    top: 0;
    bottom: 0;
  }

  /* physical-ok: placement names a screen side (left / right), not a reading direction */
  :host([appearance="line"][placement="right"]) .header {
    border-left: 1px solid var(--u-border-color, #E0E0E0);
  }
  :host([appearance="line"][placement="right"]) ::slotted(u-tab[active])::after {
    width: 2px;
    left: 0;
    top: 0;
    bottom: 0;
  }

  /* Appearance: card */

  :host([appearance="card"]) ::slotted(u-tab) {
    background-color: var(--u-neutral-100, #F5F5F5);
  }
  :host([appearance="card"]) ::slotted(u-tab[active]) {
    color: var(--u-txt-color, #212121);
    background-color: var(--u-neutral-0, #FFFFFF);
  }

  /* 탭의 테두리는 탭이 자기 섀도 안(.base)에서 그린다 — 폭 · 색만 넘긴다(::slotted 에 둔 테두리는 문서의 전역 리셋에 진다). */
  :host([appearance="card"]) ::slotted(u-tab) {
    --_tab-border-color: var(--u-border-color, #E0E0E0);
  }
  :host([appearance="card"][placement="top"]) ::slotted(u-tab) {
    --_tab-border-width: 0 1px 1px 0;
  }
  :host([appearance="card"][placement="top"]) ::slotted(u-tab[active]) {
    --_tab-border-width: 0 1px 0 0;
  }

  :host([appearance="card"][placement="bottom"]) ::slotted(u-tab) {
    --_tab-border-width: 1px 1px 0 0;
  }
  :host([appearance="card"][placement="bottom"]) ::slotted(u-tab[active]) {
    --_tab-border-width: 0 1px 0 0;
  }

  :host([appearance="card"][placement="left"]) ::slotted(u-tab) {
    --_tab-border-width: 0 1px 1px 0;
  }
  :host([appearance="card"][placement="left"]) ::slotted(u-tab[active]) {
    --_tab-border-width: 0 0 1px 0;
  }

  :host([appearance="card"][placement="right"]) ::slotted(u-tab) {
    --_tab-border-width: 0 0 1px 1px;
  }
  :host([appearance="card"][placement="right"]) ::slotted(u-tab[active]) {
    --_tab-border-width: 0 0 1px 0;
  }

  /* Appearance: pill */

  :host([appearance="pill"]) .nav {
    gap: 0.25em;
    padding: 0.25em;
    background-color: var(--u-neutral-100, #F5F5F5);
    border-radius: var(--u-radius-xl, 8px);
  }
  :host([appearance="pill"]) ::slotted(u-tab) {
    --_tab-border-width: 1px;
    border-radius: var(--u-radius-lg, 6px);
  }
  :host([appearance="pill"]) ::slotted(u-tab[active]) {
    --_tab-border-color: var(--u-border-color, #E0E0E0);
    background-color: var(--u-neutral-0, #FFFFFF);
    box-shadow: var(--u-shadow-sm, 0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 1px rgba(0, 0, 0, 0.04));
  }

  /* Appearance: plain */

  :host([appearance="plain"]) .nav {
    gap: 0.25em;
  }
  :host([appearance="plain"]) ::slotted(u-tab[active]) {
    color: var(--tab-panel-color);
    font-weight: 600;
  }
`;
