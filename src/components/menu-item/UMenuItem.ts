import { html, nothing, PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { live } from 'lit/directives/live.js';
import '../icon/UIcon.js';
import '../popover/UPopover.js';
import '../tooltip/UTooltip.js';

import { UElement } from "../UElement.js";
import { UDivider } from "../divider/UDivider.js";
import { styles } from "./UMenuItem.styles.js";
import { type PickEventDetail } from "../../events/PickEvent.js";
import { isFromNestedControl } from "../../utilities/nestedControl.js";
import { HostAria } from "../../utilities/hostAria.js";
import { isCoarsePointer } from "../../utilities/elements.js";

import { SlotPresence } from "../../utilities/slotPresence.js";
import { delegate } from "../../utilities/listenInShadow.js";
import { enumeratedValues } from "../../utilities/enumerated.js";
export type MenuItemIndicator = 'highlight' | 'check';
export type MenuItemAlign = 'left' | 'center' | 'right';

/**
 * 메뉴 내에서 개별 항목을 나타내는 컴포넌트입니다.
 *
 * @slot - 기본 슬롯 (라벨 텍스트)
 * @slot prefix - 라벨 앞에 표시하는 아이콘 등
 * @slot suffix - 라벨 뒤에 표시하는 추가 콘텐츠
 * @slot children - 하위 메뉴 아이템
 * 
 * @csspart header - 아이템의 헤더 영역
 * @csspart content - 아이템의 라벨 텍스트 영역
 * @csspart submenu - 인라인 모드에서 하위 메뉴 컨테이너
 * @csspart popover - 팝오버 모드에서 하위 메뉴 컨테이너
 * 
 * @event pick - 아이템 선택 시 발생 (하위 메뉴가 없는 경우)
 *
 * @cssprop --menu-item-color - 선택/활성 상태의 기준색 (기본: --u-primary-color)
 */
@customElement('u-menu-item')
export class UMenuItem extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    indicator: enumeratedValues<MenuItemIndicator>()(['highlight', 'check']),
    align: enumeratedValues<MenuItemAlign>()(['left', 'center', 'right']),
  };

  static styles = [ super.styles, styles ];
  /** 접두 · 접미 슬롯이 찼는가 — 그 옆 간격은 섀도 안 상자가 갖는다(`::slotted` 여백은 문서의 전역 리셋에 진다). */
  private readonly affixes = new SlotPresence(this, ['prefix', 'suffix']);

  /** 하위 메뉴가 펼쳐져 있는가 — 떠 있는 하위 메뉴는 호버로 열리고 닫힌 것도 여기에 적힌다 */
  @property({ type: Boolean, reflect: true }) expanded: boolean = false;
  /** 비활성화 여부 */
  @property({ type: Boolean, reflect: true }) disabled: boolean = false;
  /**
   * 꺼진 이유 — `disabled` 일 때 호버 · 초점에 도움말로 보이고 접근성 설명이 된다. 그때 항목은 키보드와 포인터가 닿고,
   * 고름과 하위 메뉴 펼침은 꺼진 항목과 같이 막힌다. 비어 있으면 보통의 꺼진 항목이다.
   */
  @property({ type: String, attribute: 'disabled-reason', reflect: true }) disabledReason?: string;
  /** 선택 여부 */
  @property({ type: Boolean, reflect: true }) selected: boolean = false;
  /** 선택된 아이템 표시 방식 */
  @property({ type: String, reflect: true }) indicator: MenuItemIndicator = 'highlight';
  /** 아이템 텍스트 정렬 방식 */
  @property({ type: String, reflect: true }) align: MenuItemAlign = 'left';
  /** 아이템의 고유 값 */
  @property({ type: String }) value: string = '';

  @state() inline: boolean = true;
  @state() leaf: boolean = true;
  @state() depth: number = 0;

  private _parentItem: UMenuItem | null = null;
  public get parentItem(): UMenuItem | null {
    return this._parentItem;
  }

  /** 이 항목이 고르는 것인가 — 메뉴의 `selection` 이 내려 준다(하나 · 여럿). @internal */
  @property({ attribute: false }) choice: 'none' | 'single' | 'multiple' = 'none';
  /** 작성자가 호스트에 적은 고르는 역할(`menuitemradio` · `menuitemcheckbox`) — 동작과 고르기가 섞인 메뉴에서 항목마다 말한다. */
  private authoredRole?: string;

  private readonly aria = new HostAria(this);

  /** 키보드가 닿는가 — 켜져 있거나, 꺼진 이유를 전해야 한다. */
  public get reachable(): boolean {
    return !this.disabled || !!this.disabledReason;
  }
  /** 하위 메뉴를 가진 동안 라벨 글자가 바뀌는 것을 본다 — 이름을 라벨에서 다시 옮긴다. */
  private labelObserver?: MutationObserver;

  private _childItems: UMenuItem[] = [];
  public get childItems(): readonly UMenuItem[] {
    return this._childItems;
  }

  connectedCallback(): void {
    super.connectedCallback();
    const role = this.getAttribute('role');
    if (this.authoredRole === undefined) this.authoredRole = role === 'menuitemradio' || role === 'menuitemcheckbox' ? role : '';
    this.syncRole();
    this.setAttribute('tabindex', this.reachable ? '0' : '-1');
    if (this.parentElement instanceof UMenuItem) {
      this._parentItem = this.parentElement;
      this.depth = this._parentItem.depth + 1;
      if (!this.hasAttribute('slot')) {
        this.setAttribute('slot', 'children');
      }
    }
  }

  disconnectedCallback(): void {
    this.labelObserver?.disconnect();
    this.labelObserver = undefined;
    super.disconnectedCallback();
  }

  /** 고르는 항목은 골라졌는지를 말한다 — 표시(체크 · 강조)는 눈에만 보인다. 하위 메뉴를 여는 항목은 고르는 것이 아니다. */
  private syncRole(): void {
    const role = this.authoredRole || (!this.leaf || this.choice === 'none' ? 'menuitem' : this.choice === 'single' ? 'menuitemradio' : 'menuitemcheckbox');
    this.setAttribute('role', role);
    this.aria.set('aria-checked', role === 'menuitem' ? null : String(this.selected));
  }

  protected updated(changedProperties: PropertyValues): void {
    super.updated(changedProperties);

    if (changedProperties.has('leaf') || changedProperties.has('expanded')) this.syncSubmenuAria();
    if (['indicator', 'align', 'inline', 'choice'].some((k) => changedProperties.has(k))) this.propagate();
    if (changedProperties.has('leaf') || changedProperties.has('choice') || changedProperties.has('selected')) this.syncRole();

    if (changedProperties.has('disabled') || changedProperties.has('disabledReason')) {
      this.setAttribute('tabindex', this.reachable ? '0' : '-1');
      // 역할이 호스트에 있으므로 비활성도 호스트가 알린다 — 보조기술·자동화 도구가 읽는 것은 이 속성이다.
      if (this.disabled) this.setAttribute('aria-disabled', 'true');
      else this.removeAttribute('aria-disabled');
      this.aria.set('aria-description', this.disabled ? this.disabledReason || null : null);
    }
    if (changedProperties.has('expanded') && !this.expanded) {
      this._childItems.forEach(c => c.expanded = false);
    }
    if (changedProperties.has('depth') || changedProperties.has('inline')) {
      this.style.setProperty('--menu-item-depth', String(this.inline ? this.depth : 0));
    }
  }

  render() {
    // 이유 도움말은 호스트 안에 있어 열려 있으면 내용에서 짓는 이름에 섞인다 — 트리에서 빼고(`aria-hidden`) 이유는
    // 호스트의 `aria-description` 이 전한다. 섀도 루트 바로 아래의 도움말은 기본 앵커가 호스트다(초점 · 포인터가 오는 곳).
    const reason = this.disabled ? this.disabledReason : undefined;
    return html`
      <div class="header" part="header"
        ${delegate('pointerdown', this.handleHeaderPointerDown)}
        ${delegate('click', this.handleHeaderClick)}
      >
        <u-icon class="prefix-checker"
          ?hidden=${this.indicator !== 'check' || !this.selected}
          lib="internal"
          name="check"
        ></u-icon>

        <span class="affix affix-prefix" ?hidden=${!this.affixes.has('prefix')}><slot name="prefix"></slot></span>
        <div class="content" part="content">
          <bdi><slot @slotchange=${this.handleSlotChange}></slot></bdi>
        </div>
        <span class="affix affix-suffix" ?hidden=${!this.affixes.has('suffix')}><slot name="suffix"></slot></span>

        ${this.inline
          ? html`
            <span class="suffix-toggler"
              ?hidden=${this.leaf}
              ?expanded=${this.expanded}
            ></span>`
          : html`
            <u-icon class="suffix-chevron"
              ?hidden=${this.leaf}
              lib="internal"
              name="chevron-right"
            ></u-icon>`
          }
      </div>

      ${this.inline
        ? html`
          <div class="submenu" part="submenu" role="menu"
            ?hidden=${this.leaf}
            ?open=${this.expanded}
          >
            <slot name="children" @slotchange=${this.handleChildrenSlotChange}></slot>
          </div>`
        : html`
          <u-popover class="popover" part="popover" role="menu"
            ?hidden=${this.leaf}
            ?open=${live(this.expanded)}
            for=".header"
            trigger=${this.leaf || this.disabled ? 'manual' : 'hover'}
            placement=${this.isRtl ? "left-start" : "right-start"}
            offset="4"
            strategy="fixed"
            @show=${this.handleSubmenuShow}
            @hide=${this.handleSubmenuHide}
          >
            <slot name="children" @slotchange=${this.handleChildrenSlotChange}></slot>
          </u-popover>`
        }

      ${reason
        ? html`<u-tooltip class="reason" aria-hidden="true" placement=${this.isRtl ? 'left' : 'right'}
            offset="4" strategy="fixed">${reason}</u-tooltip>`
        : nothing}
    `;
  }

  /**
   * 하위 메뉴를 가진 항목의 이름은 자기 라벨뿐이다. 역할이 호스트에 있고 하위 항목은 호스트의 자식이라, 내용에서 짓는
   * 이름이 하위 항목의 글자까지 모은다(«테마 라이트 다크 …»). 라벨(기본 슬롯)의 글자를 이름으로 옮기고, 하위 메뉴가 있음과
   * 열림을 알린다(WAI-ARIA 메뉴 패턴). 작성자가 단 `aria-*` 는 건드리지 않는다(`HostAria`). 잎 항목은 내용이 곧 이름이다.
   */
  private syncSubmenuAria() {
    const parent = !this.leaf;
    this.aria.set('aria-label', parent ? this.labelText() || null : null);
    this.aria.set('aria-haspopup', parent ? 'menu' : null);
    this.aria.set('aria-expanded', parent ? String(this.expanded) : null);
    if (parent && !this.labelObserver) {
      this.labelObserver = new MutationObserver(() => this.aria.set('aria-label', this.labelText() || null));
      this.labelObserver.observe(this, { childList: true, characterData: true, subtree: true });
    } else if (!parent && this.labelObserver) {
      this.labelObserver.disconnect();
      this.labelObserver = undefined;
    }
  }

  /** 기본 슬롯(라벨)에 든 글자 — 하위 항목(`slot="children"`)과 앞뒤 슬롯은 빠진다. */
  private labelText(): string {
    const slot = this.shadowRoot?.querySelector<HTMLSlotElement>('.content slot');
    const nodes = slot ? slot.assignedNodes({ flatten: true }) : [];
    return nodes.map((n) => n.textContent ?? '').join('').replace(/\s+/g, ' ').trim();
  }

  private propagate() {
    this._childItems.forEach(child => {
      child.inline = this.inline;
      child.indicator = this.indicator;
      child.choice = this.choice;
      child.align = this.align;
    });
  }

  // 떠 있는 하위 메뉴는 호버 · 바깥 누름 · Escape · 감싼 팝오버의 닫힘으로도 바뀐다 — `expanded` 가 보이는 것을 따라간다.
  private handleSubmenuShow = () => { this.expanded = true; };
  private handleSubmenuHide = () => { this.expanded = false; };

  /** 마지막으로 헤더를 누른 포인터 — `click` 은 엔진에 따라 포인터 종류를 싣지 않는다. */
  private pressedWith?: PointerEvent;
  private handleHeaderPointerDown = (e: PointerEvent) => { this.pressedWith = e; };

  private handleHeaderClick = (e: MouseEvent) => {
    // 헤더 슬롯(prefix·suffix·본문)에 둔 버튼·링크의 클릭은 그 컨트롤의 것이다 — 항목을 고르거나 펼치지 않고,
    // 컨트롤의 클릭이 바깥 리스너에 닿도록 전파도 막지 않는다(`<summary>`·`<label>` 안 상호작용 콘텐츠와 같다).
    if (isFromNestedControl(e, this)) return;
    e.stopPropagation();
    if (this.disabled) return;

    if (!this.leaf) {
      this.pressSubmenu(e);
      return;
    }
    this.fire<PickEventDetail>('pick', {
      detail: {
        value: this.value,
        selected: this.selected,
        shiftKey: e.shiftKey,
        metaKey: e.metaKey,
        ctrlKey: e.ctrlKey,
      },
    });
  };

  /**
   * 하위 메뉴를 가진 행을 눌렀다. 떠 있는 하위 메뉴는 포인터가 닿을 때 이미 움직였다 — 마우스는 호버가 열었으니 누름은
   * 열린 채로 두고(뒤집으면 닫힌다), 터치 · 펜은 닿는 순간 팝오버가 여닫았으니 더 하지 않는다. 키보드는 뒤집는다.
   */
  private pressSubmenu(e: MouseEvent) {
    const pointer = this.pressedWith;
    this.pressedWith = undefined;
    if (this.inline || e.detail === 0 || !pointer) this.expanded = !this.expanded;
    else if (!isCoarsePointer(pointer)) this.expanded = true;
  }

  private handleSlotChange = (e: Event) => {
    const slot = e.target as HTMLSlotElement;
    const elements = slot.assignedElements({ flatten: true });
    for (const el of elements) {
      if ((el instanceof UMenuItem || el instanceof UDivider) && !el.hasAttribute('slot')) {
        el.setAttribute('slot', 'children');
      }
    }
    if (!this.leaf) this.syncSubmenuAria();
  };

  private handleChildrenSlotChange = (e: Event) => {
    const slot = e.target as HTMLSlotElement;
    this._childItems = slot.assignedElements({ flatten: true }).filter(
      (el): el is UMenuItem => el instanceof UMenuItem
    );
    this.leaf = this._childItems.length === 0;
    this.propagate();
  };
}

declare global {
  interface HTMLElementTagNameMap {
    'u-menu-item': UMenuItem;
  }
}
