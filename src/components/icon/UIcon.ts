import { nothing } from "lit";
import { customElement, property } from "lit/decorators.js";
import { unsafeHTML } from "lit/directives/unsafe-html.js";
import { until } from "lit/directives/until.js";

import { UElement } from "../UElement.js";
import { getDefaultBaseUrl, IconRegistry } from "../../utilities/icons.js";
import { devWarnOnce } from "../../utilities/devWarning.js";
import { styles } from "./UIcon.styles.js";

/** The libraries `registerCdnIconLibraries()` registers — named in the warning when one is used without it. */
const CDN_LIBRARIES = new Set<string>(['tabler', 'heroicons', 'lucide', 'bootstrap']);

export type IconLibrary = (string & {})
  | "internal" | "tabler" | "heroicons" | "lucide" | "bootstrap";

/**
 * SVG 아이콘을 이름으로 불러와 표시하는 아이콘 컴포넌트입니다.
 *
 * ⚠**이 컴포넌트는 part 를 내보내지 않는다 — 호스트(u-icon) 자체가 스타일 대상이다.**
 * svg part 선언이 오래 있었으나 **구현된 적이 없었다**. SVG 마크업은 레지스트리/URL 에서 받아 unsafeHTML 로 그대로 주입하므로, 그 안의 루트 요소에
 * part 를 붙이려면 받아 온 문자열을 고쳐 쓰거나 래퍼 요소를 하나 더 끼워야 한다 — 둘 다 기존
 * 선택자를 깨뜨린다. 없는 part 를 겨눈 선택자는 **아무것도 맞히지 못하고 오류도 내지 않으므로**,
 * 지키지 못할 약속을 지우는 쪽이 소비자에게 정직하다.
 * 크기·색은 u-icon 자신에 걸면 된다(font-size·color 를 상속한다).
 */
@customElement('u-icon')
export class UIcon extends UElement {
  static styles = [ super.styles, styles ];

  /**
   * SVG 파일의 URL — 한 번 받아 캐시합니다. `lib` · `name` 보다 우선합니다.
   * SVG 원문이 아니라 주소입니다(`<img src>` 처럼). 원문은 라이브러리로 등록해 `lib` · `name` 으로 그립니다.
   */
  @property({ type: String }) src?: string;
  /** 사용할 아이콘 라이브러리 이름을 지정합니다. */
  @property({ type: String }) lib?: IconLibrary;
  /** 사용할 아이콘 이름을 지정합니다. */
  @property({ type: String }) name?: string;
  /**
   * 이름·URL 이 **해석되지 않을 때** 대신 그릴 SVG 원문.
   *
   * ★**«아이콘이 안 보인다»가 «자리 자체가 사라진다»가 되는 곳이 있다.** 사이드바가 접히면
   * 라벨이 숨고 아이콘만 남는데, 그 아이콘이 해석에 실패하면 그 메뉴는 **누를 것이 없는
   * 빈 줄**이 된다 — 이름이 잘못됐는지, 파일이 없는지, 아이콘을 안 준 것인지 화면에서
   * 구분되지 않고 **탐색 수단이 통째로 사라진다.**
   *
   * ⇒ 그런 자리는 «없으면 안 그린다»가 아니라 **«없으면 대신 그린다»** 여야 한다.
   * 해석 실패는 `name` 미지정 · 파일 없음(404) · SVG 파싱 실패를 **모두** 포함한다.
   *
   * ⚠소비자가 주는 값은 `sanitize()` 를 거친다(`name` 경로와 같은 처리).
   */
  @property({ type: String }) fallback?: string;

  render() {
    if (this.src) {
      // IconRegistry.resolveUrl이 캐싱/dedupe를 담당 — 재렌더·재마운트 시 같은 URL을 다시 fetch하지 않는다.
      return until(IconRegistry.resolveUrl(this.src).then(html => {
        return this.paint(this.sanitize(html));
      }), nothing);
    }
    if (this.name) {
      return until(this.resolve(this.name).then(html => this.paint(html)), nothing);
    }
    return this.paint(undefined);
  }

  /** 해석 결과가 없으면 `fallback` 으로 대신한다. 둘 다 없을 때만 아무것도 그리지 않는다. */
  private paint(html?: string) {
    const resolved = html ?? this.sanitize(this.fallback);
    // html-sink: 개발자가 등록·배포한 아이콘 SVG(사용자 입력 아님) — 루트가 svg 인 문서만 받는다(`sanitize`)
    return resolved ? unsafeHTML(resolved) : nothing;
  }

  private async resolve(name: string): Promise<string | undefined> {
    let html: string | undefined;
    let where: string;
    if (this.lib) {
      html = await IconRegistry.resolve(this.lib, name);
      where = IconRegistry.has(this.lib) ? `lib "${this.lib}"`
        : CDN_LIBRARIES.has(this.lib) ? `lib "${this.lib}" (not registered — it is fetched from a CDN only after registerCdnIconLibraries() is called)`
        : `lib "${this.lib}" (not registered)`;
    } else {
      const baseUrl = getDefaultBaseUrl();
      const url = `${baseUrl.replace(/\/$/, '')}/${name}.svg`;
      html = await IconRegistry.resolveUrl(url);
      where = `${url} (no lib given — the default base URL)`;
    }

    const svg = this.sanitize(html);
    // 해석 실패는 오류가 아니라 «조용한 폴백» 이다 — 30개 메뉴가 한꺼번에 같은 큐브로 그려져도
    // 신호가 0 이었다(소비자 실측). 이름당 한 번, 개발 모드에서만 알린다.
    if (svg === undefined) {
      devWarnOnce(`icon:${this.lib ?? ''}:${name}`,
        `u-icon "${name}" did not resolve from ${where} — ${this.fallback ? 'drawing the fallback instead' : 'drawing nothing'}. ` +
        'Check the name, set lib="…" to the library that has it, or register one with IconRegistry.register(). ' +
        'Pick one icon set and name it on every icon; sets do not mix.');
    }
    return svg;
  }

  private sanitize(html?: string): string | undefined {
    if (!html) return undefined;
    const trimmed = html.trim();

    try {
      const doc = new DOMParser().parseFromString(trimmed, "image/svg+xml");
      if (doc.querySelector("parsererror")) return undefined;

      const svg = doc.documentElement;
      if (svg?.tagName.toLowerCase() !== "svg") return undefined;

      svg.setAttribute("part", "svg");

      // stroke 기반 아이콘이 아니면 fill 적용
      if (svg.getAttribute("stroke") !== "currentColor") {
        svg.setAttribute("fill", "currentColor");
      }

      return svg.outerHTML;
    } catch {
      return undefined;
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'u-icon': UIcon;
  }
}