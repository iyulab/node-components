import { html, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";
import '../icon-button/UIconButton.js';

import { UElement } from "../UElement.js";
import { styles } from "./UFileItem.styles.js";
import { type RemoveEventDetail } from "../../events/RemoveEvent.js";
import { Locale } from "../../utilities/Locale.js";
import { formatFileSize } from "../../utilities/fileSize.js";
import { delegate } from "../../utilities/listenInShadow.js";

/**
 * 붙인 파일 한 줄 — 종류 표지 · 이름(긴 이름은 줄을 바꾼다) · 크기 · 동작. 새로 고른 파일(`File`)에도, 서버에 이미
 * 저장된 파일에도 쓴다. 목록의 상태(값 갱신 · 삭제 확인)는 앱의 것이라 지우기는 `remove` 를 알릴 뿐 스스로 사라지지
 * 않는다.
 *
 * @slot actions - 이름 뒤, 지우기 앞에 두는 동작(내려받기 · 미리보기 단추 등)
 *
 * @csspart base - 테두리를 가진 줄 상자
 * @csspart badge - 종류 표지(확장자, 없으면 MIME 하위 형식)
 * @csspart name - 파일 이름(`href` 가 있으면 링크)
 * @csspart size - 크기 글자
 * @csspart remove - 지우기 버튼
 *
 * @event remove - 지우기를 눌렀을 때 발생
 */
@customElement('u-file-item')
export class UFileItem extends UElement {
  static styles = [ super.styles, styles ];

  /** 파일 이름 */
  @property({ type: String }) name = '';
  /** 크기(바이트). 주지 않으면 크기를 보이지 않는다 */
  @property({ type: Number }) size?: number;
  /** MIME 형식 — 이름에 확장자가 없을 때 종류 표지에 쓴다 */
  @property({ type: String }) type?: string;
  /** 주면 이름이 이 주소를 새 창에서 여는 링크가 된다 */
  @property({ type: String }) href?: string;
  /** 지우기 버튼을 보인다 */
  @property({ type: Boolean, reflect: true }) removable = false;

  /** 확장자(5자까지) → MIME 하위 형식 → `FILE`. */
  private get badge(): string {
    const extension = /\.([^.\s/\\]{1,5})$/.exec(this.name)?.[1];
    const subtype = this.type?.split('/')[1]?.split(/[+;.-]/)[0];
    return (extension ?? (subtype && subtype.length <= 5 ? subtype : 'file')).toUpperCase();
  }

  render() {
    return html`<div class="base" part="base">
      <span class="badge" part="badge" aria-hidden="true">${this.badge}</span>
      <span class="text">
        ${this.href
          ? html`<a class="name" part="name" href=${this.href} target="_blank" rel="noopener"><bdi>${this.name}</bdi></a>`
          : html`<span class="name" part="name"><bdi>${this.name}</bdi></span>`}
        ${this.size === undefined || Number.isNaN(this.size)
          ? nothing
          : html`<span class="size" part="size">${formatFileSize(this.size)}</span>`}
      </span>
      <slot name="actions"></slot>
      ${this.removable
        ? html`<u-icon-button class="remove" part="remove" lib="internal" name="x"
            aria-label=${`${Locale.getValue('remove')}, ${this.name}`}
            ${delegate('click', this.handleRemove)}></u-icon-button>`
        : nothing}
    </div>`;
  }

  private handleRemove = (e: Event) => {
    e.stopPropagation();
    this.fire<RemoveEventDetail>('remove', { bubbles: true, composed: true });
  };
}

declare global {
  interface HTMLElementTagNameMap {
    'u-file-item': UFileItem;
  }
}
