import { css } from 'lit';

export const styles = css`
  :host {
    display: block;
    color: var(--u-txt-color, #212121);
    font-family: var(--u-font-base);
  }

  .field {
    display: flex;
    align-items: center;
    gap: var(--u-space-md, 12px);
    box-sizing: border-box;
    height: var(--u-scan-field-height, 64px);
    padding-inline: var(--u-space-lg, 16px);
    border: 2px solid var(--u-input-border-color, #E0E0E0);
    border-radius: var(--u-radius-md, 4px);
    background-color: var(--u-input-bg-color, #FFFFFF);
    cursor: text;
    container-type: inline-size;
  }
  /* 링은 칸이 그린다 — 기반 시트의 :focus-visible 링이 호스트와 안쪽 입력에 또 그리면 겹친다. */
  :host(:focus-visible),
  input:focus-visible {
    outline: none;
  }
  .field:focus-within {
    border-color: var(--u-input-border-color-focus, #1565C0);
    outline: 2px solid var(--u-focus-ring-color, #1565C0);
    outline-offset: 2px;
  }
  :host([disabled]) .field {
    border-color: var(--u-border-color-weak, #EEEEEE);
    background-color: var(--u-bg-color-disabled, #FAFAFA);
    cursor: default;
  }

  .field > u-icon {
    flex: none;
    font-size: 1.6em;
    color: var(--u-txt-color-weak, #616161);
  }

  input {
    flex: 1;
    min-width: 0;
    height: 100%;
    padding: 0;
    border: 0;
    outline: 0;
    background: none;
    color: inherit;
    font-family: var(--u-font-mono, ui-monospace, 'Cascadia Code', Consolas, 'Source Code Pro', Menlo, Monaco, 'Courier New', monospace);
    font-size: 1.4em;
    font-weight: 600;
    letter-spacing: 0.02em;
  }
  input::placeholder {
    font-family: var(--u-font-base);
    font-size: 1rem;
    font-weight: 400;
    letter-spacing: 0;
    color: var(--u-txt-color-weak, #616161);
  }

  .ready {
    display: flex;
    flex: none;
    align-items: center;
    gap: 6px;
    font-size: 0.8125rem;
    color: var(--u-txt-color-weak, #616161);
    white-space: nowrap;
  }
  .ready i {
    width: 8px;
    height: 8px;
    border-radius: var(--u-radius-circle, 50%);
    background-color: var(--u-warning-color, #FDD835);
  }
  .ready[data-state='on'] i {
    background-color: var(--u-success-color, #2E7D32);
  }
  /* 좁은 칸(휴대폰)에서는 글이 입력 자리를 먹는다 — 점만 남긴다. */
  @container (max-width: 480px) {
    .ready span { display: none; }
  }

  .message {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 1.5em;
    margin: var(--u-space-sm, 8px) 0 0;
    font-size: var(--u-text-body-size, 14px);
  }
  /* 비어도 그린다 — 보조기기는 이미 있던 알림 영역의 바뀐 글만 읽는다. */
  .message:empty {
    min-height: 0;
    margin: 0;
  }
  :host([tone='success']) .message { color: var(--u-success-color-strong, #1B5E20); }
  :host([tone='info']) .message { color: var(--u-info-color-strong, #1565C0); }
  :host([tone='warning']) .message { color: var(--u-warning-color-strong, #8A4A00); }
  :host([tone='danger']) .message { color: var(--u-danger-color-strong, #C62828); }

  @media (forced-colors: active) {
    .ready i { forced-color-adjust: none; border: 1px solid CanvasText; }
    .ready[data-state='on'] i { background-color: CanvasText; }
    .ready:not([data-state='on']) i { background-color: Canvas; }
  }
`;
