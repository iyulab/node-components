import { html, nothing, type CSSResultGroup, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import '../button/UButton.js';
import '../dialog/UDialog.js';
import '../divider/UDivider.js';
import '../icon/UIcon.js';
import '../input/UInput.js';
import '../menu/UMenu.js';
import '../menu-button/UMenuButton.js';
import '../menu-item/UMenuItem.js';
import '../popover/UPopover.js';
import '../progress-bar/UProgressBar.js';
import '../skeleton/USkeleton.js';
import '../spinner/USpinner.js';
import '../tree/UTree.js';
import '../tree-item/UTreeItem.js';

import { UElement } from '../UElement.js';
import type { UPopover } from '../popover/UPopover.js';
import { styles } from './UFileBrowser.styles.js';
import { countItems, strings, type FileBrowserText } from './strings.js';
import { glyph, type FileBrowserGlyph } from './glyphs.js';
import { badgeOf, findNode, formatModified, fullModified, kindOf, stemLength, timeOf } from './fileInfo.js';
import type {
  FileBrowserAbility, FileBrowserAction, FileBrowserColumn, FileBrowserField, FileBrowserFolder, FileBrowserFolderAbility,
  FileBrowserItem, FileBrowserKind, FileBrowserRefusal, FileBrowserSort, FileBrowserTreeNode, FileBrowserUpload, FileBrowserView,
  UFileBrowserEventMap,
} from './types.js';
import { Locale } from '../../utilities/Locale.js';
import { getCollator } from '../../utilities/collation.js';
import { enumeratedValues } from '../../utilities/enumerated.js';
import { matchesAccept } from '../../utilities/fileAccept.js';
import { formatFileSize } from '../../utilities/fileSize.js';
import { isImeComposing } from '../../utilities/keyboard.js';
import { delegate } from '../../utilities/listenInShadow.js';

export type * from './types.js';

/** 이보다 줄이 적으면 전부 그린다. */
const WINDOWED_FROM = 60;
/** 보이는 줄의 위아래로 더 그리는 줄 수. */
const OVERSCAN = 8;
const TILE_WIDTH = 156;
const TILE_GAP = 12;
const ALL: readonly FileBrowserAbility[] = ['open', 'download', 'rename', 'move', 'delete'];
const READING: readonly FileBrowserAbility[] = ['open', 'download'];

/** 자판에 적힌 이름 — 번역하지 않는다. */
const KEYS = { enter: 'Enter', space: 'Space', delete: 'Del' };
/** 종류마다의 꼴 표식 색 — 뜻이 아니라 구별이라 장식 축이다. */
const BADGE_COLORS: Partial<Record<FileBrowserKind, string>> = {
  pdf: 'red', sheet: 'green', document: 'blue', slides: 'orange', archive: 'orange', image: 'purple', media: 'purple',
};

interface Rename { id: string; from: string; value: string; error?: string; busy?: boolean }
interface Question { kind: 'move' | 'delete'; ids: string[]; to?: FileBrowserFolder; error?: string; busy?: boolean }
interface Cut { ids: string[]; from: string }
interface Refused extends FileBrowserRefusal { key: string }

let nextId = 0;

/**
 * 폴더 하나를 보이고 고르고 다루는 파일 브라우저. 파일이 어디 있는지 모른다 — 호스트가 지금 폴더의 길(`path`)과 항목(`items`),
 * 항목마다 할 수 있는 것(`can`)을 주고, 요소는 사람이 청한 것을 이벤트로 알린다. 스스로 항목을 바꾸지 않으며 호스트가 새 `items` 를
 * 주면 그대로 그린다. 받아들이지 않을 때는 `reject(ids, reason)` — 이름 바꾸기는 입력 아래, 옮기기 · 지우기는 대화상자 안에 까닭이 선다.
 *
 * - 목록은 표 격자(`role=grid`)이고 초점은 줄 하나다. ↑ ↓ Home End(Shift 로 넓히기) · Space 고르기 · Ctrl/⌘ A 모두 · Enter 열기 ·
 *   Backspace 올라가기 · F2 이름 · Ctrl/⌘ X → 다른 폴더에서 Ctrl/⌘ V 옮기기 · Delete 지우기 · Shift+F10 줄 메뉴.
 * - 수천 항목은 보이는 줄만 그린다. 높이는 호스트가 정한다(정하지 않으면 내용만큼 자란다).
 *
 * @slot actions - 도구 줄의 끝, 올리기 앞에 두는 앱의 단추
 *
 * @csspart base - 테두리를 가진 바깥 상자
 * @csspart toolbar - 도구 줄
 * @csspart selection-bar - 하나라도 고르면 도구 줄 자리에 서는 줄
 * @csspart tree - 폴더 나무 칸
 * @csspart list - 스크롤하는 목록 칸
 * @csspart status - 바닥 줄
 *
 * @event navigate - 폴더를 열려 할 때(줄 · 길 · 나무 · Backspace)
 * @event open - 파일을 열 때. 취소하지 않으면 `href` 의 주소로 간다
 * @event selection-change - 고른 것이 바뀐 뒤
 * @event rename - 새 이름을 적고 Enter 를 눌렀을 때
 * @event move - 다른 폴더로 옮기려 할 때(대화상자 · 끌어 놓기 · Ctrl+V)
 * @event delete - 지우기를 확인했을 때
 * @event download - 받기를 눌렀을 때
 * @event action - 호스트가 더한 동작을 골랐을 때
 * @event upload - 파일을 고르거나 놓았을 때
 * @event upload-refuse - 고르거나 놓은 파일 중 받지 않은 것이 있을 때
 * @event upload-cancel - 올리는 중인 것을 그만둘 때
 * @event upload-retry - 실패한 것을 다시 올릴 때
 * @event upload-dismiss - 실패한 것을 치울 때
 * @event folder-create - 새 폴더를 청할 때
 * @event folder-expand - 아직 읽지 않은(`lazy`) 나무 마디를 펼칠 때
 * @event load-more - `more` 인 동안 목록의 끝이 보일 때
 * @event reload - 오류 화면에서 다시 읽기를 눌렀을 때
 * @event sort-change - 정렬을 바꾸려 할 때(취소하면 바뀌지 않는다)
 * @event query-change - 찾는 글이 바뀌었을 때(지웠을 때는 빈 글) — 글자를 조합하는 동안에는 알리지 않는다
 * @event view-change - 목록 · 바둑판을 바꾸려 할 때(취소하면 바뀌지 않는다)
 */
@customElement('u-file-browser')
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
export class UFileBrowser extends UElement {
  /** 목록 밖의 값은 조용히 기본 모양이 된다 — 개발 모드에서 한 번 알린다(`UElement.enumerated`). */
  static override enumerated = {
    ...super.enumerated,
    view: enumeratedValues<FileBrowserView>()(['list', 'tile']),
  };

  static styles: CSSResultGroup = [super.styles, styles];

  /** 맨 위 폴더에서 지금 폴더까지 — 마지막이 지금 폴더다. */
  @property({ attribute: false }) path: FileBrowserFolder[] = [];
  /** 지금 폴더의 항목. */
  @property({ attribute: false }) items: FileBrowserItem[] = [];
  /** 폴더 나무 — 주면 옆 칸과 «옮기기…» 대화상자에 선다. */
  @property({ attribute: false }) tree?: FileBrowserTreeNode[];
  /** 나무를 옆 칸에 그리지 않는다(대화상자에는 쓴다). */
  @property({ type: Boolean, reflect: true, attribute: 'hide-tree' }) hideTree: boolean = false;
  /** 이 폴더에서 할 수 있는 것 — 주지 않으면 올리기와 새 폴더 둘 다. */
  @property({ attribute: false }) folderCan?: FileBrowserFolderAbility[];
  /** 올리는 중 · 실패한 것 — 목록 맨 위에 선다. */
  @property({ attribute: false }) uploads: FileBrowserUpload[] = [];
  /** 이름 뒤에 그릴 기본 칸. */
  @property({ attribute: false }) fields: FileBrowserField[] = ['modified', 'size', 'by'];
  /** 앱이 더하는 칸. */
  @property({ attribute: false }) columns: FileBrowserColumn[] = [];
  /** 고른 항목의 id. */
  @property({ attribute: false }) selected: string[] = [];
  /** 정렬 — 늘 맨 위(`pinned`)와 폴더가 먼저다. */
  @property({ attribute: false }) sort: FileBrowserSort = { column: 'name', direction: 'ascending' };
  /** 항목이 호스트가 정렬한 차례로 온다 — 요소는 그대로 두고 `sort-change` 만 알린다. 이어 읽는 폴더에서 쓴다. */
  @property({ type: Boolean, reflect: true, attribute: 'host-sorted' }) hostSorted: boolean = false;
  /** 찾는 글 — 사람이 적으면 바뀌고, 다른 폴더를 열면 비워진다. */
  @property({ type: String }) query: string = '';
  /** 항목이 호스트가 찾은 것으로 온다 — 요소는 거르지 않고 `query-change` 만 알린다. 하위 폴더까지 찾거나 이어 읽는 폴더에서 쓴다. */
  @property({ type: Boolean, reflect: true, attribute: 'host-found' }) hostFound: boolean = false;
  /** 목록 또는 바둑판. */
  @property({ type: String, reflect: true }) view: FileBrowserView = 'list';
  /** 더 읽을 항목이 있다 — 끝이 보이면 `load-more` 를 알린다. */
  @property({ type: Boolean, reflect: true }) more: boolean = false;
  /** 폴더를 읽는 중이다 — 뼈대를 그린다. */
  @property({ type: Boolean, reflect: true }) loading: boolean = false;
  /** 폴더를 읽지 못한 까닭 — 있으면 목록 대신 까닭과 «다시 읽기» 가 선다. */
  @property({ type: String }) error: string = '';
  /** 열기와 받기만 할 수 있다. */
  @property({ type: Boolean, reflect: true }) readonly: boolean = false;
  /** 읽기만인 까닭 — 바닥 줄에 선다. 비우면 로케일의 기본 문장. */
  @property({ type: String, attribute: 'readonly-reason' }) readonlyReason: string = '';
  /** 지우기 대화상자에 덧붙이는 한마디(되살리는 길 등). */
  @property({ type: String, attribute: 'delete-note' }) deleteNote: string = '';
  /** 받을 파일 형식(네이티브 `accept`). */
  @property({ type: String }) accept?: string;
  /** 파일 하나의 최대 크기(바이트). */
  @property({ type: Number, attribute: 'max-size' }) maxSize?: number;

  @state() private composing = false;
  @state() private findShown = false;
  @state() private activeId?: string;
  @state() private renaming?: Rename;
  @state() private question?: Question;
  @state() private asking = false;
  @state() private cut?: Cut;
  @state() private notice = '';
  @state() private spoken = '';
  @state() private refused: Refused[] = [];
  @state() private filesOver = false;
  @state() private dropId?: string;
  @state() private tilesPerLine = 4;
  @state() private window: [number, number] = [0, 30];

  @query('.scroll') private scrollEl?: HTMLElement;
  @query('.context') private menuEl?: UPopover;
  @query('input[type="file"]') private fileEl?: HTMLInputElement;
  @query('.ghost') private ghostEl?: HTMLElement;

  /** 거르고 줄 세운 항목. */
  private shown: FileBrowserItem[] = [];
  /** 있는 자리(`location`)를 가진 항목이 있다. */
  private located = false;
  private byId = new Map<string, FileBrowserItem>();
  /** 범위 고르기(Shift)의 시작. */
  private anchorId?: string;
  private dragged: string[] = [];
  /** 펼친 나무 마디. */
  private readonly opened = new Set<string>();
  private readonly openedInDialog = new Set<string>();
  private asked = false;
  /** 마지막으로 알린 찾는 글 — 조합 끝의 이벤트와 그 뒤의 `input` 이 같은 글을 두 번 알리지 않는다. */
  private toldQuery = '';
  /** 찾는 글을 사람이 바꿨다 — 호스트가 바꾼 것은 다시 알리지 않는다. */
  private typed = false;
  /** 찾는 글을 알렸고 그 답(새 항목)이 아직 오지 않았다. */
  private seeking = false;
  private lineHeight = 44;
  private frame = 0;
  private observer?: ResizeObserver;
  /** 다시 그리기 전에 목록에 초점이 있었다 — 행이 바뀌어도 초점을 잃지 않는다. */
  private holdsFocus = false;
  private toTop = false;
  /** 진행을 처음 본 때 — 남은 시간을 셈한다. */
  private readonly uploadStarts = new Map<string, { at: number; loaded: number }>();
  private readonly uid = `u-file-browser-${++nextId}`;

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('scroll', this.scheduleMeasure, { capture: true, passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(this.scheduleMeasure);
      this.observer.observe(this);
    }
  }

  disconnectedCallback(): void {
    window.removeEventListener('scroll', this.scheduleMeasure, { capture: true });
    this.observer?.disconnect();
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    super.disconnectedCallback();
  }

  /**
   * The app did not do what was asked. While the name of one of `ids` is being edited the reason stands under the input and what was typed
   * stays; while a move or delete dialog for them is open the reason stands in it; otherwise it stands above the list.
   */
  public reject(ids: string | readonly string[], reason: string): void {
    const list = typeof ids === 'string' ? [ids] : ids;
    if (this.renaming && list.includes(this.renaming.id)) {
      this.renaming = { ...this.renaming, error: reason, busy: false };
      void this.updateComplete.then(() => this.renameInput?.focus());
    } else if (this.asking && this.question?.ids.some((id) => list.includes(id))) {
      this.question = { ...this.question, error: reason, busy: false };
    } else {
      this.notice = reason;
    }
  }

  /** Opens the name of an item for editing — for a folder that was just made, for instance. */
  public startRename(id: string): void {
    const item = this.byId.get(id) ?? this.items.find((it) => it.id === id);
    if (!item || !this.may(item, 'rename')) return;
    if (!this.hostFound && this.query) {
      this.query = '';
      this.typed = true;
      this.tellQuery();
    }
    this.setSelected([id]);
    this.activeId = this.anchorId = id;
    this.renaming = { id, from: item.name, value: item.name };
    void this.updateComplete.then(() => {
      const input = this.renameInput;
      if (!input) return;
      input.focus();
      input.setSelectionRange(0, stemLength(item));
      input.closest('.item')?.scrollIntoView({ block: 'nearest' });
    });
  }

  /** Focuses the list. */
  public override focus(options?: FocusOptions): void {
    this.renderForFocus();
    const row = this.shadowRoot?.querySelector<HTMLElement>('.item[tabindex="0"]') ?? this.scrollEl;
    row?.focus(options);
  }

  private get here(): FileBrowserFolder {
    return this.path[this.path.length - 1] ?? { id: '', name: '' };
  }

  /** 화면의 항목이 호스트가 찾아 준 것이다 — 지금 폴더 밖의 것이 섞여 있다. */
  private get finding(): boolean {
    return this.hostFound && !!this.query.trim();
  }

  private get renameInput(): HTMLInputElement | null {
    return this.renderRoot.querySelector<HTMLInputElement>('.rename input');
  }

  private t(key: FileBrowserText, params?: Record<string, string | number>): string {
    return strings.text(key, params);
  }

  private tell<K extends keyof UFileBrowserEventMap>(type: K, detail?: UFileBrowserEventMap[K]['detail'], cancelable = true): boolean {
    return this.dispatchEvent(new CustomEvent(type, { detail, cancelable, bubbles: true, composed: true }));
  }

  private may(item: FileBrowserItem, ability: FileBrowserAbility): boolean {
    return (item.can ?? ALL).includes(ability) && (!this.readonly || READING.includes(ability));
  }

  private mayHere(ability: FileBrowserFolderAbility): boolean {
    return !this.readonly && !this.error && (this.folderCan ?? ['upload', 'create-folder']).includes(ability);
  }

  private get picked(): FileBrowserItem[] {
    return this.selected.map((id) => this.byId.get(id)).filter((it) => it !== undefined);
  }

  /** 고른 것 «모두» 에 할 수 있는가. */
  private mayAll(ability: FileBrowserAbility): boolean {
    const picked = this.picked;
    return picked.length > 0 && picked.every((it) => this.may(it, ability));
  }

  /** 고른 것 «모두» 에 있는 호스트의 동작. */
  private get sharedActions(): FileBrowserAction[] {
    const [first, ...rest] = this.picked;
    if (!first || this.readonly) return [];
    return (first.actions ?? []).filter((a) => rest.every((it) => it.actions?.some((b) => b.id === a.id)));
  }

  /* ── 상태를 맞춘다 ─────────────────────────────────────────────────────────── */

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    const active = this.shadowRoot?.activeElement;
    this.holdsFocus = !!active && !!this.scrollEl?.contains(active);

    if (changed.has('query') && !this.typed) this.toldQuery = this.query.trim();
    this.typed = false;
    if (changed.has('path')) this.followPath((changed.get('path') as FileBrowserFolder[] | undefined) ?? [], changed.has('query'));
    if (['path', 'items', 'loading', 'error'].some((k) => changed.has(k))) {
      // 찾은 것이 왔다 — 눈으로 보는 사람에게는 목록이 바뀌고, 듣는 사람에게는 여기서 말한다.
      if (this.seeking && this.finding && !this.loading && !this.error) {
        this.spoken = this.items.length ? countItems(this.items.length) : this.t('foundNone', { query: this.query.trim() });
      }
      if (this.seeking && changed.has('items')) this.toTop = true;
      if (!this.loading) this.seeking = false;
    }
    if (changed.has('items')) {
      this.byId = new Map(this.items.map((it) => [it.id, it]));
      this.located = this.items.some((it) => it.location);
      this.asked = false;
    }
    if (changed.has('more')) this.asked = false;
    if (['items', 'query', 'composing', 'hostFound', 'sort', 'hostSorted', 'columns'].some((k) => changed.has(k)) || !this.hasUpdated) this.arrange();
    if (changed.has('items')) this.settle();
    if (changed.has('uploads')) this.trackUploads();
  }

  /** 폴더가 바뀌면 그 폴더의 것(고르기 · 찾기 · 이름 바꾸기 · 알림)을 걷고, 올라왔으면 방금 있던 폴더에 선다. */
  private followPath(before: FileBrowserFolder[], queryGiven: boolean): void {
    for (const folder of this.path) this.opened.add(folder.id);
    if (before[before.length - 1]?.id === this.here.id) return;
    this.setSelected([]);
    // 호스트가 길과 함께 준 찾는 글은 그대로 둔다(주소에서 되살린 찾기).
    if (!queryGiven) this.query = '';
    this.toldQuery = this.query.trim();
    this.findShown = false;
    this.renaming = undefined;
    this.asking = false;
    this.notice = '';
    this.refused = [];
    const at = before.findIndex((f) => f.id === this.here.id);
    this.activeId = at >= 0 ? before[at + 1]?.id : undefined;
    this.anchorId = undefined;
    this.toTop = !this.activeId;
  }

  private arrange(): void {
    const activeAt = this.shown.findIndex((it) => it.id === this.activeId);
    const query = this.query.trim();
    const list = query && !this.hostFound
      ? this.items.filter((it) => Locale.matchesSearch(it.name, query, { composing: this.composing }))
      : [...this.items];
    this.shown = this.hostSorted ? list : list.sort(this.comparator());
    // 지금 줄이 사라졌으면 그 자리의 줄로 — 지운 뒤 키보드가 처음으로 튀지 않는다.
    if (this.activeId && activeAt >= 0 && !this.shown.some((it) => it.id === this.activeId)) {
      this.activeId = this.shown[Math.min(activeAt, this.shown.length - 1)]?.id;
    }
  }

  private comparator(): (a: FileBrowserItem, b: FileBrowserItem) => number {
    const { compare } = getCollator();
    const { column, direction } = this.sort;
    const sign = direction === 'descending' ? -1 : 1;
    const own = this.columns.find((c) => c.id === column);
    const keys = new Map<string, string | number>();
    const keyOf = (it: FileBrowserItem): string | number => {
      let key = keys.get(it.id);
      if (key === undefined) {
        key = own ? (own.sortValue ?? own.value)(it)
          : column === 'modified' ? timeOf(it.modified)
          : column === 'size' ? (it.folder ? it.count : it.size) ?? NaN
          : column === 'by' ? it.by ?? ''
          : it.name;
        keys.set(it.id, key);
      }
      return key;
    };
    const missing = (k: string | number) => k === '' || Number.isNaN(k);
    return (a, b) => {
      const top = Number(!!b.pinned) - Number(!!a.pinned) || Number(!!b.folder) - Number(!!a.folder);
      if (top) return top;
      const x = keyOf(a);
      const y = keyOf(b);
      // 값이 없는 항목은 어느 방향에서나 뒤다.
      if (missing(x) !== missing(y)) return missing(x) ? 1 : -1;
      const by = missing(x) ? 0 : typeof x === 'number' && typeof y === 'number' ? x - y : compare(String(x), String(y));
      return by * sign || compare(a.name, b.name);
    };
  }

  /** 새 항목이 왔다 — 사라진 것의 고르기를 걷고, 청한 일이 이루어졌으면 입력 · 대화상자를 닫는다. */
  private settle(): void {
    const { renaming, question } = this;
    if (renaming) {
      const now = this.byId.get(renaming.id);
      if (!now || (renaming.busy && now.name !== renaming.from)) {
        this.renaming = undefined;
        // 이름이 곧 id 인 저장소에서는 id 도 바뀐다 — 새 이름의 항목으로 옮겨 선다.
        const next = now ?? (renaming.busy ? this.items.find((it) => it.name === renaming.value) : undefined);
        if (next && !now) this.setSelected([next.id]);
        this.activeId = next?.id ?? this.activeId;
        this.holdsFocus = true;
      }
    }
    if (this.asking && question?.busy && !question.ids.some((id) => this.byId.has(id))) this.asking = false;
    if (this.selected.some((id) => !this.byId.has(id))) this.setSelected(this.selected.filter((id) => this.byId.has(id)));
  }

  private trackUploads(): void {
    const now = Date.now();
    const alive = new Set(this.uploads.map((u) => u.id));
    for (const id of this.uploadStarts.keys()) if (!alive.has(id)) this.uploadStarts.delete(id);
    for (const { id, loaded, error } of this.uploads) {
      const start = this.uploadStarts.get(id);
      if (error || (start && loaded < start.loaded)) this.uploadStarts.delete(id);
      else if (!start) this.uploadStarts.set(id, { at: now, loaded });
    }
  }

  /**
   * 구른 자리를 지킨다 — WebKit 은 초점을 가진 줄의 앞뒤를 갈아 끼우는 사이에 배치를 다시 세어, 높이로 세워 둔 빈 자리가
   * 없는 순간의 (짧은) 높이로 구른 자리를 0 까지 당긴다.
   */
  protected override update(changed: PropertyValues): void {
    const top = this.scrollEl?.scrollTop ?? 0;
    super.update(changed);
    if (top > 0 && this.scrollEl && this.scrollEl.scrollTop !== top) this.scrollEl.scrollTop = top;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    if (this.toTop && this.scrollEl) {
      this.scrollEl.scrollTop = 0;
      this.toTop = false;
    }
    const active = this.shadowRoot?.activeElement;
    // 초점을 가진 줄이 사라졌거나(지움 · 폴더를 옮김) 빈 칸에 맡겨 둔 초점 — 지금 줄로 돌려준다.
    if (this.holdsFocus && !this.renaming && !this.asking && (!active || active === this.scrollEl)) {
      const row = this.activeRow;
      if (row) row.focus({ preventScroll: !changed.has('path') });
      else if (!active) this.scrollEl?.focus({ preventScroll: true });
    }
    if (changed.get('asking') === true && !this.asking) void this.returnFromDialog();
    this.scheduleMeasure();
  }

  /** 대화상자를 연 줄이나 단추가 그 사이 사라졌으면(지웠다 · 옮겼다) 초점이 갈 곳이 없다 — 지금 줄이 받는다. */
  private async returnFromDialog(): Promise<void> {
    await this.renderRoot.querySelector<UElement>('.dialog')?.updateComplete;
    await new Promise((r) => setTimeout(r));
    const lost = document.activeElement === document.body || document.activeElement === null || this.matches(':focus');
    if (lost && !this.shadowRoot?.activeElement) this.focus({ preventScroll: true });
  }

  protected override localeChanged(): void {
    this.arrange();
    super.localeChanged();
  }

  /* ── 창 그리기 ─────────────────────────────────────────────────────────────── */

  private get perLine(): number {
    return this.view === 'tile' ? this.tilesPerLine : 1;
  }

  private scheduleMeasure = () => {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.measure();
    });
  };

  private measure(): void {
    const scroll = this.scrollEl;
    const rows = this.renderRoot.querySelector<HTMLElement>('.rows');
    if (!scroll || !rows || scroll.clientWidth === 0) return;
    if (this.view === 'tile') {
      const per = Math.max(2, Math.floor((scroll.clientWidth - 28 + TILE_GAP) / (TILE_WIDTH + TILE_GAP)));
      if (per !== this.tilesPerLine) this.tilesPerLine = per;
    }
    // 이름을 바꾸는 줄과 여백이 하나 더 붙는 첫 바둑판 줄은 재지 않는다.
    const sample = [...rows.querySelectorAll<HTMLElement>(':scope > .line-of-items')]
      .find((el, i, all) => !el.querySelector('.rename') && !(this.view === 'tile' && i === 0 && all.length > 1));
    if (sample) this.lineHeight = sample.getBoundingClientRect().height || this.lineHeight;

    const lines = Math.ceil(this.shown.length / this.perLine);
    const origin = rows.getBoundingClientRect().top;
    const box = scroll.getBoundingClientRect();
    // 높이를 정하지 않은 호스트는 내용만큼 자란다 — 그때 보이는 것은 화면이 정한다.
    const top = Math.max(box.top, 0) - origin;
    const bottom = Math.min(box.bottom, window.innerHeight) - origin;
    const from = Math.max(0, Math.floor(top / this.lineHeight) - OVERSCAN);
    const to = Math.max(from + 2 * OVERSCAN, Math.ceil(bottom / this.lineHeight) + OVERSCAN);
    if (lines > WINDOWED_FROM && (from !== this.window[0] || to !== this.window[1])) this.window = [from, to];

    if (this.more && !this.asked && !this.loading && !this.error && (!this.query || this.hostFound) && bottom / this.lineHeight >= lines - 1) this.loadMore();
  }

  private loadMore(): void {
    this.asked = true;
    this.tell('load-more', undefined, false);
    this.requestUpdate();
  }

  /** 그릴 줄 번호 — 보이는 줄과, 초점을 가진 줄(굴려 벗어나도 남겨 둔다). */
  private linesToDraw(lines: number): number[] {
    if (lines <= WINDOWED_FROM) return Array.from({ length: lines }, (_, i) => i);
    const from = Math.min(this.window[0], Math.max(0, lines - 2 * OVERSCAN));
    const to = Math.min(lines, this.window[1]);
    const drawn = Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);
    const at = this.shown.findIndex((it) => it.id === this.stopId);
    const active = at < 0 ? -1 : Math.floor(at / this.perLine);
    if (active < 0 || (active >= from && active < to)) return drawn;
    return active < from ? [active, ...drawn] : [...drawn, active];
  }

  /* ── 그리기 ───────────────────────────────────────────────────────────────── */

  render() {
    const withTree = !!this.tree?.length && !this.hideTree;
    return html`
      <div class=${classMap({ base: true, 'with-tree': withTree, 'has-picked': this.selected.length > 0 })} part="base"
        @dragover=${this.handleDragOver} @dragleave=${this.handleDragLeave} @drop=${this.handleDrop}>
        ${this.renderTools()}
        ${this.selected.length ? this.renderPicked() : nothing}
        ${withTree ? html`<div class="tree" part="tree">${this.renderTree()}</div>` : nothing}
        <div class="pane">
          ${this.notice ? html`<div class="notice" role="alert">${glyph('warning')}<span>${this.notice}</span>
            <button class="link" type="button" ${delegate('click', () => { this.notice = ''; this.focus(); })}>${this.t('dismiss')}</button></div>` : nothing}
          <div class="scroll" part="list" tabindex="-1" @keydown=${this.handleKeydown} @contextmenu=${this.handleContextMenu}
            @scroll=${this.scheduleMeasure} @input=${stop} @change=${stop} @dragstart=${this.handleDragStart} @dragend=${this.handleDragEnd}
            ${delegate('click', this.handleClick)} ${delegate('dblclick', this.handleDoubleClick)}>
            ${this.renderBody()}
          </div>
          ${this.filesOver ? this.renderOverlay() : nothing}
        </div>
        ${this.renderStatus()}
      </div>
      <u-popover class="context" trigger="contextmenu" for=".scroll" strategy="fixed" shift autofocus @hide=${this.handleMenuHide}>
        <u-menu loop aria-label=${this.t('actionsOf', { name: this.picked.map((it) => it.name).join(', ') })} @pick=${this.handleMenuPick}>
          ${this.renderMenu()}
        </u-menu>
      </u-popover>
      ${this.renderQuestion()}
      <input type="file" hidden multiple accept=${ifDefined(this.accept)} aria-label=${this.t('upload')} @change=${this.handleFiles}>
      <div class="ghost" aria-hidden="true"></div>
      <div class="sr" role="status">${this.spoken}</div>
    `;
  }

  private renderTools() {
    const up = this.path[this.path.length - 2];
    return html`
      <div class="browse" part="toolbar">
        <nav class="path" aria-label=${Locale.getValue('breadcrumb')}>
          <ol>
            ${up ? html`<li class="up"><button class="step" type="button" aria-label=${this.t('up', { name: up.name })}
              ${delegate('click', () => this.go(up.id))}>${glyph('back')}</button></li>` : nothing}
            ${this.path.map((folder, i) => html`<li class=${up && i === 0 ? 'after-up' : ''}>
              ${i === this.path.length - 1
                ? html`<span class="step" aria-current="page" title=${folder.name}>${folder.name}</span>`
                : html`<button class=${classMap({ step: true, 'drop-on': this.dropId === folder.id })} type="button" title=${folder.name}
                    data-drop=${folder.id} ${delegate('click', () => this.go(folder.id))}>${folder.name}</button>`}
            </li>`)}
          </ol>
        </nav>
        <span class="space"></span>
        <u-input class=${classMap({ find: true, shown: this.findShown || !!this.query })} type="search" clearable size="sm"
          aria-label=${this.t(this.findLabel)} placeholder=${this.t(this.findLabel)} .value=${live(this.query)}
          @input=${this.handleFind} @change=${stop} @compositionend=${this.handleFind} @keydown=${this.handleFindKeydown}>${glyph('search', 'prefix')}</u-input>
        <div class="view" role="group" aria-label=${this.t('view')}>
          ${(['list', 'tile'] as const).map((view) => html`<button type="button" aria-pressed=${this.view === view ? 'true' : 'false'}
            aria-label=${this.t(view === 'list' ? 'listView' : 'tileView')} title=${this.t(view === 'list' ? 'listView' : 'tileView')}
            ${delegate('click', () => this.setView(view))}>${glyph(view === 'list' ? 'rows' : 'tiles')}</button>`)}
        </div>
        <slot name="actions"></slot>
        ${this.mayHere('create-folder') ? this.button('make', 'folder-plus', 'newFolder', this.createFolder) : nothing}
        ${this.mayHere('upload') ? html`<u-button size="sm" ${delegate('click', this.chooseFiles)}>${glyph('upload', 'prefix')}${this.t('upload')}</u-button>` : nothing}
        ${this.renderOverflow()}
      </div>`;
  }

  private get findLabel(): FileBrowserText {
    return this.hostFound ? 'findFiles' : 'find';
  }

  /** 좁은 자리에서 접힌 도구 — 찾기 · 새 폴더 · 보기 · 정렬. */
  private renderOverflow() {
    const sortBy = (id: string, label: string) => html`<u-menu-item value=${`sort:${id}`} .selected=${live(this.sort.column === id)}>${
      this.t('sortBy', { column: label })}</u-menu-item>`;
    return html`<u-menu-button class="overflow" indicator="check" placement="bottom-end" @pick=${this.handleOverflowPick}>
      <u-button slot="trigger" size="sm" appearance="plain" aria-label=${this.t('moreActions')}>${glyph('dots')}</u-button>
      <u-menu-item value="find">${glyph('search', 'prefix')}${this.t(this.findLabel)}</u-menu-item>
      ${this.mayHere('create-folder') ? html`<u-menu-item value="folder">${glyph('folder-plus', 'prefix')}${this.t('newFolder')}</u-menu-item>` : nothing}
      <u-divider></u-divider>
      <u-menu-item value="view:list" .selected=${live(this.view === 'list')}>${this.t('listView')}</u-menu-item>
      <u-menu-item value="view:tile" .selected=${live(this.view === 'tile')}>${this.t('tileView')}</u-menu-item>
      <u-divider></u-divider>
      ${this.allColumns.map((c) => sortBy(c.id, c.label))}
    </u-menu-button>`;
  }

  private button(cls: string, icon: FileBrowserGlyph, label: FileBrowserText, run: () => void, color?: 'danger') {
    return html`<u-button class=${cls} size="sm" appearance="outlined" color=${color ?? 'neutral'} title=${this.t(label)}
      ${delegate('click', run)}>${glyph(icon, 'prefix')}<span class="label">${this.t(label)}</span></u-button>`;
  }

  private renderPicked() {
    const one = this.selected.length === 1;
    return html`
      <div class="picked" part="selection-bar" role="toolbar" aria-label=${this.t('selected', { count: this.selected.length })}>
        <u-button size="sm" appearance="plain" aria-label=${this.t('clearSelection')} title=${this.t('clearSelection')}
          ${delegate('click', this.clearSelection)}>${glyph('x')}</u-button>
        <b>${this.t('selected', { count: this.selected.length.toLocaleString(Locale.get()) })}</b>
        ${this.mayAll('download') ? this.button('', 'download', 'download', this.download) : nothing}
        ${this.mayAll('move') ? this.button('', 'folder-move', 'move', this.askMove) : nothing}
        ${this.sharedActions.map((a) => html`<u-button size="sm" appearance="outlined" color="neutral" title=${a.label}
          ${delegate('click', () => this.act(a.id))}>${a.icon ? html`<u-icon slot="prefix" name=${a.icon} lib=${ifDefined(a.iconLib)}></u-icon>` : nothing}
          <span class=${a.icon ? 'label' : ''}>${a.label}</span></u-button>`)}
        ${one && this.mayAll('rename') ? this.button('', 'pencil', 'rename', () => this.startRename(this.selected[0])) : nothing}
        <span class="space"></span>
        ${this.mayAll('delete') ? this.button('', 'trash', 'delete', this.askDelete, 'danger') : nothing}
      </div>`;
  }

  /** 나무가 없으면 아는 폴더 — 지나온 길과 이 폴더의 폴더 — 로 짓는다(«옮기기…» 대화상자). */
  private get knownTree(): FileBrowserTreeNode[] {
    if (this.tree?.length) return this.tree;
    let children: FileBrowserTreeNode[] = this.finding ? [] : this.items.filter((it) => it.folder).map(({ id, name }) => ({ id, name }));
    for (const { id, name } of [...this.path].reverse()) children = [{ id, name, children }];
    return children;
  }

  private renderTree() {
    return html`<u-tree selectable trigger="icon" aria-label=${this.t('folderTree')}
      @change=${this.handleTreeChange}>${this.renderNodes(this.tree!, {
        opened: this.opened,
        selected: this.here.id,
        dropId: this.dropId,
      })}</u-tree>`;
  }

  private renderNodes(
    nodes: readonly FileBrowserTreeNode[],
    how: { opened: Set<string>; selected?: string; dropId?: string; closed?: (id: string) => boolean },
    closedAbove = false,
  ): TemplateResult {
    return html`${repeat(nodes, (n) => n.id, (node) => {
      const isHere = node.id === this.here.id;
      const closed = closedAbove || !!how.closed?.(node.id);
      const open = how.opened.has(node.id);
      const children = node.children ?? [];
      return html`<u-tree-item class=${classMap({ 'drop-on': how.dropId === node.id, leaf: !children.length && !node.lazy })} value=${node.id} data-drop=${node.id}
        aria-current=${isHere ? 'true' : nothing} title=${isHere && how.closed ? this.t('here') : node.name}
        aria-disabled=${closed || (isHere && !!how.closed && !this.finding) ? 'true' : nothing}
        .expanded=${live(open)} .selected=${live(node.id === how.selected)}
        @expand=${(e: Event) => this.handleBranch(e, node, how.opened, true)}
        @collapse=${(e: Event) => this.handleBranch(e, node, how.opened, false)}>
        ${glyph('folder', 'prefix')}${node.name}
        ${children.length ? this.renderNodes(children, how, closed)
          : node.lazy ? html`<u-tree-item disabled>${Locale.getValue('loading')}</u-tree-item>` : nothing}
      </u-tree-item>`;
    })}`;
  }

  private renderBody() {
    if (this.error) {
      return this.renderBlank('failed', 'warning', this.finding ? this.error : this.t('errorTitle', { name: this.here.name }), this.finding ? '' : this.error,
        html`<u-button size="sm" appearance="outlined" color="neutral" ${delegate('click', () => this.tell('reload', undefined, false))}>
          ${glyph('reload', 'prefix')}${this.t('reload')}</u-button>`);
    }
    const uploading = this.uploads.length + this.refused.length > 0;
    // 찾는 글이 바뀌었는데 답이 아직 없다 — 앞의 «없음» 을 새 글의 답처럼 두지 않는다.
    const loading = this.loading || (this.seeking && !this.items.length);
    if (!loading && this.finding && !this.items.length && !uploading) {
      return this.renderBlank('', 'search', this.t('foundNone', { query: this.query.trim() }), '', html`
        <u-button size="sm" appearance="outlined" color="neutral" ${delegate('click', this.clearFind)}>${this.t('clearFind')}</u-button>`);
    }
    if (!loading && !this.items.length && !uploading) {
      return this.renderBlank('dashed', 'folder', this.t('emptyTitle', { name: this.here.name }), this.mayHere('upload') ? this.t('emptyHint') : '', html`
        ${this.mayHere('upload') ? html`<u-button size="sm" ${delegate('click', this.chooseFiles)}>${glyph('upload', 'prefix')}${this.t('upload')}</u-button>` : nothing}
        ${this.mayHere('create-folder') ? this.button('', 'folder-plus', 'newFolder', this.createFolder) : nothing}`);
    }
    if (!loading && this.items.length && !this.shown.length && !uploading) {
      return this.renderBlank('', 'search', this.t('noMatchTitle', { query: this.query.trim() }), this.t(this.more ? 'noMatchLoaded' : 'noMatchHint'), html`
        <u-button size="sm" appearance="outlined" color="neutral" ${delegate('click', this.clearFind)}>${this.t('clearFind')}</u-button>
        ${this.more ? html`<u-button size="sm" appearance="outlined" color="neutral" ?loading=${this.asked} ${delegate('click', () => this.loadMore())}>${this.t('loadMore')}</u-button>` : nothing}`);
    }
    const tile = this.view === 'tile';
    const per = this.perLine;
    const lines = Math.ceil(this.shown.length / per);
    return html`
      <div role="grid" aria-label=${this.finding ? `${this.t('findFiles')}: ${this.query.trim()}` : this.t('itemsOf', { name: this.here.name })} aria-multiselectable="true" aria-busy=${loading ? 'true' : nothing}
        aria-rowcount=${this.more ? -1 : lines + (tile ? 0 : 1)} .style=${`--_columns: ${this.gridColumns}; --_tiles: ${per}`}>
        ${tile ? nothing : this.renderHead()}
        ${loading ? this.renderSkeleton() : html`
          ${uploading ? html`<div role="rowgroup">${this.renderUploads()}</div>` : nothing}
          <div class="rows" role="rowgroup">${this.renderLines(lines, per)}</div>`}
      </div>
      ${this.more && this.asked && !loading ? html`<div class="rest"><u-spinner aria-label=${Locale.getValue('loading')}></u-spinner></div>` : nothing}`;
  }

  private renderBlank(cls: string, icon: FileBrowserGlyph, title: string, text: string, acts: TemplateResult) {
    return html`<div class="blank ${cls}" role=${cls === 'failed' ? 'alert' : nothing}><div>
      <span class="big">${glyph(icon)}</span><strong>${title}</strong>${text ? html`<p>${text}</p>` : nothing}<div class="acts">${acts}</div>
    </div></div>`;
  }

  /** 이름 다음 칸들 — 기본 칸과 앱이 더한 칸. */
  private get metaColumns(): FileBrowserColumn[] {
    const own: Record<FileBrowserField, FileBrowserColumn> = {
      modified: { id: 'modified', label: this.t('modified'), width: '10.5em', value: (it) => formatModified(it.modified) },
      size: { id: 'size', label: this.t('size'), width: '8em', align: 'end', value: (it) => this.sizeOf(it) },
      by: { id: 'by', label: this.t('by'), width: '9em', value: (it) => it.by ?? '' },
    };
    return [...this.fields.map((f) => own[f]).filter(Boolean), ...this.columns];
  }

  private get allColumns(): FileBrowserColumn[] {
    return [{ id: 'name', label: this.t('name'), value: (it) => it.name }, ...this.metaColumns];
  }

  private get gridColumns(): string {
    return ['max(2.75em, var(--u-target-size, 0px))', 'minmax(12em, 1fr)', ...this.metaColumns.map((c) => c.width ?? '9em'), 'max(3em, var(--u-target-size, 0px))'].join(' ');
  }

  private sizeOf(item: FileBrowserItem): string {
    if (item.folder) return item.count === undefined ? '' : countItems(item.count);
    return item.size === undefined ? '' : formatFileSize(item.size);
  }

  private renderHead() {
    const all = this.shown.length > 0 && this.selected.length >= this.shown.length;
    return html`<div class="line head" role="row" aria-rowindex="1">
      <div class="cell check" role="columnheader"><input type="checkbox" tabindex="-1" aria-label=${this.t('selectAll')} ?disabled=${!this.shown.length}
        .checked=${live(all)} .indeterminate=${live(!all && this.selected.length > 0)} @change=${this.toggleAll}></div>
      ${this.allColumns.map((c) => {
        const on = this.sort.column === c.id;
        return html`<div class="cell ${c.align ?? ''}" role="columnheader" aria-sort=${on ? this.sort.direction : nothing}>
          <button class="sorter" type="button" tabindex="-1" ${delegate('click', () => this.setSort(c.id))}>${c.label}${on ? glyph('sort') : nothing}</button></div>`;
      })}
      <div class="cell last" role="columnheader"><span class="sr">${this.t('moreActions')}</span></div>
    </div>`;
  }

  private renderSkeleton() {
    if (this.view === 'tile') {
      return html`<div role="rowgroup"><div class="tiles" role="row">${Array.from({ length: this.perLine * 2 }, () => html`
        <div class="tile" role="gridcell"><div class="thumb"><u-skeleton width="100%" height="100%"></u-skeleton></div><u-skeleton width="70%" height="0.9em"></u-skeleton></div>`)}</div></div>`;
    }
    return html`<div role="rowgroup">${Array.from({ length: 9 }, (_, i) => html`<div class="line row" role="row">
      <span role="gridcell"></span>
      <div class="cell name" role="gridcell"><u-skeleton width="2em" height="2em"></u-skeleton><u-skeleton width=${`${40 + ((i * 17) % 40)}%`} height="0.9em"></u-skeleton></div>
      ${this.metaColumns.map(() => html`<div class="cell meta" role="gridcell"><u-skeleton width="70%" height="0.9em"></u-skeleton></div>`)}
    </div>`)}</div>`;
  }

  /** Tab 이 들어오는 줄 — 마지막으로 선 줄, 없으면 첫 줄. */
  private get stopId(): string | undefined {
    return this.activeId && this.shown.some((it) => it.id === this.activeId) ? this.activeId : this.shown[0]?.id;
  }

  private get activeRow(): HTMLElement | null {
    const id = this.stopId;
    return id === undefined ? null : this.renderRoot.querySelector<HTMLElement>(`.item[data-id="${CSS.escape(id)}"]`);
  }

  private renderLines(lines: number, per: number) {
    const drawn = this.linesToDraw(lines);
    const picked = new Set(this.selected);
    const cut = new Set(this.cut?.ids);
    const stopId = this.stopId;
    const columns = this.metaColumns;
    // 그리지 않은 줄은 높이로 — 건너뛴 자리마다 빈 상자 하나.
    const parts: { key: string; gap?: number; line?: number }[] = [];
    let next = 0;
    for (const line of drawn) {
      if (line > next) parts.push({ key: `gap-${next}`, gap: line - next });
      parts.push({ key: `line-${this.shown[line * per].id}`, line });
      next = line + 1;
    }
    if (next < lines) parts.push({ key: `gap-${next}`, gap: lines - next });
    return repeat(parts, (p) => p.key, ({ gap, line }) => {
      if (line === undefined) return html`<div aria-hidden="true" .style=${`height: ${gap! * this.lineHeight}px`}></div>`;
      if (this.view !== 'tile') return this.renderRow(this.shown[line], line + 2, stopId, picked, cut, columns);
      return html`<div class="tiles line-of-items" role="row" aria-rowindex=${line + 1}>
        ${repeat(this.shown.slice(line * per, (line + 1) * per), (it) => it.id, (it) => this.renderTile(it, stopId, picked, cut))}</div>`;
    });
  }

  private itemClasses(item: FileBrowserItem, cut: Set<string>) {
    return {
      item: true, cut: cut.has(item.id), renaming: this.renaming?.id === item.id, 'drop-on': !!item.folder && this.dropId === item.id,
    };
  }

  /** 줄의 이름 — 안의 단추 글자까지 섞지 않고 사람이 견주는 것만. */
  private describe(item: FileBrowserItem): string {
    return [
      item.name, item.location, item.note, ...this.metaColumns.map((c) => c.value(item)),
      item.pinned && this.t('pinned'), this.locked(item) && this.t('readOnly'),
    ].filter(Boolean).join(', ');
  }

  private locked(item: FileBrowserItem): boolean {
    return !this.readonly && !this.may(item, 'rename') && !this.may(item, 'delete');
  }

  private renderRow(item: FileBrowserItem, index: number, stopId: string | undefined, picked: Set<string>, cut: Set<string>, columns: FileBrowserColumn[]) {
    const on = picked.has(item.id);
    const renaming = this.renaming?.id === item.id;
    const brief = [formatModified(item.modified), this.sizeOf(item)].filter(Boolean).join(' · ');
    return html`<div class="line row line-of-items ${classMap(this.itemClasses(item, cut))}" role="row" data-id=${item.id} aria-rowindex=${index}
      aria-selected=${on ? 'true' : 'false'} aria-label=${this.describe(item)} tabindex=${stopId === item.id ? '0' : '-1'}
      data-drop=${item.folder ? item.id : nothing} draggable=${!renaming && this.may(item, 'move') ? 'true' : 'false'}>
      ${this.renderCheck(item, on)}
      ${renaming ? html`<div class="cell name" role="gridcell">${this.renderBadge(item)}${this.renderRename()}</div>` : html`
        <div class="cell name" role="gridcell">${this.renderBadge(item)}
          <div class="text"><div class="title">${this.renderName(item)}${item.note ? html`<span class="remark" title=${item.note}>${item.note}</span>` : nothing}${this.renderMarks(item)}</div>
          ${this.renderLocation(item)}<div class="sub" title=${brief}>${brief}</div></div></div>
        ${columns.map((c) => {
          const text = c.value(item);
          const full = c.id === 'modified' ? fullModified(item.modified) : text;
          return html`<div class="cell meta ${c.align ?? ''}" role="gridcell" title=${full}>${text}</div>`;
        })}
        <div class="cell last" role="gridcell">${this.renderMenuButton(item)}</div>`}
    </div>`;
  }

  private renderTile(item: FileBrowserItem, stopId: string | undefined, picked: Set<string>, cut: Set<string>) {
    const on = picked.has(item.id);
    const renaming = this.renaming?.id === item.id;
    const brief = [this.sizeOf(item), formatModified(item.modified)].filter(Boolean).join(' · ');
    return html`<div class="tile ${classMap(this.itemClasses(item, cut))}" role="gridcell" data-id=${item.id}
      aria-selected=${on ? 'true' : 'false'} aria-label=${this.describe(item)} tabindex=${stopId === item.id ? '0' : '-1'}
      data-drop=${item.folder ? item.id : nothing} draggable=${!renaming && this.may(item, 'move') ? 'true' : 'false'}>
      <div class="thumb">${item.thumbnail
        ? html`<img src=${item.thumbnail} alt="" loading="lazy" draggable="false">`
        : this.renderBadge(item)}</div>
      ${renaming ? this.renderRename() : html`
        <div class="title">${this.renderName(item)}${this.renderMarks(item)}</div>
        ${item.note ? html`<span class="remark" title=${item.note}>${item.note}</span>` : nothing}
        ${this.renderLocation(item)}<div class="sub" title=${brief}>${brief}</div>
        ${this.renderMenuButton(item)}`}
      ${this.renderCheck(item, on, false)}
    </div>`;
  }

  /** 항목이 있는 자리. 하나라도 가졌으면 모든 줄이 그 자리를 둔다 — 창 그리기는 줄의 높이가 같다고 본다. */
  private renderLocation(item: FileBrowserItem) {
    if (!this.located) return nothing;
    return html`<div class="location" title=${ifDefined(item.location)}><bdi>${item.location || '\u00a0'}</bdi></div>`;
  }

  private renderCheck(item: FileBrowserItem, on: boolean, cell = true) {
    return html`<div class="check" role=${cell ? 'gridcell' : nothing}><input type="checkbox" tabindex="-1" .checked=${live(on)}
      aria-label=${this.t('selectItem', { name: item.name })}></div>`;
  }

  private renderMenuButton(item: FileBrowserItem) {
    return html`<button class="menu" type="button" tabindex="-1" aria-haspopup="menu" aria-label=${this.t('actionsOf', { name: item.name })}>${glyph('dots')}</button>`;
  }

  private renderMarks(item: FileBrowserItem) {
    return html`${item.pinned ? html`<span title=${this.t('pinned')}>${glyph('pin')}</span>` : nothing}${
      this.locked(item) ? html`<span title=${this.t('readOnly')}>${glyph('lock')}</span>` : nothing}`;
  }

  private renderBadge(item: FileBrowserItem) {
    if (item.icon) return html`<span class="badge" color="green" aria-hidden="true"><u-icon name=${item.icon} lib=${ifDefined(item.iconLib)}></u-icon></span>`;
    if (item.folder) return html`<span class="badge" color="blue" aria-hidden="true">${glyph('folder')}</span>`;
    const kind = kindOf(item);
    const letters = kind === 'image' ? '' : badgeOf(item);
    return html`<span class="badge" color=${ifDefined(BADGE_COLORS[kind])} aria-hidden="true">${letters ? html`<i>${letters}</i>` : glyph(kind === 'image' ? 'image' : 'file')}</span>`;
  }

  /** 이름 — 주소가 있으면 진짜 링크, 열 수 있으면 단추, 아니면 글자. */
  private renderName(item: FileBrowserItem) {
    const text = html`<bdi>${item.name}</bdi>`;
    if (!this.may(item, 'open')) return html`<span class="open" title=${item.name}>${text}</span>`;
    return item.href
      ? html`<a class="open" href=${item.href} title=${item.name} tabindex="-1" draggable="false">${text}</a>`
      : html`<button class="open" type="button" title=${item.name} tabindex="-1">${text}</button>`;
  }

  private renderRename() {
    const { value, error, busy } = this.renaming!;
    const id = `${this.uid}-rename`;
    return html`<div class="rename">
      <input .value=${live(value)} aria-label=${this.t('newName')} aria-invalid=${error ? 'true' : nothing} aria-describedby=${id} aria-busy=${busy ? 'true' : nothing}
        ?readonly=${!!busy} spellcheck="false" autocomplete="off" @input=${this.handleRenameInput} @keydown=${this.handleRenameKeydown} @blur=${this.handleRenameBlur}>
      <small id=${id} class=${error ? 'problem' : ''} role=${error ? 'alert' : nothing}>${error ? html`${glyph('warning')}<span>${error}</span>` : this.t('renameHint')}</small>
    </div>`;
  }

  private renderUploads() {
    return html`${repeat(this.uploads, (u) => u.id, (u) => this.renderUpload(u.name, u.error
      ? html`<u-progress-bar rounded status="error" .value=${share(u)} aria-label=${u.name}></u-progress-bar><span class="problem">${u.error}</span>`
      : html`<u-progress-bar rounded .value=${share(u)} aria-label=${this.t('uploading', { name: u.name })}></u-progress-bar><span>${this.progressText(u)}</span>`,
      u.error
        ? html`${this.link('retry', u.name, () => this.tell('upload-retry', { id: u.id }))}${this.link('dismiss', u.name, () => this.tell('upload-dismiss', { id: u.id }))}`
        : this.link('cancel', u.name, () => this.tell('upload-cancel', { id: u.id }))))}
    ${repeat(this.refused, (r) => r.key, (r) => this.renderUpload(r.file.name, html`<span class="problem">${this.refusalText(r)}</span>`,
      this.link('dismiss', r.file.name, () => { this.refused = this.refused.filter((x) => x !== r); })))}`;
  }

  private renderUpload(name: string, state: TemplateResult, acts: TemplateResult) {
    return html`<div class="line row upload" role="row">
      <span role="gridcell"></span>
      <div class="cell name" role="gridcell">${this.renderBadge({ id: '', name })}<div class="text"><div class="title"><span class="open" title=${name}><bdi>${name}</bdi></span></div></div></div>
      <div class="cell state meta" role="gridcell">${state}</div>
      <div class="cell last" role="gridcell">${acts}</div>
    </div>`;
  }

  private link(label: 'retry' | 'dismiss' | 'cancel', name: string, run: () => void) {
    const text = label === 'cancel' ? Locale.getValue('cancel') : this.t(label);
    return html`<button class="link" type="button" aria-label=${`${text}, ${name}`} ${delegate('click', run)}>${text}</button>`;
  }

  private progressText(upload: FileBrowserUpload): string {
    const { loaded, total } = upload;
    const parts = [this.t('progress', { loaded: formatFileSize(loaded), total: formatFileSize(total) })];
    const start = this.uploadStarts.get(upload.id);
    const spent = start ? (Date.now() - start.at) / 1000 : 0;
    if (start && spent >= 2 && loaded > start.loaded && loaded < total) {
      const seconds = Math.max(1, Math.round((total - loaded) / ((loaded - start.loaded) / spent)));
      const [value, unit] = seconds < 60 ? [seconds, 'second'] : seconds < 3600 ? [Math.round(seconds / 60), 'minute'] : [Math.round(seconds / 3600), 'hour'];
      parts.push(this.t('left', { time: new Intl.NumberFormat(Locale.get(), { style: 'unit', unit: unit as string, unitDisplay: 'long' }).format(value as number) }));
    }
    return parts.join(' · ');
  }

  private refusalText({ reason }: FileBrowserRefusal): string {
    if (reason === 'size') return this.t('refusedSize', { max: formatFileSize(this.maxSize ?? 0) });
    return this.t(reason === 'folder' ? 'folderRefused' : 'refusedType');
  }

  private renderOverlay() {
    return html`<div class="overlay"><div>${glyph('upload')}<strong>${this.t('dropTitle', { name: this.here.name })}</strong>
      <span>${this.t('dropHint')}${this.maxSize ? ` · ${this.t('dropMax', { max: formatFileSize(this.maxSize) })}` : ''}</span></div></div>`;
  }

  private renderStatus() {
    const folders = this.items.filter((it) => it.folder).length;
    const settled = !this.loading && !this.error;
    const key = (...names: string[]) => names.map((n) => html`<kbd>${n}</kbd>`);
    const command = isApple() ? '⌘' : 'Ctrl';
    return html`<div class="status" part="status">
      ${!settled ? nothing : html`
        ${this.readonly ? html`<span>${glyph('lock')}${this.readonlyReason || this.t('readonlyFolder')}</span>` : nothing}
        <span>${[
          countItems(this.items.length) + (this.more ? '+' : ''),
          folders ? this.t('folders', { count: folders.toLocaleString(Locale.get()) }) : '',
          this.selected.length ? this.t('selected', { count: this.selected.length.toLocaleString(Locale.get()) }) : '',
        ].filter(Boolean).join(' · ')}</span>
        ${this.cut ? html`<span>${this.t('cutReady', { count: this.cut.ids.length })}</span>` : html`<span class="keys" aria-hidden="true">
          ${key('↑', '↓')} ${this.t('hintGo')} · ${key(KEYS.enter)} ${this.t('open')} · ${key(KEYS.space)} ${this.t('hintSelect')}${this.readonly ? nothing : html` ·
          ${key('F2')} ${this.t('rename')} · ${key(command, 'X', 'V')} ${this.t('hintMove')} · ${key(KEYS.delete)} ${this.t('delete')}`}</span>`}`}
    </div>`;
  }

  private renderMenu() {
    const [item, ...others] = this.picked;
    if (!item) return nothing;
    const entry = (value: string, icon: FileBrowserGlyph, label: FileBrowserText, key = '', cls = '') => html`<u-menu-item class=${cls} value=${value}>
      ${glyph(icon, 'prefix')}${this.t(label)}${key ? html`<kbd slot="suffix" aria-hidden="true">${key}</kbd>` : nothing}</u-menu-item>`;
    return html`
      ${!others.length && this.may(item, 'open') ? entry('open', item.folder ? 'folder' : 'file', 'open', KEYS.enter) : nothing}
      ${this.mayAll('download') ? entry('download', 'download', 'download') : nothing}
      ${!others.length && this.may(item, 'rename') ? entry('rename', 'pencil', 'rename', 'F2') : nothing}
      ${this.mayAll('move') ? entry('move', 'folder-move', 'move') : nothing}
      ${this.sharedActions.map((a) => html`<u-menu-item value=${`action:${a.id}`}>${a.icon
        ? html`<u-icon slot="prefix" name=${a.icon} lib=${ifDefined(a.iconLib)}></u-icon>` : nothing}${a.label}</u-menu-item>`)}
      ${this.mayAll('delete') ? html`<u-divider></u-divider>${entry('delete', 'trash', 'delete', KEYS.delete, 'danger')}` : nothing}`;
  }

  private renderQuestion() {
    const q = this.question;
    return html`<u-dialog class="dialog" .open=${live(this.asking)} @hide=${this.handleQuestionHide}>
      ${q ? html`
        <div slot="header">${q.kind === 'move' ? this.t('moveTitle', { count: q.ids.length })
          : q.ids.length === 1 ? this.t('deleteOne', { name: this.byId.get(q.ids[0])?.name ?? '' })
          : this.t('deleteMany', { count: q.ids.length })}</div>
        <div class="content">
          ${q.kind === 'move' ? this.renderPicker(q) : this.renderDoomed(q)}
          ${q.error ? html`<div class="notice" role="alert">${glyph('warning')}<span>${q.error}</span></div>` : nothing}
        </div>
        <div slot="footer" class="acts"><u-button appearance="outlined" color="neutral" ${delegate('click', () => { this.asking = false; })}>${Locale.getValue('cancel')}</u-button>
        ${q.kind === 'move'
          ? html`<u-button ?disabled=${!q.to} ?loading=${!!q.busy} ${delegate('click', this.confirmMove)}>${q.to ? this.t('moveAction', { name: q.to.name }) : this.t('move')}</u-button>`
          : html`<u-button color="danger" autofocus ?loading=${!!q.busy} ${delegate('click', this.confirmDelete)}>${this.t('deleteAction')}</u-button>`}</div>` : nothing}
    </u-dialog>`;
  }

  private renderDoomed(q: Question) {
    const items = q.ids.map((id) => this.byId.get(id)).filter((it) => it !== undefined);
    return html`<ul>
        ${items.slice(0, 5).map((it) => html`<li>${it.name}${it.folder && it.count ? html` — ${this.t('inside', { items: countItems(it.count) })}` : nothing}</li>`)}
        ${items.length > 5 ? html`<li>${this.t('others', { count: items.length - 5 })}</li>` : nothing}
      </ul>
      ${this.deleteNote ? html`<p>${this.deleteNote}</p>` : nothing}`;
  }

  private renderPicker(q: Question) {
    return html`<div class="picker"><u-tree selectable trigger="icon" aria-label=${this.t('moveTitle', { count: q.ids.length })} @change=${this.handlePickerChange}>
      ${this.renderNodes(this.knownTree, { opened: this.openedInDialog, selected: q.to?.id, closed: (id) => q.ids.includes(id) })}</u-tree></div>`;
  }

  /* ── 고르기 ───────────────────────────────────────────────────────────────── */

  private setSelected(ids: string[]): void {
    if (ids.length === this.selected.length && ids.every((id, i) => id === this.selected[i])) return;
    this.selected = ids;
    this.tell('selection-change', { ids: [...ids] }, false);
  }

  private pick(id: string, { range = false, toggle = false } = {}): void {
    const list = this.shown.map((it) => it.id);
    const from = this.anchorId === undefined ? -1 : list.indexOf(this.anchorId);
    if (range && from >= 0) {
      const to = list.indexOf(id);
      const stretch = list.slice(Math.min(from, to), Math.max(from, to) + 1);
      this.setSelected(toggle ? [...new Set([...this.selected, ...stretch])] : stretch);
    } else {
      this.anchorId = id;
      this.setSelected(!toggle ? [id] : this.selected.includes(id) ? this.selected.filter((x) => x !== id) : [...this.selected, id]);
    }
    this.stand(id);
  }

  /** 그 줄에 선다 — 탭 정지를 옮기고 초점을 주고 보이게 한다. */
  private stand(id: string): void {
    this.activeId = id;
    void this.updateComplete.then(() => {
      const row = this.activeRow;
      row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  }

  private clearSelection = () => {
    this.setSelected([]);
    if (this.stopId) this.stand(this.stopId);
  };

  private toggleAll = (e: Event) => {
    e.stopPropagation();
    this.setSelected((e.target as HTMLInputElement).checked ? this.shown.map((it) => it.id) : []);
  };

  /* ── 청하는 일 ─────────────────────────────────────────────────────────────── */

  private go(id: string): void {
    this.tell('navigate', { id });
  }

  private openItem(id: string): void {
    const item = this.byId.get(id);
    if (!item || !this.may(item, 'open')) return;
    if (!item.href) {
      this.sayOpen(item);
      return;
    }
    // 그려진 링크를 눌러 브라우저의 길을 그대로 탄다 — 취소하지 않으면 그 주소로 간다.
    this.renderRoot.querySelector<HTMLElement>(`.item[data-id="${CSS.escape(id)}"] a.open`)?.click();
  }

  private sayOpen(item: FileBrowserItem): boolean {
    return this.tell(item.folder ? 'navigate' : 'open', { id: item.id });
  }

  private download = () => { this.tell('download', { ids: [...this.selected] }); };
  private createFolder = () => { this.tell('folder-create', { to: this.here.id }); };
  private act(id: string) { this.tell('action', { id, ids: [...this.selected] }); }

  private askMove = () => {
    this.openedInDialog.clear();
    for (const { id } of this.path) this.openedInDialog.add(id);
    this.question = { kind: 'move', ids: [...this.selected] };
    this.asking = true;
  };

  private askDelete = () => {
    this.question = { kind: 'delete', ids: [...this.selected] };
    this.asking = true;
  };

  private confirmMove = () => {
    const q = this.question;
    if (!q?.to || q.busy) return;
    this.question = { ...q, error: undefined, busy: true };
    if (!this.tell('move', { ids: q.ids, to: q.to.id }) && this.question.busy) this.question = { ...this.question, busy: false };
  };

  private confirmDelete = () => {
    const q = this.question;
    if (!q || q.busy) return;
    const counts: Record<string, number> = {};
    for (const id of q.ids) {
      const item = this.byId.get(id);
      if (item?.folder && item.count !== undefined) counts[id] = item.count;
    }
    this.question = { ...q, error: undefined, busy: true };
    if (!this.tell('delete', { ids: q.ids, counts }) && this.question.busy) this.question = { ...this.question, busy: false };
  };

  private handleQuestionHide = () => { this.asking = false; };

  private setView(view: FileBrowserView): void {
    if (view === this.view || !this.tell('view-change', { view })) return;
    this.view = view;
  }

  private setSort(column: string): void {
    const direction = this.sort.column === column && this.sort.direction === 'ascending' ? 'descending' : 'ascending';
    if (this.tell('sort-change', { column, direction })) this.sort = { column, direction };
  }

  private paste(): void {
    const { cut } = this;
    if (!cut || cut.from === this.here.id || this.readonly || cut.ids.some((id) => this.path.some((f) => f.id === id))) return;
    this.cut = undefined;
    this.tell('move', { ids: cut.ids, to: this.here.id });
  }

  /* ── 누르기 · 키 ───────────────────────────────────────────────────────────── */

  private handleClick = (e: MouseEvent) => {
    const target = e.composedPath()[0] as Element;
    const row = target.closest<HTMLElement>('.item');
    const item = row && this.byId.get(row.dataset.id!);
    if (!item || target.closest('.rename')) return;
    if (target.closest('.menu')) {
      if (!this.selected.includes(item.id)) this.pick(item.id);
      const button = target.closest('.menu')!;
      // 열려 있던 메뉴가 이 누름으로 닫힌 뒤에 연다.
      setTimeout(() => void this.menuEl?.show(button));
      return;
    }
    if (target.closest('.check')) {
      // 칸 전체가 고르기다 — 상자의 상태는 그리기가 정한다.
      this.pick(item.id, { toggle: true, range: e.shiftKey });
      return;
    }
    if (target.closest('a.open, button.open')) {
      const isLink = !!item.href;
      // 수식 키와 함께 누른 링크는 브라우저의 것이다(새 탭 · 새 창 · 내려받기).
      if (isLink && (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) return;
      if (isLink || !(e.ctrlKey || e.metaKey || e.shiftKey)) {
        this.activeId = item.id;
        if (!this.sayOpen(item)) e.preventDefault();
        return;
      }
    }
    const touch = 'pointerType' in e && e.pointerType === 'touch';
    this.pick(item.id, { range: e.shiftKey, toggle: e.ctrlKey || e.metaKey || (touch && this.selected.length > 0) });
  };

  private handleDoubleClick = (e: MouseEvent) => {
    const target = e.composedPath()[0] as Element;
    const row = target.closest<HTMLElement>('.item');
    if (!row || target.closest('.rename, .menu, .check, a.open, button.open')) return;
    this.openItem(row.dataset.id!);
  };

  private handleContextMenu = (e: MouseEvent) => {
    const target = e.composedPath()[0] as Element;
    const row = target.closest<HTMLElement>('.item');
    // 빈 자리와 이름 입력에서는 브라우저의 메뉴가 뜬다.
    if (!row || target.closest('.rename')) {
      e.stopPropagation();
      return;
    }
    if (!this.selected.includes(row.dataset.id!)) this.pick(row.dataset.id!);
  };

  private handleKeydown = (e: KeyboardEvent) => {
    const target = e.composedPath()[0] as HTMLElement;
    if (target.closest('.rename')) return;
    if (target.closest('.head')) {
      this.handleHeadKeydown(e, target);
      return;
    }
    if (target.closest('.upload, .blank')) return;
    const command = (e.ctrlKey || e.metaKey) && !e.altKey;
    const onControl = target.matches('a, button, input');
    const list = this.shown;
    const at = list.findIndex((it) => it.id === this.stopId);
    const item: FileBrowserItem | undefined = list[at];
    const step = this.stepOf(e.key);

    if (e.key === 'Backspace' && !command) {
      const up = this.path[this.path.length - 2];
      if (up) { e.preventDefault(); this.go(up.id); }
      return;
    }
    if (command && e.key.toLowerCase() === 'v' && this.cut) { e.preventDefault(); this.paste(); return; }
    if (e.key === 'Escape') {
      if (this.cut) this.cut = undefined;
      else if (this.selected.length) this.setSelected([]);
      else return;
      e.stopPropagation();
      return;
    }
    if (!item) return;
    if (step !== undefined || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      if (step !== undefined && step < 0 && at + step < 0) {
        if (e.key === 'ArrowUp' && !e.shiftKey) this.renderRoot.querySelector<HTMLElement>('[aria-sort] .sorter, .sorter')?.focus();
        return;
      }
      const to = e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : Math.min(list.length - 1, at + step!);
      const { id } = list[to];
      if (e.shiftKey) {
        this.anchorId ??= item.id;
        this.pick(id, { range: true });
      } else if (command) this.stand(id);
      else this.pick(id);
    } else if (e.key === ' ' && !onControl) {
      e.preventDefault();
      this.pick(item.id, { toggle: true, range: e.shiftKey });
    } else if (e.key === 'Enter' && !onControl) {
      e.preventDefault();
      this.openItem(item.id);
    } else if (e.key === 'F2' && this.may(item, 'rename')) {
      e.preventDefault();
      this.startRename(item.id);
    } else if (e.key === 'Delete') {
      if (!this.selected.length) this.pick(item.id);
      if (this.mayAll('delete')) this.askDelete();
    } else if (command && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      this.setSelected(list.map((it) => it.id));
    } else if (command && e.key.toLowerCase() === 'x') {
      if (!this.mayAll('move')) return;
      e.preventDefault();
      this.cut = { ids: [...this.selected], from: this.finding ? '' : this.here.id };
      this.spoken = this.t('cutReady', { count: this.cut.ids.length });
    }
  };

  /** 화살표가 옮기는 칸 수 — 바둑판에서는 좌우가 한 칸, 위아래가 한 줄이다. */
  private stepOf(key: string): number | undefined {
    if (key === 'ArrowDown') return this.perLine;
    if (key === 'ArrowUp') return -this.perLine;
    if (this.view !== 'tile') return undefined;
    if (key === 'ArrowRight') return this.isRtl ? -1 : 1;
    if (key === 'ArrowLeft') return this.isRtl ? 1 : -1;
    return undefined;
  }

  /** 머리는 첫 줄에서 ↑ 로 닿는다 — Tab 정지는 격자에 하나다. */
  private handleHeadKeydown(e: KeyboardEvent, target: HTMLElement): void {
    const controls = [...this.renderRoot.querySelectorAll<HTMLElement>('.head input:not(:disabled), .head button')];
    const at = controls.indexOf(target);
    const forward = this.isRtl ? 'ArrowLeft' : 'ArrowRight';
    const back = this.isRtl ? 'ArrowRight' : 'ArrowLeft';
    const to = e.key === forward ? at + 1 : e.key === back ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? controls.length - 1 : undefined;
    if (e.key === 'ArrowDown' && this.stopId) {
      e.preventDefault();
      this.stand(this.stopId);
    } else if (to !== undefined) {
      e.preventDefault();
      controls[to]?.focus();
    }
  }

  /* ── 찾기 ─────────────────────────────────────────────────────────────────── */

  private handleFind = (e: Event) => {
    e.stopPropagation();
    this.query = (e.currentTarget as HTMLElement & { value?: string }).value ?? '';
    this.composing = e.type === 'input' && !!(e as InputEvent).isComposing;
    this.typed = true;
    this.toTop = true;
    if (!this.composing) this.tellQuery();
  };

  private tellQuery(): void {
    const query = this.query.trim();
    if (query === this.toldQuery) return;
    this.toldQuery = query;
    this.spoken = '';
    this.seeking = this.hostFound;
    this.tell('query-change', { query }, false);
  }

  private handleFindKeydown = (e: KeyboardEvent) => {
    if (isImeComposing(e)) return;
    if (e.key === 'ArrowDown' && this.shown[0]) {
      e.preventDefault();
      this.stand(this.stopId!);
    } else if (e.key === 'Escape' && this.query) {
      e.stopPropagation();
      this.clearFind();
    }
  };

  private clearFind = () => {
    this.query = '';
    this.typed = true;
    this.tellQuery();
    this.renderRoot.querySelector<HTMLElement>('.find')?.focus();
  };

  /* ── 제자리 이름 바꾸기 ─────────────────────────────────────────────────────── */

  private handleRenameInput = (e: Event) => {
    e.stopPropagation();
    this.renaming = { ...this.renaming!, value: (e.target as HTMLInputElement).value, error: undefined };
  };

  private handleRenameKeydown = (e: KeyboardEvent) => {
    if (isImeComposing(e)) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.endRename();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      this.submitRename();
    }
  };

  /** 다른 곳을 눌렀다 — 고친 것이 없으면 닫고, 있으면 적던 글을 두고 기다린다. */
  private handleRenameBlur = () => {
    const r = this.renaming;
    if (r && !r.busy && !r.error && r.value.trim() === r.from) this.renaming = undefined;
  };

  private submitRename(): void {
    const r = this.renaming;
    const name = r?.value.trim();
    if (!r || r.busy || !name) return;
    if (name === r.from) {
      this.endRename();
      return;
    }
    this.renaming = { ...r, value: name, error: undefined, busy: true };
    if (!this.tell('rename', { id: r.id, name }) && this.renaming?.busy) this.renaming = { ...this.renaming, busy: false };
  }

  private endRename(): void {
    const { id } = this.renaming!;
    this.renaming = undefined;
    this.stand(id);
  }

  /* ── 메뉴 · 나무 ───────────────────────────────────────────────────────────── */

  private handleMenuPick = (e: CustomEvent<{ value: string }>) => {
    e.stopPropagation();
    const { value } = e.detail;
    void this.menuEl?.hide();
    this.activeRow?.focus({ preventScroll: true });
    if (value.startsWith('action:')) this.act(value.slice(7));
    else if (value === 'open') this.openItem(this.selected[0]);
    else if (value === 'download') this.download();
    else if (value === 'rename') this.startRename(this.selected[0]);
    else if (value === 'move') this.askMove();
    else if (value === 'delete') this.askDelete();
  };

  private handleMenuHide = () => {
    const active = this.shadowRoot?.activeElement;
    if (active && this.menuEl?.contains(active)) this.activeRow?.focus({ preventScroll: true });
  };

  private handleOverflowPick = (e: CustomEvent<{ value: string }>) => {
    e.stopPropagation();
    const [kind, value] = e.detail.value.split(/:(.*)/s);
    if (kind === 'find') {
      this.findShown = true;
      void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>('.find')?.focus());
    } else if (kind === 'folder') this.createFolder();
    else if (kind === 'view') this.setView(value as FileBrowserView);
    else if (kind === 'sort') this.setSort(value);
  };

  private handleTreeChange = (e: Event) => {
    e.stopPropagation();
    const id = pickedNode(e);
    // 나무가 스스로 옮긴 강조를 되돌린다 — 지금 폴더는 호스트가 `path` 로 말한다.
    this.requestUpdate();
    if (id && id !== this.here.id) this.go(id);
  };

  private handlePickerChange = (e: Event) => {
    e.stopPropagation();
    const item = (e.currentTarget as HTMLElement & { selectedItems: (HTMLElement & { value: string })[] }).selectedItems[0];
    const to = item && item.ariaDisabled !== 'true' ? findNode(this.knownTree, item.value) : undefined;
    if (to) this.question = { ...this.question!, to: { id: to.id, name: to.name }, error: undefined };
    else this.requestUpdate();
  };

  private handleBranch(e: Event, node: FileBrowserTreeNode, opened: Set<string>, open: boolean): void {
    if (e.target !== e.currentTarget) return;
    if (open) opened.add(node.id);
    else opened.delete(node.id);
    if (open && node.lazy && !node.children?.length) this.tell('folder-expand', { id: node.id }, false);
  }

  /* ── 올리기 ───────────────────────────────────────────────────────────────── */

  private chooseFiles = () => { this.fileEl?.click(); };

  private handleFiles = (e: Event) => {
    e.stopPropagation();
    const input = e.target as HTMLInputElement;
    this.takeFiles([...(input.files ?? [])], new Set());
    input.value = '';
  };

  private takeFiles(files: File[], folders: Set<string>): void {
    const refused: FileBrowserRefusal[] = [];
    const taken = files.filter((file) => {
      const reason = folders.has(file.name) ? 'folder' : !matchesAccept(file, this.accept) ? 'type'
        : this.maxSize !== undefined && file.size > this.maxSize ? 'size' : undefined;
      if (reason) refused.push({ file, reason });
      return !reason;
    });
    if (refused.length) {
      this.refused = [...this.refused, ...refused.map((r) => ({ ...r, key: `refused-${++nextId}` }))];
      this.tell('upload-refuse', { files: refused }, false);
    }
    if (taken.length) this.tell('upload', { files: taken, to: this.here.id });
  }

  /* ── 끌어 놓기 ─────────────────────────────────────────────────────────────── */

  private handleDragStart = (e: DragEvent) => {
    const row = (e.composedPath()[0] as Element).closest?.<HTMLElement>('.item');
    const id = row?.dataset.id;
    if (!id || !e.dataTransfer) return;
    if (!this.selected.includes(id)) {
      this.anchorId = this.activeId = id;
      this.setSelected([id]);
    }
    if (!this.mayAll('move')) {
      e.preventDefault();
      return;
    }
    this.dragged = [...this.selected];
    e.dataTransfer.effectAllowed = 'move';
    // 파이어폭스는 실린 것이 없으면 끌기를 시작하지 않는다.
    e.dataTransfer.setData('text/plain', this.picked.map((it) => it.name).join('\n'));
    if (this.ghostEl) {
      this.ghostEl.textContent = this.dragged.length === 1 ? this.picked[0].name : countItems(this.dragged.length);
      e.dataTransfer.setDragImage(this.ghostEl, 12, 12);
    }
  };

  private handleDragEnd = () => {
    this.dragged = [];
    this.dropId = undefined;
    if (this.ghostEl) this.ghostEl.textContent = '';
  };

  private mayDropOn(id: string | undefined): id is string {
    if (id === undefined || (id === this.here.id && !this.finding) || this.dragged.includes(id)) return false;
    // 옮기는 폴더의 안으로는 옮길 수 없다.
    return !this.dragged.some((d) => { const node = findNode(this.tree ?? [], d); return !!node && !!findNode(node.children ?? [], id); });
  }

  private dropTarget(e: DragEvent): string | undefined {
    const el = e.composedPath().find((n): n is HTMLElement => n instanceof HTMLElement && n.dataset.drop !== undefined);
    return el?.dataset.drop;
  }

  private handleDragOver = (e: DragEvent) => {
    if (!e.dataTransfer) return;
    if (this.dragged.length) {
      const id = this.dropTarget(e);
      this.dropId = this.mayDropOn(id) ? id : undefined;
      if (this.dropId === undefined) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    } else if (e.dataTransfer.types.includes('Files')) {
      // 받지 않는 폴더도 기본 동작은 막는다 — 막지 않으면 브라우저가 놓은 파일을 열어 화면을 떠난다.
      e.preventDefault();
      this.filesOver = this.mayHere('upload');
      e.dataTransfer.dropEffect = this.filesOver ? 'copy' : 'none';
    }
  };

  private handleDragLeave = (e: DragEvent) => {
    // 안쪽 줄로 옮겨 갈 때도 `dragleave` 가 난다.
    if (e.relatedTarget instanceof Node && (e.currentTarget as Node).contains(e.relatedTarget)) return;
    this.filesOver = false;
    this.dropId = undefined;
  };

  private handleDrop = (e: DragEvent) => {
    if (!e.dataTransfer) return;
    const { dragged } = this;
    if (dragged.length) {
      const id = this.dropTarget(e);
      if (this.mayDropOn(id)) {
        e.preventDefault();
        this.tell('move', { ids: dragged, to: id });
      }
      this.handleDragEnd();
      return;
    }
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    this.filesOver = false;
    if (!this.mayHere('upload')) return;
    const folders = new Set([...e.dataTransfer.items].map((it) => it.webkitGetAsEntry?.()).filter((en) => en?.isDirectory).map((en) => en!.name));
    this.takeFiles([...e.dataTransfer.files], folders);
  };
}

const stop = (e: Event) => e.stopPropagation();

/** 올린 비율(0–100). */
const share = ({ loaded, total }: FileBrowserUpload) => (total > 0 ? (loaded / total) * 100 : 0);

const isApple = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** `u-tree` 의 `change` 가 고른 마디. */
function pickedNode(e: Event): string | undefined {
  return (e.currentTarget as HTMLElement & { selectedItems: { value: string }[] }).selectedItems[0]?.value;
}

/** Typed listeners for {@link UFileBrowserEventMap} — element-scoped, the DOM's own pattern (`HTMLMediaElementEventMap`). */
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging -- typed event listeners (the DOM's own `HTMLMediaElementEventMap` pattern): the merged addEventListener/removeEventListener overloads are implemented by EventTarget
export interface UFileBrowser {
  addEventListener<K extends keyof UFileBrowserEventMap>(type: K, listener: (this: UFileBrowser, ev: UFileBrowserEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void;
  addEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: UFileBrowser, ev: HTMLElementEventMap[K]) => unknown, options?: boolean | AddEventListenerOptions): void;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void;
  removeEventListener<K extends keyof UFileBrowserEventMap>(type: K, listener: (this: UFileBrowser, ev: UFileBrowserEventMap[K]) => unknown, options?: boolean | EventListenerOptions): void;
  removeEventListener<K extends keyof HTMLElementEventMap>(type: K, listener: (this: UFileBrowser, ev: HTMLElementEventMap[K]) => unknown, options?: boolean | EventListenerOptions): void;
  removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void;
}

declare global {
  interface HTMLElementTagNameMap {
    'u-file-browser': UFileBrowser;
  }
}
