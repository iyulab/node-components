import type { ReactiveController, ReactiveControllerHost } from "lit";
import type { TextMark } from "./UTextarea.js";

/** 값 안에 드는 것만, 앞에서부터, 겹치지 않게 — 겹치면 앞선 표시가 이기고 뒤의 것은 남은 자리만 갖는다. */
export function fitMarks(marks: readonly TextMark[] | undefined, length: number): TextMark[] {
  const fitted: TextMark[] = [];
  let from = 0;
  for (const mark of [...(marks ?? [])].sort((a, b) => a.start - b.start)) {
    const start = Math.max(from, mark.start);
    const end = Math.min(length, mark.end);
    if (!(end > start)) continue;
    fitted.push(start === mark.start && end === mark.end ? mark : { ...mark, start, end });
    from = end;
  }
  return fitted;
}

/**
 * 글이 고쳐진 만큼 표시를 옮긴다 — 앱이 새 표시를 줄 때까지 남은 표시가 엉뚱한 글자에 서지 않게. 고친 곳의 앞은 그대로,
 * 뒤는 길이 차만큼 밀리고, 고친 곳을 품은 표시는 빠진다(그 글자는 더는 앱이 본 글자가 아니다).
 */
export function shiftMarks(marks: readonly TextMark[], before: string, after: string): TextMark[] {
  const shorter = Math.min(before.length, after.length);
  let head = 0;
  while (head < shorter && before[head] === after[head]) head++;
  let tail = 0;
  while (tail < shorter - head && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
  const editEnd = before.length - tail;
  const delta = after.length - before.length;
  return marks.flatMap(mark => {
    if (mark.end <= head) return [mark];
    if (mark.start >= editEnd) return [{ ...mark, start: mark.start + delta, end: mark.end + delta }];
    return [];
  });
}

/** `from`–`to` 를 품은 표시의 자리 — 맞닿은 두 표시 사이의 캐럿은 뒤의 것에 든다. */
export function markAt(marks: readonly TextMark[], from: number, to: number): number {
  const inside = marks.findIndex(mark => mark.start <= from && to <= mark.end && from < mark.end);
  return inside >= 0 ? inside : marks.findIndex(mark => mark.start <= from && to <= mark.end);
}

/** textarea 가 글을 앉히는 데 쓰는 속성 — 뒤 층이 같은 값을 가져야 글자가 같은 자리에 선다. */
const TEXT_LAYOUT = [
  'font-family', 'font-size', 'font-weight', 'font-style', 'font-stretch', 'font-variant', 'font-feature-settings', 'font-kerning',
  'line-height', 'letter-spacing', 'word-spacing', 'text-indent', 'text-align', 'text-transform', 'tab-size', 'direction',
  'word-break', 'line-break', 'overflow-wrap', 'white-space',
];

/**
 * 입력칸 글 뒤에 깔린 표시 층을 textarea 에 맞춘다 — 글자 모양 · 줄바꿈 폭 · 스크롤. 폭은 `ResizeObserver` 의 내용 상자로 읽는다:
 * 스크롤바를 뺀 소수점까지의 폭이라 두 층의 줄이 같은 자리에서 꺾인다(`clientWidth` 는 정수로 반올림한다).
 */
export class TextMarkLayer implements ReactiveController {
  private observer?: ResizeObserver;
  private watched?: HTMLTextAreaElement;

  constructor(
    host: ReactiveControllerHost,
    private readonly parts: () => { textarea?: HTMLTextAreaElement | null; layer?: HTMLElement | null },
  ) {
    host.addController(this);
  }

  hostUpdated(): void {
    const { textarea, layer } = this.parts();
    if (!layer || !textarea) return this.stop();
    if (this.watched !== textarea) {
      this.stop();
      this.watched = textarea;
      textarea.addEventListener('scroll', this.scroll, { passive: true });
      this.observer = new ResizeObserver(([entry]) => this.fit(entry.contentRect));
      this.observer.observe(textarea);
    }
    this.scroll();
  }

  hostDisconnected(): void { this.stop(); }

  private stop(): void {
    this.observer?.disconnect();
    this.watched?.removeEventListener('scroll', this.scroll);
    this.observer = this.watched = undefined;
  }

  private fit(content: DOMRectReadOnly): void {
    const { textarea, layer } = this.parts();
    const text = layer?.firstElementChild as HTMLElement | null | undefined;
    if (!textarea || !layer || !text) return;
    const from = getComputedStyle(textarea);
    for (const name of TEXT_LAYOUT) text.style.setProperty(name, from.getPropertyValue(name));
    text.style.inlineSize = `${content.width}px`;
    text.style.left = `${content.left}px`;
    text.style.top = `${content.top}px`;
    layer.style.left = `${textarea.offsetLeft + textarea.clientLeft}px`;
    layer.style.top = `${textarea.offsetTop + textarea.clientTop}px`;
    layer.style.width = `${textarea.clientWidth}px`;
    layer.style.height = `${textarea.clientHeight}px`;
    this.scroll();
  }

  private scroll = (): void => {
    const { textarea, layer } = this.parts();
    const text = layer?.firstElementChild as HTMLElement | null | undefined;
    if (textarea && text) text.style.transform = `translateY(${-textarea.scrollTop}px)`;
  };
}
