import { css } from 'lit';

export const styles = css`
  :host {
    display: block;
    color: var(--u-txt-color, #212121);
    font-size: inherit;
    font-family: var(--u-font-base);
  }

  .container {
    display: flex;
    flex-wrap: wrap;
    gap: var(--u-space-xs, 6px);
  }
`;
