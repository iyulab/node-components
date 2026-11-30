import { css } from "lit";

export const styles = css`
  /* 호스트는 자리를 차지하지 않는다 — 층은 안쪽의 고정 상자가 그린다. */
  :host {
    display: contents;
  }

  /* 화면 전체를 덮는 고정 층. 층 자신은 클릭을 받지 않는다 — 막은 조각(.scrim)만 받으므로 구멍 안의 대상이 눌린다.
     z-index 는 렌더가 OverlayManager.tourZIndex 로 단다(오버레이 띠의 맨 위 · 알림 아래). */
  .layer {
    position: fixed;
    inset: 0;
    pointer-events: none;
    color: var(--u-txt-color, #212121);
    font-family: var(--u-font-base);
    font-size: var(--u-density, 14px);
  }
  .layer[hidden] {
    display: none;
  }

  /* 대상 둘레를 막는 네 조각 — 위치와 크기는 스크립트가 픽셀로 쓴다(뷰포트 좌표라 논리 방향이 아니다). */
  .scrim {
    position: absolute;
    /* physical-ok: the origin of the script-computed viewport coordinates (target rect minus the layer origin) */
    left: 0;
    top: 0;
    width: 0;
    height: 0;
    pointer-events: auto;
    background: var(--u-overlay-bg-color, rgba(0, 0, 0, 0.5));
  }

  /* 강조 테두리 — 구멍 둘레를 그릴 뿐 클릭은 통과시킨다. */
  .highlight {
    position: absolute;
    /* physical-ok: the origin of the script-computed viewport coordinates */
    left: 0;
    top: 0;
    width: 0;
    height: 0;
    box-sizing: border-box;
    pointer-events: none;
    border: 2px solid var(--u-primary-color, #1976D2);
    border-radius: var(--u-radius-lg, 6px);
  }
  .highlight[hidden] {
    display: none;
  }

  .card {
    position: fixed;
    /* physical-ok: the origin of the script-computed viewport coordinates (floating-ui writes the position from the top-left) */
    left: 0;
    top: 0;
    box-sizing: border-box;
    inline-size: max-content;
    max-inline-size: min(24em, calc(100vw - 2em));
    max-block-size: calc(100vh - 2em);
    display: flex;
    flex-direction: column;
    gap: var(--u-space-sm, 8px);
    padding: var(--u-space-md, 12px);
    pointer-events: auto;
    overflow: auto;
    border: 1px solid var(--u-border-color, #E0E0E0);
    border-radius: var(--u-radius-lg, 6px);
    background: var(--u-panel-bg-color, #FFFFFF);
    box-shadow: var(--u-shadow-xl, 0 6px 18px rgba(0, 0, 0, 0.24), 0 2px 6px rgba(0, 0, 0, 0.08));
  }
  /* 대상이 없는 단계 — 화면 가운데. */
  .card[data-centered] {
    inset: 0;
    margin: auto;
    block-size: fit-content;
  }
  /* 단계마다 초점이 오는 상자 — 도구가 옮긴 초점이라 고리를 그리지 않는다(Tab 순서에 들지 않는다). */
  .card:focus {
    outline: none;
  }

  .progress {
    color: var(--u-txt-color-weak, #616161);
    font-size: 0.85em;
  }
  .title {
    font-size: 1.15em;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .body {
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  /* «다음» 을 막는 이유 — 알림 영역이라 이유가 없을 때도 자리(상자)는 있되 높이를 차지하지 않는다. */
  .needs {
    color: var(--u-txt-color-weak, #616161);
    font-size: 0.9em;
    overflow-wrap: anywhere;
  }
  .needs:empty {
    display: none;
  }

  .footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: var(--u-space-sm, 8px);
  }
  .end {
    margin-inline-end: auto;
  }

  /* 화면에는 없고 보조기술에만 읽히는 알림 영역. */
  .live {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* 강제 색 모드 — 배경은 시스템 색으로 덮여 막이 불투명해지므로 색 조정을 끄고 글자색 기준 반투명을 쓴다. */
  @media (forced-colors: active) {
    .scrim {
      forced-color-adjust: none;
      background: color-mix(in srgb, CanvasText 50%, transparent);
    }
    .highlight {
      forced-color-adjust: none;
      border-color: Highlight;
    }
    .card {
      border-color: CanvasText;
    }
  }
`;
