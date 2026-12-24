export type AfterShowEventDetail = null;
export type AfterShowEvent = CustomEvent<AfterShowEventDetail>;

declare global {
  interface GlobalEventHandlersEventMap {
    'after-show': AfterShowEvent;
  }
}
