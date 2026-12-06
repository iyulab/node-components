import type { HostAria } from './hostAria.js';

/**
 * 진행 표시(`u-progress-bar`·`u-progress-ring`·`u-spinner`)를 보조기기에 `progressbar` 로 내놓는다.
 *
 * 그리는 막대·고리만 있고 역할이 없으면 보조기기에는 아무것도 없다 — 진행 중이라는 사실도, 몇 % 인지도.
 * 역할과 값은 호스트 **속성**이다(`HostAria` — DOM 도구도 보도록) · 소비자가 단 `role`·`aria-*` 가 이긴다.
 * 값이 정해지지 않은 진행(`indeterminate`·스피너)은 `aria-valuenow` 를 두지 않는다 — WAI-ARIA 의 «진행 중, 양은 모름» 표기.
 * 값을 주지 않으면(스피너) 역할만 단다.
 */
export function syncProgressbar(
  aria: HostAria,
  state?: { indeterminate: boolean; value: number; min: number; max: number },
): void {
  aria.set('role', 'progressbar');
  if (!state) return;
  // 줄어드는 범위(min > max)도 보조기기에는 작은 쪽이 valuemin 이다 — ARIA 범위 값의 약속.
  const lo = Math.min(state.min, state.max);
  const hi = Math.max(state.min, state.max);
  aria.set('aria-valuemin', String(lo));
  aria.set('aria-valuemax', String(hi));
  aria.set('aria-valuenow', state.indeterminate ? null : String(Math.max(lo, Math.min(hi, state.value))));
}

/**
 * How far `value` has come from `min` toward `max`, 0 to 1. `min > max` is a range that goes down — a target below
 * the baseline («5 days → 4 days»): `min = 5, max = 4, value = 4.1` is 0.9. An empty range or a non-number is 0.
 */
export function progressFraction(value: number, min: number, max: number): number {
  const range = max - min;
  if (range === 0) return 0;
  const clamped = Math.max(Math.min(min, max), Math.min(Math.max(min, max), value));
  const p = (clamped - min) / range;
  // 줄어드는 범위의 출발점은 -0 이 된다 — 0 으로 돌린다.
  return Number.isFinite(p) && p !== 0 ? p : 0;
}
