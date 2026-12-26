/**
 * @iyulab/components 의 경량 로케일 유틸리티.
 *
 * 범위: 라이브러리가 스스로 생성하는 chrome 문자열(검증 메시지 등)만 대상.
 * 일반 i18n 프레임워크가 아니다. 앱 콘텐츠 번역은 consumer 의 i18n 계층이 담당한다.
 *
 * `SupportedLocale` 의 14개 언어가 빌드 시점에 내장된다 (src/assets/locales/*.json).
 * 그 외 언어는 register()로 테이블 단위 등록/오버라이드한다.
 */

import { defaultSearchMatch, defaultSearchRanges, type SearchMatchOptions, type SearchRange } from './search.js';

/** 라이브러리가 기본 제공하는 로케일. */
export type SupportedLocale =
  | 'en' | 'ko' | 'ja' | 'zh-CN' | 'zh-TW' | 'es' | 'fr' | 'de' | 'pt-BR' | 'vi' | 'th' | 'id' | 'ru' | 'ar';

/** 내장 로케일은 자동완성되지만, 임의의 BCP47 태그도 그대로 받는다. */
export type LocaleTag = SupportedLocale | (string & {});

/** 라이브러리가 제공하는 chrome 문자열 키. 지금은 검증 메시지뿐이지만 이후 다른 UI 문구도 추가될 수 있다. */
export type LocaleMessageKey =
  | 'valueMissing'
  | 'badInput'
  | 'typeMismatch'
  | 'patternMismatch'
  | 'rangeUnderflow'
  | 'rangeOverflow'
  | 'stepMismatch'
  | 'tooShort'
  | 'tooLong'
  | 'increment'
  | 'decrement'
  | 'clear'
  | 'today'
  | 'time'
  | 'showPassword'
  | 'hidePassword'
  | 'previousSlide'
  | 'nextSlide'
  | 'goToSlide'
  // u-carousel 의 보조기기 어휘(APG Carousel) — 역할 설명(aria-roledescription)과 슬라이드 위치 이름.
  | 'carousel'
  | 'slide'
  | 'slideOf'
  // 자동 넘김 캐러셀의 회전 제어 버튼 — 움직이는 콘텐츠에는 멈출 수단이 있어야 한다(WCAG 2.2.2).
  | 'stopSlideRotation'
  | 'startSlideRotation'
  // 벽 화면의 이름 칸 줄 끝 — 다음 장까지 남은 초 · 멈춰 있음.
  | 'nextSlideIn'
  | 'slideRotationStopped'
  // u-freshness 의 띠 — 마지막 값의 시각 뒤로 새 값이 오지 않았다.
  | 'noNewValues'
  | 'chooseDate'
  | 'chooseDateRange'
  // 기간 피커의 빠른 선택(프리셋) 문구 — «오늘» 은 위의 `today` 를 함께 쓴다.
  | 'yesterday'
  | 'last7Days'
  | 'last30Days'
  | 'last3Months'
  | 'last6Months'
  | 'thisWeek'
  | 'lastWeek'
  | 'thisMonth'
  | 'lastMonth'
  | 'thisYear'
  | 'quickRanges'
  // 범위 달력에서 첫 날(앵커)을 고른 순간의 상태 공지 — 화면에는 띠가 보이지만 스크린리더는 «선택됨» 하나만 듣는다.
  | 'rangeStartChosen'
  // 한쪽이 열린 기간 — 고른 날을 처음이나 끝으로 삼고 다른 쪽은 비운다.
  | 'fromThisDay'
  | 'untilThisDay'
  | 'previousMonth'
  | 'nextMonth'
  | 'previousYear'
  | 'nextYear'
  | 'chooseMonth'
  | 'close'
  | 'copy'
  | 'copied'
  | 'copyFailed'
  | 'chooseFile'
  | 'noFileChosen'
  | 'filesSelected'
  // 폴더 모드(`u-file-input[directory]`)의 트리거 글자와 상태 — 고른 것이 파일이 아니라 폴더라 «파일 선택» 은 거짓말이 된다.
  | 'chooseFolder'
  | 'folderSelected'
  // `u-file-input dropzone` 의 안내와, 받지 않은 파일의 사유.
  | 'dropFile'
  | 'dropFiles'
  | 'fileRejectedType'
  | 'fileRejectedSize'
  | 'fileRejectedCount'
  | 'fileRejectedImage'
  | 'preparingImages'
  | 'resizePanels'
  // 이름 없는 `u-spinner` 의 접근성 이름 — 진행 표시는 글자가 없으면 보조기기에 «무엇이 진행 중인지» 가 없다.
  | 'loading'
  | 'breadcrumb'
  | 'search'
  | 'noMatches'
  // 명령 팔레트의 출처 하나가 실패했을 때 — 그 묶음 자리에 쓴다(다른 출처의 결과는 그대로 보인다).
  | 'searchFailed'
  // 알림 제목 기본값 — `title` 을 주지 않은 `u-alert` 가 쓰는 상태 이름.
  // 종전에는 `status` 를 대문자로 올려 썼는데(`ERROR`), 그것은 어느 로케일의 낱말도 아니다.
  | 'alertError'
  | 'alertWarning'
  | 'alertSuccess'
  | 'alertInfo'
  | 'alertNotice'
  | 'alertMessage'
  // 접근성 이름 — 아이콘만 있는 컨트롤이라 화면에 글자가 없다. 로케일을 타지 않으면
  // 스크린리더 사용자만 영어를 듣는다(눈으로 보는 검수에서 드러나지 않는다).
  | 'remove'
  | 'closeTab'
  // `Dialog.confirm`/`prompt` 의 기본 버튼 문구. 종전에는 영어 리터럴이라 로케일을 바꾼 앱의
  // 한국어 본문 아래에 `Cancel`/`Confirm` 이 섰다.
  | 'confirm'
  | 'cancel'
  // 알림을 닫는 버튼(`Dialog.alert`) — «확인하고 진행» 의 `confirm` 과 다른 낱말인 언어가 많다(en OK · de OK · es Aceptar).
  | 'ok'
  // `u-steps` 의 단계 상태 — 화면은 표식 모양·색으로 말하므로 보조기기에는 글자로 붙인다
  // (현재 단계는 `aria-current="step"` 이 말한다).
  | 'stepComplete'
  | 'stepOnHold'
  | 'stepSkipped'
  // 계획한 끝을 넘긴 단계 · 지금 단계의 진행 비율(`{percent}` 는 로케일로 쓴 백분율).
  | 'stepOverdue'
  | 'stepProgress'
  // 날짜 피커의 `confirm` 모드 — 달력에서 고른 것을 값으로 확정하는 버튼(취소는 `cancel`).
  | 'apply'
  // 날짜 피커의 `isDateDisabled` 가 막은 날이 값이 됐을 때(타이핑·코드) — `stepMismatch` 의 문구.
  | 'dateUnavailable'
  // 기간 피커 `mode="datetime"` 의 시간 칸 둘의 이름.
  | 'startTime'
  | 'endTime'
  // 12시간제 시각을 읽을 때 받는 오전·오후 낱말(`parseDateTime`) — 화면 문구가 아니라 읽기 어휘다.
  // `Intl` 의 dayPeriod 는 엔진마다 다르다(Node 22 ICU 는 `ko` 에 `PM`, Chromium 은 `오후`).
  | 'timeAm'
  | 'timePm'
  // `u-pagination` — 내비게이션 이름 · 이전/다음 · 쪽 번호 이름 · 페이지 크기 선택 이름 · 범위 글자.
  | 'pagination'
  | 'previousPage'
  | 'nextPage'
  | 'pageN'
  | 'rowsPerPage'
  | 'rangeOfTotal'
  // `u-tour` — 카드의 기본 이름 · 단계 알림 · 이동/종료 단추.
  | 'tour'
  | 'tourStepOf'
  | 'tourPrevious'
  | 'tourNext'
  | 'tourFinish'
  | 'tourEnd'
  | 'tourActClick'
  | 'tourActHere'
  // `u-scan-field` — 칸 이름 · 받을 수 있는지의 표시.
  | 'scanFieldLabel'
  | 'scanFieldReady'
  | 'scanFieldPaused'
  | 'scanFieldOffline'
  // 결과를 소리 · 진동으로 알리는 신호의 설명(`Cues`)
  | 'cueHighOnce'
  | 'cueLowTwice'
  | 'cueLowLong'
  | 'cueShortTwice'
  | 'cueShortOnce'
  | 'buzzOnce'
  | 'buzzTwice'
  | 'buzzLong'
  | 'buzzLightTwice'
  | 'buzzLightOnce';

type LocaleTable = Record<LocaleMessageKey, string>;

const builtins = new Map<string, LocaleTable>(
  Object.entries(
    import.meta.glob('../assets/locales/*.json', { eager: true, import: 'default' }),
  ).map(([path, mod]) => {
    const name = path.split('/').pop()?.replace('.json', '') || '';
    return [name.toLowerCase(), mod as LocaleTable] as [string, LocaleTable];
  }),
);

const overrides = new Map<string, LocaleTable>();

/**
 * 초기 로케일을 `document.documentElement.lang` → `navigator.language` → `'en'` 순으로 추측한다.
 *
 * ⚠**순서가 계약이다.** `<html lang>` 은 HTML 명세상 **문서 언어에 대한 저자의 선언**이고,
 * 보조기술은 그것으로 발음 규칙을 고른다(WCAG 3.1.1 Language of Page / 3.1.2 Language of
 * Parts). `navigator.language` 는 그 선언이 **없을 때**의 사용자 선호 폴백이지 저자 선언을
 * 덮어쓸 근거가 아니다 — 덮어쓰면 `lang="en"` 문서가 다른 언어의 접근성 이름을 내보내고,
 * 스크린리더는 그것을 영어 발음 규칙으로 읽으려 한다.
 *
 * 자동 감지가 맞지 않는 앱은 `Locale.set()` 으로 언제든 덮어쓸 수 있다.
 */
function detectLocale(): LocaleTag {
  if (typeof document !== 'undefined' && document.documentElement?.lang) {
    return document.documentElement.lang;
  }
  // `typeof window !== 'undefined'`로 실제 브라우저인지 먼저 가른다 — Node 21+는
  // 전역 `navigator`를 자체 제공하는데(`.language`가 OS/ICU 로케일을 반영, 브라우저의
  // "사용자 언어 설정"과 무관), 이 가드가 없으면 SSR/CLI/테스트처럼 Node에서 이 모듈을
  // import하는 것만으로 서버 머신의 로케일이 기본 활성 로케일로 새어 들어온다.
  if (typeof window !== 'undefined' && typeof navigator !== 'undefined' && navigator.language) {
    return navigator.language;
  }
  return 'en';
}

let active: LocaleTag = detectLocale();

/**
 * 로케일이 바뀌었음을 들을 곳 — 활성 로케일 전환(`set`)과 표 등록(`register`, 네임스페이스 포함).
 * 이것이 없으면 이미 그려진 문장은 다음 재렌더까지 옛 언어로 남았다(런타임 언어 전환의 절반이 비었다).
 */
const listeners = new Set<() => void>();
let revision = 0;
function notify(): void {
  revision++;
  // 듣는 쪽이 듣는 중에 구독을 풀거나 더해도 이번 알림은 지금 목록에 대해서만 돈다.
  for (const listener of [...listeners]) listener();
}

/**
 * 내장 표가 **지역형으로만** 있는 언어의 기본 지역형 — 키는 태그의 접두(소문자).
 *
 * ⚠`lang="zh"`·`"pt"` 처럼 지역 없는 태그는 흔하고 정당하다(BCP 47). 사슬이 접두를 줄여 가기만
 *   하면 그 태그는 `zh-CN`·`pt-BR` 표에 **닿지 못하고** 영어로 떨어진다.
 * ⚠«같은 base 의 첫 번째 표» 로 고르지 않고 **명시한다** — 중국어는 표기 체계가 둘이라 고르는
 *   순서에 따라 번체 사용자가 간체를 받는다. 번체 쪽 태그(`zh-Hant`·`zh-HK`·`zh-MO`)는 `zh-TW` 로,
 *   나머지 중국어는 `zh-CN` 으로. 사슬은 **가장 구체적인 접두부터** 이 표를 찾는다.
 */
const REGIONAL_DEFAULTS: Readonly<Record<string, string>> = {
  'zh-hant': 'zh-tw',
  'zh-hk': 'zh-tw',
  'zh-mo': 'zh-tw',
  zh: 'zh-cn',
  pt: 'pt-br',
};

/**
 * 조회 사슬 — 정확 일치 → 접두를 줄여 가며(RFC 4647 lookup: `zh-hant-hk → zh-hant → zh`) →
 * 그 언어의 기본 지역형(`REGIONAL_DEFAULTS`) → `en`.
 *
 * 앱이 `register('pt', …)` 로 지역 없는 표를 직접 등록하면 그것이 기본 지역형보다 먼저 온다.
 */
function chainOf(locale: string): string[] {
  const subtags = locale.toLowerCase().split('-');
  const prefixes = subtags.map((_, i) => subtags.slice(0, subtags.length - i).join('-'));
  const regional = prefixes.find(p => p in REGIONAL_DEFAULTS);
  const chain = regional ? [...prefixes, REGIONAL_DEFAULTS[regional], 'en'] : [...prefixes, 'en'];
  return [...new Set(chain)];
}

/** 템플릿의 `{name}` 자리를 치환한다. 값이 없는 자리는 그대로 남긴다(디버깅 단서). */
function interpolate(template: string, params?: Record<string, string | number>): string {
  return params
    ? template.replace(/\{(\w+)\}/g, (_, name) => (params[name] != null ? String(params[name]) : `{${name}}`))
    : template;
}

function lookup(locale: string, key: LocaleMessageKey): string {
  for (const tag of chainOf(locale)) {
    const value = overrides.get(tag)?.[key] ?? builtins.get(tag)?.[key];
    if (value) return value;
  }
  return builtins.get('en')![key];
}

/* ──────────────────────────────────────────────────────────────────────────
   네임스페이스 — Layer 2+ 패키지가 자기 문자열을 담는 자리 (1.23.0~)

   ★**왜 필요했나**: 위의 `register`/`getValue` 는 `LocaleMessageKey`(검증 메시지 9키)
   라는 **닫힌 유니온**을 받는다. 상위 패키지의 화면 문자열은 그 유니온에 없고, 넣으면
   기반 라이브러리에 소비자 도메인 어휘가 쌓인다(확장 정책의 domain-boundary 위반).
   그래서 종전에는 각 패키지가 **자기 레지스트리를 손으로 만들거나**(실측 2곳) 문자열을
   **한국어로 하드코딩**했다(실측 27건). 세 번째 레지스트리가 생기기 직전이었다.

   ⚠**위 세 시그니처를 하나도 건드리지 않는다** — 순수 가산이다. 기존 9키는 종전 저장소에
   그대로 남고, 네임스페이스는 별도 저장소를 쓴다. 조회 사슬(`chainOf`)과 치환
   (`interpolate`)만 공유한다.
   ────────────────────────────────────────────────────────────────────────── */

/** ns → 정규화 로케일 태그 → 테이블. */
const namespaces = new Map<string, Map<string, Record<string, string>>>();

/**
 * 글자가 검색어를 담는가 — 사람이 «찾았다» 고 여기는 일치. 글자마다 거르는 칸(`u-select` 의 검색 등)이 쓴다.
 * `text` 는 옵션 글자 같은 대상, `query` 는 사람이 친 검색어 — `options.composing` 이면 마지막 음절이 아직 조합 중이다.
 */
export type SearchMatcher = (text: string, query: string, options: SearchMatchOptions) => boolean;

/** 정규화 로케일 태그 → 그 언어에 등록된 검색 일치. 없으면 문자 체계 기본 규칙(`defaultSearchMatch`). */
const searchMatchers = new Map<string, SearchMatcher>();

/**
 * 한 패키지(또는 앱 영역)의 문자열 묶음.
 *
 * 키 유니온을 **소비자가** 정하므로 라이브러리의 키셋은 커지지 않는다:
 * ```ts
 * const t = Locale.namespace<'empty' | 'loading'>('u-data-view');
 * t.register('en', { empty: 'No data', loading: 'Loading…' });
 * t.text('empty');
 * ```
 */
export interface LocaleNamespace<K extends string = string> {
  /** 네임스페이스 이름. */
  readonly name: string;
  /**
   * 로케일 하나의 테이블(전체 또는 일부)을 등록한다.
   * 같은 로케일에 반복 호출하면 **병합**된다 — 일부 키만 넘겨도 나머지가 사라지지 않는다.
   */
  register(locale: LocaleTag, table: Partial<Record<K, string>>): void;
  /**
   * 활성 로케일 기준으로 문자열을 찾는다.
   * 사슬(정확 일치 → 접두 → 기본 지역형 → en)에 없으면 **키 자체를 돌려준다** — 조용히 빈 문자열이
   * 되는 것보다 화면에 드러나는 편이 낫다.
   */
  text(key: K, params?: Record<string, string | number>): string;
  /**
   * `text()` 와 같되 **주어진 로케일**로 찾는다 — 활성 로케일은 바꾸지 않는다.
   * 요소 하나가 문서와 다른 언어를 쓰는 자리(인스턴스별 `locale` 속성)를 위한 것이다.
   * 사슬은 `text()` 와 같고, `locale` 이 비어 있으면(`undefined`·`''`) 활성 로케일을 쓴다.
   */
  textIn(locale: LocaleTag | undefined, key: K, params?: Record<string, string | number>): string;
}

/**
 * 검증 메시지 로케일을 관리하는 정적 유틸리티입니다.
 */
export class Locale {
  /** 개별 인스턴스 생성을 방지합니다. */
  private constructor() {}

  /** 전역 활성 로케일을 지정합니다. */
  public static set(locale: LocaleTag): void {
    if (locale === active) return;
    active = locale;
    notify();
  }

  /**
   * 로케일이 바뀔 때(활성 로케일 전환 · 표 등록) 부를 함수를 등록하고, **구독을 푸는 함수**를 돌려줍니다.
   * `UElement` 계열은 연결된 동안 스스로 구독해 다시 그리므로, 이것은 그 밖의 코드 — 직접 만든 요소, 앱 상태 —
   * 를 위한 것입니다. React 에서는 `useSyncExternalStore(Locale.subscribe, () => Locale.revision)`.
   */
  /**
   * 로케일이 바뀔 때마다(구독자에게 알릴 때마다) 하나씩 느는 수 — «내가 마지막으로 본 뒤 바뀌었는가» 를 묻는 값.
   * `get()` 은 표 등록으로 문장이 바뀌어도 그대로이므로, 스냅샷·캐시 키로는 이것을 쓴다.
   */
  public static get revision(): number {
    return revision;
  }

  public static subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }

  /** 전역 활성 로케일을 반환합니다 (초기값은 `<html lang>` → 브라우저 언어 자동 감지, 실패 시 'en'). */
  public static get(): LocaleTag {
    return active;
  }

  /**
   * 로케일 하나의 메시지 테이블(전체 또는 일부)을 등록합니다.
   * 이미 존재하는 값(내장 포함) 위에 병합되므로, 일부 키만 넘겨도 나머지 키가 사라지지 않습니다.
   */
  public static register(locale: LocaleTag, table: Partial<LocaleTable>): void {
    const norm = locale.toLowerCase();
    const current = overrides.get(norm) ?? builtins.get(norm) ?? builtins.get('en')!;
    overrides.set(norm, { ...current, ...table });
    notify();
  }

  /**
   * 현재 활성 로케일 기준으로 메시지를 조회합니다.
   * `params`가 있으면 템플릿의 `{name}` 자리를 치환합니다.
   */
  public static getValue(key: LocaleMessageKey, params?: Record<string, string | number>, locale?: LocaleTag): string {
    return interpolate(lookup(locale ?? active, key), params);
  }

  /**
   * 한 언어의 검색 일치를 등록합니다 — 그 언어에서 `u-select` 의 검색 같은 거르기가 이 규칙을 씁니다.
   *
   * 기본 규칙(대소문자 · 발음 구별 기호 접기, 한글 자모 · 초성 일치)은 문자 체계에 매여 있어 모든 언어에 이미 있습니다.
   * 언어에 매인 규칙만 여기 둡니다 — 터키어의 `İ`/`ı` 처럼. 기본 규칙을 이어 쓰려면 `defaultSearchMatch` 를 부르세요.
   */
  public static registerSearch(locale: LocaleTag, matcher: SearchMatcher): void {
    searchMatchers.set(locale.toLowerCase(), matcher);
    notify();
  }

  /**
   * `text` 가 `query` 를 담는가 — 활성 로케일(또는 `options.locale`)에 등록된 검색 일치로, 없으면 기본 규칙으로.
   * 빈 검색어는 모두를 담습니다. 질의의 마지막 음절이 아직 IME 로 조합 중이면 `composing: true` 를 넘기세요 — 그 음절은
   * 자모 앞부분으로 견줍니다(`CompositionTracker.searchQuery()` 가 둘을 함께 줍니다).
   */
  public static matchesSearch(
    text: string,
    query: string,
    options: SearchMatchOptions & { locale?: LocaleTag } = {},
  ): boolean {
    const { locale, ...rest } = options;
    for (const tag of chainOf(locale || active)) {
      const matcher = searchMatchers.get(tag);
      if (matcher) return matcher(text, query, rest);
    }
    return defaultSearchMatch(text, query, rest);
  }

  /**
   * `text` 에서 `query` 와 맞은 구간들 — 결과에서 맞은 글자를 강조할 때. 기본 규칙의 구간입니다(`defaultSearchRanges`).
   * 활성 로케일(또는 `options.locale`)에 `registerSearch` 로 다른 규칙이 등록돼 있으면 빈 목록입니다 — 그 규칙은 맞았는지만
   * 답하고 어디인지는 모르므로, 틀린 자리를 강조하지 않습니다.
   */
  public static searchRanges(text: string, query: string, options: { locale?: LocaleTag } = {}): SearchRange[] {
    if (chainOf(options.locale || active).some((tag) => searchMatchers.has(tag))) return [];
    return defaultSearchRanges(text, query);
  }

  /**
   * 네임스페이스 핸들을 얻습니다 — 같은 이름이면 **같은 저장소**를 가리킵니다.
   *
   * 상위 패키지가 자기 화면 문자열을 담는 자리입니다. 검증 메시지(`getValue`)의 키셋과
   * 완전히 분리돼 있어, 이 API 를 써도 라이브러리의 `LocaleMessageKey` 는 커지지 않습니다.
   *
   * @param name 네임스페이스 이름. 패키지·컴포넌트 단위를 권장합니다(예: `'u-data-view'`).
   */
  public static namespace<K extends string = string>(name: string): LocaleNamespace<K> {
    // 메서드를 클로저로 둔다 — `this` 에 기대면 `const { text } = ns` 처럼 떼어 쓰는 순간 깨진다.
    const textIn = (locale: LocaleTag | undefined, key: K, params?: Record<string, string | number>): string => {
      const byLocale = namespaces.get(name);
      for (const tag of chainOf(locale || active)) {
        const value = byLocale?.get(tag)?.[key];
        if (value) return interpolate(value, params);
      }
      return key;
    };
    return {
      name,
      register(locale: LocaleTag, table: Partial<Record<K, string>>): void {
        const byLocale = namespaces.get(name) ?? new Map<string, Record<string, string>>();
        const norm = locale.toLowerCase();
        byLocale.set(norm, { ...byLocale.get(norm), ...(table as Record<string, string>) });
        namespaces.set(name, byLocale);
        notify();
      },
      text: (key: K, params?: Record<string, string | number>) => textIn(undefined, key, params),
      textIn,
    };
  }
}
