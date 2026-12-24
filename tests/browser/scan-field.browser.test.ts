import { describe, it, expect, afterEach } from 'vitest';
import { userEvent } from 'vitest/browser';
import '../../src/components/scan-field/UScanField.js';
import '../../src/components/dialog/UDialog.js';
import type { UScanField } from '../../src/components/scan-field/UScanField.js';
import type { UDialog } from '../../src/components/dialog/UDialog.js';

afterEach(() => { document.body.innerHTML = ''; });

/**
 * 바코드 리더기는 자판처럼 글자를 치고 Enter 로 끝낸다. 작업대 화면에서 사람이 단추를 누른 뒤 스캔하면 초점은 칸 밖에 있다 —
 * `capture-keys` 는 그 글자를 칸으로 가져와야 하고, 첫 글자까지 빠짐없이 와야 한다 — 초점만 옮기면 첫 글자가 어디에
 * 들어가는지가 엔진마다 다르고, 글자를 `[\w-]` 로 거르면 문장부호로 시작하는 코드(GS1 의 `]C1`)의 첫 글자를 잃는다.
 * 키는 실제 입력(`userEvent.keyboard`)으로 친다 — 합성 keydown 은 «글자가 어디로 들어가는가» 를 재지 못한다.
 */
async function mount(html: string) {
  document.body.innerHTML = html;
  const field = document.querySelector('u-scan-field') as UScanField;
  await field.updateComplete;
  const scans: string[] = [];
  field.addEventListener('scan', (e) => scans.push(e.detail.code));
  return { field, scans };
}

const input = (field: UScanField) => field.shadowRoot!.querySelector('input')!;

describe('u-scan-field', () => {
  it('Enter fires scan with the trimmed text and empties the field', async () => {
    const { field, scans } = await mount('<u-scan-field></u-scan-field>');
    input(field).focus();
    await userEvent.keyboard(' wo-2291 {Enter}');
    expect(scans).toEqual(['wo-2291']);
    expect(field.value).toBe('');
    await userEvent.keyboard('{Enter}');
    expect(scans).toEqual(['wo-2291', '']);
  });

  it('with capture-keys, a code typed while a button has focus arrives whole — first character and punctuation included', async () => {
    // GS1 리더기는 기호 식별자 `]C1` · `]Q3` 를 앞에 붙인다 — 첫 글자가 문장부호다.
    const { field, scans } = await mount('<button id="b">Done</button><u-scan-field capture-keys></u-scan-field>');
    (document.getElementById('b') as HTMLButtonElement).focus();
    await userEvent.keyboard(']C1(01)0950/A.2{Enter}');
    expect(scans).toEqual([']C1(01)0950/A.2']);
    expect(field.shadowRoot!.activeElement).toBe(input(field));
  });

  it('still takes keys when the host is display: contents and its parts sit in the page grid', async () => {
    const { field, scans } = await mount('<style>.g{display:grid} .g u-scan-field{display:contents}</style><button id="b">Done</button><div class="g"><u-scan-field capture-keys></u-scan-field></div>');
    (document.getElementById('b') as HTMLButtonElement).focus();
    await userEvent.keyboard('C-2{Enter}');
    expect(scans).toEqual(['C-2']);
    expect(field.shadowRoot!.activeElement).toBe(input(field));
  });

  it('NEGATIVE — without capture-keys, keys typed elsewhere are left alone', async () => {
    const { field, scans } = await mount('<button id="b">Done</button><u-scan-field></u-scan-field>');
    (document.getElementById('b') as HTMLButtonElement).focus();
    await userEvent.keyboard('ABC{Enter}');
    expect(scans).toEqual([]);
    expect(field.value).toBe('');
    expect(document.activeElement?.id).toBe('b');
  });

  it('NEGATIVE — does not take keys typed into another text control', async () => {
    const { field, scans } = await mount('<input id="other"><u-scan-field capture-keys></u-scan-field>');
    const other = document.getElementById('other') as HTMLInputElement;
    other.focus();
    await userEvent.keyboard('note{Enter}');
    expect(other.value).toBe('note');
    expect(field.value).toBe('');
    expect(scans).toEqual([]);
  });

  it('NEGATIVE — does not take keys while a dialog it is not in is open', async () => {
    const { field } = await mount('<u-scan-field capture-keys></u-scan-field><u-dialog label="Hold"><button id="in">OK</button></u-dialog>');
    const dialog = document.querySelector('u-dialog') as UDialog;
    await dialog.show();
    (document.getElementById('in') as HTMLButtonElement).focus();
    await userEvent.keyboard('XYZ');
    expect(field.value).toBe('');
    expect(document.activeElement?.id).toBe('in');
  });

  it('NEGATIVE — while a dialog is open, keys typed with focus on the page body are not taken either', async () => {
    // 대화상자 안의 초점된 단추가 사라지면 초점은 몸통으로 빠진다 — 경로 규칙으로는 못 가리고 층 검사만 남는 자리.
    const { field } = await mount('<u-scan-field capture-keys></u-scan-field><u-dialog label="Hold"><p>Wait</p></u-dialog>');
    await (document.querySelector('u-dialog') as UDialog).show();
    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard('XYZ');
    expect(field.value).toBe('');
  });

  it('inside the open dialog it still takes keys typed with focus on another part of that dialog', async () => {
    const { field, scans } = await mount('<u-dialog label="Hold"><u-scan-field capture-keys></u-scan-field></u-dialog>');
    await (document.querySelector('u-dialog') as UDialog).show();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'A', bubbles: true, composed: true, cancelable: true }));
    expect(field.value).toBe('A');
    await userEvent.keyboard('1{Enter}');
    expect(scans).toEqual(['A1']);
  });

  it('a key that reaches the page body while a dialog is open is not taken — the moment before the focus trap takes focus back', async () => {
    // 실제 입력으로는 WebKit 에서 다섯에 한 번꼴로만 나는 순간이라, 여기서는 몸통에서 난 키를 직접 만든다.
    const { field } = await mount('<u-scan-field capture-keys></u-scan-field><u-dialog label="Hold"><p>Wait</p></u-dialog>');
    const dialog = document.querySelector('u-dialog') as UDialog;
    const onBody = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'X', bubbles: true, composed: true, cancelable: true }));
    await dialog.show();
    onBody();
    expect(field.value).toBe('');
    await dialog.hide();
    onBody();
    expect(field.value).toBe('X');
  });

  it('leaves Ctrl shortcuts and Space alone', async () => {
    const { field } = await mount('<button id="b">Done</button><u-scan-field capture-keys></u-scan-field>');
    (document.getElementById('b') as HTMLButtonElement).focus();
    await userEvent.keyboard('{Control>}a{/Control} ');
    expect(field.value).toBe('');
  });

  it('only the last-attached visible field takes keys', async () => {
    document.body.innerHTML = '<button id="b">Done</button><u-scan-field id="one" capture-keys></u-scan-field><u-scan-field id="two" capture-keys></u-scan-field>';
    const [one, two] = [...document.querySelectorAll('u-scan-field')] as UScanField[];
    await two.updateComplete;
    (document.getElementById('b') as HTMLButtonElement).focus();
    await userEvent.keyboard('Q1');
    expect(two.value).toBe('Q1');
    expect(one.value).toBe('');
    two.hidden = true;
    (document.getElementById('b') as HTMLButtonElement).focus();
    await userEvent.keyboard('Q2');
    expect(one.value).toBe('Q2');
  });

  it('Escape empties the field; the ready mark follows focus and offline', async () => {
    const { field } = await mount('<u-scan-field></u-scan-field>');
    const ready = () => field.shadowRoot!.querySelector('.ready')!.getAttribute('data-state');
    expect(ready()).toBe('off');
    input(field).focus();
    await userEvent.keyboard('half');
    await field.updateComplete;
    expect(ready()).toBe('on');
    await userEvent.keyboard('{Escape}');
    expect(field.value).toBe('');
    field.offline = true;
    await field.updateComplete;
    expect(ready()).toBe('offline');
  });

  it('draws one focus ring — on the field, not again on the host or the inner input', async () => {
    const { field } = await mount('<button id="b">Done</button><u-scan-field></u-scan-field>');
    (document.getElementById('b') as HTMLButtonElement).focus();
    await userEvent.tab();
    const box = field.shadowRoot!.querySelector('.field')!;
    expect(field.shadowRoot!.activeElement).toBe(input(field));
    expect(getComputedStyle(box).outlineStyle).toBe('solid');
    expect(getComputedStyle(input(field)).outlineStyle).toBe('none');
    expect(getComputedStyle(field).outlineStyle).toBe('none');
  });

  it('the status line is a live region that exists before the first message', async () => {
    const { field } = await mount('<u-scan-field></u-scan-field>');
    const line = field.shadowRoot!.querySelector('[part="message"]')!;
    expect(line.getAttribute('role')).toBe('status');
    field.message = 'Lot 7 taken';
    field.tone = 'success';
    await field.updateComplete;
    expect(line.textContent).toContain('Lot 7 taken');
    expect(field.shadowRoot!.querySelector('[part="message"]')).toBe(line);
  });
});
