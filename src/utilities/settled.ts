/**
 * Waits until the transitions and animations of `el` and of its own shadow tree have ended — at once when there are none
 * (reduced motion, a duration of 0, not rendered). What the page put in its slots is not waited for, nor anything that
 * never ends (an endless or paused animation).
 */
export async function settled(el: Element): Promise<void> {
  // getAnimations() applies pending style changes first, so a transition that has just been caused is in the answer.
  const running = [...(el.getAnimations?.() ?? []), ...(el.shadowRoot?.getAnimations?.() ?? [])]
    .filter((a) => a.playState !== 'paused' && a.effect?.getComputedTiming().endTime !== Infinity);
  // A cancelled one (reversed half way, element taken out) rejects: it is over too.
  await Promise.all(running.map((a) => a.finished.catch(() => undefined)));
}

/**
 * Fires `after-show` / `after-hide` when an element that opens and closes has come to rest. Turned round half way, only
 * the state it ends in is reported.
 */
export class RestEvents {
  private seq = 0;
  private opened = false;

  constructor(private readonly host: HTMLElement & { open: boolean }) {}

  /** Call when `open` has changed and is on the host. `rest` — what to wait for instead of the host's own animations. */
  async changed(rest?: Promise<unknown>): Promise<void> {
    const { host } = this;
    const { open } = host;
    // The first update of an element that starts closed is not a closing.
    if (!open && !this.opened) return;
    if (open) this.opened = true;
    const seq = ++this.seq;
    // Not before the check above: asking for the animations settles the styles, and an element that is opened in the same
    // task as it is added would then open from «hidden» — a control inside it cannot take the focus while that turns.
    await (rest ?? settled(host));
    if (seq !== this.seq || host.open !== open || (open && !host.isConnected)) return;
    this.opened = open;
    host.dispatchEvent(new CustomEvent(open ? 'after-show' : 'after-hide', { bubbles: false, composed: false, cancelable: false }));
  }
}
