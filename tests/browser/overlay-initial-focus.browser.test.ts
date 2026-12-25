import { describe, it, expect, afterEach } from 'vitest';
import '../../src/components/dialog/UDialog.js';
import '../../src/components/drawer/UDrawer.js';
import { LitElement, html } from 'lit';
import '../../src/components/select/USelect.js';
import '../../src/components/input/UInput.js';
import '../../src/components/button/UButton.js';
import '../../src/components/icon-button/UIconButton.js';

/** 슬롯 자식이 컴포넌트인 경우 — 컨트롤은 그 섀도 루트에 있다. */
class FormBody extends LitElement {
  static properties = { auto: { type: Boolean } };
  auto = false;
  render() {
    return this.auto
      ? html`<input id="first" /><input id="second" autofocus />`
      : html`<button id="b1">확인</button><input id="inp" />`;
  }
}
customElements.define('test-form-body', FormBody);

const deepActive = (): Element | null => {
  let a: Element | null = document.activeElement;
  while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement;
  return a;
};

/**
 * **오버레이가 열릴 때 어디에 포커스가 가는가** — `UOverlayElement.resolveInitialFocus()`.
 *
 * 순서: `[autofocus]` → 첫 입력 컨트롤 → (없으면) `focus-trap` 기본값(첫 tabbable).
 *
 * ## 🔴 이 파일은 «되돌려서 실제로 실패하는» 입력만 담는다
 *
 * 두 분기가 각각 무엇을 하는지 갈리는 자리가 **다르다**:
 *
 *   `[autofocus]`  → `u-drawer` 로 갈린다 (focus-trap 은 그 속성을 보지 않는다)
 *   첫 입력 우선   → `u-dialog` 로 갈린다 (버튼이 앞이면 기본값은 버튼을 잡는다)
 *
 * ⚠**`u-drawer` 만으로 두 번째를 판별하려다 실패했다** — 그쪽은 슬롯 배치 때문에 기본값도
 * 우연히 첫 입력에 떨어진다. 그래서 *"되돌려도 통과한다"* 가 나왔고, 하마터면
 * *"이 분기는 아무것도 하지 않는다"* 로 결론지을 뻔했다. ⇒ ***«되돌려도 통과»는 코드가
 * 무용하다는 증거가 아니라 그 입력이 판별식이 아니라는 증거다.***
 */

type Overlay = HTMLElement & { updateComplete: Promise<unknown>; show(): void };

const mount = async (tag: string, inner: string) => {
  const el = document.createElement(tag) as Overlay;
  el.innerHTML = inner;
  document.body.appendChild(el);
  el.show();
  await el.updateComplete;
  await new Promise(r => setTimeout(r, 450));
  return el;
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('오버레이 초기 포커스', () => {
  it('🔴u-dialog — 버튼이 DOM 순서상 앞이어도 «첫 입력»으로 간다 (되돌리면 버튼이 잡는다)', async () => {
    const el = await mount(
      'u-dialog',
      `<button id="b1">확인</button><button id="b2">취소</button><input id="inp" />`,
    );
    expect(document.activeElement).toBe(el.querySelector('#inp'));
  });

  it('🔴u-drawer — `[autofocus]` 가 첫 입력보다 우선한다 (되돌리면 첫 입력이 잡는다)', async () => {
    const el = await mount(
      'u-drawer',
      `<input id="first" /><input id="second" autofocus />`,
    );
    expect(document.activeElement).toBe(el.querySelector('#second'));
  });

  it('입력이 하나도 없으면 기본값(첫 tabbable)에 맡긴다', async () => {
    const el = await mount('u-dialog', `<button id="only">닫기</button>`);
    expect(document.activeElement).toBe(el.querySelector('#only'));
  });

  it('🔴u-drawer — 슬롯 자식 컴포넌트의 섀도 안 `[autofocus]` 도 찾는다 (되돌리면 첫 tabbable 이 잡는다)', async () => {
    const el = await mount('u-drawer', `<test-form-body auto></test-form-body>`);
    const body = el.querySelector('test-form-body')!;
    expect(deepActive()).toBe(body.shadowRoot!.querySelector('#second'));
  });

  it('🔴u-dialog — 슬롯 자식 컴포넌트의 섀도 안 «첫 입력»도 찾는다 (되돌리면 버튼이 잡는다)', async () => {
    const el = await mount('u-dialog', `<test-form-body></test-form-body>`);
    const body = el.querySelector('test-form-body')!;
    expect(deepActive()).toBe(body.shadowRoot!.querySelector('#inp'));
  });

  it('🔴u-select 가 앞에 있어도 그 섀도 안의 닫힌 팝오버(`autofocus` 속성)를 집지 않는다', async () => {
    const el = await mount('u-drawer', `<u-select id="s"></u-select><button id="b">확인</button><input id="second" autofocus />`);
    expect(deepActive()).toBe(el.querySelector('#second'));
  });

  it('`<u-input autofocus>` 는 호스트가 후보다 — 안쪽 입력칸으로 넘겨 준다', async () => {
    const el = await mount('u-dialog', `<button id="b1">확인</button><u-input id="ui" autofocus></u-input>`);
    const host = el.querySelector('#ui')!;
    const active = deepActive();
    expect(active?.tagName).toBe('INPUT');
    expect(host.shadowRoot!.contains(active)).toBe(true);
  });

  it('🔴u-dialog — buttons that are components (`u-button`) take the first focus; it stayed on the dialog host', async () => {
    const el = await mount('u-dialog', `<u-button id="ok">OK</u-button><u-button id="cancel">Cancel</u-button>`);
    const ok = el.querySelector('#ok')!;
    expect(ok.shadowRoot!.contains(deepActive())).toBe(true);
  });

  it('🔴`<u-icon-button autofocus>` is a candidate — its shadow root delegates focus', async () => {
    const el = await mount('u-dialog', `<u-button id="ok">OK</u-button><u-icon-button id="x" name="x" autofocus>Close</u-icon-button>`);
    const x = el.querySelector('#x')!;
    let n: Node | null = deepActive();
    let inside = false;
    for (; n; n = n.parentNode ?? (n as ShadowRoot).host ?? null) if (n === x) inside = true;
    expect(inside).toBe(true);
  });

  it('NEGATIVE with nothing to focus the dialog host keeps the focus', async () => {
    const el = await mount('u-dialog', `Just text`);
    expect(document.activeElement).toBe(el);
  });
});

/**
 * 위의 것들은 만들자마자 연다 — 그때는 «숨은 상태» 가 그려진 적이 없어 전환도 없다. 앱의 대화상자는 닫힌 채 그려져 있다가
 * 열리고, 그 순간 `u-button` 은 (`transition: all` 로) 아직 숨은 채라 초점을 받지 못했다.
 */
describe.each(['u-dialog', 'u-drawer'])('%s — 닫힌 채 그려져 있다가 열린다', (tag) => {
  const painted = async (inner: string) => {
    document.body.innerHTML = `<${tag}>${inner}</${tag}>`;
    const el = document.body.firstElementChild as Overlay;
    await el.updateComplete;
    for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
    getComputedStyle(el.firstElementChild!).visibility;
    return el;
  };

  it.each(['<u-button>OK</u-button>', '<u-icon-button name="x"></u-icon-button>', '<button>OK</button>'])('첫 컨트롤에 초점이 간다 — %s', async (inner) => {
    const el = await painted(inner);
    el.show();
    await expect.poll(() => document.activeElement).toBe(el.firstElementChild);
  });

  it('🔴`<u-button autofocus>` 가 뒤의 입력칸보다 먼저다 — 입력칸은 여는 순간 이미 초점을 받을 수 있어 가로챘다', async () => {
    const el = await painted('<u-button autofocus>Remove</u-button><textarea></textarea>');
    el.show();
    await expect.poll(() => document.activeElement).toBe(el.firstElementChild);
    await new Promise((r) => setTimeout(r, 200));
    expect(document.activeElement).toBe(el.firstElementChild);
  });

  it('NEGATIVE: `autofocus` 가 끝내 초점을 받지 못하는 것이면 첫 입력칸이 받는다', async () => {
    const el = await painted('<div autofocus tabindex="0" style="visibility:hidden">x</div><textarea></textarea>');
    el.show();
    await expect.poll(() => document.activeElement).toBe(el.lastElementChild);
  });

  it('NEGATIVE: 받을 것이 없으면 호스트에 머문다', async () => {
    const el = await painted('<p>text</p>');
    el.show();
    await new Promise((r) => setTimeout(r, 450));
    expect(document.activeElement).toBe(el);
  });
});
