export type AfterHideEventDetail = null;
export type AfterHideEvent = CustomEvent<AfterHideEventDetail>;

declare global {
  interface GlobalEventHandlersEventMap {
    'after-hide': AfterHideEvent;
  }
}
