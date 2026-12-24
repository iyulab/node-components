import { describe, it, expect, afterEach } from 'vitest';
import { html } from 'lit';
import { server, userEvent } from 'vitest/browser';
import '../../src/index.js';
import type { UTour, TourStep, UTourFinishDetail } from '../../src/components/tour/UTour.js';
import type { UDialog } from '../../src/components/dialog/UDialog.js';
import { Locale } from '../../src/utilities/Locale.js';
import { axTree } from './ax.js';
import { forcedColors, expectPaintMode } from './forced-colors.js';
import { pressTab } from './tab.js';

/**
 * `u-tour` — 대상 하나를 밝히고(둘레는 막고 구멍 안은 실제로 눌린다) 그 옆에 카드를 붙이는 둘러보기.
 * 구멍 · 막은 곳은 `elementFromPoint` 로, 눌림은 실제 클릭으로, 이름과 알림은 Chromium 접근성 트리로 잰다.
 */
/** 접근성 트리 · 강제 색 에뮬레이션은 CDP 로 재므로 Chromium 에서만 돈다(WebKit 표본은 구멍 · 눌림 · 초점을 잰다). */
const chromium = server.browser === 'chromium';

afterEach(async () => {
  document.querySelectorAll<UTour>('u-tour').forEach((t) => t.cancel());
  document.body.replaceChildren();
  window.scrollTo(0, 0);
  Locale.set('en');
  if (chromium) await forcedColors(false);
});

interface Recorded {
  steps: number[];
  skips: number[];
  finishes: UTourFinishDetail[];
}

const PAGE = `
  <div style="padding: 24px; display: flex; flex-direction: column; gap: 40px; align-items: flex-start">
    <button id="a">Alpha</button>
    <button id="b">Beta</button>
    <button id="c">Gamma</button>
  </div>`;

async function mount(page = PAGE, steps?: TourStep[]) {
  document.body.innerHTML = `${page}<u-tour></u-tour>`;
  const tour = document.querySelector('u-tour') as UTour;
  await tour.updateComplete;
  const rec: Recorded = { steps: [], skips: [], finishes: [] };
  tour.addEventListener('step', (e) => rec.steps.push(e.detail.index));
  tour.addEventListener('step-skip', (e) => rec.skips.push(e.detail.index));
  tour.addEventListener('finish', (e) => rec.finishes.push(e.detail));
  if (steps) tour.steps = steps;
  return { tour, rec };
}

const q = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const inner = <T extends HTMLElement = HTMLElement>(tour: UTour, sel: string) => tour.shadowRoot!.querySelector<T>(sel)!;
const center = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
const hit = (el: Element) => {
  const { x, y } = center(el);
  return document.elementFromPoint(x, y);
};
const deep = (): Element | null => {
  let el: Element | null = document.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el;
};
/** `el` 이 `root` 의 섀도 트리 안(안쪽 컴포넌트의 섀도 포함)에 있는가. */
const within = (root: Element, el: Element | null) => {
  let node: Node | null = el;
  while (node) {
    if (node === root) return true;
    node = node.parentNode ?? (node instanceof ShadowRoot ? node.host : null);
  }
  return false;
};
const settle = () => new Promise((r) => setTimeout(r, 120));

describe('u-tour — 구멍과 막', () => {
  it('🔴대상은 구멍 안이라 눌리고, 그 밖은 막혀 있다(층이 클릭을 삼킨다)', async () => {
    const { tour, rec } = await mount(PAGE, [{ target: '#a', title: 'Alpha', content: 'Press it.' }, { content: 'Done' }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);

    // 구멍 안 — 대상이 그대로 맞는다.
    expect(hit(q('#a'))).toBe(q('#a'));
    // 구멍 밖 — 맞는 것은 아래 단추가 아니라 둘러보기 층(섀도 밖에서는 호스트)이다.
    expect(hit(q('#b'))).toBe(tour);
    expect(hit(q('#c'))).toBe(tour);

    // 실제 클릭이 대상에 닿는다(구멍이 막혔다면 Playwright 의 가림 검사가 이 클릭을 기다리다 시간 초과한다).
    let clicks = 0;
    q('#a').addEventListener('click', () => clicks++);
    await userEvent.click(q('#a'));
    expect(clicks).toBe(1);
  });

  it('강조 테두리는 대상보다 padding 만큼 크고 클릭을 통과시킨다', async () => {
    const { tour, rec } = await mount(PAGE, [{ target: '#a', padding: 10, content: 'x' }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    const ring = inner(tour, '.highlight').getBoundingClientRect();
    const t = q('#a').getBoundingClientRect();
    expect([ring.left, ring.top, ring.width, ring.height].map(Math.round)).toEqual([t.left - 10, t.top - 10, t.width + 20, t.height + 20].map(Math.round));
    expect(getComputedStyle(inner(tour, '.highlight')).pointerEvents).toBe('none');
  });

  it('대상이 없는 단계는 가운데 카드이고 화면 전체를 막는다', async () => {
    const { tour, rec } = await mount(PAGE, [{ title: 'Welcome', content: 'Hello' }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    expect(hit(q('#a'))).toBe(tour);
    expect(hit(q('#c'))).toBe(tour);
    const card = inner(tour, '.card').getBoundingClientRect();
    expect(Math.abs(card.left + card.width / 2 - window.innerWidth / 2)).toBeLessThan(2);
    expect(Math.abs(card.top + card.height / 2 - window.innerHeight / 2)).toBeLessThan(2);
  });

  it('스크롤하면 강조와 카드가 대상을 따라간다', async () => {
    const { tour, rec } = await mount(
      `<div style="height: 1600px; padding-top: 200px"><button id="a">Alpha</button></div>`,
      [{ target: '#a', content: 'x' }],
    );
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    window.scrollTo(0, 80);
    await expect.poll(() => {
      const ring = inner(tour, '.highlight').getBoundingClientRect();
      return Math.round(ring.top - (q('#a').getBoundingClientRect().top - 6));
    }).toBe(0);
    await settle();
    const card = inner(tour, '.card').getBoundingClientRect();
    const target = q('#a').getBoundingClientRect();
    expect(card.top).toBeGreaterThanOrEqual(target.bottom - 1);
  });
});

describe('u-tour — 단계가 넘어가는 조건', () => {
  it('기본은 «다음» — 마지막 단계의 «끝내기» 는 completed 로 끝낸다', async () => {
    const { tour, rec } = await mount(PAGE, [{ target: '#a', content: 'one' }, { target: '#b', content: 'two' }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    expect(inner(tour, '.progress').textContent!.trim()).toBe('1 / 2');
    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => rec.steps).toEqual([0, 1]);
    expect(tour.index).toBe(1);
    expect(inner(tour, '.next').textContent!.trim()).toBe('Finish');
    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => rec.finishes).toEqual([{ reason: 'completed', index: 1 }]);
    expect(tour.open).toBe(false);
    expect(tour.shadowRoot!.querySelector('.layer')).toBeNull();
    expect(hit(q('#b'))).toBe(q('#b')); // 막이 걷혔다
  });

  it('«이전» 은 앞 단계로 간다(첫 단계에는 없다)', async () => {
    const { tour, rec } = await mount(PAGE, [{ target: '#a', content: 'one' }, { target: '#b', content: 'two' }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    expect(tour.shadowRoot!.querySelector('.previous')).toBeNull();
    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => rec.steps).toEqual([0, 1]);
    await userEvent.click(inner(tour, '.previous'));
    await expect.poll(() => rec.steps).toEqual([0, 1, 0]);
  });

  it('🔴advance: click — 사용자가 대상을 실제로 눌러야 넘어가고, 대상의 자기 핸들러가 먼저 돈다', async () => {
    const { tour, rec } = await mount(PAGE, [
      { target: '#a', content: 'Press Alpha', advance: 'click' },
      { target: '#b', content: 'Now Beta' },
    ]);
    const log: string[] = [];
    q('#a').addEventListener('click', () => log.push(`handler(step ${tour.index})`));
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    expect(tour.shadowRoot!.querySelector('.next')).toBeNull(); // «다음» 이 없다 — 사용자가 직접 한다
    await settle();
    expect(tour.index).toBe(0);
    await userEvent.click(q('#a'));
    await expect.poll(() => rec.steps).toEqual([0, 1]);
    expect(log).toEqual(['handler(step 0)']); // 핸들러가 단계가 바뀌기 전에 돌았다
  });

  it('🔴«다음» 이 없는 단계는 그 자리에 할 일을 말하고(알림에도 읽힌다) 강조 테두리가 맥박친다 — «다음» 이 있는 단계에는 없다', async () => {
    const { tour, rec } = await mount(PAGE, [
      { target: '#a', content: 'Open the form', advance: 'click' },
      { target: '#b', content: 'Fill it', advance: () => false },
      { target: '#c', content: 'Read this' },
    ]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    expect(inner(tour, '.cue').textContent).toBe('Press the highlighted area');
    expect(inner(tour, '.footer').lastElementChild).toBe(inner(tour, '.cue')); // «다음» 이 서던 자리
    expect(getComputedStyle(inner(tour, '.highlight')).animationName).toBe('act-pulse');
    await expect.poll(() => inner(tour, '.live').textContent).toBe('Step 1 of 3. Open the form. Press the highlighted area');

    await userEvent.click(q('#a'));
    await expect.poll(() => rec.steps).toEqual([0, 1]);
    expect(inner(tour, '.cue').textContent).toBe('Continue in the highlighted area');

    tour.next();
    await expect.poll(() => rec.steps).toEqual([0, 1, 2]);
    await settle();
    expect(tour.shadowRoot!.querySelector('.cue')).toBeNull();
    expect(getComputedStyle(inner(tour, '.highlight')).animationName).toBe('none');
  });

  it('🔴advance: 함수 — 앱 조건이 참이 되면(DOM 이 안 바뀌어도 check · 주기 확인으로) 넘어간다', async () => {
    let saved = false;
    const { tour, rec } = await mount(PAGE, [
      { target: '#a', content: 'Save it', advance: () => saved },
      { target: '#b', content: 'Saved' },
    ]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await settle();
    expect(tour.index).toBe(0);
    saved = true;
    tour.check();
    await expect.poll(() => rec.steps).toEqual([0, 1]);
  });

  it('조건이 처음부터 참이면 곧바로 넘어간다 · 주기 확인도 잡는다', async () => {
    let flag = false;
    const { tour, rec } = await mount(PAGE, [
      { target: '#a', content: 'x', advance: () => true },
      { target: '#b', content: 'y', advance: () => flag },
      { target: '#c', content: 'z' },
    ]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([1]);
    flag = true; // check() 를 부르지 않는다 — 250ms 주기가 본다
    await expect.poll(() => rec.steps, { timeout: 3000 }).toEqual([1, 2]);
  });

  it('{ appears } · { gone } — 보이는 요소가 생기거나 없어지면 넘어간다', async () => {
    const { tour, rec } = await mount(PAGE + '<div id="panel"></div>', [
      { target: '#a', content: 'open the panel', advance: { appears: '#panel button' } },
      { target: '#panel button', content: 'close the panel', advance: { gone: '#panel button' } },
      { target: '#c', content: 'end' },
    ]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    q('#panel').innerHTML = '<button id="inpanel">In panel</button>';
    await expect.poll(() => rec.steps).toEqual([0, 1]);
    q('#panel').innerHTML = '';
    await expect.poll(() => rec.steps).toEqual([0, 1, 2]);
  });
});

describe('u-tour — 대상이 없을 때', () => {
  it('🔴대상이 아직 없으면 화면을 막지 않고 기다렸다가, 생기면 그때 밝힌다', async () => {
    const { tour, rec } = await mount(PAGE, [{ target: '#a', content: 'one' }, { target: '#late', content: 'late one' }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await userEvent.click(inner(tour, '.next'));
    await settle();
    expect(rec.steps).toEqual([0]); // 아직 보이지 않았다
    expect(hit(q('#b'))).toBe(q('#b')); // 기다리는 동안 아래 화면은 막히지 않는다
    const late = document.createElement('button');
    late.id = 'late';
    late.textContent = 'Late';
    document.body.prepend(late);
    await expect.poll(() => rec.steps).toEqual([0, 1]);
    expect(hit(late)).toBe(late);
  });

  it('🔴끝내 없으면 timeout 뒤 step-skip 을 내고 다음 단계로 간다', async () => {
    const { tour, rec } = await mount(PAGE, [
      { target: '#a', content: 'one' },
      { target: '#nope', content: 'never', timeout: 200 },
      { target: '#c', content: 'three' },
    ]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => rec.skips).toEqual([1]);
    await expect.poll(() => rec.steps).toEqual([0, 2]);
    expect(tour.index).toBe(2);
  });

  it('단계 도중 대상이 사라지면 다시 기다리고, 돌아오면 이어서 밝힌다', async () => {
    const { tour, rec } = await mount(PAGE + '<div id="slot"><button id="t">Temp</button></div>', [{ target: '#t', content: 'x', timeout: 2000 }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    q('#slot').innerHTML = '';
    await expect.poll(() => inner(tour, '.layer').hidden).toBe(true);
    expect(hit(q('#b'))).toBe(q('#b'));
    q('#slot').innerHTML = '<button id="t">Temp</button>';
    await expect.poll(() => inner(tour, '.layer').hidden).toBe(false);
    expect(hit(q('#t'))).toBe(q('#t'));
    expect(rec.steps).toEqual([0]); // 같은 단계를 다시 알리지 않는다
  });
});

describe('u-tour — 입력을 채워 가며 배우는 단계(ready · skip · missing)', () => {
  const FORM = PAGE + '<input id="name" aria-label="Name">';

  it('🔴ready 가 거짓이면 «다음» 이 꺼지고 이유가 보이며, 참이 돼도 스스로 넘어가지 않는다(advance 함수와 다르다)', async () => {
    const { tour, rec } = await mount(FORM, [
      { target: '#name', title: 'Name', content: 'Type a name', ready: () => q<HTMLInputElement>('#name').value.length > 0, needs: 'Fill in the name first' },
      { target: '#b', content: 'two' },
    ]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    expect(inner(tour, '.next').hasAttribute('disabled')).toBe(true);
    const needs = inner(tour, '.needs');
    expect(needs.getAttribute('role')).toBe('status');
    expect(needs.textContent!.trim()).toBe('Fill in the name first');

    await userEvent.fill(q('#name'), 'Kim');
    await expect.poll(() => inner(tour, '.next').hasAttribute('disabled')).toBe(false);
    expect(inner(tour, '.needs').textContent!.trim()).toBe('');
    await settle();
    expect(tour.index).toBe(0); // 조건이 참이 됐어도 사용자가 «다음» 을 누를 때까지 머문다
    expect(rec.steps).toEqual([0]);

    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => rec.steps).toEqual([0, 1]);
  });

  it('ready 를 값 없이(주기 확인) 바꿔도 따라가고, 던지면 거짓으로 본다', async () => {
    let ok = false;
    const { tour, rec } = await mount(PAGE, [{ target: '#a', content: 'x', ready: () => ok }, { target: '#b', content: 'y', ready: () => { throw new Error('boom'); } }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    expect(inner(tour, '.next').hasAttribute('disabled')).toBe(true);
    ok = true; // check() 를 부르지 않는다 — 250ms 주기가 본다
    await expect.poll(() => inner(tour, '.next').hasAttribute('disabled'), { timeout: 3000 }).toBe(false);
    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => rec.steps).toEqual([0, 1]);
    expect(inner(tour, '.next').hasAttribute('disabled')).toBe(true);
  });

  it('🔴skip 이 참이면 대상이 화면에 있어도 기다림 없이 건너뛰고 step-skip 을 낸다 · 되돌아갈 때는 가던 방향으로', async () => {
    const { tour, rec } = await mount(PAGE, [
      { target: '#a', content: 'one' },
      { target: '#b', content: 'already done', skip: () => true },
      { target: '#c', content: 'three' },
    ]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => rec.steps).toEqual([0, 2]);
    expect(rec.skips).toEqual([1]);
    expect(tour.index).toBe(2);

    await userEvent.click(inner(tour, '.previous')); // 1 은 건너뛰고 0 으로
    await expect.poll(() => rec.steps).toEqual([0, 2, 0]);
    expect(rec.skips).toEqual([1, 1]);
  });

  it('skip 은 들어올 때 한 번만 본다 — 단계에 머무는 동안 참이 돼도 쫓겨나지 않는다', async () => {
    let done = false;
    const { tour, rec } = await mount(PAGE, [{ target: '#a', content: 'one', skip: () => done }, { target: '#b', content: 'two' }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    done = true;
    tour.check();
    await settle();
    expect(tour.index).toBe(0);
    expect(rec.skips).toEqual([]);
  });

  it('🔴missing 이 있으면 대상이 끝내 없어도 건너뛰지 않고 안내를 보이며(다음 없음 · 이전 있음), 대상이 돌아오면 단계가 이어진다', async () => {
    const { tour, rec } = await mount(PAGE, [
      { target: '#a', content: 'one' },
      { target: '#gone', title: 'Inside', content: 'Press Save in the window', missing: 'The window closed — go back with Previous', timeout: 150 },
      { target: '#c', content: 'three' },
    ]);
    const missing: number[] = [];
    tour.addEventListener('step-missing', (e) => missing.push(e.detail.index));
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => missing).toEqual([1]);

    expect(inner(tour, '.layer').hidden).toBe(false);
    expect(inner(tour, '.body').textContent!.trim()).toBe('The window closed — go back with Previous');
    expect(tour.shadowRoot!.querySelector('.next')).toBeNull();
    expect(tour.shadowRoot!.querySelector('.previous')).not.toBeNull();
    expect(tour.shadowRoot!.querySelector('.end')).not.toBeNull();
    await settle();
    await settle();
    expect(tour.index).toBe(1); // 건너뛰지 않았다 — 한참 뒤에도 그 자리다
    expect(rec.skips).toEqual([]);
    expect(rec.steps).toEqual([0]); // «단계가 보였다» 가 아니다

    const gone = document.createElement('button');
    gone.id = 'gone';
    gone.textContent = 'Gone';
    document.body.prepend(gone);
    await expect.poll(() => rec.steps).toEqual([0, 1]);
    expect(inner(tour, '.body').textContent!.trim()).toBe('Press Save in the window');
    expect(tour.shadowRoot!.querySelector('.next')).not.toBeNull();
    expect(hit(gone)).toBe(gone);
  });

  it('missing 안내에서 «이전» 은 앞 단계로 간다', async () => {
    const { tour, rec } = await mount(PAGE, [
      { target: '#a', content: 'one' },
      { target: '#gone', content: 'x', missing: 'closed', timeout: 100 },
    ]);
    const missing: number[] = [];
    tour.addEventListener('step-missing', (e) => missing.push(e.detail.index));
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => missing).toEqual([1]);
    await userEvent.click(inner(tour, '.previous'));
    await expect.poll(() => rec.steps).toEqual([0, 0]);
    expect(tour.index).toBe(0);
  });

  it('🔴카드 안 보조 단추(content 의 Lit 단추)가 Tab 순환에 든다', async () => {
    const { tour, rec } = await mount(FORM, [{ target: '#name', content: html`Practice: <button id="helper" type="button">Fill a sample</button>` }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await expect.poll(() => deep()).toBe(inner(tour, '.card'));
    const helper = inner(tour, '#helper');
    const seen = new Set<Element | null>();
    for (let i = 0; i < 6; i++) {
      await pressTab();
      seen.add(deep());
    }
    expect(seen.has(helper)).toBe(true);
    expect(seen.has(q('#name'))).toBe(true);
    expect([...seen].every((el) => el === q('#name') || within(tour, el))).toBe(true); // 밖으로 나가지 않는다
  });
});

describe('u-tour — 초점 · 키보드', () => {
  it('🔴단계가 보이면 카드로 초점이 오고, Tab 은 카드와 대상 사이만 돈다', async () => {
    const { tour, rec } = await mount(PAGE, [{ target: '#a', title: 'Alpha', content: 'x' }, { target: '#b', content: 'y' }]);
    q('#c').focus();
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await expect.poll(() => deep()).toBe(inner(tour, '.card'));

    const seen: Array<'card' | 'target' | 'outside'> = [];
    const where = () => {
      const el = deep();
      return el === q('#a') ? 'target' : within(tour, el) ? 'card' : 'outside';
    };
    for (let i = 0; i < 6; i++) {
      await pressTab();
      seen.push(where());
    }
    expect(seen).not.toContain('outside');
    expect(seen).toContain('target');
    expect(seen).toContain('card');
  });

  it('🔴Esc 는 둘러보기를 dismissed 로 끝내고 시작 때 초점이 있던 요소로 돌려준다', async () => {
    const { tour, rec } = await mount(PAGE, [{ target: '#a', content: 'x' }, { target: '#b', content: 'y' }]);
    q('#c').focus();
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => rec.finishes).toEqual([{ reason: 'dismissed', index: 0 }]);
    expect(deep()).toBe(q('#c'));
  });

  it('«둘러보기 종료» 단추도 dismissed · cancel() 은 cancelled', async () => {
    const { tour, rec } = await mount(PAGE, [{ target: '#a', content: 'x' }, { target: '#b', content: 'y' }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await userEvent.click(inner(tour, '.end'));
    await expect.poll(() => rec.finishes).toEqual([{ reason: 'dismissed', index: 0 }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0, 0]);
    tour.cancel();
    expect(rec.finishes[1]).toEqual({ reason: 'cancelled', index: 0 });
  });

  it('open 속성으로 시작하고 끈다', async () => {
    const { tour, rec } = await mount(PAGE, [{ target: '#a', content: 'x' }]);
    tour.open = true;
    await expect.poll(() => rec.steps).toEqual([0]);
    tour.open = false;
    await expect.poll(() => rec.finishes).toEqual([{ reason: 'cancelled', index: 0 }]);
  });
});

describe('u-tour — 대화상자 위', () => {
  it('🔴모달 대화상자 안의 대상도 밝고 눌리며, 카드는 대화상자 위에 서고, 대화상자의 초점 가둠에 지지 않는다', async () => {
    document.body.innerHTML = `${PAGE}
      <u-dialog open><span slot="header">Dialog</span><button id="inside">Inside</button><button id="inside2">Inside 2</button></u-dialog>
      <u-tour></u-tour>`;
    const dialog = q<UDialog>('u-dialog');
    const tour = q<UTour>('u-tour');
    await dialog.updateComplete;
    await settle();
    const rec: number[] = [];
    tour.addEventListener('step', (e) => rec.push(e.detail.index));
    tour.steps = [{ target: '#inside', title: 'Inside', content: 'x' }];
    tour.start();
    await expect.poll(() => rec).toEqual([0]);

    expect(Number(inner(tour, '.layer').style.zIndex)).toBeGreaterThan(Number(dialog.style.zIndex));
    expect(hit(q('#inside'))).toBe(q('#inside'));
    expect(hit(q('#inside2'))).toBe(tour);

    const seen: Element[] = [];
    for (let i = 0; i < 6; i++) {
      await pressTab();
      await settle();
      seen.push(deep()!);
    }
    // 초점은 카드와 대상 사이를 돈다 — 대화상자의 가둠이 낚아채 가지 않았다.
    expect(seen).toContain(q('#inside'));
    expect(seen.some((el) => within(tour, el))).toBe(true);
    expect(seen).not.toContain(q('#inside2'));
  });
});

describe('u-tour — 접근성 · 말', () => {
  it.skipIf(!chromium)('🔴카드는 단계 제목이 이름인 비모달 dialog 이고, 단계가 정중한 알림 영역으로 읽힌다', async () => {
    const { tour, rec } = await mount(PAGE, [{ target: '#a', title: 'Pick Alpha', content: 'It is the first button.' }, { content: 'bye' }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await expect.poll(() => inner(tour, '.live').textContent!.trim()).toContain('Step 1 of 2');
    expect(inner(tour, '.live').textContent).toContain('It is the first button.');

    const nodes = await axTree();
    const dialogNode = nodes.find((n) => !n.ignored && n.role?.value === 'dialog' && n.name?.value === 'Pick Alpha');
    expect(dialogNode, '이름이 단계 제목인 dialog').toBeTruthy();
    expect(dialogNode!.properties?.some((p) => p.name === 'modal' && p.value.value === true)).toBe(false);
    const live = nodes.find((n) => n.properties?.some((p) => p.name === 'live' && p.value.value === 'polite'));
    expect(live, 'polite 알림 영역').toBeTruthy();
  });

  it('제목이 없으면 label(기본은 로케일의 «Guided tour»)이 이름이다', async () => {
    const { tour, rec } = await mount(PAGE, [{ content: 'plain' }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    expect(inner(tour, '.card').getAttribute('aria-label')).toBe('Guided tour');
    tour.label = 'Tour of the page';
    await tour.updateComplete;
    expect(inner(tour, '.card').getAttribute('aria-label')).toBe('Tour of the page');
  });

  it('로케일을 따른다 — ko 에서 단추와 알림이 한국어다', async () => {
    Locale.set('ko');
    const { tour, rec } = await mount(PAGE, [{ target: '#a', content: '내용', title: '제목' }, { target: '#b', content: 'y' }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    expect(inner(tour, '.next').textContent!.trim()).toBe('다음');
    expect(inner(tour, '.end').textContent!.trim()).toBe('둘러보기 종료');
    await expect.poll(() => inner(tour, '.live').textContent!).toContain('2단계 중 1단계');
  });
});

describe('u-tour — 닫힌 대화상자 · 안내만 선 단계 · 열린 목록 · 되돌아옴 · 큰 대상 · 머리 슬롯', () => {
  it('🔴① 닫힌 u-dialog 는 «보임» 이 아니다 — { appears } 가 열리기 전에 넘어가지 않고, 열리면 넘어간다', async () => {
    const { tour, rec } = await mount(`${PAGE}<u-dialog id="dlg"><button id="inside">Inside</button></u-dialog>`, [
      { target: '#a', content: 'Open the dialog', advance: { appears: '#dlg' } },
      { target: '#b', content: 'next' },
    ]);
    await q<UDialog>('#dlg').updateComplete;
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await settle();
    await settle();
    expect(tour.index).toBe(0); // 대화상자는 닫혀 있다 — 시작하자마자 넘어가면 안 된다
    q<UDialog>('#dlg').open = true;
    await expect.poll(() => rec.steps, { timeout: 3000 }).toEqual([0, 1]);
  });

  it('🔴② missing 안내만 보이는 동안 화면은 막히지 않고(눌리고 · 초점이 가고) 카드는 화면 가운데를 가리지 않는다', async () => {
    const { tour, rec } = await mount(PAGE + '<input id="name" aria-label="Name">', [
      { target: '#a', content: 'one' },
      { target: '#gone', content: 'Pick a row on the page', missing: 'Click a row, then come back', timeout: 100 },
    ]);
    const missing: number[] = [];
    tour.addEventListener('step-missing', (e) => missing.push(e.detail.index));
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => missing).toEqual([1]);
    await settle();

    expect(hit(q('#b'))).toBe(q('#b')); // 막이 클릭을 삼키지 않는다
    let clicks = 0;
    q('#b').addEventListener('click', () => clicks++);
    await userEvent.click(q('#b'));
    expect(clicks).toBe(1);
    await userEvent.click(q('#name'));
    await settle();
    expect(deep()).toBe(q('#name')); // 초점 가둠이 입력으로 가는 초점을 도로 가져가지 않는다

    const card = inner(tour, '.card').getBoundingClientRect();
    expect(card.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(card.top, '화면 가운데가 아니라 구석에 선다').toBeGreaterThan(window.innerHeight / 2 - card.height / 2 + 4);
  });

  it('🔴③ 대상 안 u-select 의 선택지가 구멍 밖으로 나와도 눌린다(목록이 막에 가리지 않는다)', async () => {
    const { tour, rec } = await mount(
      `${PAGE}<div style="padding: 0 24px"><u-select id="sel" placeholder="Pick"><u-option value="a">Apple</u-option><u-option value="b">Banana</u-option></u-select></div>`,
      [{ target: '#sel', content: 'Choose a fruit' }],
    );
    const select = q<HTMLElement & { value: string }>('#sel');
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await userEvent.click(select);
    const option = q('u-option[value="b"]');
    await expect.poll(() => {
      const r = option.getBoundingClientRect();
      return r.height > 0 && r.top >= select.getBoundingClientRect().bottom;
    }).toBe(true);
    await settle();
    const hole = select.getBoundingClientRect();
    const r = option.getBoundingClientRect();
    expect(r.top, '선택지는 구멍(대상) 밖에 떠 있다').toBeGreaterThanOrEqual(hole.bottom);
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    expect(top, '그 자리의 맞는 것이 둘러보기 층(막 · 카드)이 아니다').not.toBe(tour);
    await userEvent.click(option);
    await expect.poll(() => select.value).toBe('b');
  });

  it('🔴④ 조건이 이미 참인 단계로 «이전» 을 눌러 돌아오면 머문다(튕겨 나가지 않는다) — «다음» 으로 스스로 간다', async () => {
    let ok = false;
    const { tour, rec } = await mount(PAGE, [
      { target: '#a', content: 'one' },
      { target: '#b', content: 'Fill it', advance: () => ok },
      { target: '#c', content: 'three' },
    ]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => rec.steps).toEqual([0, 1]);
    expect(tour.shadowRoot!.querySelector('.next')).toBeNull(); // 조건 단계 — 처음엔 «다음» 이 없다
    ok = true;
    tour.check();
    await expect.poll(() => rec.steps).toEqual([0, 1, 2]);

    await userEvent.click(inner(tour, '.previous')); // 조건이 참인 단계로 돌아간다
    await expect.poll(() => rec.steps).toEqual([0, 1, 2, 1]);
    await settle();
    await settle();
    expect(tour.index).toBe(1); // 머문다
    expect(inner(tour, '.next'), '튕겨 나갈 수 없으니 사용자가 갈 «다음» 이 있다').toBeTruthy();
    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => rec.steps).toEqual([0, 1, 2, 1, 2]);

    // 조건이 거짓이 됐다가 다시 참이 되면 그때는 종전처럼 스스로 넘어간다.
    await userEvent.click(inner(tour, '.previous'));
    await expect.poll(() => rec.steps).toEqual([0, 1, 2, 1, 2, 1]);
    ok = false;
    tour.check();
    await settle();
    expect(tour.index).toBe(1);
    ok = true;
    tour.check();
    await expect.poll(() => rec.steps).toEqual([0, 1, 2, 1, 2, 1, 2]);
  });

  it('🔴⑤ 화면보다 큰 대상 — 위 · 아래 어디에도 자리가 없으면 카드는 대상 위에 겹쳐서라도 화면 안에 선다', async () => {
    const { tour, rec } = await mount(`<div id="tall" style="height: 3000px; margin: 0 4px; background: #eee">tall</div>`, [
      { target: '#tall', content: 'A very tall target', title: 'Tall' },
    ]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await settle();
    const card = inner(tour, '.card').getBoundingClientRect();
    expect(card.top).toBeGreaterThanOrEqual(0);
    expect(card.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(card.left).toBeGreaterThanOrEqual(0);
    expect(card.right).toBeLessThanOrEqual(window.innerWidth);
    await userEvent.click(inner(tour, '.next')); // 카드 단추가 실제로 눌린다(화면 밖이면 이 클릭이 시간 초과한다)
    await expect.poll(() => rec.finishes.map((f) => f.reason)).toEqual(['completed']);
  });

  it('⑥ header 슬롯 — 둘러보기 제목 같은 앱 내용이 카드 맨 위에 서고, 진행 중에만 보인다', async () => {
    document.body.innerHTML = `${PAGE}<u-tour><span slot="header" id="h">Business trip walkthrough</span></u-tour>`;
    const tour = q<UTour>('u-tour');
    await tour.updateComplete;
    const rec: number[] = [];
    tour.addEventListener('step', (e) => rec.push(e.detail.index));
    tour.steps = [{ target: '#a', content: 'x' }];
    const h = q('#h');
    expect(h.getBoundingClientRect().width, '진행 전에는 그려지지 않는다').toBe(0);
    tour.start();
    await expect.poll(() => rec).toEqual([0]);
    const card = inner(tour, '.card').getBoundingClientRect();
    const r = h.getBoundingClientRect();
    expect(r.width).toBeGreaterThan(0);
    expect(r.top).toBeGreaterThanOrEqual(card.top);
    expect(r.bottom).toBeLessThanOrEqual(card.bottom);
    const progress = inner(tour, '.progress').getBoundingClientRect();
    expect(r.top, '진행 표시보다 위').toBeLessThanOrEqual(progress.top);
  });
});

describe('u-tour — 대상이 연 띄움 · 열린 모달 서랍', () => {
  it('🔴대상이 띄움(popover · menu)을 여는 단추이면 열린 메뉴 항목도 눌린다 — 대상이 연 띄움은 대상의 일부다', async () => {
    const { tour, rec } = await mount(
      `${PAGE}<button id="more">More</button><u-popover for="#more" trigger="click"><u-menu><u-menu-item id="mi1">Edit</u-menu-item><u-menu-item id="mi2">Delete</u-menu-item></u-menu></u-popover>`,
      [{ target: '#more', content: 'Open the menu' }],
    );
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    await userEvent.click(q('#more'));
    const item = q('#mi2');
    await expect.poll(() => item.getBoundingClientRect().height > 0).toBe(true);
    await settle();
    const r = item.getBoundingClientRect();
    expect(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), '메뉴 항목 자리의 맞는 것이 둘러보기 층(막 · 카드)이 아니다').not.toBe(tour);
    let picks = 0;
    item.addEventListener('pick', () => picks++); // 메뉴 항목은 클릭을 삼키고 pick 을 낸다
    await userEvent.click(item);
    await expect.poll(() => picks).toBe(1);
  });

  it('🔴단계가 연 모달 서랍 위에서도 카드(다음 · 이전)가 눌리고, 서랍 안 대상이 밝다', async () => {
    const { tour, rec } = await mount(`${PAGE}<u-drawer id="dr"><span slot="header">Sheet</span><button id="inside">Inside</button></u-drawer>`, [
      { target: '#a', content: 'Open the sheet', advance: { appears: '#inside' } },
      { target: '#inside', content: 'Now inside the sheet' },
      { content: 'Last' },
    ]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    q<HTMLElement & { open: boolean }>('#dr').open = true; // 모달(기본)
    await expect.poll(() => rec.steps, { timeout: 3000 }).toEqual([0, 1]);
    await expect.poll(() => hit(q('#inside')), { timeout: 3000 }).toBe(q('#inside')); // 서랍이 슬라이드해 들어온 뒤
    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => rec.steps).toEqual([0, 1, 2]);
    await userEvent.click(inner(tour, '.previous'));
    await expect.poll(() => rec.steps).toEqual([0, 1, 2, 1]);
  });

  it('🔴모달 서랍이 «같은 단계 도중» 에 열려도 카드(다음)가 눌린다 — 서랍의 초점 가둠이 카드를 가두지 않는다', async () => {
    const { tour, rec } = await mount(`${PAGE}<u-drawer id="dr"><span slot="header">Sheet</span><button id="inside">Inside</button></u-drawer>`, [
      { target: '#a', content: 'Press Next after the sheet opens' },
      { target: '#b', content: 'two' },
    ]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    q<HTMLElement & { open: boolean }>('#dr').open = true; // 단계가 그대로인 채 앱이 모달 서랍을 연다
    await expect.poll(() => q('#inside').getBoundingClientRect().left, { timeout: 3000 }).toBeLessThan(window.innerWidth); // 서랍이 슬라이드해 들어왔다
    await settle();
    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => rec.steps).toEqual([0, 1]);
  });
});

describe('u-tour — 이미 열려 있는 모달 서랍', () => {
  it('🔴모달 서랍이 먼저 열려 있는 채로 시작해도 카드(다음 · 이전)가 눌린다 — 대상이 서랍 밖이어도', async () => {
    document.body.innerHTML = `${PAGE}<u-drawer id="dr" open><span slot="header">Sheet</span><button id="inside">Inside</button></u-drawer><u-tour></u-tour>`;
    const tour = q<UTour>('u-tour');
    await tour.updateComplete;
    await expect.poll(() => q('#inside').getBoundingClientRect().left, { timeout: 3000 }).toBeLessThan(window.innerWidth);
    await settle();
    const steps: number[] = [];
    tour.addEventListener('step', (e) => steps.push(e.detail.index));
    tour.steps = [{ target: '#a', content: 'one' }, { target: '#inside', content: 'two' }, { content: 'three' }];
    tour.start();
    await expect.poll(() => steps).toEqual([0]);
    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => steps).toEqual([0, 1]);
    await userEvent.click(inner(tour, '.next'));
    await expect.poll(() => steps).toEqual([0, 1, 2]);
    await userEvent.click(inner(tour, '.previous'));
    await expect.poll(() => steps).toEqual([0, 1, 2, 1]);
  });
});

describe.skipIf(!chromium)('u-tour — 강제 색 모드', () => {
  it('막은 불투명한 면이 되지 않고(아래 화면이 비친다) 강조 테두리는 시스템 색이다', async () => {
    await forcedColors(true);
    expectPaintMode(true);
    const { tour, rec } = await mount(PAGE, [{ target: '#a', content: 'x' }]);
    tour.start();
    await expect.poll(() => rec.steps).toEqual([0]);
    const scrim = getComputedStyle(inner(tour, '.scrim'));
    const alpha = /\/\s*([\d.]+)\)$/.exec(scrim.backgroundColor)?.[1] ?? /rgba\([^)]*,\s*([\d.]+)\)$/.exec(scrim.backgroundColor)?.[1];
    expect(alpha !== undefined && Number(alpha) < 1, `막 배경 ${scrim.backgroundColor}`).toBe(true);
    const ring = getComputedStyle(inner(tour, '.highlight'));
    expect(ring.borderTopColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(ring.borderTopWidth).toBe('2px');
  });
});
