import { css } from 'lit';

export const styles = css`
  :host(:disabled) {
    pointer-events: none;
    opacity: var(--_disabled-opacity, 0.5);
  }
  /* 흐림은 바깥 하나만 진다 — 안에 그린 필드 · 선택지 · 단추가 또 흐려지면 곱해져 읽을 수 없다(슬롯 자식은 상속으로 받는다). */
  :host(:disabled) * {
    --_disabled-opacity: 1;
  }

  :host([readonly]) {
    pointer-events: none;
  }
`;
