import { describe, it, expect, beforeEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/slider/USlider.js';
import type { USlider } from '../../src/components/slider/USlider.js';

const MARKS = [0, 40, 45, 90].map((value) => ({ value }));

async function mount(props: Partial<USlider> = {}): Promise<{ el: USlider; thumb: HTMLElement; log: string[] }> {
  const el = document.createElement('u-slider');
  el.style.cssText = 'display:block;width:300px';
  Object.assign(el, { min: 0, max: 100, marks: MARKS, marksOnly: true, value: 40 }, props);
  const log: string[] = [];
  for (const type of ['input', 'change']) document.body.addEventListener(type, (e) => { if (e.target === el) log.push(`${type}:${JSON.stringify(el.value)}`); });
  document.body.append(el);
  await el.updateComplete;
  return { el, log, thumb: el.shadowRoot!.querySelector<HTMLElement>('.thumb[data-thumb="min"]')! };
}

const at = (el: USlider, percent: number): { clientX: number; clientY: number } => {
  const track = el.shadowRoot!.querySelector('.track')!.getBoundingClientRect();
  return { clientX: track.left + (track.width * percent) / 100, clientY: track.top + track.height / 2 };
};
const pointer = (target: EventTarget, type: string, where: { clientX: number; clientY: number }) =>
  target.dispatchEvent(new PointerEvent(type, { ...where, bubbles: true, composed: true, cancelable: true }));

describe('u-slider marks-only — 손잡이는 마크의 값에만 선다', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('준 값은 가장 가까운 마크로 간다 — 마크가 나중에 와도', async () => {
    const { el } = await mount({ value: 70 });
    expect(el.value).toBe(90);
    el.marks = [{ value: 10 }, { value: 80 }];
    await el.updateComplete;
    expect(el.value).toBe(80);
  });

  it('화살표는 간격이 얼마든 다음 마크로, Home · End 는 첫 마크와 끝 마크로 간다', async () => {
    const { el, thumb } = await mount();
    thumb.focus();
    const walk: unknown[] = [];
    for (const key of ['{ArrowRight}', '{ArrowRight}', '{ArrowRight}', '{ArrowLeft}', '{Home}', '{ArrowLeft}', '{End}', '{PageDown}', '{PageDown}']) {
      await userEvent.keyboard(key);
      walk.push(el.value);
    }
    expect(walk).toEqual([45, 90, 90, 45, 0, 0, 90, 45, 40]);
  });

  it('끄는 동안 마크 사이에 서지 않고, 값이 바뀔 때마다 input · 놓을 때 change 한 번', async () => {
    const { el, log } = await mount();
    pointer(el.shadowRoot!.querySelector('.container')!, 'pointerdown', at(el, 40));
    for (const p of [41, 43, 44, 60, 80]) pointer(document, 'pointermove', at(el, p));
    expect(log).toEqual(['input:45', 'input:90']);
    pointer(document, 'pointerup', at(el, 80));
    expect(log).toEqual(['input:45', 'input:90', 'change:90']);
  });

  it('범위의 두 손잡이도 마크에 선다', async () => {
    const { el } = await mount({ range: true, value: [3, 70] });
    expect(el.value).toEqual([0, 90]);
  });
});

describe('u-slider — input 은 값이 바뀔 때마다, change 는 확정될 때', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('마크가 있어도 marks-only 가 아니면 step 의 격자에 선다', async () => {
    const { el, thumb } = await mount({ marksOnly: false, value: 40 });
    thumb.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(el.value).toBe(41);
  });

  it('키 하나에 input 다음 change — 끝에서 더 누르거나 앱이 값을 써 넣으면 아무것도 나지 않는다', async () => {
    const { el, log, thumb } = await mount({ marksOnly: false, value: 99 });
    thumb.focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(log).toEqual(['input:100', 'change:100']);
    el.value = 10;
    await el.updateComplete;
    expect(log.length).toBe(2);
  });

  it('트랙을 누르면 초점이 손잡이에 간다 — 이어서 화살표로 다듬는다', async () => {
    const { el, thumb } = await mount({ marksOnly: false, value: 10 });
    await userEvent.click(el.shadowRoot!.querySelector('.track')!);
    expect(el.shadowRoot!.activeElement).toBe(thumb);
    await userEvent.keyboard('{ArrowRight}');
    expect(el.value).toBe(51);
  });

  it('브라우저가 거둔 드래그는 거기서 끝난다 — 다음 움직임이 손잡이를 끌지 않는다', async () => {
    const { el, log } = await mount({ marksOnly: false, value: 10 });
    pointer(el.shadowRoot!.querySelector('.container')!, 'pointerdown', at(el, 50));
    pointer(document, 'pointercancel', at(el, 50));
    pointer(document, 'pointermove', at(el, 80));
    expect(el.value).toBe(50);
    expect(log).toEqual(['input:50', 'change:50']);
  });
});
