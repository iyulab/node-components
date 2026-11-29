import { describe, it, expect, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/index.js';
import type { UFileInput, UFileInputRejectDetail } from '../../src/components/file-input/UFileInput.js';
import type { UFileItem } from '../../src/components/file-item/UFileItem.js';
import { formatFileSize } from '../../src/utilities/fileSize.js';
import { hasCustomState } from '../../src/utilities/customState.js';
import { Locale } from '../../src/utilities/Locale.js';
import { axTree } from './ax.js';

/**
 * `u-file-input dropzone` — 끌어 놓기는 고르기와 같은 길이다. 형식(`accept`) · 크기(`max-size`)에 걸린 파일은 값에 넣지
 * 않고 `reject` 와 상태 영역으로 알린다. `u-file-item` 은 붙인 파일 한 줄(새로 고른 것 · 저장된 것)이다.
 */
afterEach(() => {
  document.body.replaceChildren();
  Locale.set('en');
});

const file = (name: string, type: string, size = 10) => new File([new Uint8Array(size)], name, { type });

async function mount(attrs = 'dropzone', wrap = (x: string) => x) {
  document.body.innerHTML = wrap(`<u-file-input aria-label="Receipts" ${attrs}></u-file-input>`);
  const el = document.querySelector('u-file-input') as UFileInput;
  await el.updateComplete;
  const events: string[] = [];
  const rejected: UFileInputRejectDetail['files'] = [];
  for (const n of ['input', 'change']) el.addEventListener(n, () => events.push(n));
  el.addEventListener('reject', (e) => rejected.push(...(e as CustomEvent<UFileInputRejectDetail>).detail.files));
  return { el, events, rejected };
}

const zone = (el: UFileInput) => el.shadowRoot!.querySelector<HTMLElement>('[part~="dropzone"]')!;
const refusal = (el: UFileInput) => el.shadowRoot!.querySelector('[part~="rejected"]')!;

function drag(target: Element, type: string, files: File[], init: DragEventInit = {}) {
  const dataTransfer = new DataTransfer();
  for (const f of files) dataTransfer.items.add(f);
  const event = new DragEvent(type, { bubbles: true, composed: true, cancelable: true, dataTransfer, ...init });
  target.dispatchEvent(event);
  return event;
}

async function drop(el: UFileInput, files: File[]) {
  drag(zone(el), 'dragenter', files);
  const over = drag(zone(el), 'dragover', files);
  const dropped = drag(zone(el), 'drop', files);
  await el.updateComplete;
  return { over, dropped };
}

describe('u-file-input dropzone', () => {
  it('🔴놓은 파일이 값이 되고 input · change 가 난다 — 브라우저의 기본 동작(파일 열기)은 막는다', async () => {
    const { el, events } = await mount('dropzone multiple');
    const { over, dropped } = await drop(el, [file('a.pdf', 'application/pdf'), file('b.png', 'image/png')]);
    expect(over.defaultPrevented).toBe(true);
    expect(dropped.defaultPrevented).toBe(true);
    expect(el.value!.map((f) => f.name)).toEqual(['a.pdf', 'b.png']);
    expect(events).toEqual(['input', 'change']);
  });

  it('🔴끌어 오는 동안만 :state(dragover) — 칸 안의 자식을 지나도 깜빡이지 않는다', async () => {
    const { el } = await mount();
    const files = [file('a.pdf', 'application/pdf')];
    drag(zone(el), 'dragenter', files);
    expect(hasCustomState(el, 'dragover')).toBe(true);
    drag(zone(el), 'dragleave', files, { relatedTarget: el.shadowRoot!.querySelector('.trigger') });
    expect(hasCustomState(el, 'dragover')).toBe(true);
    drag(zone(el), 'dragleave', files, { relatedTarget: document.body });
    expect(hasCustomState(el, 'dragover')).toBe(false);
    drag(zone(el), 'dragover', files);
    drag(zone(el), 'drop', files);
    expect(hasCustomState(el, 'dragover')).toBe(false);
  });

  it('글자를 끌어 오는 것은 받지 않는다', async () => {
    const { el } = await mount();
    const dataTransfer = new DataTransfer();
    dataTransfer.setData('text/plain', 'hello');
    const over = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer });
    zone(el).dispatchEvent(over);
    expect(over.defaultPrevented).toBe(false);
    expect(hasCustomState(el, 'dragover')).toBe(false);
  });

  it('🔴형식 · 크기 · 개수에 걸린 파일은 값에 넣지 않고 사유를 알린다', async () => {
    const { el, rejected } = await mount('dropzone accept=".pdf,image/*" max-size="100"');
    await drop(el, [file('a.exe', 'application/x-msdownload'), file('big.pdf', 'application/pdf', 200), file('ok.png', 'image/png'), file('two.pdf', 'application/pdf')]);
    expect(el.value!.map((f) => f.name)).toEqual(['ok.png']);
    expect(rejected.map((r) => [r.file.name, r.reason])).toEqual([['a.exe', 'type'], ['big.pdf', 'size'], ['two.pdf', 'count']]);
    expect(refusal(el).getAttribute('role')).toBe('status');
    expect(refusal(el).textContent).toContain('a.exe');
    expect(refusal(el).textContent).toContain(formatFileSize(100, 'en'));
    const exposed = (await axTree()).filter((n) => !n.ignored).map((n) => String(n.name?.value ?? ''));
    expect(exposed.some((n) => n.includes('big.pdf'))).toBe(true);
  });

  it('🔴전부 걸리면 앞서 고른 값은 남고 change 가 없다 · 다음 성공이 사유를 걷는다', async () => {
    const { el, events } = await mount('dropzone accept=".pdf"');
    await drop(el, [file('a.pdf', 'application/pdf')]);
    events.length = 0;
    await drop(el, [file('b.exe', '')]);
    expect(el.value!.map((f) => f.name)).toEqual(['a.pdf']);
    expect(events).toEqual([]);
    expect(refusal(el).textContent).toContain('b.exe');
    await drop(el, [file('c.PDF', '')]);
    expect(el.value!.map((f) => f.name)).toEqual(['c.PDF']);
    expect(refusal(el).textContent!.trim()).toBe('');
  });

  it('max-size 는 고르기에도 걸린다', async () => {
    const { el, rejected } = await mount('multiple max-size="100"');
    const input = el.shadowRoot!.querySelector('input[type="file"]') as HTMLInputElement;
    const dt = new DataTransfer();
    dt.items.add(file('big.pdf', 'application/pdf', 200));
    dt.items.add(file('small.pdf', 'application/pdf'));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await el.updateComplete;
    expect(el.value!.map((f) => f.name)).toEqual(['small.pdf']);
    expect(rejected.map((r) => r.reason)).toEqual(['size']);
  });

  it.each([['disabled'], ['readonly'], ['directory']])('%s 칸은 놓기를 받지 않고, 파일이 열리지도 않는다', async (attr) => {
    const { el, events } = await mount(`dropzone ${attr}`);
    const { over, dropped } = await drop(el, [file('a.pdf', 'application/pdf')]);
    expect(over.defaultPrevented).toBe(true);
    expect(dropped.defaultPrevented).toBe(true);
    expect(hasCustomState(el, 'dragover')).toBe(false);
    expect(el.value).toBeNull();
    expect(events).toEqual([]);
  });

  it('dropzone 이 아니면 놓기를 건드리지 않는다', async () => {
    const { el } = await mount('');
    expect(el.shadowRoot!.querySelector('[part~="dropzone"]')).toBeNull();
    const over = drag(el.shadowRoot!.querySelector('.container')!, 'dragover', [file('a.pdf', 'application/pdf')]);
    expect(over.defaultPrevented).toBe(false);
  });

  it('🔴칸은 Tab 정지점을 늘리지 않는다 — 고르기 단추 하나', async () => {
    document.body.innerHTML = '<input id="before" aria-label="b"><u-file-input dropzone aria-label="R"></u-file-input><input id="after" aria-label="a">';
    const el = document.querySelector('u-file-input') as UFileInput;
    await el.updateComplete;
    document.getElementById('before')!.focus();
    await userEvent.tab();
    expect(el.shadowRoot!.activeElement?.classList.contains('trigger')).toBe(true);
    await userEvent.tab();
    expect(document.activeElement?.id).toBe('after');
  });
});

describe('formatFileSize', () => {
  it('1000 기준, 로케일의 단위 표기', () => {
    expect(formatFileSize(0, 'en')).toBe('0 byte');
    expect(formatFileSize(999, 'en')).toBe('999 byte');
    expect(formatFileSize(1000, 'en')).toBe('1 kB');
    expect(formatFileSize(1_540_000, 'en')).toBe('1.5 MB');
    expect(formatFileSize(999_960, 'en'), '반올림이 1000 kB 가 되면 다음 단위').toBe('1 MB');
    // de writes a no-break space between the number and the unit
    expect(formatFileSize(2_000_000_000, 'de').replace(/\s/g, ' ')).toBe('2 GB');
  });
});

describe('u-file-item', () => {
  async function item(markup: string) {
    document.body.innerHTML = markup;
    const el = document.querySelector('u-file-item') as UFileItem;
    await el.updateComplete;
    return el;
  }

  it('🔴확장자 표지 · 이름 · 크기를 보인다 — 긴 이름은 줄을 바꾼다', async () => {
    const el = await item('<div style="width:240px"><u-file-item name="a-very-long-receipt-file-name-without-any-space-2026-11.pdf" size="1540000" removable></u-file-item></div>');
    const root = el.shadowRoot!;
    expect(root.querySelector('[part="badge"]')!.textContent!.trim()).toBe('PDF');
    expect(root.querySelector('[part="size"]')!.textContent!.trim()).toBe(formatFileSize(1_540_000, 'en'));
    expect(el.scrollWidth).toBeLessThanOrEqual(240);
    expect(root.querySelector('[part="name"]')!.tagName).toBe('SPAN');
  });

  it('href 가 있으면 이름이 새 창 링크다', async () => {
    const el = await item('<u-file-item name="a.png" href="/files/1"></u-file-item>');
    const link = el.shadowRoot!.querySelector<HTMLAnchorElement>('a[part="name"]')!;
    expect(link.getAttribute('href')).toBe('/files/1');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener');
  });

  it('🔴지우기 단추는 파일 이름을 담은 이름을 갖고, 키보드로 remove 를 낸다', async () => {
    const el = await item('<input id="b" aria-label="b"><u-file-item name="a.pdf" removable></u-file-item>');
    let removed = 0;
    el.addEventListener('remove', () => removed++);
    document.getElementById('b')!.focus();
    await userEvent.tab();
    const exposed = (await axTree()).filter((n) => !n.ignored && n.role?.value === 'button').map((n) => String(n.name?.value ?? ''));
    expect(exposed).toContain('Remove, a.pdf');
    await userEvent.keyboard('{Enter}');
    expect(removed).toBe(1);
    expect(el.isConnected, '목록은 앱의 것이다 — 스스로 지우지 않는다').toBe(true);
  });

  it('지우기 단추는 줄을 키우지 않고 24px 이상을 받는다', async () => {
    const el = await item('<u-file-item name="a.pdf" size="10" removable></u-file-item>');
    const remove = el.shadowRoot!.querySelector('[part="remove"]')!.getBoundingClientRect();
    expect(Math.min(remove.width, remove.height)).toBeGreaterThanOrEqual(24);
    expect(el.getBoundingClientRect().height).toBeLessThanOrEqual(44);
  });

  it('removable 이 아니면 지우기가 없다', async () => {
    const el = await item('<u-file-item name="README" size="5"></u-file-item>');
    expect(el.shadowRoot!.querySelector('[part="remove"]')).toBeNull();
    expect(el.shadowRoot!.querySelector('[part="badge"]')!.textContent!.trim()).toBe('FILE');
  });
});
