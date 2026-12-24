import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property, query } from 'lit/decorators.js';
import '../icon/UIcon.js';

import { UElement } from '../UElement.js';
import { enumeratedValues } from '../../utilities/enumerated.js';
import { SlotPresence } from '../../utilities/slotPresence.js';
import { statusIcon } from '../../utilities/statusIcon.js';
import { styles } from './UVerdict.styles.js';

/**
 * 판정의 톤 — `neutral` 아직 아무것도 없음(또는 «이미 한 것») · `pending` 물어보는 중 · `success` 받음 · `warning` 받지 않음,
 * 사람이 할 일이 있음 · `danger` 모르거나 틀림 · `info` 알림.
 */
export type VerdictTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'pending';

/** 이 톤은 하던 말을 끊고 읽힌다 — 받아들여지지 않은 것을 모르고 다음 것으로 넘어가지 않게. */
const URGENT: readonly VerdictTone[] = ['warning', 'danger'];

/**
 * 방금 한 일 하나의 결과를 면 하나로 크게 말합니다 — 스캔이 받아들여졌는지, 검사가 통과했는지. 몇 걸음 떨어진 자리에서
 * 곁눈으로 읽도록 색 면 · 끝의 띠 · 큰 표지 · 한마디(`heading`)가 같은 답을 네 번 합니다.
 *
 * 결과가 바뀌면 테두리가 한 번 번쩍이고(움직임 줄이기에서는 아닙니다) 보조기기가 읽습니다: `warning` · `danger` 는 하던 말을 끊고,
 * 나머지는 차례를 기다립니다. 같은 결과가 이어지면 바뀐 것이 없으므로 `flash()` 로 알립니다. 소리 · 진동은 `Cues` 가 같은 톤 이름으로 냅니다.
 *
 * 화면 전체의 상태를 말하는 것이 아니라면 `u-alert`, 보여 줄 것이 없는 자리는 `u-empty-state` 를 씁니다.
 *
 * @slot - 한마디 아래의 설명 — 결과와 함께 읽힙니다
 * @slot icon - 표지. 비우면 톤의 아이콘(`neutral` · `pending` 에는 없음)
 * @slot eyebrow - 한마디 위의 작은 줄 — 시각, 작업대
 * @slot detail - 면 폭 전체를 쓰는 자리 — 옮겨 간 경로, 비교표
 * @slot note - 아래 줄의 작은 글
 * @slot actions - 아래 줄의 단추
 *
 * @csspart face - 면
 * @csspart mark - 표지
 * @csspart heading - 한마디
 * @csspart code - 읽은 코드나 번호
 *
 * @cssprop --verdict-color - 띠 · 표지 · 한마디의 색
 * @cssprop --verdict-surface - 면의 색
 * @cssprop --verdict-edge - 테두리의 색
 * @cssprop --verdict-heading-size - 한마디의 글자 크기 (기본: 면의 폭에 따라 30 · 44 · 64px)
 * @cssprop --verdict-code-size - 코드의 글자 크기 (기본: 24 · 34 · 46px)
 * @cssprop --verdict-mark-size - 표지의 크기 (기본: 56 · 96 · 144px)
 */
@customElement('u-verdict')
export class UVerdict extends UElement {
  static override enumerated = {
    ...super.enumerated,
    tone: enumeratedValues<VerdictTone>()(['neutral', 'info', 'success', 'warning', 'danger', 'pending']),
  };

  static styles = [super.styles, styles];

  /** 판정의 톤 */
  @property({ type: String, reflect: true }) tone: VerdictTone = 'neutral';
  /** 한마디 — 멀리서 읽을 두세 낱말 */
  @property({ type: String }) heading = '';
  /** 무엇에 대한 판정인가 — 읽은 코드, 번호 */
  @property({ type: String }) code = '';

  private readonly slots = new SlotPresence(this, ['icon', 'eyebrow', 'detail', 'note', 'actions']);
  @query('.face') private face?: HTMLElement;

  protected updated(changed: PropertyValues): void {
    super.updated(changed);
    // 처음 그린 것은 바뀐 것이 아니고, 아무것도 없는 상태로 돌아간 것은 결과가 아니다.
    const first = changed.has('tone') && changed.get('tone') === undefined;
    if (!first && this.tone !== 'neutral' && ['tone', 'heading', 'code'].some((k) => changed.has(k))) this.flash();
  }

  /** 테두리를 한 번 번쩍인다 — 앞과 같은 결과가 또 나왔을 때 «새로 나온 것» 임을 보인다. */
  public flash(): void {
    if (typeof this.face?.animate !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const running of this.face.getAnimations()) if (running.id === 'flash') running.cancel();
    this.face.animate(
      [{ boxShadow: '0 0 0 10px var(--verdict-color)' }, { boxShadow: '0 0 0 0 transparent' }],
      { id: 'flash', duration: 500, easing: 'ease-out' },
    );
  }

  render() {
    const icon = statusIcon(this.tone);
    const own = this.slots.has('icon');
    const foot = this.slots.has('note') || this.slots.has('actions');
    return html`
      <div class="face ${own || icon ? '' : 'no-mark'}" part="face">
        <span class="stripe"></span>
        <div class="mark ${own ? 'own' : ''}" part="mark" aria-hidden="true" ?hidden=${!own && !icon}>
          <slot name="icon">${icon ? html`<u-icon lib="internal" name=${icon}></u-icon>` : nothing}</slot>
        </div>
        <div class="said" role="status" aria-live=${URGENT.includes(this.tone) ? 'assertive' : 'polite'} aria-atomic="true">
          <div class="eyebrow" ?hidden=${!this.slots.has('eyebrow')}><slot name="eyebrow"></slot></div>
          <div class="heading" part="heading">${this.heading}</div>
          <div class="code" part="code" ?hidden=${!this.code}><bdi>${this.code}</bdi></div>
          <div class="body"><slot></slot></div>
        </div>
        <div class="detail" ?hidden=${!this.slots.has('detail')}><slot name="detail"></slot></div>
        <div class="foot" ?hidden=${!foot}>
          <div class="note" ?hidden=${!this.slots.has('note')}><slot name="note"></slot></div>
          <div class="actions" ?hidden=${!this.slots.has('actions')}><slot name="actions"></slot></div>
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-verdict': UVerdict;
  }
}
