import { css } from 'lit';

export const styles = css`
  :host {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  /* 띠의 치수는 전부 글자 크기에서 나온다 — 벽 화면은 호스트나 ::part(band) 의 글자 크기 하나만 키운다. */
  .band {
    flex: none;
    display: flex;
    align-items: center;
    gap: 0.75em;
    margin-bottom: 0.75em;
    padding: 0.6em 0.9em;
    border: 1px solid transparent;
    border-radius: var(--u-radius-lg, 6px);
    font-size: var(--freshness-band-size, var(--u-text-body-size, 14px));
    line-height: 1.4;
    color: var(--u-danger-txt-color, #FFFFFF);
    background-color: var(--u-danger-color, #D32F2F);
  }
  .band u-icon {
    flex: none;
    font-size: 1.5em;
  }
  .said {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .title {
    font-weight: 700;
  }

  .content {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    transition: opacity var(--u-duration-normal, 220ms) var(--u-ease-standard, cubic-bezier(0.2, 0, 0, 1));
  }
  :host([stale]) .content {
    opacity: var(--freshness-stale-opacity, 0.5);
  }

  [hidden] {
    display: none;
  }
`;
