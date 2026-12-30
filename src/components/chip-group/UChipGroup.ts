import { html, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import '../field/UField.js';

import { UFormControlElement } from '../UFormControlElement.js';
import { UChip, type ChipIndicator } from '../chip/UChip.js';
import { GroupDisabled } from '../../utilities/groupDisabled.js';
import { Locale } from '../../utilities/Locale.js';
import { enumeratedValues } from '../../utilities/enumerated.js';
import { stringOrListConverter } from '../../utilities/stringOrListConverter.js';
import { styles } from './UChipGroup.styles.js';

/**
 * 짧은 보기를 조각으로 늘어놓고 하나 또는 여럿을 고르는 폼 컨트롤입니다 — 불량 사유, 보류 사유, 목록을 거르는 조건.
 * 보기가 모두 보이고 한 번 눌러 고르므로, 펼쳐야 보이는 `u-select` 보다 빠릅니다. 조각은 자리가 모자라면 다음 줄로 넘어갑니다.
 *
 * 조각은 눌린 상태를 갖는 단추입니다. 하나만 고르는 묶음에서도 고른 것을 다시 누르면 풀립니다(`required` 면 풀리지 않습니다) —
 * 반드시 하나가 골라져 있는 선택은 `u-radio` 를 씁니다.
 *
 * @slot - `u-chip` 들. 값은 `value`, 없으면 글자입니다
 *
 * @csspart field - u-field 요소
 * @csspart container - 조각들을 감싸는 컨테이너
 *
 * @event change - 사용자가 조각을 고르거나 풀었을 때
 */
@customElement('u-chip-group')
export class UChipGroup extends UFormControlElement<string | string[]> {
  static override enumerated = {
    ...super.enumerated,
    indicator: enumeratedValues<ChipIndicator>()(['check', 'highlight']),
  };

  static styles = [super.styles, styles];

  /** 여럿을 고를 수 있는가 — `value` 가 배열이 된다 */
  @property({ type: Boolean, reflect: true }) multiple = false;
  /** 고른 값 — `multiple` 이면 배열(고른 차례가 아니라 놓인 차례) */
  @property({ converter: stringOrListConverter }) value?: string | string[];

  /** 고른 조각을 드러내는 방식 — 조각들에 내려 준다. `highlight` 는 고를 때 폭이 바뀌지 않아 옆 조각이 밀리지 않는다. */
  @property({ type: String, reflect: true }) indicator: ChipIndicator = 'highlight';

  @state() private chips: UChip[] = [];
  /** 묶음의 하나뿐인 Tab 정지점 — 마지막으로 초점이 있던 조각. */
  private current?: UChip;
  private readonly groupDisabled = new GroupDisabled<UChip>();

  connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener('pick', this.handlePick);
    this.addEventListener('keydown', this.handleKeydown);
    this.addEventListener('focusin', this.handleFocusIn);
  }

  disconnectedCallback(): void {
    this.removeEventListener('pick', this.handlePick);
    this.removeEventListener('keydown', this.handleKeydown);
    this.removeEventListener('focusin', this.handleFocusIn);
    super.disconnectedCallback();
  }

  private get values(): string[] {
    if (Array.isArray(this.value)) return this.value;
    return this.value ? [this.value] : [];
  }

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    if (['value', 'chips', 'name'].some((k) => changed.has(k))) {
      const values = this.values;
      for (const chip of this.chips) chip.selected = values.includes(chipValue(chip));
      this.internals?.setFormValue(this.formValue(values));
    }
    if (['disabled', 'formDisabled', 'readonly', 'chips'].some((k) => changed.has(k))) {
      for (const chip of this.chips) this.groupDisabled.apply(chip, this.effectivelyDisabled || this.readonly);
    }
    if (changed.has('indicator') || changed.has('chips')) {
      for (const chip of this.chips) chip.indicator = this.indicator;
    }
    this.updateRoving();
  }

  /** 여럿이면 네이티브 체크박스 묶음처럼 같은 이름으로 하나씩, 아니면 값 하나. */
  private formValue(values: string[]): FormData | string | null {
    if (!values.length) return null;
    if (!this.multiple) return values[0];
    if (!this.name) return null;
    const data = new FormData();
    for (const value of values) data.append(this.name, value);
    return data;
  }

  render() {
    return html`
      <u-field part="field"
        ?required=${this.required}
        ?disabled=${this.effectivelyDisabled}
        ?invalid=${this.invalid}
        .label=${this.label}
        .description=${this.description}
        .descriptionDisplay=${this.descriptionDisplay}
        .validationMessage=${this.validationMessage}
      >
        <div class="container" part="container"
          role="group"
          aria-disabled=${ifDefined(this.effectivelyDisabled ? 'true' : undefined)}
          aria-label=${ifDefined(this.resolvedAriaLabel)}
          aria-description=${ifDefined(this.resolvedAriaDescription)}>
          <slot @slotchange=${this.handleSlotChange}></slot>
        </div>
      </u-field>
    `;
  }

  protected setValidity(): void {
    const missing = this.required && !this.values.length;
    this.commit(
      missing ? { valueMissing: true } : {},
      missing ? Locale.getValue('valueMissing') : '',
      this.renderRoot.querySelector<HTMLElement>('.container') ?? undefined,
    );
  }

  public reset(): void {
    this.value = this.multiple ? [] : undefined;
    this.invalid = false;
  }

  /** Tab 이 닿는 조각에 초점을 준다. */
  public override focus(options?: FocusOptions): void {
    this.renderForFocus();
    // 방금 그렸으면 `slotchange` 가 아직 오지 않았다 — 칩을 지금 세고 탭 정지를 정한다.
    const slot = this.shadowRoot?.querySelector('slot');
    if (!this.chips.length && slot) {
      this.collect(slot);
      this.renderForFocus();
    }
    this.tabStop()?.focus(options);
  }

  private tabStop(): UChip | undefined {
    const live = this.chips.filter((c) => !c.disabled);
    if (this.current && live.includes(this.current)) return this.current;
    return live.find((c) => c.selected) ?? live[0];
  }

  private updateRoving(): void {
    const stop = this.tabStop();
    for (const chip of this.chips) chip.setAttribute('tabindex', chip === stop ? '0' : '-1');
  }

  private handleSlotChange = (e: Event): void => this.collect(e.target as HTMLSlotElement);

  private collect(slot: HTMLSlotElement): void {
    this.chips = slot.assignedElements({ flatten: true }).filter((el): el is UChip => el instanceof UChip);
    for (const chip of this.chips) chip.selectable = true;
  }

  private handleFocusIn = (e: FocusEvent): void => {
    const chip = this.chips.find((c) => c === e.target);
    if (!chip || chip === this.current) return;
    this.current = chip;
    this.updateRoving();
  };

  private handlePick = (e: CustomEvent): void => {
    const chip = this.chips.find((c) => c === e.target);
    if (!chip) return;
    const picked = chipValue(chip);
    if (this.multiple) {
      const values = new Set(this.values);
      if (chip.selected) values.add(picked);
      else values.delete(picked);
      // 놓인 차례로 — 묶음에 없는 값(아직 오지 않은 조각)은 뒤에 남긴다.
      const placed = this.chips.map(chipValue).filter((v) => values.has(v));
      this.value = [...placed, ...[...values].filter((v) => !placed.includes(v))];
    } else if (chip.selected) {
      this.value = picked;
    } else if (this.required) {
      chip.selected = true;
      return;
    } else {
      this.value = undefined;
    }
    if (!this.novalidate) this.validate();
    this.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
  };

  /** 화살표는 초점만 옮긴다 — 고르는 것은 Space · Enter 다(단추 묶음이지 라디오가 아니다). */
  private handleKeydown = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const live = this.chips.filter((c) => !c.disabled);
    const at = live.findIndex((c) => c === e.target);
    if (at === -1) return;
    const next = this.isRtl ? 'ArrowLeft' : 'ArrowRight';
    const previous = this.isRtl ? 'ArrowRight' : 'ArrowLeft';
    let to: number;
    if (e.key === next || e.key === 'ArrowDown') to = (at + 1) % live.length;
    else if (e.key === previous || e.key === 'ArrowUp') to = (at - 1 + live.length) % live.length;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = live.length - 1;
    else return;
    e.preventDefault();
    live[to].focus();
  };
}

/** 조각의 값 — `value` 가 없으면 이름 없는 자리의 글자. */
function chipValue(chip: UChip): string {
  if (chip.value) return chip.value;
  return Array.from(chip.childNodes)
    .filter((n) => n.nodeType === Node.TEXT_NODE || (n instanceof Element && !n.slot))
    .map((n) => n.textContent ?? '').join(' ').replace(/\s+/g, ' ').trim();
}

declare global {
  interface HTMLElementTagNameMap {
    'u-chip-group': UChipGroup;
  }
}
