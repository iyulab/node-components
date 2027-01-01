import { css } from 'lit';

export const styles = css`
  :host {
    display: block;
    position: relative;
    min-block-size: 20rem;
    container-type: inline-size;
    color: var(--u-txt-color, #212121);
    font-family: var(--u-font-base);
    font-size: var(--u-density, 14px);
    line-height: 1.5;
  }

  /* 테두리 · 여백은 섀도 안 상자가 갖는다 — 호스트에 두면 소비 앱의 전역 리셋에 진다. */
  .base {
    /* 칸 폭 · 바둑판 칸 수 — 격자가 그릴 때 정한다. */
    --_columns: minmax(0, 1fr);
    --_tiles: 2;
    display: grid;
    grid-template: "tools" auto "pane" minmax(0, 1fr) "status" auto / minmax(0, 1fr);
    block-size: 100%;
    min-block-size: inherit;
    border: 1px solid var(--u-border-color, #E0E0E0);
    border-radius: var(--u-radius-lg, 6px);
    background-color: var(--u-panel-bg-color, #FFFFFF);
    overflow: hidden;
  }
  .base.with-tree {
    grid-template: "tools tools" auto "tree pane" minmax(0, 1fr) "tree status" auto / 16.5em minmax(0, 1fr);
  }

  .glyph {
    flex: none;
    inline-size: 1.25em;
    block-size: 1.25em;
  }
  .icon-back:dir(rtl) {
    transform: scaleX(-1);
  }

  /* ── 도구 줄 · 고른 것 줄 — 같은 자리에 겹쳐 서서 바뀔 때 목록이 움직이지 않는다 ── */
  .browse,
  .picked {
    grid-area: tools;
    display: flex;
    align-items: center;
    gap: var(--u-space-sm, 8px);
    min-inline-size: 0;
    min-block-size: 4em;
    padding-block: var(--u-space-sm, 8px);
    padding-inline: var(--u-space-md, 12px);
    border-block-end: 1px solid var(--u-border-color, #E0E0E0);
    background-color: var(--u-panel-bg-color, #FFFFFF);
  }
  .picked b {
    font-weight: 600;
    white-space: nowrap;
  }
  .space {
    flex: 1;
  }
  .has-picked .browse {
    visibility: hidden;
  }

  .path {
    flex: 0 1 auto;
    min-inline-size: 0;
  }
  .path ol {
    display: flex;
    align-items: center;
    margin: 0;
    padding: 0;
    list-style: none;
    min-inline-size: 0;
  }
  .path li {
    display: flex;
    align-items: center;
    flex: 0 1 auto;
    min-inline-size: 2.5em;
  }
  .path li:last-child {
    flex-shrink: 2;
  }
  .path li + li:not(.after-up)::before {
    content: "/";
    padding-inline: 2px;
    color: var(--u-txt-color-weak, #616161);
  }
  .path .up {
    display: none;
    min-inline-size: 0;
  }
  .step {
    all: unset;
    box-sizing: border-box;
    min-inline-size: max(24px, var(--u-target-size, 0px));
    min-block-size: max(2em, var(--u-target-size, 0px));
    padding: 4px 6px;
    border-radius: var(--u-radius-md, 4px);
    color: var(--u-txt-color-weak, #616161);
    overflow: hidden;
    text-overflow: ellipsis; /* ellipsis-ok: title carries the full text */
    white-space: nowrap;
  }
  button.step {
    cursor: pointer;
  }
  button.step:hover {
    background-color: var(--u-bg-color-hover, #F5F5F5);
    color: var(--u-txt-color, #212121);
  }
  .step[aria-current] {
    color: var(--u-txt-color, #212121);
    font-weight: 600;
  }
  .step:focus-visible {
    outline: 2px solid var(--u-focus-ring-color, #1565C0);
    outline-offset: -2px;
  }

  .find {
    flex: 0 1 16em;
    min-inline-size: 8em;
  }
  .view {
    display: inline-flex;
    flex: none;
    border: 1px solid var(--u-border-color-strong, #BDBDBD);
    border-radius: var(--u-radius-md, 4px);
    overflow: hidden;
  }
  .view button {
    all: unset;
    box-sizing: border-box;
    display: grid;
    place-items: center;
    inline-size: max(2.4em, var(--u-target-size, 0px));
    block-size: max(2.3em, var(--u-target-size, 0px));
    color: var(--u-icon-color, #616161);
    cursor: pointer;
  }
  .view button[aria-pressed="true"] {
    background-color: var(--u-bg-color-active, #EEEEEE);
    color: var(--u-txt-color, #212121);
  }
  .view button:focus-visible {
    outline: 2px solid var(--u-focus-ring-color, #1565C0);
    outline-offset: -2px;
  }
  .browse u-button,
  .picked u-button,
  .overflow {
    flex: none;
  }
  .overflow {
    display: none;
  }

  /* ── 폴더 나무 ── */
  .tree {
    grid-area: tree;
    overflow: auto;
    padding: var(--u-space-sm, 8px) var(--u-space-xs, 6px);
    border-inline-end: 1px solid var(--u-border-color, #E0E0E0);
    background-color: var(--u-bg-color-disabled, #FAFAFA);
  }
  u-tree-item::part(header) {
    border-radius: var(--u-radius-md, 4px);
  }
  u-tree-item .glyph {
    color: var(--u-icon-color, #616161);
  }

  /* 펼칠 것이 없는 마디도 펼침 표식의 자리를 비워 형제와 그림을 맞춘다. */
  u-tree-item.leaf::part(header)::before {
    content: "";
    flex: none;
    inline-size: 22px;
  }
  /* 옮길 곳으로 고를 수 없는 폴더 — 펼치기는 된다. */
  u-tree-item[aria-disabled="true"]::part(header) {
    opacity: 0.5;
    cursor: default;
  }

  /* ── 놓을 자리 ── */
  .drop-on.step,
  u-tree-item.drop-on::part(header),
  .item.drop-on {
    background-color: var(--u-primary-bg-color, #E3F2FD);
    box-shadow: inset 0 0 0 2px var(--u-primary-color-strong, #1565C0);
  }

  /* ── 목록 ── */
  .pane {
    grid-area: pane;
    position: relative;
    display: flex;
    flex-direction: column;
    min-block-size: 0;
    min-inline-size: 0;
  }
  .scroll {
    flex: 1;
    min-block-size: 0;
    overflow: auto;
    scroll-padding-block-start: 2.8em;
    /* 행을 갈아 끼울 때 브라우저가 자리를 고쳐 잡으면 우리의 계산과 다툰다. */
    overflow-anchor: none;
  }
  .scroll:focus-visible {
    outline-offset: -2px;
  }
  .notice {
    display: flex;
    align-items: flex-start;
    gap: var(--u-space-sm, 8px);
    padding: var(--u-space-sm, 8px) var(--u-space-md, 12px);
    background-color: var(--u-danger-bg-color, #FFEBEE);
    color: var(--u-danger-color-strong, #C62828);
  }
  .notice span {
    flex: 1;
  }
  .link {
    all: unset;
    box-sizing: border-box;
    flex: none;
    display: inline-flex;
    align-items: center;
    min-block-size: max(24px, var(--u-target-size, 0px));
    padding-inline: 4px;
    color: var(--u-link-txt-color, #1565C0);
    font-weight: 600;
    cursor: pointer;
  }
  .link:hover {
    text-decoration: underline;
  }
  .link:focus-visible {
    outline: 2px solid var(--u-focus-ring-color, #1565C0);
    outline-offset: -2px;
  }

  .line {
    display: grid;
    grid-template-columns: var(--_columns);
    align-items: center;
  }
  .head {
    position: sticky;
    inset-block-start: 0;
    z-index: 2;
    min-block-size: 2.6em;
    border-block-end: 1px solid var(--u-border-color, #E0E0E0);
    background-color: var(--u-bg-color-disabled, #FAFAFA);
    color: var(--u-txt-color-weak, #616161);
    font-weight: 600;
  }
  .cell {
    min-inline-size: 0;
    padding-inline: var(--u-space-md, 12px);
  }
  .cell.end {
    text-align: end;
  }
  .check {
    display: grid;
    place-items: center;
    padding-inline: 0;
    align-self: stretch;
  }
  .check input {
    inline-size: 1.15em;
    block-size: 1.15em;
    margin: 0;
    accent-color: var(--u-selection-color, #1976D2);
    cursor: pointer;
  }
  .sorter {
    all: unset;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-inline-size: 100%;
    min-block-size: max(24px, var(--u-target-size, 0px));
    cursor: pointer;
  }
  .sorter:focus-visible {
    outline: 2px solid var(--u-focus-ring-color, #1565C0);
    outline-offset: 2px;
  }
  [aria-sort] .sorter {
    color: var(--u-txt-color, #212121);
  }
  [aria-sort="ascending"] .glyph {
    transform: scaleY(-1);
  }

  .row {
    min-block-size: 3.15em;
    border-block-end: 1px solid var(--u-border-color-weak, #EEEEEE);
    color: var(--u-txt-color-weak, #616161);
    outline: none;
    user-select: none;
  }
  .row .meta {
    overflow: hidden;
    text-overflow: ellipsis; /* ellipsis-ok: title carries the full text */
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .item:hover {
    background-color: var(--u-bg-color-hover, #F5F5F5);
  }
  .item[aria-selected="true"] {
    background-color: var(--u-primary-bg-color, #E3F2FD);
  }
  .item:focus-visible {
    outline: 2px solid var(--u-focus-ring-color, #1565C0);
    outline-offset: -2px;
  }
  .item.cut {
    opacity: 0.5;
  }
  /* 고르기 칸과 줄 메뉴는 쓸 때 드러난다 — 포인터가 올라갈 수 없는 화면에서는 늘 보인다. */
  @media (hover: hover) {
    .item .check input,
    .item .menu {
      opacity: 0;
    }
    .item:hover :is(.check input, .menu),
    .item:focus-within :is(.check input, .menu),
    .item[aria-selected="true"] :is(.check input, .menu),
    .has-picked .item .check input {
      opacity: 1;
    }
  }

  .name {
    display: flex;
    align-items: center;
    gap: 0.7em;
    color: var(--u-txt-color, #212121);
  }
  .text {
    min-inline-size: 0;
    overflow: hidden;
  }
  .title {
    display: flex;
    align-items: center;
    gap: var(--u-space-sm, 8px);
    min-inline-size: 0;
  }
  .open {
    all: unset;
    box-sizing: border-box;
    min-inline-size: 0;
    padding-block: 2px;
    overflow: hidden;
    text-overflow: ellipsis; /* ellipsis-ok: title carries the full text */
    white-space: nowrap;
  }
  :is(a, button).open {
    display: inline-block; /* an anchor is inline by nature, where the two sizes below do nothing */
    min-inline-size: var(--u-target-size, 0);
    min-block-size: var(--u-target-size, 0);
    align-content: center;
    cursor: pointer;
  }
  :is(a, button).open:hover {
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  .open:focus-visible {
    outline: 2px solid var(--u-focus-ring-color, #1565C0);
    outline-offset: -2px;
  }
  .sub {
    display: none;
    color: var(--u-txt-color-weak, #616161);
    font-size: 0.9em;
    overflow: hidden;
    text-overflow: ellipsis; /* ellipsis-ok: title carries the full text */
    white-space: nowrap;
  }
  .location {
    color: var(--u-txt-color-weak, #616161);
    font-size: 0.86em;
    line-height: 1.35;
    overflow: hidden;
    text-overflow: ellipsis; /* ellipsis-ok: title carries the full text */
    white-space: nowrap;
  }
  .remark {
    flex: 0 99999 auto;
    min-inline-size: 3em;
    max-inline-size: 16em;
    padding: 1px 8px;
    border-radius: var(--u-radius-pill, 9999px);
    background-color: var(--u-bg-color-active, #EEEEEE);
    color: var(--u-txt-color-weak, #616161);
    font-size: 0.86em;
    overflow: hidden;
    text-overflow: ellipsis; /* ellipsis-ok: title carries the full text */
    white-space: nowrap;
  }
  .title .glyph {
    inline-size: 1.05em;
    block-size: 1.05em;
    color: var(--u-icon-color, #616161);
  }

  .badge {
    display: grid;
    place-items: center;
    flex: none;
    inline-size: 2em;
    block-size: 2em;
    border-radius: var(--u-radius-lg, 6px);
    background-color: var(--u-bg-color-active, #EEEEEE);
    color: var(--u-txt-color-weak, #616161);
  }
  .badge i {
    font-size: 0.65em;
    font-style: normal;
    font-weight: 700;
    line-height: 1;
  }
  .badge[color="blue"] { background-color: var(--u-blue-0, #E3F2FD); color: var(--u-blue-800, #1565C0); }
  .badge[color="red"] { background-color: var(--u-red-0, #FFEBEE); color: var(--u-red-900, #B71C1C); }
  .badge[color="green"] { background-color: var(--u-green-0, #E8F5E9); color: var(--u-green-900, #1B5E20); }
  .badge[color="orange"] { background-color: var(--u-orange-0, #FFF3E0); color: var(--u-orange-1000, #8C3100); }
  .badge[color="purple"] { background-color: var(--u-purple-0, #F3E5F5); color: var(--u-purple-800, #6A1B9A); }

  .menu {
    all: unset;
    box-sizing: border-box;
    display: grid;
    place-items: center;
    inline-size: max(2.15em, 24px, var(--u-target-size, 0px));
    block-size: max(2.15em, 24px, var(--u-target-size, 0px));
    border-radius: var(--u-radius-md, 4px);
    color: var(--u-icon-color, #616161);
    cursor: pointer;
  }
  .menu:hover {
    background-color: var(--u-bg-color-active, #EEEEEE);
  }
  .menu:focus-visible {
    outline: 2px solid var(--u-focus-ring-color, #1565C0);
    outline-offset: -2px;
  }
  .cell.last {
    padding-inline: 0;
    justify-self: center;
  }

  /* ── 제자리 이름 바꾸기 ── */
  .rename {
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex: 1;
    min-inline-size: 0;
    padding-block: 6px;
  }
  .rename input {
    box-sizing: border-box;
    inline-size: 100%;
    block-size: 2.2em;
    padding-inline: 0.6em;
    border: 1px solid var(--u-input-border-color-focus, #1565C0);
    border-radius: var(--u-radius-md, 4px);
    background-color: var(--u-panel-bg-color, #FFFFFF);
    color: inherit;
    font: inherit;
  }
  .rename input:focus-visible {
    outline: 1px solid var(--u-focus-ring-color, #1565C0);
    outline-offset: 0;
  }
  .rename input[aria-invalid="true"] {
    border-color: var(--u-input-border-color-invalid, #C62828);
    outline-color: var(--u-input-border-color-invalid, #C62828);
  }
  .rename small {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    font-size: 0.86em;
    color: var(--u-txt-color-weak, #616161);
  }
  .problem {
    color: var(--u-danger-color-strong, #C62828) !important;
  }
  .item.renaming {
    background-color: var(--u-panel-bg-color, #FFFFFF);
  }
  .renaming .name {
    grid-column: 2 / -1;
  }

  /* ── 올리는 중 ── */
  .upload {
    grid-template-columns: max(2.75em, var(--u-target-size, 0px)) minmax(0, 1fr) minmax(0, 1fr) auto;
    background-color: var(--u-bg-color-disabled, #FAFAFA);
  }
  .upload .state {
    display: flex;
    align-items: center;
    gap: 2px var(--u-space-sm, 8px);
    /* 까닭과 진행은 자르지 않고 줄을 바꾼다. */
    flex-wrap: wrap;
    white-space: normal;
  }
  .upload u-progress-bar {
    flex: 1 1 5em;
    inline-size: auto;
  }
  .upload .state span {
    flex: 0 1 auto;
    font-variant-numeric: tabular-nums;
  }
  .upload .last {
    justify-self: end;
    padding-inline-end: var(--u-space-sm, 8px);
  }

  /* ── 바둑판 ── */
  .tiles {
    display: grid;
    grid-template-columns: repeat(var(--_tiles), minmax(0, 1fr));
    gap: 12px;
    padding-block-end: 12px;
    padding-inline: 14px;
  }
  .tiles:first-child {
    padding-block-start: 14px;
  }
  .tile {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--u-space-xs, 6px);
    min-inline-size: 0;
    padding: 10px;
    border: 1px solid var(--u-border-color, #E0E0E0);
    border-radius: var(--u-radius-xl, 8px);
    outline: none;
    user-select: none;
  }
  .tile[aria-selected="true"] {
    border-color: var(--u-primary-color-strong, #1565C0);
  }
  .thumb {
    display: grid;
    place-items: center;
    aspect-ratio: 4 / 3;
    border-radius: var(--u-radius-lg, 6px);
    background-color: var(--u-bg-color-hover, #F5F5F5);
    overflow: hidden;
  }
  .thumb img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
  }
  .thumb .badge {
    font-size: 1.7em;
  }
  .tile .title {
    color: var(--u-txt-color, #212121);
    font-weight: 500;
  }
  .tile .title .open {
    flex: 0 1 auto;
  }
  .tile .sub {
    display: block;
  }
  .tile .remark {
    align-self: flex-start;
    max-inline-size: 100%;
  }
  .tile .check,
  .tile .menu {
    position: absolute;
    inset-block-start: 12px;
  }
  .tile .check {
    inset-inline-start: 12px;
    inline-size: max(2.2em, var(--u-target-size, 0px));
    block-size: max(2.2em, var(--u-target-size, 0px));
  }
  .tile .menu {
    inset-inline-end: 12px;
    background-color: var(--u-panel-bg-color, #FFFFFF);
  }
  .tile .rename {
    padding-block: 0;
  }

  /* ── 빈 · 없음 · 오류 · 로딩 ── */
  .blank {
    display: grid;
    place-items: center;
    min-block-size: 100%;
    padding: var(--u-space-2xl, 24px);
    text-align: center;
  }
  .blank > div {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--u-space-sm, 8px);
    max-inline-size: 28em;
  }
  .blank.dashed > div {
    padding: 2em 2.6em;
    border: 2px dashed var(--u-border-color-strong, #BDBDBD);
    border-radius: var(--u-radius-3xl, 16px);
  }
  .blank .big {
    display: grid;
    place-items: center;
    inline-size: 4em;
    block-size: 4em;
    border-radius: var(--u-radius-3xl, 16px);
    background-color: var(--u-bg-color-hover, #F5F5F5);
    color: var(--u-icon-color, #616161);
  }
  .blank .big .glyph {
    inline-size: 2em;
    block-size: 2em;
  }
  .blank.failed .big {
    background-color: var(--u-danger-bg-color, #FFEBEE);
    color: var(--u-danger-color-strong, #C62828);
  }
  .blank strong {
    font-size: 1.15em;
  }
  .blank p {
    margin: 0;
    color: var(--u-txt-color-weak, #616161);
  }
  .blank .acts {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--u-space-sm, 8px);
    margin-block-start: 4px;
  }
  .rest {
    display: flex;
    justify-content: center;
    padding: var(--u-space-md, 12px);
    color: var(--u-txt-color-weak, #616161);
  }

  .overlay {
    position: absolute;
    inset: 8px;
    z-index: 5;
    display: grid;
    place-items: center;
    border: 2px dashed var(--u-primary-color-strong, #1565C0);
    border-radius: var(--u-radius-2xl, 12px);
    background-color: color-mix(in srgb, var(--u-primary-bg-color, #E3F2FD) 85%, transparent);
    pointer-events: none;
  }
  .overlay div {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 18px 24px;
    border-radius: var(--u-radius-2xl, 12px);
    background-color: var(--u-panel-bg-color, #FFFFFF);
    box-shadow: var(--u-shadow-lg, 0 4px 12px rgba(0, 0, 0, 0.16), 0 2px 4px rgba(0, 0, 0, 0.06));
    text-align: center;
  }
  .overlay .glyph {
    inline-size: 2em;
    block-size: 2em;
    color: var(--u-primary-color-strong, #1565C0);
  }
  .overlay span {
    color: var(--u-txt-color-weak, #616161);
  }

  /* ── 바닥 줄 ── */
  .status {
    grid-area: status;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px var(--u-space-md, 12px);
    min-block-size: 2.6em;
    padding: 6px var(--u-space-md, 12px);
    border-block-start: 1px solid var(--u-border-color, #E0E0E0);
    background-color: var(--u-bg-color-disabled, #FAFAFA);
    color: var(--u-txt-color-weak, #616161);
    font-size: 0.86em;
  }
  .status > span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .keys {
    margin-inline-start: auto;
    flex-wrap: wrap;
  }
  kbd {
    display: inline-block;
    min-inline-size: 1.6em;
    padding-inline: 0.35em;
    border: 1px solid var(--u-border-color, #E0E0E0);
    border-radius: var(--u-radius-sm, 3px);
    background-color: var(--u-panel-bg-color, #FFFFFF);
    font: inherit;
    font-size: 0.92em;
    text-align: center;
  }

  /* ── 메뉴 · 대화상자 ── */
  u-menu {
    min-inline-size: 15em;
  }
  u-menu .danger {
    color: var(--u-danger-color-strong, #C62828);
  }
  u-menu kbd {
    margin-inline-start: 1.5em;
  }
  .dialog::part(panel) {
    inline-size: min(34em, 100% - 24px);
    max-inline-size: none;
  }
  .dialog p {
    margin: 0;
    color: var(--u-txt-color-weak, #616161);
  }
  .dialog ul {
    margin: 0;
    padding-inline-start: 1.3em;
    color: var(--u-txt-color-weak, #616161);
  }
  .dialog .acts {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--u-space-sm, 8px);
  }
  .dialog .content {
    display: flex;
    flex-direction: column;
    gap: var(--u-space-md, 12px);
  }
  .picker {
    max-block-size: 20em;
    overflow: auto;
    padding: 6px;
    border: 1px solid var(--u-border-color, #E0E0E0);
    border-radius: var(--u-radius-xl, 8px);
  }
  .dialog .notice {
    border-radius: var(--u-radius-xl, 8px);
  }
  .ghost {
    position: absolute;
    inset-block-start: -9999px; /* -100px 는 요소 위에 내용이 있는 화면에서 그 내용 위에 보인다 */
    inset-inline-start: 0;
    padding: 6px 10px;
    border-radius: var(--u-radius-xl, 8px);
    background-color: var(--u-bg-color-inverse, #212121);
    color: var(--u-txt-color-inverse, #FFFFFF);
    font-weight: 600;
    white-space: nowrap;
  }
  .ghost:empty {
    display: none;
  }
  .sr {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* ── 좁은 자리 — 화면이 아니라 이 요소의 폭으로 가른다 ── */
  @container (max-width: 760px) {
    .base.with-tree {
      grid-template: "tools" auto "pane" minmax(0, 1fr) "status" auto / minmax(0, 1fr);
    }
    .tree,
    .status .keys {
      display: none;
    }
  }
  @container (max-width: 600px) {
    .path li:not(.up, :last-child) {
      display: none;
    }
    .path .up {
      display: flex;
      flex: none;
    }
    .path li + li::before {
      content: none !important;
    }
    .view,
    .find:not(.shown),
    .make {
      display: none;
    }
    .browse {
      flex-wrap: wrap;
    }
    .find.shown {
      order: 9;
      flex-basis: 100%;
    }
    .overflow {
      display: inline-flex;
    }
    .has-picked .browse {
      visibility: visible;
    }
    .picked {
      grid-area: status;
      z-index: 3;
      flex-wrap: wrap;
      border-block: 1px solid var(--u-border-color, #E0E0E0);
      border-block-end: 0;
      box-shadow: var(--u-shadow-lg, 0 4px 12px rgba(0, 0, 0, 0.16), 0 2px 4px rgba(0, 0, 0, 0.06));
    }
    .picked u-button {
      font-size: 1.1em;
    }
    .picked u-button > :first-child:has(+ .label) {
      margin-inline-end: -0.5em;
    }
    .picked .label {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .head,
    .row .meta:not(.state) {
      display: none;
    }
    .row {
      grid-template-columns: max(2.75em, var(--u-target-size, 0px)) minmax(0, 1fr) max(3em, var(--u-target-size, 0px));
      min-block-size: 4em;
    }
    .item .sub {
      display: block;
    }
    .upload {
      grid-template-columns: max(2.75em, var(--u-target-size, 0px)) minmax(0, 1fr) auto;
      padding-block: 8px;
    }
    .upload .name {
      grid-column: 2 / -1;
    }
    .upload .state {
      grid-column: 2;
    }
  }

  @media (forced-colors: active) {
    .item[aria-selected="true"],
    .drop-on {
      outline: 2px solid Highlight;
      outline-offset: -2px;
    }
    .item:focus-visible {
      outline: 3px solid CanvasText;
      outline-offset: -3px;
    }
    .view button[aria-pressed="true"] {
      outline: 2px solid Highlight;
      outline-offset: -2px;
    }
  }
`;
