import { css } from "lit";

/**
 * 필드 상자(`.container`)의 외형 넷 — `outlined`(기본, 각 요소의 시트가 그린다) 밖의 `soft` · `underlined` · `plain`.
 * 호스트의 `appearance` 속성으로 고른다. 한 줄 입력 칸(`u-input`)과 날짜 피커가 같은 외형을 갖도록 한 곳에 둔다 —
 * 각 요소의 시트 뒤에 얹는다(기본 상자 규칙을 덮어야 한다).
 */
export const fieldAppearanceStyles = css`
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
    padding-inline-start: 0;
    padding-inline-end: 0;
    border: none;
    border-radius: var(--u-radius-none, 0);
    border-bottom: 1px solid var(--u-input-border-color, #E0E0E0);
    background-color: transparent;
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
    /* 세로는 접미 아이콘의 24px 받는 영역이 잘리지 않을 만큼만 — 16px 에서 0, 14px 에서 1.5px. */
    padding: max(0px, calc(12px - 0.75em)) 0;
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
`;
