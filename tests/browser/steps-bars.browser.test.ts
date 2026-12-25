import { describe, it, expect, afterEach } from 'vitest';
import '../../src/components/steps/USteps.js';
import type { USteps, StepItem } from '../../src/components/steps/USteps.js';
import { Locale } from '../../src/utilities/Locale.js';
import { forcedColors, expectPaintMode } from './forced-colors.js';

/**
 * `u-steps appearance="bars"` — 단계마다 막대가 칸을 고르게 나눠 갖고, 그 아래 이름과 보조 문구(날짜)가 선다. 주문 상세처럼
 * 단계가 일곱이고 단계마다 날짜가 붙는 자리의 모양이다. `skipped` 는 이 건의 경로에 없는 단계(시안 없는 주문의 «시안»)다.
 * NEGATIVE: 기본(`line`)은 종전대로 표식과 연결선이다.
 */
afterEach(async () => { document.body.replaceChildren(); Locale.set('en'); await forcedColors(false); });

async function mount(appearance?: string): Promise<USteps> {
  const el = document.createElement('u-steps') as USteps;
  if (appearance) el.setAttribute('appearance', appearance);
  el.style.width = '700px';
  el.items = [
    { label: 'Intake', description: '10/21' },
    { label: 'Proof', description: 'none', status: 'skipped' },
    { label: 'Check', description: '10/21' },
    { label: 'Plate', description: '10/21 batch 50' },
    { label: 'Print' }, { label: 'Foil · pack' }, { label: 'Ship' },
  ];
  el.current = 3;
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

const steps = (el: USteps) => [...el.shadowRoot!.querySelectorAll<HTMLElement>('.step')];

describe('u-steps bars', () => {
  it('gives every step an equal column with its bar on top and the text under it', async () => {
    const el = await mount('bars');
    const boxes = steps(el).map((s) => s.getBoundingClientRect());
    const widths = boxes.map((b) => Math.round(b.width));
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
    expect(el.shadowRoot!.querySelectorAll('.connector').length).toBe(0);
    const first = steps(el)[0];
    const bar = first.querySelector('.marker')!.getBoundingClientRect();
    const title = first.querySelector('.title')!.getBoundingClientRect();
    expect(Math.round(bar.width)).toBe(Math.round(boxes[0].width));
    expect(bar.height).toBeLessThan(12);
    expect(title.top).toBeGreaterThanOrEqual(bar.bottom);
  });

  it('fills the travelled and current bars, leaves upcoming and skipped empty, and names skipped for assistive tech', async () => {
    const el = await mount('bars');
    const fill = (i: number) => getComputedStyle(steps(el)[i].querySelector('.marker')!).backgroundColor;
    expect(fill(0)).toBe(fill(3));
    expect(fill(4)).toBe(fill(1));
    expect(fill(0)).not.toBe(fill(4));
    expect(steps(el)[3].getAttribute('aria-current')).toBe('step');
    expect(steps(el)[1].querySelector('.sr-only')?.textContent).toBe('Skipped');
  });

  it('NEGATIVE — the default line keeps markers and connectors', async () => {
    const el = await mount();
    expect(el.shadowRoot!.querySelectorAll('.connector').length).toBe(6);
    expect(steps(el)[0].querySelector('.marker svg')).not.toBeNull();
  });
});

/**
 * The current step's own colour and thickness — opt-in, so a page that sets neither sees what it saw before.
 * `tone` on the current item colours its bar or segment (as it colours the `cells` marker); `overdue` is a state and wins.
 * `--steps-current-bar-height` thickens the current bar and spills evenly above and below, so names stay on one line.
 */
describe('u-steps bars and compact — the current step', () => {
  const WARN = 'rgb(0, 0, 200)', DANGER = 'rgb(200, 0, 0)', LATE = 'rgb(0, 128, 0)', FILL = 'rgb(10, 10, 10)';
  async function mountCurrent(appearance: 'bars' | 'compact', current: Partial<StepItem>, css = '') {
    const el = await mount(appearance);
    el.style.cssText += `;--u-warning-color:${WARN};--u-danger-color:${DANGER};--steps-overdue-color:${LATE};--steps-bar-color:${FILL};--steps-current-color:${FILL};${css}`;
    el.items = el.items.map((it, i) => (i === 3 ? { ...it, ...current } : it));
    await el.updateComplete;
    return el;
  }
  const marker = (el: USteps, i: number) => steps(el)[i].querySelector<HTMLElement>('.marker')!;
  const fill = (el: USteps, i: number) => getComputedStyle(marker(el, i)).backgroundColor;

  for (const appearance of ['bars', 'compact'] as const) {
    it(`${appearance}: tone colours the current step, overdue wins over it`, async () => {
      expect(fill(await mountCurrent(appearance, { tone: 'warning' }), 3)).toBe(WARN);
      expect(fill(await mountCurrent(appearance, { tone: 'danger' }), 3)).toBe(DANGER);
      expect(fill(await mountCurrent(appearance, { tone: 'danger', overdue: true }), 3)).toBe(LATE);
    });

    it(`${appearance}: tone colours a partly done current step's fill`, async () => {
      const el = await mountCurrent(appearance, { tone: 'danger', progress: 0.5 });
      expect(getComputedStyle(marker(el, 3)).backgroundImage).toContain(DANGER);
    });

    it(`NEGATIVE — ${appearance}: without tone the current step keeps the current colour, and tone on a travelled step does nothing`, async () => {
      expect(fill(await mountCurrent(appearance, {}), 3)).toBe(FILL);
      const el = await mount(appearance);
      el.style.cssText += `;--u-danger-color:${DANGER};--steps-bar-color:${FILL};--steps-current-color:${FILL}`;
      el.items = el.items.map((it, i) => (i === 0 ? { ...it, tone: 'danger' } : it));
      await el.updateComplete;
      expect(fill(el, 0)).not.toBe(DANGER);
    });
  }

  it('forced colours: a toned or late current step still paints the system highlight, in bars and compact', async () => {
    await forcedColors(true);
    expectPaintMode(true);
    const probe = document.createElement('div');
    probe.style.cssText = 'background: Highlight';
    document.body.append(probe);
    const highlight = getComputedStyle(probe).backgroundColor;
    for (const appearance of ['bars', 'compact'] as const) {
      for (const current of [{ tone: 'danger' as const }, { tone: 'warning' as const }, { overdue: true }]) {
        expect(fill(await mountCurrent(appearance, current), 3), `${appearance} ${JSON.stringify(current)}`).toBe(highlight);
      }
    }
  });

  it('bars: a thicker current bar spills evenly and leaves every name on one line', async () => {
    const el = await mountCurrent('bars', {}, '--steps-bar-height:4px;--steps-current-bar-height:10px');
    const bar = (i: number) => marker(el, i).getBoundingClientRect();
    const title = (i: number) => steps(el)[i].querySelector('.title')!.getBoundingClientRect().top;
    expect(Math.round(bar(3).height)).toBe(10);
    expect(Math.round(bar(2).height)).toBe(4);
    expect(Math.round(bar(3).top + bar(3).height / 2)).toBe(Math.round(bar(2).top + bar(2).height / 2));
    expect(Math.round(title(3))).toBe(Math.round(title(2)));
  });

  it('compact: a thicker current segment stays centred on the track', async () => {
    const el = await mountCurrent('compact', {}, '--steps-bar-height:4px;--steps-current-bar-height:10px');
    const seg = (i: number) => marker(el, i).getBoundingClientRect();
    expect(Math.round(seg(3).height)).toBe(10);
    expect(Math.round(seg(3).top + seg(3).height / 2)).toBe(Math.round(seg(2).top + seg(2).height / 2));
  });

  it('bars: --steps-current-title-weight sets the name of the current step only', async () => {
    const weight = (el: USteps, i: number) => getComputedStyle(steps(el)[i].querySelector('.title')!).fontWeight;
    const plain = await mountCurrent('bars', {});
    expect([2, 3, 4].map((i) => weight(plain, i))).toEqual(['400', '600', '400']);
    const el = await mountCurrent('bars', {}, '--steps-current-title-weight:700');
    expect([2, 3, 4].map((i) => weight(el, i))).toEqual(['400', '700', '400']);
  });

  it('NEGATIVE — without --steps-current-bar-height the current bar is as thick as the others', async () => {
    const el = await mountCurrent('bars', {}, '--steps-bar-height:4px');
    expect(Math.round(marker(el, 3).getBoundingClientRect().height)).toBe(4);
  });
});
