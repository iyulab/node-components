import { html, nothing, render, type TemplateResult } from 'lit';
import '../components/button/UButton.js';

import { UDialog } from '../components/dialog/UDialog.js';
import type { DialogPlacement } from '../components/dialog/UDialog.js';
import type { ButtonColor, ButtonAppearance } from '../components/button/UButton.js';
import type { CloseOnPolicy } from '../components/UOverlayElement.js';
import type { UInput, InputType } from '../components/input/UInput.js';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { Locale } from './Locale.js';
import { isImeComposing } from './keyboard.js';

/** 공통 Dialog 옵션 */
export interface DialogOptions {
  /** 다이얼로그를 표시할 대상 엘리먼트, 지정 시 contained 모드로 동작 */
  target?: HTMLElement;
  /** 헤더 제목 */
  title?: string;
  /** 배치 위치 */
  placement?: DialogPlacement;
  /** 가장자리로부터의 간격 (px) */
  offset?: number;
  /** 모달 모드 여부 (기본: true) */
  modal?: boolean;
  /** 닫기 버튼 표시 여부 (기본: false) */
  buttonClose?: boolean;
  /** ESC 키로 닫기 허용 (기본: true) */
  escapeClose?: boolean;
  /** 백드롭 클릭으로 닫기 허용 (기본: true) */
  backdropClose?: boolean;
}

/** Confirm Dialog 옵션 */
export interface AlertDialogOptions extends DialogOptions {
  /** 닫는 버튼의 글자 (기본값: 로케일의 «확인»/`OK`) */
  confirmLabel?: string;
}

export interface ConfirmDialogOptions extends DialogOptions {
  /** 확인 버튼 텍스트 (기본: 현재 로케일의 `confirm` — 영어는 'Confirm') */
  confirmLabel?: string;
  /** 취소 버튼 텍스트 (기본: 현재 로케일의 `cancel` — 영어는 'Cancel') */
  cancelLabel?: string;
  /**
   * 확인 버튼의 색. 되돌릴 수 없는 동작(삭제·취소)을 확인할 때 `'danger'` — 그 확인 버튼이 화면에서
   * 파괴적 동작이 solid 로 칠해지는 유일한 자리가 된다. 기본은 버튼의 기본색.
   */
  confirmColor?: ButtonColor;
}

/** Prompt Dialog 옵션 */
export interface PromptDialogOptions extends ConfirmDialogOptions {
  /** 입력 필드 type */
  type?: string;
  /** 입력 필드 기본값 */
  defaultValue?: string;
  /** 입력 필드 placeholder */
  placeholder?: string;
}

/** Custom Dialog 옵션 */
export interface CustomDialogOptions extends DialogOptions {
  /** 본문 콘텐츠 (HTML 문자열 또는 TemplateResult) */
  content: string | TemplateResult;
  /** 액션 버튼 목록 */
  actions?: DialogAction[];
}

/** Custom Dialog 버튼 정의 */
export interface DialogAction {
  /** 버튼 텍스트 */
  label: string;
  /** 반환될 값 */
  value: string;
  /** 버튼 스타일 */
  appearance?: ButtonAppearance;
  /** 버튼 색 (기본: 버튼의 기본색) */
  color?: ButtonColor;
}

/**
 * 메시지를 본문 템플릿으로 — 문자열은 lit 이 글자로 이스케이프한다. `show` 는 문자열 `content` 를 HTML 로 해석하므로
 * (그것이 `show` 의 계약이다) `alert`·`confirm` 이 문자열을 그대로 넘기면 그 계약을 조용히 물려받아 마크업 주입 싱크가 된다.
 *
 * 메시지 상자에는 id 를 준다 — 대화상자의 이름(제목이 없을 때)이나 설명(제목이 있을 때)으로 잇는다.
 */
function asText(message: string | TemplateResult, id: string): TemplateResult {
  return html`<div id=${id}>${message}</div>`;
}

let messageSeq = 0;
const nextMessageId = () => `u-dialog-message-${++messageSeq}`;

/**
 * 보조기기가 듣는 대화상자의 이름과 설명 — 제목이 있으면 제목이 이름이고 메시지가 설명이다(APG Alert Dialog).
 * 제목이 없으면 메시지가 이름이다 — 이름 없는 대화상자는 «대화상자» 라는 말만 남긴다.
 */
function describe(dialog: UDialog, messageId: string, role: 'dialog' | 'alertdialog'): void {
  if (role === 'alertdialog') dialog.setAttribute('role', 'alertdialog');
  const titleId = dialog.querySelector(':scope > [slot="header"]')?.id;
  dialog.setAttribute('aria-labelledby', titleId || messageId);
  if (titleId) dialog.setAttribute('aria-describedby', messageId);
}

/**
 * Dialog 유틸리티 클래스입니다.
 * 프로그래밍 방식으로 alert, confirm, prompt 다이얼로그를 표시합니다.
 */
export class Dialog {
  /** 개별 인스턴스 생성을 방지합니다. */
  private constructor() {}

  /**
   * 알림 다이얼로그를 표시합니다.
   * @param message 본문 — **문자열은 글자로** 그린다(사용자 입력을 넣어도 마크업이 되지 않는다). 서식이 필요하면
   *   `TemplateResult`(`html\`…\``)를 넘긴다. HTML 문자열은 그것을 명시한 `show({ content })` 로만.
   */
  public static async alert(message: string | TemplateResult, options?: AlertDialogOptions): Promise<void> {
    const messageId = nextMessageId();
    await this.present({
      ...options,
      content: asText(message, messageId),
      // 네이티브 `alert()` 의 «확인» — 버튼이 없으면 닫는 길이 Esc·바깥 누르기(둘 다 보이지 않는 조작)뿐이고 포커스가
      // 들어갈 자리도 없었다(APG Alert Dialog 는 응답을 받는 버튼을 전제한다). 하나뿐이라 열리면 포커스가 여기 온다.
      actions: [{ label: options?.confirmLabel || Locale.getValue('ok'), value: 'ok' }],
    }, (dialog: UDialog) => describe(dialog, messageId, 'alertdialog'));
  }

  /**
   * 확인 다이얼로그를 표시합니다. (확인/취소 버튼)
   * @param message 본문 — **문자열은 글자로** 그린다(`alert` 와 같다). 서식은 `TemplateResult` 로.
   * @returns 확인이면 true, 취소이면 false
   */
  public static async confirm(message: string | TemplateResult, options?: ConfirmDialogOptions): Promise<boolean> {
    const messageId = nextMessageId();
    const result = await this.present({
      ...options,
      content: asText(message, messageId),
      actions: [
        { label: options?.cancelLabel || Locale.getValue('cancel'), value: 'cancel', appearance: 'outlined' },
        { label: options?.confirmLabel || Locale.getValue('confirm'), value: 'confirm', color: options?.confirmColor },
      ],
    }, (dialog: UDialog) => describe(dialog, messageId, 'alertdialog'));
    return result === 'confirm';
  }

  /**
   * 입력 다이얼로그를 표시합니다. (텍스트 입력 + 확인/취소)
   * @returns 입력값 또는 취소 시 null
   */
  public static async prompt(message: string, options?: PromptDialogOptions): Promise<string | null> {
    await import('../components/input/UInput.js');
    let inputValue = options?.defaultValue || '';
    const messageId = nextMessageId();

    const result = await this.present({
      ...options,
      content: html`
        <div .style=${'display: flex; flex-direction: column; gap: 12px'}>
          <div id=${messageId}>${message}</div>
          <u-input
            type=${(options?.type || 'text') as InputType}
            placeholder=${options?.placeholder || ''}
            aria-label=${message}
            .value=${inputValue}
            @input=${(e: InputEvent) => { 
              const input = e.target as UInput;
              inputValue = input.value || '';
            }}
            @keydown=${(e: KeyboardEvent) => {
              // IME 조합을 확정하는 Enter 는 확인이 아니다 — 마지막 음절 입력 도중 대화상자가 닫힌다.
              if (e.key === 'Enter' && !isImeComposing(e)) {
                const input = e.target as UInput;
                inputValue = input.value || '';
                const dialog = input.closest('u-dialog') as UDialog;
                const buttons = dialog.querySelectorAll('u-button');
                (buttons[buttons.length - 1] as HTMLElement).click();
              }
            }}
          ></u-input>
        </div>
      `,
      actions: [
        { label: options?.cancelLabel || Locale.getValue('cancel'), value: 'cancel', appearance: 'outlined' },
        { label: options?.confirmLabel || Locale.getValue('confirm'), value: 'confirm' },
      ],
    }, (dialog: UDialog) => describe(dialog, messageId, 'dialog'));
    return result === 'confirm' ? inputValue : null;
  }

  /**
   * 커스텀 다이얼로그를 표시합니다.
   * @returns 클릭된 액션의 value 또는 닫힌 경우 null
   */
  public static show(options: CustomDialogOptions): Promise<string | null> {
    return this.present(options);
  }

  /** `show` 의 본체 — `decorate` 는 `alert`·`confirm`·`prompt` 가 렌더 뒤 접근성 이름·설명을 잇는 자리다. */
  private static async present(options: CustomDialogOptions, decorate?: (dialog: UDialog) => void): Promise<string | null> {
    let closeValue: string | null = null;

    const dialog = this.createDialog(options);
    // html-sink: 문서화된 HTML 계약 — `show({ content })` 의 문자열은 마크업이다(글자는 `alert`·`confirm` 의 `message`)
    const content = typeof options.content === 'string' ? unsafeHTML(options.content) : options.content;
    const actions = options.actions && options.actions.length > 0 ? options.actions : null;

    render(html`
      <div .style=${'min-width: 320px; font-size: 14px; line-height: 1.6'}>
        ${content}
        ${actions ? html`
          <div .style=${'display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px'}>
            ${actions.map(action => html`
              <u-button
                appearance=${action.appearance || 'solid'}
                color=${ifDefined(action.color)}
                @click=${() => { closeValue = action.value; dialog.hide(); }}
              >${action.label}</u-button>
            `)}
          </div>
        ` : nothing}
      </div>
    `, dialog);
    decorate?.(dialog);

    const target = options.target || document.body;
    target.appendChild(dialog);

    // hide 리스너는 show() 이전에 등록한다. updateComplete 대기 중에 발생한
    // hide(예: closeOn 정책이 즉시 닫는 경우)를 놓치지 않기 위함이다.
    const closed = new Promise<string | null>((resolve) => {
      // 자식 컴포넌트가 올린 hide 는 무시한다.
      dialog.addEventListener('hide', (e: Event) => {
        if (e.target !== dialog) return;
        resolve(closeValue);
      });
      // 닫힘 전환이 다 그려진 뒤에 지운다(전환 길이는 토큰 · 움직임 줄이기에 따라 다르다).
      dialog.addEventListener('after-hide', (e: Event) => { if (e.target === dialog) dialog.remove(); });
    });

    try {
      await dialog.updateComplete;
    } catch (error) {
      // 업데이트가 실패하면 다이얼로그를 띄울 수 없다. 여기서 매달리지 않고
      // "닫힘 = null" 규약대로 종료한다(과거에는 async executor 가 예외를
      // 삼켜 호출자가 영원히 대기했다).
      console.error('[@iyulab/components] Dialog: failed to show the dialog.', error);
      dialog.remove();
      return null;
    }

    dialog.show();
    return closed;
  }

  /** 다이얼로그 엘리먼트를 생성하고 옵션을 적용합니다. */
  private static createDialog(options?: DialogOptions): UDialog {
    const dialog = new UDialog();
    dialog.placement = options?.placement || 'center';
    dialog.closable = options?.buttonClose === true;
    dialog.mode = options?.modal !== false ? 'modal' : 'non-modal';

    // target 지정 시 contained 모드
    if (options?.target) {
      dialog.contained = true;
    }

    // offset 설정
    if (options?.offset != null) {
      dialog.offset = options.offset;
    }

    // closeOn 정책 설정
    const closeOn: CloseOnPolicy[] = [];
    if (dialog.closable) closeOn.push('button');
    if (options?.escapeClose !== false) closeOn.push('escape');
    if (options?.backdropClose !== false) closeOn.push('backdrop');
    dialog.closeOn = closeOn;

    // 헤더 타이틀 설정
    if (options?.title) {
      const header = document.createElement('span');
      header.id = `u-dialog-title-${++messageSeq}`;
      header.slot = 'header';
      header.textContent = options.title;
      dialog.prepend(header);
    }

    return dialog;
  }
}
