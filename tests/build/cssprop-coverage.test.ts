import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, globSync } from 'fs';
import { resolve, join, dirname, basename } from 'path';
// @ts-expect-error — 문서 생성기는 .mjs 로, 타입 선언이 없다
import { renderCssPropsDoc, DOC_PATH } from '../../scripts/cssprops-doc.mjs';

const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(p, 'utf-8');
const files = (pattern: string) => globSync(pattern, { cwd: root }).map(p => join(root, p));

/**
 * 규약: **컴포넌트 스타일이 정의하는 CSS 커스텀 프로퍼티는 공개 API다.**
 * 따라서 `@cssprop` 으로 선언하거나, 아래 내부 목록에 이유와 함께 등재해야 한다.
 *
 * 이 검사가 존재하는 이유: 훅을 만들어 두고 선언하지 않으면 **소비자가 찾을 수 없다**.
 * 실제로 `--u-primary-color`(브랜드 훅)와 `--u-input-display`(폭 제어 훅)가 구현돼 있는데도
 * 문서에 없어서, 소비앱이 중립 팔레트를 하이잭하거나 컴포넌트에 CSS 를 덮어쓰는 우회를
 * 수년간 유지했다. "제공하고 있다"와 "발견 가능하다"는 다르다.
 */
const INTERNAL: Record<string, string> = {
  // JS 가 @property 값을 CSS 로 미러링한다 — 공개 API 는 속성 쪽이다.
  // 소비자가 이 변수를 덮어도 다음 렌더에서 덮어써진다.
  '--anchor-width': 'floating 앵커 실측폭 (런타임 계산)',
  '--anchor-height': 'floating 앵커 실측높이 (런타임 계산)',
  '--container-offset': 'u-dialog 컨테이너 오프셋 (런타임 계산)',
  '--menu-item-depth': 'u-menu-item 중첩 깊이 (런타임 계산)',
  '--tree-item-depth': 'u-tree-item 중첩 깊이 (런타임 계산)',
  '--tooltip-bridge-area': '트리거↔툴팁 사이 hover 브리지 (런타임 계산)',
  '--slides-per-view': 'u-carousel `perView` 속성의 미러',
  '--slide-gap': 'u-carousel `gap` 속성의 미러',
  '--skeleton-width': 'u-skeleton `width` 속성의 미러',
  '--skeleton-height': 'u-skeleton `height` 속성의 미러',

  // 다른 선언 토큰들에서 계산되는 파생값 — 단독으로 덮으면 트랙 기하와 어긋난다.
  '--switch-move-width': '--switch-track-width/--switch-thumb-size/--switch-thumb-offset 에서 계산',
  '--_splitter-box': 'u-split-panel 핸들 박스 = max(--splitter-size, --splitter-hit-size) 에서 계산',
  '--_icon-box': 'u-input 접미 아이콘 하나의 받는 상자 = max(1.5em, 24px, --u-target-size) — 글자 영역 하한(min-inline-size) 식의 항',
  '--_side': 'u-input 양옆 증감 단추의 폭 — 공개 값은 --input-stepper-width, 칸의 최소 폭 식이 함께 읽는다',
  '--_heading': 'u-verdict 한마디 크기 — 위와 같고 공개 값은 --verdict-heading-size',
  '--_code': 'u-verdict 코드 크기 — 위와 같고 공개 값은 --verdict-code-size',
  '--_stripe': 'u-verdict 띠의 폭 — 면의 폭 단이 정한다',
  '--_inset': 'u-verdict 면의 여백 — 면의 폭 단이 정한다',
  '--_columns': 'u-file-browser 목록의 칸 폭 — `fields` · `columns` 에서 렌더 때 정한다',
  '--_tiles': 'u-file-browser 바둑판 한 줄의 칸 수 — 폭에서 계산',
  '--_chosen': 'u-calendar 고른 칸의 면 — hover 가 한 단 진한 값을 넣고, 비면 --u-primary-color',
  '--_min-text': '날짜 피커 글자 영역 하한 — 공용 피커 시트의 min-inline-size 가 읽는 항, 공개 값은 --date-picker-min-text·--date-range-picker-min-text',
  '--_target-pad': 'u-input·u-select·날짜 피커·file-input 접미 아이콘 받는 여백 = max(0.25em, 12px − 0.5em, --u-target-size/2 − 0.5em) — 글자 크기와 무관하게 24px(또는 호스트 하한)를 보장하는 식',
  '--_tab-bg': 'u-tab-nav(tiles) 가 꽂힌 탭에 넘기는 면 — 탭이 자기 .base 에 그린다(::slotted 면은 문서 전역 리셋에 질 수 있다)',
  '--_tab-border-width': 'u-tab-panel 이 꽂힌 탭에 넘기는 테두리 폭 — 탭이 자기 .base 에 그린다(::slotted 테두리는 문서 전역 리셋에 진다)',
  '--_tab-border-color': 'u-tab-panel 이 꽂힌 탭에 넘기는 테두리 색 — 위와 같다',
  '--_option-divider-inline-end': 'u-radio 가로 단추형이 꽂힌 옵션에 넘기는 칸 구분선 폭(끝 쪽 — RTL 에서 왼쪽) — 옵션이 자기 .base 에 그린다',
  '--_option-divider-block-end': 'u-radio 세로 단추형이 꽂힌 옵션에 넘기는 칸 구분선 폭(아래쪽) — 위와 같다',
  '--_option-divider-color': 'u-radio 단추형이 꽂힌 옵션에 넘기는 칸 구분선 색 — 위와 같다',
  '--_option-frame-width': 'u-radio 카드형이 꽂힌 옵션에 넘기는 틀 테두리 폭 — 옵션이 자기 .base 에 그린다(::slotted 테두리는 문서 전역 리셋에 진다)',
  '--_option-frame-color': 'u-radio 카드형이 꽂힌 옵션에 넘기는 틀 · 고리 색(상태별) — 위와 같다',
  '--_option-frame-background': 'u-radio 카드형이 꽂힌 옵션에 넘기는 카드 면(상태별) — 위와 같다',
  '--_option-frame-ring': 'u-radio 카드형이 고른 옵션에 넘기는 안쪽 고리 폭 — 위와 같다',
  '--_option-frame-outline': 'u-radio 카드형이 키보드 초점 옵션에 넘기는 카드 바깥 고리 — 위와 같다',
  '--_option-content-grow': 'u-radio 카드형이 옵션의 라벨 영역을 늘려 suffix 를 끝에 붙인다',
  '--_option-title-weight': 'u-radio 카드형이 옵션 라벨(설명 제외)의 굵기를 넘긴다',
  '--_disabled-opacity': '꺼진 폼 요소 · u-field 가 안의 필드 · 선택지 · 조각에 넘기는 흐림 — 1 이면 바깥이 이미 흐렸다(두 번 흐려지지 않게)',
  '--_option-suffix-gap': 'u-radio 카드형이 옵션 suffix 앞 간격을 넘긴다',
  '--_option-suffix-numeric': 'u-radio 카드형이 옵션 suffix 의 숫자 모양(고정폭)을 넘긴다',
  '--_fill': 'u-steps 진행 비율의 찬 쪽 색 — 상태 · 모양 · 늦음 규칙이 정한다(공개 값은 --steps-bar-color·--steps-current-color·--steps-overdue-color)',
  '--_rest': 'u-steps 진행 비율의 남은 쪽 색 = --_fill 을 바탕에 옅게 섞은 값',
  '--_grow': 'u-steps 지금 칸이 이웃보다 두꺼운 만큼의 절반 — 위아래로 고르게 넘치게 하는 여백(공개 값은 --steps-current-bar-height)',
  '--_dot-w': 'u-carousel 점의 보이는 폭(활성 24px) — 호스트 하한의 투명 테두리 계산 입력',
  '--_dot-bb': 'u-carousel 점의 세로 투명 테두리 = (--u-target-size − 10px)/2, 미설정이면 0',
  '--_dot-bi': 'u-carousel 점의 가로 투명 테두리 = (--u-target-size − 보이는 폭)/2, 미설정이면 0',
  '--_btn-state-ink': 'u-button 상태 파생의 섞을 끝 — --btn-color 의 OKLab 명도가 0.4 미만이면 흰색, 아니면 검정(상대 색 계산)',
  '--_mark': 'u-textarea 표시의 톤 색 — 바탕 · 밑줄 · 테두리가 한 값을 읽게 하는 내부 슬롯 · u-verdict 표지 크기(공개 값은 --verdict-mark-size)',
  '--_tour-pulse': 'u-tour 맥박의 색 — 강조 테두리와 같은 색을 강제 색 모드에서 함께 바꾸는 내부 슬롯',
  '--_btn-strong-state-ink': 'u-button 글자 상태 파생의 섞을 끝 — --btn-color-strong 기준, 같은 규칙',

  // 장식 축(`color=` 속성)의 내부 슬롯. `color` 속성이 공개 API 이고 이 슬롯들은 그
  // 구현이다 — 공개하면 hue 스케일의 현재 형태(5슬롯)에 영구히 묶인다. 소비자가
  // 색을 바꾸려면 `color` 를 쓰거나 `--tag-color`/`--tag-bg-color`/`--tag-border-color`
  // 를 직접 덮으면 되고, 그 셋은 공개 선언돼 있다.
  '--tag-hue-solid': 'u-tag 장식 축 내부 슬롯 (color= 구현)',
  '--tag-hue-line': 'u-tag 장식 축 내부 슬롯 (color= 구현)',
  '--tag-hue-surface': 'u-tag 장식 축 내부 슬롯 (color= 구현)',
  '--tag-hue-text': 'u-tag 장식 축 내부 슬롯 (color= 구현)',
  '--tag-hue-text-outlined': 'u-tag 장식 축 내부 슬롯 (color= 구현)',
  '--checkbox-hue': 'u-checkbox 장식 축 내부 슬롯 (color= 구현)',

  // 역할 축이 추가로 쓰는 슬롯. 장식 축은 이 슬롯을 비워 두고 appearance 규칙의 폴백으로
  // 떨어진다 — 그래서 장식 축 렌더가 변하지 않는다. 같은 이유로 내부다: 소비자가 만질
  // 것은 `color` 속성이거나 시트의 역할 토큰이지 이 슬롯이 아니다.
  '--tag-hue-on-solid': 'u-tag 역할 축 내부 슬롯 — 채운 면 위의 글자',
  '--checkbox-hue-on-fill': 'u-checkbox 역할 축 내부 슬롯 — 채운 면 위의 체크 표시',
  '--checkbox-hue-strong': 'u-checkbox 역할 축 내부 슬롯 — 바탕 위의 체크 표시',
};

/** 컴포넌트 `.ts` 전체에서 선언된 @cssprop 이름 */
function declaredProps(): Set<string> {
  const declared = new Set<string>();
  for (const f of files('src/components/**/*.ts')) {
    for (const m of read(f).matchAll(/@cssprop\s+(--[\w-]+)/g)) declared.add(m[1]);
  }
  return declared;
}

/** `<Component>.styles.ts` 가 정의하는 커스텀 프로퍼티 → 정의한 컴포넌트 */
function definedProps(): Map<string, string[]> {
  const defined = new Map<string, string[]>();
  for (const sf of files('src/components/**/*.styles.ts')) {
    const comp = basename(sf).replace('.styles.ts', '');
    if (!existsSync(join(dirname(sf), `${comp}.ts`))) continue;
    for (const m of read(sf).matchAll(/^\s*(--[\w-]+)\s*:/gm)) {
      const owners = defined.get(m[1]) ?? [];
      if (!owners.includes(comp)) owners.push(comp);
      defined.set(m[1], owners);
    }
  }
  return defined;
}

describe('CSS 커스텀 프로퍼티 선언 규약', () => {
  it('정의된 프로퍼티는 전부 @cssprop 으로 선언되거나 내부로 등재돼 있다', () => {
    const declared = declaredProps();
    const undeclared = [...definedProps()]
      .filter(([prop]) => !declared.has(prop) && !(prop in INTERNAL))
      .map(([prop, owners]) => `${prop} (정의: ${owners.join(',')})`)
      .sort();

    expect(undeclared).toEqual([]);
  });

  it('내부 목록에 죽은 항목이 없다', () => {
    // 프로퍼티가 사라졌는데 목록만 남으면 규약이 조용히 헐거워진다.
    const defined = definedProps();
    const jsSet = new Set<string>();
    for (const f of files('src/**/*.ts')) {
      for (const m of read(f).matchAll(/setProperty\(\s*[`'"](--[\w-]+)/g)) jsSet.add(m[1]);
    }
    const dead = Object.keys(INTERNAL).filter(p => !defined.has(p) && !jsSet.has(p));
    expect(dead).toEqual([]);
  });

  it('@cssprop 태그 철자는 하나로 통일돼 있다', () => {
    // `@cssproperty` 는 유효한 별칭이지만 혼용하면 grep/툴링이 한쪽을 놓친다.
    const mixed = files('src/**/*.ts').filter(f => /@cssproperty\b/.test(read(f)));
    expect(mixed.map(f => f.replace(root, ''))).toEqual([]);
  });

  it('소비자 레퍼런스 문서가 JSDoc 과 동기화돼 있다', () => {
    // 선언만 하고 문서에 싣지 않으면 소비자는 여전히 소스를 열어봐야 한다 —
    // 이 리포가 반복해 겪은 "제공하지만 발견 불가"의 마지막 한 칸이다.
    const expected = renderCssPropsDoc(root);
    const actual = readFileSync(join(root, DOC_PATH), 'utf-8');
    expect(actual).toBe(expected);  // 다르면: npm run docs:cssprops
  });

  it('읽기만 하고 아무 데서도 정의되지 않는 유령 프로퍼티가 없다', () => {
    // `--u-border-color-hover` 가 이 형태였다 — 정의도 폴백도 없어 해당 선언이 통째로 무효였다.
    const defined = definedProps();
    const globalTokens = new Set(
      [...read(join(root, 'src/assets/styles/light.css')).matchAll(/^\s*(--[\w-]+)\s*:/gm)]
        .map(m => m[1]),
    );
    const ghosts = new Set<string>();
    for (const sf of files('src/components/**/*.styles.ts')) {
      // 폴백이 있으면(`var(--x, …)`) 미정의가 의도된 훅이다 — 유령이 아니다.
      for (const m of read(sf).matchAll(/var\(\s*(--[\w-]+)\s*([,)])/g)) {
        const [, prop, next] = m;
        if (next === ',') continue;
        if (defined.has(prop) || globalTokens.has(prop) || prop in INTERNAL) continue;
        ghosts.add(prop);
      }
    }
    expect([...ghosts].sort()).toEqual([]);
  });
});
