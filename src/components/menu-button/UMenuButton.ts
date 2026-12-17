import { html, PropertyValues } from "lit";
import { customElement, property, query } from "lit/decorators.js";
import type { Placement } from "@floating-ui/dom";
import '../menu/UMenu.js';
import '../popover/UPopover.js';

import { UElement } from "../UElement.js";
import type { UMenu } from "../menu/UMenu.js";
import type { MenuItemIndicator, UMenuItem } from "../menu-item/UMenuItem.js";
import type { UPopover } from "../popover/UPopover.js";
import { styles } from "./UMenuButton.styles.js";
import { hasFocusWithin } from '../../utilities/elements.js';
import { enumeratedValues } from "../../utilities/enumerated.js";

/**
 * 단추 하나가 행동 목록을 여는 메뉴 단추입니다(WAI-ARIA APG «Menu Button»).
 *
 * 열면 첫 항목(↑ 로 열면 마지막 항목)에 초점이 가고, 고름 · Escape · Tab 은 메뉴를 닫고 초점을 단추로 돌려줍니다
 * (Tab 은 그다음 자리로 넘어갑니다). 바깥을 누르면 닫기만 합니다. 항목의 `pick` 이벤트가 이 요소까지 올라옵니다.
 *
 * @slot trigger - 메뉴를 여는 단추(`u-button` · `u-icon-button` · `<button>`)
 * @slot - 메뉴 항목(`u-menu-item`, `u-divider`)
 *
 * @event pick - 항목을 골랐을 때(항목의 `pick` 이 올라온다)
 *
 * @csspart popover - 떠 있는 상자
 * @csspart menu - 항목을 담은 메뉴
 *
 * @cssprop --menu-button-min-width - 메뉴의 최소 폭 (기본값: 160px)
 */
@customElement('u-menu-button')
export class UMenuButton extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    indicator: enumeratedValues<MenuItemIndicator>()(['highlight', 'check']),
  };

  static styles = [ super.styles, styles ];

  /** 메뉴가 열려 있는가 */
  @property({ type: Boolean, reflect: true }) open: boolean = false;
  /** 단추에 대한 메뉴의 위치 — 공간이 없으면 반대쪽으로 뒤집힌다 */
  @property({ type: String }) placement: Placement = 'bottom-start';
  /** 고른 항목(`selected`)을 보이는 방식 — 안의 메뉴에 넘긴다 */
  @property({ type: String, reflect: true }) indicator: MenuItemIndicator = 'highlight';
  /** 하위 메뉴를 옆에 띄우지 않고 제자리에서 펼친다 — 옆에 자리가 없는 좁은 폭에서 쓴다 */
  @property({ type: Boolean, reflect: true }) inline: boolean = false;

  @query('u-popover') private panel!: UPopover;
  @query('u-menu') private list!: UMenu;

  private trigger?: HTMLElement;
  /** 다음에 열 때 초점이 갈 끝 */
  private edge: 'first' | 'last' = 'first';

  connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener('keydown', this.handleKeydown);
  }

  disconnectedCallback(): void {
    this.removeEventListener('keydown', this.handleKeydown);
    super.disconnectedCallback();
  }

  protected updated(changedProperties: PropertyValues): void {
    super.updated(changedProperties);
    if (!changedProperties.has('open')) return;
    this.trigger?.setAttribute('aria-expanded', String(this.open));
    if (this.open) void this.reveal();
    else if (changedProperties.get('open') === true) void this.panel.hide();
  }

  render() {
    return html`
      <slot name="trigger" @slotchange=${this.handleTriggerChange}></slot>
      <u-popover part="popover" trigger="manual" dismiss="click,escape" strategy="fixed" offset="4"
        placement=${this.placement}
        @hide=${this.handlePopoverHide}
      >
        <u-menu part="menu" loop ?inline=${this.inline} indicator=${this.indicator} ?inert=${!this.open} @pick=${this.handlePick}>
          <slot></slot>
        </u-menu>
      </u-popover>
    `;
  }

  private async reveal(): Promise<void> {
    const trigger = this.trigger;
    if (!trigger) return;
    this.list.inert = false;
    this.panel.anchors = [trigger];
    await this.panel.show(trigger);
    await this.panel.updateComplete;
    // 보이기를 기다리는 사이 닫혔으면 거둔다.
    if (!this.open) {
      void this.panel.hide();
      return;
    }
    const items = this.list.getItems((item: UMenuItem) => item.reachable && !item.parentItem);
    (this.edge === 'last' ? items[items.length - 1] : items[0])?.focus();
    this.edge = 'first';
  }

  /** 초점이 메뉴 안에 있으면 단추로 돌려준다 — 바깥을 눌러 닫은 초점은 건드리지 않는다. */
  private returnFocus(): void {
    if (hasFocusWithin(this)) this.trigger?.focus();
  }

  private handleTriggerChange = (e: Event) => {
    const next = (e.target as HTMLSlotElement).assignedElements()[0] as HTMLElement | undefined;
    if (next === this.trigger) return;
    this.releaseTrigger();
    this.trigger = next;
    if (!next) return;
    next.setAttribute('aria-haspopup', 'menu');
    next.setAttribute('aria-expanded', String(this.open));
    next.addEventListener('click', this.handleTriggerClick);
    next.addEventListener('keydown', this.handleTriggerKeydown);
    this.nameMenu(next);
    if (this.open) void this.reveal();
  };

  private releaseTrigger(): void {
    const old = this.trigger;
    if (!old) return;
    old.removeAttribute('aria-haspopup');
    old.removeAttribute('aria-expanded');
    old.removeEventListener('click', this.handleTriggerClick);
    old.removeEventListener('keydown', this.handleTriggerKeydown);
  }

  /** 메뉴의 이름은 단추의 이름이다. 단추는 섀도 밖(조상 트리)이라 요소 참조로 잇고, 그것이 없는 엔진은 글자를 옮긴다. */
  private nameMenu(trigger: HTMLElement): void {
    const menu = this.list as UMenu & { ariaLabelledByElements?: Element[] | null };
    if ('ariaLabelledByElements' in menu) {
      menu.ariaLabelledByElements = [trigger];
      return;
    }
    const label = trigger.getAttribute('aria-label') ?? trigger.textContent?.trim();
    if (label) (menu as UMenu).setAttribute('aria-label', label);
  }

  private get triggerDisabled(): boolean {
    const t = this.trigger;
    return !t || t.matches(':disabled') || t.hasAttribute('disabled');
  }

  private handleTriggerClick = () => {
    if (this.triggerDisabled) return;
    this.edge = 'first';
    // 단추로 닫으면 초점은 단추다 — 누를 때 단추에 초점을 주지 않는 엔진(WebKit)은 초점이 이미 문서로 떨어져 있다.
    if (this.open) this.trigger?.focus();
    this.open = !this.open;
  };

  private handleTriggerKeydown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    if (this.triggerDisabled) return;
    e.preventDefault();
    this.edge = e.key === 'ArrowUp' ? 'last' : 'first';
    if (this.open) void this.reveal();
    else this.open = true;
  };

  private handleKeydown = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !this.open || e.composedPath().includes(this.trigger!)) return;
    // 단추로 돌아간 뒤 브라우저의 Tab 이 «단추 다음» 으로 가야 한다 — 아직 보이는 항목을 지금 순회에서 뺀다.
    this.trigger?.focus();
    this.list.inert = true;
    this.open = false;
  };

  private handlePick = () => {
    // 앱의 `pick` 처리보다 먼저 초점을 돌린다 — 처리기가 대화상자를 열면 닫힐 때 단추로 돌아온다.
    this.trigger?.focus();
    this.open = false;
  };

  /** Escape · 바깥 누름은 팝오버가 스스로 닫는다 — 초점이 안에 있을 때만 단추로. */
  private handlePopoverHide = () => {
    this.returnFocus();
    this.open = false;
  };
}

declare global {
  interface HTMLElementTagNameMap {
    'u-menu-button': UMenuButton;
  }
}
