import { html, PropertyValues } from "lit";
import { customElement, property } from "lit/decorators.js";

import { UElement } from "../UElement.js";
import { UButton, type ButtonAppearance } from "../button/UButton.js";
import { UIconButton } from "../icon-button/UIconButton.js";
import { styles } from "./UButtonGroup.styles.js";
import { enumeratedValues } from "../../utilities/enumerated.js";
import { GroupDisabled } from "../../utilities/groupDisabled.js";

/**
 * 여러 버튼을 묶어 그룹으로 표시하는 컴포넌트입니다.
 * appearance 또는 disabled 속성을 설정하면 하위 u-button, u-icon-button에 자동 적용됩니다.
 *
 * @slot - u-button 또는 u-icon-button 요소들
 */
@customElement('u-button-group')
export class UButtonGroup extends UElement {
  /** 목록 밖의 값은 어떤 규칙에도 안 걸려 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    appearance: enumeratedValues<ButtonAppearance>()(['solid', 'soft', 'outlined', 'plain', 'link']),
  };

  static styles = [ super.styles, styles ];

  /** 하위 버튼에 자동 적용할 외형 */
  @property({ type: String, reflect: true }) appearance: ButtonAppearance = "solid";
  /** 세로 방향 배치 여부 */
  @property({ type: Boolean, reflect: true }) vertical = false;
  /** 하위 버튼 자동 비활성화 */
  @property({ type: Boolean, reflect: true }) disabled = false;

  protected updated(changedProperties: PropertyValues) {
    super.updated(changedProperties);

    if (['appearance','disabled','vertical'].some(k => changedProperties.has(k))) {
      this.propagate();
    }
  }

  render() {
    return html`
      <slot @slotchange=${this.handleSlotChange}></slot>
    `;
  }

  /** 묶음의 비활성이 버튼에 얹히되 버튼 자신의 `disabled` 는 지킨다. */
  private readonly groupDisabled = new GroupDisabled<UButton | UIconButton>();
  private members: Array<UButton | UIconButton> = [];

  private propagate(): void {
    const slot = this.shadowRoot?.querySelector('slot');
    const buttons = slot?.assignedElements({ flatten: true }).filter(
      (el): el is UButton | UIconButton => el instanceof UButton || el instanceof UIconButton
    ) ?? [];
    // 묶음에서 빠진 버튼은 얹은 비활성을 거두고 자기 상태로 돌아간다.
    for (const button of this.members) if (!buttons.includes(button)) this.groupDisabled.apply(button, false);
    this.members = buttons;
    if (!buttons.length) return;

    const appearance = this.appearance;
    const vertical = this.vertical;
    const lastIndex = buttons.length - 1;
    const isPlain = appearance === 'plain' || appearance === 'link';
    const isSolid = appearance === 'solid' || appearance === 'soft';

    buttons.forEach((button, index) => {
      button.appearance = appearance;
      this.groupDisabled.apply(button, this.disabled);

      const radius = this.getRadius(index, lastIndex, vertical);
      const margin = (index > 0 && !isPlain) ? '-1px' : '';
      const borderCollapse = isSolid && button instanceof UButton;

      if (button instanceof UIconButton) {
        const inner = button.shadowRoot?.querySelector('u-button') as UButton | null;
        if (inner) inner.style.borderRadius = radius;
        button.style.borderRadius = '';
        button.style.margin = vertical ? `${margin} 0 0 0` : `0 0 0 ${margin}`;
      } else {
        button.style.borderRadius = radius;
        button.style.margin = vertical ? `${margin} 0 0 0` : `0 0 0 ${margin}`;

        if (borderCollapse) {
          if (vertical) {
            button.style.borderBottomWidth = index < lastIndex ? '0' : '';
            button.style.borderRightWidth = '';
          } else {
            button.style.borderRightWidth = index < lastIndex ? '0' : '';
            button.style.borderBottomWidth = '';
          }
        } else {
          button.style.borderRightWidth = '';
          button.style.borderBottomWidth = '';
        }
      }
    });
  }

  private getRadius(index: number, last: number, vertical: boolean): string {
    if (last === 0) return '6px';
    if (index === 0) return vertical ? '6px 6px 0 0' : '6px 0 0 6px';
    if (index === last) return vertical ? '0 0 6px 6px' : '0 6px 6px 0';
    return '0';
  }

  private handleSlotChange = (): void => {
    this.propagate();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-button-group': UButtonGroup;
  }
}

