export interface ShiftEventDetail {
  /** 이동된 구분선의 인덱스 */
  index: number;
  /** 현재 패널 크기 비율 배열 (퍼센트, 합계 100) */
  ratio: number[];
  /** 패널마다 지금 크기(px, 분할 축 방향) — 고정 패널(`fixed`)의 크기를 읽거나 저장할 때 */
  sizes: number[];
}

export type UShiftEvent = CustomEvent<ShiftEventDetail>;
export type UShiftStartEvent = CustomEvent<ShiftEventDetail>;
export type UShiftEndEvent = CustomEvent<ShiftEventDetail>;

declare global {
  interface GlobalEventHandlersEventMap {
    'shift': UShiftEvent;
    'shift-start': UShiftStartEvent;
    'shift-end': UShiftEndEvent;
  }
}
