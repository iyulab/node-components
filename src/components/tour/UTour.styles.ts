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

  /* 화면 전체를 덮는 막 — 대상(과 그 안에서 열린 목록)의 자리는 스크립트가 clip-path 로 뚫는다. 뚫린 곳은 그리지도 않고 클릭도 받지
     않으므로 구멍 안의 대상이 눌린다. */
  .scrim {
    position: absolute;
    inset: 0;
    pointer-events: auto;
    background: var(--u-overlay-bg-color, rgba(0, 0, 0, 0.5));
  }
  /* 대상이 끝내 안 보여 안내만 서는 동안 — 사용자가 화면을 조작해 대상을 되살려야 하므로 막지도 어둡게 하지도 않는다. */
  .layer[data-missing] .scrim {
    pointer-events: none;
    background: transparent;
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
  /* missing 안내 — 가운데를 가리지 않고 아래 모서리에 선다. */
  .card[data-docked] {
    inset: auto;
    inset-block-end: 1em;
    inset-inline-end: 1em;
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
  /* «다음» 이 없는 단계 — 그 자리에 «무엇을 해야 넘어가는가» 가 선다. 단추가 아니라 말이다. */
  .cue {
    color: var(--u-primary-color-strong, #1565C0);
    font-size: 0.9em;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  /* 사용자의 행동을 기다리는 단계 — 강조 테두리가 맥박쳐 눈을 대상으로 데려간다. 반복의 리듬이라 «동작 줄이기» 에서는 끈다. */
  .layer[data-act] .highlight {
    --_tour-pulse: var(--u-primary-color, #1976D2);
    animation: act-pulse 1.6s ease-out infinite;
  }
  @keyframes act-pulse {
    0% {
      box-shadow: 0 0 0 0 color-mix(in srgb, var(--_tour-pulse) 55%, transparent);
    }
    70%, 100% {
      box-shadow: 0 0 0 10px transparent;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .layer[data-act] .highlight {
      animation: none;
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--_tour-pulse) 35%, transparent);
    }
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
    .layer[data-act] .highlight {
      --_tour-pulse: Highlight;
    }
    .cue {
      color: CanvasText;
    }
    .card {
      border-color: CanvasText;
    }
  }
`;
