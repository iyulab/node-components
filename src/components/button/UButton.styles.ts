import { css } from "lit";

export const styles = css`
  :host {
    /* --btn-color 하나만 정해지면 hover/active/soft/outline 톤이 전부 자동 파생 */
    --btn-color: var(--u-primary-color, #1976D2);

    /* ★색 슬롯이 셋인 이유 — 같은 색이 세 자리에서 요구가 다르다.
       시트의 역할 층이 이미 이 구분을 갖고 있어(-color = 면 · -strong = 바탕 위 글자 ·
       -txt-color = 면 위 글자) 슬롯 이름을 그 어법에 1:1 로 맞춘다.

         --btn-color         면(solid 배경 · 테두리 · surface 혼합의 원료)
         --btn-txt-color     그 면 **위**의 글자   ← solid
         --btn-color-strong  바탕 **위**의 글자    ← link

       ⚠셋을 하나로 접으면 다크에서 깨진다: 바탕(#121212)과 on-color(#FFFFFF)가 정반대라
       한 단이 둘을 맡을 수 없다(Cycle 141 실측 — 다크 primary 면 6.09 ✓ / 바탕 3.07 ✗).
       장식 축(color="purple" 등)은 세 슬롯이 종전 값으로 수렴하므로 렌더가 변하지 않는다. */
    --btn-txt-color: #fff;
    --btn-color-strong: var(--btn-color);

    /* ★상태 파생의 방향 — 계약은 «hover·active 가 쉼과 구별된다» 이지 «어두워진다» 가 아니다.
       이미 검정에 가까운 색(잉크 primary #18191B)을 검정 쪽으로 섞으면 움직일 자리가 없다(hover 대비 ≈1.05:1).
       그래서 OKLab 명도 0.4 미만인 색은 흰색 쪽으로, 나머지는 종전대로 검정 쪽으로 섞는다 — 중간·밝은 색의 외형은 그대로다.
       상대 색 문법이 없는 브라우저는 종전 방향(검정)을 쓴다. */
    --_btn-state-ink: black;
    --_btn-strong-state-ink: black;
    --btn-color-strong-hover: color-mix(in srgb, var(--btn-color-strong) 85%, var(--_btn-strong-state-ink));
    --btn-color-strong-active: color-mix(in srgb, var(--btn-color-strong) 70%, var(--_btn-strong-state-ink));

    --btn-color-hover: color-mix(in srgb, var(--btn-color) 85%, var(--_btn-state-ink));
    --btn-color-active: color-mix(in srgb, var(--btn-color) 70%, var(--_btn-state-ink));
    --btn-color-surface: color-mix(in srgb, var(--btn-color) 12%, var(--u-bg-color, #FFFFFF));
    --btn-color-surface-hover: color-mix(in srgb, var(--btn-color) 22%, var(--u-bg-color, #FFFFFF));
    --btn-color-surface-active: color-mix(in srgb, var(--btn-color) 32%, var(--u-bg-color, #FFFFFF));
    --btn-color-border: color-mix(in srgb, var(--btn-color) 45%, var(--u-bg-color, #FFFFFF));
    --btn-color-border-hover: color-mix(in srgb, var(--btn-color) 60%, var(--u-bg-color, #FFFFFF));
    --btn-color-border-active: color-mix(in srgb, var(--btn-color) 75%, var(--u-bg-color, #FFFFFF));
    --btn-color-outline-hover: color-mix(in srgb, var(--btn-color) 6%, var(--u-bg-color, #FFFFFF));
    --btn-color-outline-active: color-mix(in srgb, var(--btn-color) 12%, var(--u-bg-color, #FFFFFF));
  }

  @supports (color: oklch(from red l c h)) {
    :host {
      /* 명도 0.4 를 경계로 흰색(1) 또는 검정(0) — clamp 가 계단 함수를 만든다. */
      --_btn-state-ink: oklch(from var(--btn-color) clamp(0, (0.4 - l) * 1000, 1) 0 0);
      --_btn-strong-state-ink: oklch(from var(--btn-color-strong) clamp(0, (0.4 - l) * 1000, 1) 0 0);
    }
  }

  :host {
    position: relative;
    display: inline-flex;

    font-size: var(--u-density, 14px);
    font-weight: 500;
    line-height: 1.5;
    border-radius: var(--u-radius-lg, 6px);
    background-color: transparent;

    transition: all var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
    /* 호스트는 자르지 않는다 — 포커스 링(안쪽 button/a 의 outline, offset 2px)이 호스트 상자 바깥에 그려진다.
       2.35.1 까지 여기 overflow: hidden 이 있어 링이 통째로 잘렸다(WCAG 2.4.7). 자르기는 안쪽 상자가 한다. */
    user-select: none;
    cursor: pointer;
  }

  /* === Role tokens (의미 축) ===
     color="danger" 는 *"위험한 동작"* 을 뜻하고, 그 색이 무엇인지는 소비자의 역할 토큰이
     정한다. 장식 축과 반대로 **리브랜딩을 따라오고**, 대비 계약(token-contrast.test.ts)이
     지키는 짝을 그대로 물려받는다.

     ★장식 램프(shade-600)로 해석하면 안 된다 — 라이트에서 그 단 위의 흰 글자는 8색 중
     6색이 AA 미달이다(green 3.30 · orange 2.37 · cyan 2.74 …). 역할 값을 쓰는 이유가
     *의미 이름*인데 그 대가로 대비를 잃으면 앞뒤가 맞지 않는다. */
  /* 기본(색 미지정)도 이 경로다 — color 는 기본값을 반영하지 않는다(UButton.ts 참조). */
  :host(:not([color])),
  :host([color="primary"]) {
    --btn-color: var(--u-primary-color, #1976D2);
    --btn-color-strong: var(--u-primary-color-strong, #1565C0);
    --btn-txt-color: var(--u-primary-txt-color, #FFFFFF);
    --btn-color-surface: var(--u-primary-bg-color, #E3F2FD);
  }
  :host([color="info"]) {
    --btn-color: var(--u-info-color, #1976D2);
    --btn-color-strong: var(--u-info-color-strong, #1565C0);
    --btn-txt-color: var(--u-info-txt-color, #FFFFFF);
    --btn-color-surface: var(--u-info-bg-color, #E3F2FD);
  }
  :host([color="secondary"]) {
    --btn-color: var(--u-secondary-color, #8E24AA);
    --btn-color-strong: var(--u-secondary-color-strong, #7B1FA2);
    --btn-txt-color: var(--u-secondary-txt-color, #FFFFFF);
    --btn-color-surface: var(--u-secondary-bg-color, #F3E5F5);
  }
  :host([color="success"]) {
    --btn-color: var(--u-success-color, #2E7D32);
    --btn-color-strong: var(--u-success-color-strong, #1B5E20);
    --btn-txt-color: var(--u-success-txt-color, #FFFFFF);
    --btn-color-surface: var(--u-success-bg-color, #E8F5E9);
  }
  :host([color="warning"]) {
    --btn-color: var(--u-warning-color, #FDD835);
    --btn-color-strong: var(--u-warning-color-strong, #8A4A00);
    --btn-txt-color: var(--u-warning-txt-color, #000000);
    --btn-color-surface: var(--u-warning-bg-color, #FFF59D);
  }
  :host([color="danger"]) {
    --btn-color: var(--u-danger-color, #D32F2F);
    --btn-color-strong: var(--u-danger-color-strong, #C62828);
    --btn-txt-color: var(--u-danger-txt-color, #FFFFFF);
    --btn-color-surface: var(--u-danger-bg-color, #FFEBEE);
  }

  /* 역할 축의 link 는 쉬는 상태가 **이미 대비로 선택된 단**(-strong)이라 더 어둡게 하면
     계약을 벗어난다. 강조는 밑줄이 맡는다 — neutral link 가 쓰는 어법과 같다.
     장식 축은 종전대로 혼합 파생을 유지한다.

     ★soft 면도 같은 이유로 역할 층에서 읽는다 — --u-{role}-bg-color 는 «그 위 본문 대비가
     보증된 유채색 표면» 이고, 태그·알림의 soft 가 이미 그 토큰을 쓴다. 혼합 12% 로 두면 같은
     «soft warning» 이 태그와 버튼에서 다른 면이 되고(노랑 12% 는 거의 흰색), 다크 짝도 따로
     놀았다. hover/active 는 그 면 위에 면 색을 더 섞어 진해지는 방향으로 파생한다. */
  :host(:not([color])),
  :host([color="primary"]),
  :host([color="secondary"]),
  :host([color="info"]),
  :host([color="success"]),
  :host([color="warning"]),
  :host([color="danger"]) {
    --btn-color-strong-hover: var(--btn-color-strong);
    --btn-color-strong-active: var(--btn-color-strong);
    --btn-color-surface-hover: color-mix(in srgb, var(--btn-color) 18%, var(--btn-color-surface));
    --btn-color-surface-active: color-mix(in srgb, var(--btn-color) 30%, var(--btn-color-surface));
  }

  /* === Color tokens (장식 축) === */
  /* neutral — 무채색 버튼. 면 = 중립 램프 700, 그 위 글자 = 반전 글자, 바탕 위 글자 = 본문색.
     (2.0 전에는 neutral 이 «기본 = 브랜드 경로»였다 — 같은 낱말이 배지·체크박스에서는 회색이라
     뜻이 정반대였다. 브랜드는 이제 primary 다.) */
  :host([color="neutral"]) {
    --btn-color: var(--u-neutral-700, #616161);
    --btn-txt-color: var(--u-txt-color-inverse, #FFFFFF);
    --btn-color-strong: var(--u-txt-color, #212121);
  }

  :host([color="blue"])   { --btn-color: var(--u-blue-600, #1E88E5); }
  :host([color="green"])  { --btn-color: var(--u-green-600, #43A047); }
  :host([color="red"])    { --btn-color: var(--u-red-600, #E53935); }
  :host([color="orange"]) { --btn-color: var(--u-orange-600, #FB8C00); }
  :host([color="teal"])   { --btn-color: var(--u-teal-600, #00897B); }
  :host([color="cyan"])   { --btn-color: var(--u-cyan-600, #00ACC1); }
  :host([color="purple"]) { --btn-color: var(--u-purple-600, #8E24AA); }
  :host([color="pink"])   { --btn-color: var(--u-pink-600, #D81B60); }

  /* === Size ===
   *
   * ★**크기 축은 font-size 하나로 움직인다** — 여백·최소높이가 전부 em 이라 비례로 따라온다.
   *   이것은 결손이 아니라 설계다: 폼·인라인 요소의 여백은 상속된 font-size 에 비례하는 것이
   *   의도이며(--u-space-* 는 컨테이너/오버레이의 레이아웃 여백 축이라 여기 닿지 않는다),
   *   px 계단을 따로 두면 두 축이 갈라진다.
   *
   * ⚠**그런데 두 값이 그 비례에서 빠져 있었다** (1.20.0 에서 해소):
   *   ⑴ 가로 여백이 세로와 **같은 0.5em** 이라 글자가 테두리에 붙었다(실측 md 7px/7px).
   *   ⑵ min-height 가 **없어서** 아이콘만 든 버튼이 글자 버튼과 높이가 달랐다 —
   *      실측: 같은 size 인데 md 아이콘 32px vs 글자 37px. 툴바에서 5px 어긋난다.
   *      그리고 아이콘 버튼의 계단(30/32/34)이 글자 버튼(32/37/42)과 기울기가 달라
   *      size 를 올릴수록 어긋남이 커졌다.
   *
   * sm·lg 도 --u-density 에 비례한다(× 6/7 · × 8/7 — 기본 밀도 14px 에서 12·16px). 종전에는 리터럴이라
   *   밀도를 키운 화면(현장·터치 모드)에서 기본 크기만 커지고 작은 버튼은 12px 에 남았다. 명시한 size 는
   *   «단 안의 상대 위치» 를 고른 것이지 절대 크기를 고른 것이 아니다.
   */
  :host([size="sm"]) {
    /* 밀도 단에 비례 — 기본 밀도 14px 에서 12px. */
    font-size: calc(var(--u-density, 14px) * 6 / 7);
  }
  :host([size="lg"]) {
    /* 밀도 단에 비례 — 기본 밀도 14px 에서 16px. */
    font-size: calc(var(--u-density, 14px) * 8 / 7);
  }

  /* === States === */
  :host(:where(:not(:disabled)):active) {
    transform: translateY(1px);
  }
  :host(:disabled) {
    opacity: 0.5;
    pointer-events: none;
    cursor: not-allowed;
  }
  /* 이유가 있는 꺼짐은 포인터와 초점이 닿아야 이유를 보인다 — 누르기는 컴포넌트가 막는다. 흐림은 호스트가 아니라
     면 · 테두리 · 글자에 준다: 호스트의 opacity 는 안의 도움말과 초점 링까지 흐린다. */
  :host(:disabled[disabled-reason]:not([disabled-reason=""]):not([loading])) {
    opacity: 1;
    pointer-events: auto;
  }
  :host(:disabled[disabled-reason]:not([disabled-reason=""]):not([loading])) .content,
  :host(:disabled[disabled-reason]:not([disabled-reason=""]):not([loading])) .affix {
    opacity: 0.5;
  }
  /* solid 의 글자는 면 위의 색이라 글자를 투명하게 하면 더 흐려진다 — 보통의 꺼진 단추처럼 바탕과 섞은 색을 쓴다. */
  :host([appearance="solid"]:disabled[disabled-reason]:not([disabled-reason=""]):not([loading])) {
    color: color-mix(in srgb, var(--btn-txt-color) 50%, var(--u-bg-color, #FFFFFF));
    background-color: color-mix(in srgb, var(--btn-color) 50%, transparent);
    --btn-border-color: transparent;
  }
  :host([appearance="solid"]:disabled[disabled-reason]:not([disabled-reason=""]):not([loading])) .content,
  :host([appearance="solid"]:disabled[disabled-reason]:not([disabled-reason=""]):not([loading])) .affix {
    opacity: 1;
  }
  :host([appearance="soft"]:disabled[disabled-reason]:not([disabled-reason=""]):not([loading])) {
    background-color: color-mix(in srgb, var(--btn-color-surface) 50%, transparent);
  }
  :host([appearance="outlined"]:disabled[disabled-reason]:not([disabled-reason=""]):not([loading])) {
    --btn-border-color: color-mix(in srgb, var(--btn-color-border) 50%, transparent);
  }
  :host(:disabled[disabled-reason]) button,
  :host(:disabled[disabled-reason]) a {
    cursor: not-allowed;
  }
  @media (forced-colors: active) {
    :host(:disabled) button[aria-disabled="true"],
    :host(:disabled) a[aria-disabled="true"] {
      color: GrayText;
    }
  }
  :host([loading]) {
    opacity: 0.8;
    pointer-events: none;
    cursor: wait;
  }
  :host([loading]) button,
  :host([loading]) a {
    visibility: hidden;
  }
  :host([rounded]) {
    border-radius: var(--u-radius-pill, 9999px);
  }
  :host([has-spinner]) u-spinner {
    display: none;
  }

  /* === Appearance === */

  /* solid: 강한 채움 (기본) */
  :host([appearance="solid"]) {
    color: var(--btn-txt-color);
    background-color: var(--btn-color);
    --btn-border-color: var(--btn-color);
  }
  :host([appearance="solid"]:where(:not(:disabled)):hover) {
    background-color: var(--btn-color-hover);
    --btn-border-color: var(--btn-color-hover);
  }
  :host([appearance="solid"]:where(:not(:disabled)):active) {
    background-color: var(--btn-color-active);
    --btn-border-color: var(--btn-color-active);
  }

  /* soft: 옅은 틴트 면, 테두리 없음 */
  :host([appearance="soft"]) {
    color: var(--u-txt-color, #212121);
    background-color: var(--btn-color-surface);
    --btn-border-color: transparent;
  }
  :host([appearance="soft"]:where(:not(:disabled)):hover) {
    background-color: var(--btn-color-surface-hover);
  }
  :host([appearance="soft"]:where(:not(:disabled)):active) {
    background-color: var(--btn-color-surface-active);
  }

  /* outlined: 경계만 */
  :host([appearance="outlined"]) {
    color: var(--u-txt-color, #212121);
    --btn-border-color: var(--btn-color-border);
    background-color: transparent;
  }
  :host([appearance="outlined"]:where(:not(:disabled)):hover) {
    --btn-border-color: var(--btn-color-border-hover);
    background-color: var(--btn-color-outline-hover);
  }
  :host([appearance="outlined"]:where(:not(:disabled)):active) {
    --btn-border-color: var(--btn-color-border-active);
    background-color: var(--btn-color-outline-active);
  }

  /* plain: 외형 없음 (chromeless) */
  :host([appearance="plain"]) {
    color: var(--u-txt-color, #212121);
    --btn-border-color: transparent;
    background-color: transparent;
  }
  :host([appearance="plain"]:where(:not(:disabled)):hover) {
    background-color: var(--u-bg-color-hover, #F5F5F5);
  }
  :host([appearance="plain"]:where(:not(:disabled)):active) {
    background-color: var(--u-bg-color-active, #EEEEEE);
  }
  /* plain + 색을 «명시» 한 것(neutral 제외): 글자색이 색 축을 따른다 (link 와 같은 어법)
     맨 버튼(색 미지정)은 본문 글자다. 명시한 primary 는 브랜드색 글자다 — 기본값을 반영하지
     않으므로 둘이 구별된다(2.0 첫 판은 기본값이 color="primary" 로 반영돼 그 둘이 같았고,
     그래서 브랜드색 plain 버튼을 만들 길이 없었다).
     ★**plain 은 색이 «필요 없는» 외형이 아니라 색이 «유일한 신호»인 외형이다.**
     면도 테두리도 없으므로 글자색이 사라지면 남는 구분이 없다 — 파괴적 액션을 ghost 로
     두는 화면에서 위험 신호가 통째로 없어진다.
     ⚠1.22.0 전에는 이 세 줄이 없어 color 속성을 무엇으로 주든 중립색이 나왔다. solid·outlined
     는 따르고 link 도 아래에서 따르는데 여기만 빠져 있었다 — 축이 **한 자리에서만**
     끊긴 형태라, 12조합을 격자로 대조하기 전에는 드러나지 않는다.
     link 와 같은 이유로 면 슬롯(--btn-color)이 아니라 --btn-color-strong 을 읽는다. */
  :host([appearance="plain"][color]:not([color="neutral"])) {
    color: var(--btn-color-strong);
  }
  /* 호버 면도 그 색의 soft 면이다 — 회색 호버는 «색이 유일한 신호» 를 누르는 순간 지운다. */
  :host([appearance="plain"][color]:not([color="neutral"]):where(:not(:disabled)):hover) {
    color: var(--btn-color-strong-hover);
    background-color: var(--btn-color-surface);
  }
  :host([appearance="plain"][color]:not([color="neutral"]):where(:not(:disabled)):active) {
    color: var(--btn-color-strong-active);
    background-color: var(--btn-color-surface-hover);
  }

  /* link: 링크 스타일 (기본 primary·neutral 에서는 링크 색)
     ★종전 3단(weak → color → strong)은 쉬는 상태가 --u-primary-color-weak (흰 바탕 3.12)라
     링크 글자가 AA 미달이었고, 그 사이 토큰 층의 --u-link-txt-color 는 어디에서도 쓰이지
     않았다. 링크 색을 정의해 둔 토큰을 링크가 무시하고 있었던 셈이다.
     쉬는 상태를 그 토큰으로 되돌리고, 강조는 밑줄과 -strong 한 단으로 표현한다. */
  :host([appearance="link"]) {
    color: var(--u-link-txt-color, #1565C0);
    --btn-border-color: transparent;
    background-color: transparent;
    --btn-padding-inline: 0;
  }
  :host([appearance="link"]:where(:not(:disabled)):hover),
  :host([appearance="link"]:where(:not(:disabled)):active) {
    color: var(--u-primary-color-strong, #1565C0);
    text-decoration: underline;
  }
  /* link + 기본(primary)·neutral 밖의 색: 링크 자체 색상을 재정의 (예: 파괴적 액션 링크)
     ★여기는 **바탕 위의 글자**다 — 면 슬롯(--btn-color)이 아니라 --btn-color-strong 을
     읽는다. 장식 축에서는 둘이 같은 값이라 렌더가 변하지 않고, 역할 축에서만 갈린다. */
  :host([appearance="link"][color]:not([color="primary"]):not([color="neutral"])) {
    color: var(--btn-color-strong);
  }
  :host([appearance="link"][color]:not([color="primary"]):not([color="neutral"]):where(:not(:disabled)):hover) {
    color: var(--btn-color-strong-hover);
  }
  :host([appearance="link"][color]:not([color="primary"]):not([color="neutral"]):where(:not(:disabled)):active) {
    color: var(--btn-color-strong-active);
  }

  /* === Pressed (켜진 토글 — 호스트의 aria-pressed="true", React 19 는 빈 값) ===
     종전에는 상태가 접근성 트리에만 있고 화면에는 없었다(WCAG 1.4.1 의 반대 방향). 글자색 테두리가 3:1 을 맡고
     옅은 면이 거든다. 테두리 자리는 늘 있으므로 켜고 꺼도 크기가 변하지 않는다.
     solid 는 뺀다 — 채운 면이 이미 «켜짐» 의 모양이고, 켜짐/꺼짐을 solid ↔ plain·outlined 로 바꾸는 화면이 그것을 쓴다. */
  :host(:is([aria-pressed="true"], [aria-pressed=""]):not([appearance="solid"])) {
    --btn-border-color: currentColor;
    background-color: color-mix(in srgb, currentColor 10%, transparent);
  }
  :host(:is([aria-pressed="true"], [aria-pressed=""]):not([appearance="solid"]):where(:not(:disabled)):hover) {
    --btn-border-color: currentColor;
    background-color: color-mix(in srgb, currentColor 16%, transparent);
  }
  :host(:is([aria-pressed="true"], [aria-pressed=""])[appearance="soft"]) {
    background-color: var(--btn-color-surface-active);
  }
  :host(:is([aria-pressed="true"], [aria-pressed=""])[appearance="link"]) {
    --btn-border-color: transparent;
    background-color: transparent;
    text-decoration: underline;
    text-decoration-thickness: 2px;
  }
  /* 강제 색에서는 모든 단추가 같은 테두리를 얻어 테두리로 가를 수 없다 — 고른 것의 색을 쓴다. */
  @media (forced-colors: active) {
    /* 속성을 두 번 적는 것은 위 규칙들(hover 포함)의 명시도를 넘기 위해서다. */
    :host(:is([aria-pressed="true"], [aria-pressed=""])[appearance][appearance]:where(:not(:disabled))) {
      forced-color-adjust: none;
      color: HighlightText;
      background-color: Highlight;
      --btn-border-color: Highlight;
    }
  }

  /* === Inner ===
   *
   * 여백·테두리는 내부 요소가 그린다. :host 에 두면 소비 앱의 CSS 리셋
   * (* { padding:0; border:0 } — Tailwind preflight 등 사실상 표준 관행)에 지워진다.
   * 호스트 요소에 대해서는 문서 작성자 스타일이 섀도의 :host 규칙을 이기기 때문이며,
   * 그 결과 버튼이 글자 높이만 남는다(에러는 없다). 내부 요소는 문서 리셋의 사정권 밖이다.
   *
   * 테두리 색은 여전히 :host([appearance=...]) 가 정한다 — --btn-border-color 로 내려보내므로
   * appearance/hover/active 규칙은 호스트에 그대로 남는다.
   */
  button, a {
    all: unset;
    box-sizing: border-box;   /* all:unset 이 content-box 로 되돌리므로 다시 지정 */
    width: 100%;
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;

    padding: var(--btn-padding-block, 0.5em) var(--btn-padding-inline, 1em);
    border: 1px solid var(--btn-border-color, transparent);
    border-radius: inherit;
    /* 내용은 여기서 자른다 — 요소의 overflow 는 자식만 자르고 자기 outline 은 자르지 않는다. */
    overflow: hidden;

    /* ★**글자 버튼의 자연 높이를 그대로 바닥값으로 쓴다** — 값을 새로 고른 것이 아니라
     * 같은 식을 다시 쓴 것이다:
     *
     *     line-height(1.5em) + 상하 여백 ×2 + 테두리 ×2
     *
     * 그래서 글자 버튼의 높이는 **변하지 않고**(sm 32 · md 37 · lg 42 그대로),
     * 아이콘만 든 버튼이 같은 높이로 올라온다. 상수를 박으면 이 성질이 깨진다 —
     * 소비자가 --btn-padding-block 을 덮는 순간 둘이 다시 갈라진다. */
    min-height: max(calc(1.5em + 2 * var(--btn-padding-block, 0.5em) + 2px), var(--u-target-size, 0px));
    /* 호스트 하한(--u-target-size, 미설정 = 0) — 글자와 독립된 터치 하한. 아이콘만 든 버튼은 폭도 따른다. */
    min-width: var(--u-target-size, 0px);

  }
  a {
    text-decoration: none;
    color: inherit;
  }
  a[disabled] {
    pointer-events: none;
  }

  /* === Slots === */
  ::slotted(*) {
    color: inherit;
    font-size: inherit;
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
    margin-inline-end: 0.5em;
  }
  .affix-suffix {
    margin-inline-start: 0.5em;
  }

  .content {
    /* 네이티브 <button> 처럼 낱말 사이에서 줄을 바꾼다 — 가장 긴 낱말 아래로는 줄지 않고(min-width: auto),
       폭이 모자라면 말줄임 대신 두 줄이 된다. 잘린 글자는 볼 길이 없었다(WCAG 1.4.12 · 1.4.4). */
    flex: 1 1 auto;
    line-height: 1.5;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    text-align: center;
    overflow-wrap: break-word;
  }

  /* 늘어난 버튼에서도 아이콘이 레이블 옆에 — 셋을 한 덩어리로 가운데에 세운다. */
  :host([affix-placement="label"]) button,
  :host([affix-placement="label"]) a {
    justify-content: center;
  }
  :host([affix-placement="label"]) .content {
    flex: 0 1 auto;
  }

  /* The label isolation wrapper takes the content box's centring, so an icon-only button keeps its icon in the middle
     (a bare inline wrapper would put the icon on a text baseline). */
  .content > bdi {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  /* === Mask (로딩 오버레이) === */
  .mask {
    position: absolute;
    z-index: 100;
    top: 0;
    inset-inline: 0;
    bottom: 0;

    display: flex;
    align-items: center;
    justify-content: center;

    padding: inherit;
    font-size: inherit;
    border-radius: inherit;
    background-color: inherit;
    pointer-events: none;
  }
`;
