# React Events

> 자동 생성 문서 — 직접 편집하지 마세요. 컴포넌트 JSDoc 의 `@event` 와 `this.fire()` 가 원본입니다.
> 갱신: `npm run docs:react-events`

`@iyulab/components/react` 래퍼가 노출하는 이벤트 prop 목록입니다.

```tsx
import { UDialog } from '@iyulab/components/react';

<UDialog onShow={e => console.log(e.detail)} onHide={() => …} />
```

## 네이티브 이벤트는 매핑이 필요 없다

`onClick`·`onFocus`·`onKeyDown` 같은 **표준 DOM 이벤트는 아래 표에 없어도 그대로 동작한다.**
래퍼가 알지 못하는 prop 은 React 로 그대로 전달되고, React 합성 이벤트가 처리한다.
수동으로 `ref` + `addEventListener` 를 붙일 필요가 없다.

아래 표는 **커스텀 이벤트**(래퍼가 명시적으로 매핑하는 것)만 담는다.

`detail` 열이 `unknown` 이면: 표준 DOM 이벤트 이름(`change`·`input`·`copy` …)은 그 DOM 타입(`HTMLElementEventMap[이름]` — `Event`·`ClipboardEvent` 등, `detail` 없음), 그 밖의 이름은 `CustomEvent`(detail 타입 미지정)로 노출된다.

**컴포넌트 43개 · 이벤트 104개**

## `<u-alert>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onShow` | `show` | `ShowEventDetail` | Alert가 표시되기 직전 발생 (취소 가능) |
| `onHide` | `hide` | `AlertHideDetail` | Alert가 닫히기 직전 발생 (취소 가능). `detail.reason`: `'timeout'`(자동 닫힘) · `'closed'` |

## `<u-auto-scroll>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onRangeChange` | `range-change` | `UAutoScrollRangeDetail` | 온전히 보이는 항목이 바뀌었다(«6–12 / 22»). 한 항목씩 넘길 때는 멈춰 선 자리에서만 낸다 |
| `onComplete` | `complete` | `unknown` | 한 바퀴가 끝났다 — 끝까지 보이고 `pause` 만큼 머물렀다. 넘치지 않는 내용에는 나지 않는다 |

## `<u-breadcrumb-item>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onNavigate` | `navigate` | `NavigateEventDetail` | 링크 클릭 시 발생 (취소 가능) |

## `<u-calendar>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onDaySelect` | `day-select` | `CalendarDaySelectDetail` | a day cell was activated (click, Enter, Space) in `selection="single"`. `detail.date` is ISO. Never fires for an out-of-range day. |
| `onDaysSelect` | `days-select` | `CalendarDaysSelectDetail` | a day was added or taken away in `selection="multiple"`. `detail.dates` is every chosen day (ISO, earliest first), `detail.date` the one that changed and `detail.selected` whether it is now chosen. |
| `onRangeSelect` | `range-select` | `CalendarRangeSelectDetail` | the second day of a range was activated in `selection="range"`. `detail.start` ≤ `detail.end`, both ISO; the same day twice gives a one-day range. |
| `onMonthSelect` | `month-select` | `CalendarMonthSelectDetail` | a month cell was activated in `view="month"`. `detail.month` is ISO `YYYY-MM`. Never fires for a month with no day inside `min`/`max`. |

## `<u-carousel>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onChange` | `change` | `UCarouselChangeDetail` | 보이는 장이 바뀌었다 — 사람(단추 · 점 · 끌기 · `next()`/`prev()`/`goTo()`)이든 자동 넘김이든. `detail` 은 새 순번 · 직전 순번 · `cause`(`user` · `autoplay`). `index` 를 대입하면 내지 않고, 거품을 일으키지 않는다(`u-tab-panel` 과 같다). |

## `<u-checkbox>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onChange` | `change` | `unknown` | 체크 상태 변경 시 발생 |

## `<u-chip>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onPick` | `pick` | `PickEventDetail` | 선택 시 발생 |
| `onRemove` | `remove` | `RemoveEventDetail` | 삭제 버튼 클릭 시 발생 |

## `<u-chip-group>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onChange` | `change` | `unknown` | 사용자가 조각을 고르거나 풀었을 때 |

## `<u-command-palette>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onShow` | `show` | `ShowEventDetail` | 열리기 직전(취소하면 열리지 않는다). |
| `onHide` | `hide` | `HideEventDetail` | 닫히기 직전(취소하면 닫히지 않는다). |
| `onAfterShow` | `after-show` | `AfterShowEventDetail` | 열림 전환까지 끝난 뒤(취소 불가). |
| `onAfterHide` | `after-hide` | `AfterHideEventDetail` | 닫힘 전환까지 끝난 뒤(취소 불가). |
| `onCommand` | `command` | `UCommandPaletteCommandDetail` | 항목을 골랐다. `detail: { item, source }` · 취소 가능 · 거품 없음. |

## `<u-copy-button>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onCopy` | `copy` | `unknown` | 클립보드에 실제로 쓰기 전에 발생하는 네이티브 ClipboardEvent. `preventDefault()`로 복사를 취소하거나, `clipboardData.setData('text/plain', ...)`로 복사될 값을 바꿀 수 있음 |
| `onCopied` | `copied` | `UCopyButtonCopiedDetail` | 글이 클립보드에 들어간 뒤 발생(`detail: { text }`) |
| `onClipboardError` | `clipboard-error` | `UCopyButtonErrorDetail` | 클립보드에 쓰지 못했을 때 발생(`detail: { action: 'copy', error }`) — 권한 거부, 또는 보안 컨텍스트가 아니라(HTTPS · localhost 밖) 클립보드 API 가 없는 페이지 |

## `<u-date-picker>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onInput` | `input` | `unknown` | fires on each keystroke in the text box, after `value` has followed the typed text (empty while the text is not a date). Comes from the text box itself, so it carries no detail. |
| `onChange` | `change` | `unknown` | fires when the user clicks a date cell, confirms via keyboard, commits typed text (Enter or leaving the field — `value` itself follows the typing), changes the time input (datetime mode, once a date is set), or clicks the clear button — with `confirm`, calendar picks fire it only when Apply commits a different value. Programmatic value assignment does not fire it (same contract as native form controls). |

## `<u-date-range-picker>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onInput` | `input` | `unknown` | fires on each keystroke in the text box, after `value` has followed the typed text (empty while the text is not a range). Comes from the text box itself, so it carries no detail. |
| `onChange` | `change` | `unknown` | fires when the user completes a range, commits typed text (Enter or leaving the field — `value` itself follows the typing) or clears it (with `confirm`, when Apply commits a different value). Programmatic value assignment does not fire it (same contract as native form controls). |

## `<u-dialog>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onShow` | `show` | `ShowEventDetail` | 오버레이가 표시되기 직전 발생합니다. 핸들러에서 취소하면 표시되지 않습니다. |
| `onHide` | `hide` | `HideEventDetail` | 오버레이가 숨겨지기 직전 발생합니다. 핸들러에서 취소하면 닫히지 않습니다. |
| `onAfterShow` | `after-show` | `AfterShowEventDetail` | 열림 전환까지 끝난 뒤 발생합니다(취소 불가). 전환이 없으면 열린 직후 납니다. |
| `onAfterHide` | `after-hide` | `AfterHideEventDetail` | 닫힘 전환까지 끝나 화면에 남은 것이 없을 때 발생합니다(취소 불가). 내용을 비우거나 요소를 지울 자리입니다. |

## `<u-drawer>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onShow` | `show` | `ShowEventDetail` | 오버레이가 표시되기 직전 발생합니다. 핸들러에서 취소하면 표시되지 않습니다. |
| `onHide` | `hide` | `HideEventDetail` | 오버레이가 숨겨지기 직전 발생합니다. 핸들러에서 취소하면 닫히지 않습니다. |
| `onAfterShow` | `after-show` | `AfterShowEventDetail` | 열림 전환까지 끝난 뒤 발생합니다(취소 불가). 전환이 없으면 열린 직후 납니다. |
| `onAfterHide` | `after-hide` | `AfterHideEventDetail` | 닫힘 전환까지 끝나 화면에 남은 것이 없을 때 발생합니다(취소 불가). 내용을 비우거나 요소를 지울 자리입니다. |

## `<u-expander>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onExpand` | `expand` | `ExpandEventDetail` | 펼쳐질 때 발생 (취소 가능) |
| `onCollapse` | `collapse` | `CollapseEventDetail` | 접힐 때 발생 (취소 가능) |

## `<u-file-browser>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onNavigate` | `navigate` | `NavigateEventDetail` | 폴더를 열려 할 때(줄 · 길 · 나무 · Backspace) |
| `onOpen` | `open` | `unknown` | 파일을 열 때. 취소하지 않으면 `href` 의 주소로 간다 |
| `onSelectionChange` | `selection-change` | `unknown` | 고른 것이 바뀐 뒤 |
| `onRename` | `rename` | `unknown` | 새 이름을 적고 Enter 를 눌렀을 때 |
| `onMove` | `move` | `unknown` | 다른 폴더로 옮기려 할 때(대화상자 · 끌어 놓기 · Ctrl+V) |
| `onDelete` | `delete` | `unknown` | 지우기를 확인했을 때 |
| `onDownload` | `download` | `unknown` | 받기를 눌렀을 때 |
| `onAction` | `action` | `unknown` | 호스트가 더한 동작을 골랐을 때 |
| `onUpload` | `upload` | `unknown` | 파일을 고르거나 놓았을 때 |
| `onUploadRefuse` | `upload-refuse` | `unknown` | 고르거나 놓은 파일 중 받지 않은 것이 있을 때 |
| `onUploadCancel` | `upload-cancel` | `unknown` | 올리는 중인 것을 그만둘 때 |
| `onUploadRetry` | `upload-retry` | `unknown` | 실패한 것을 다시 올릴 때 |
| `onUploadDismiss` | `upload-dismiss` | `unknown` | 실패한 것을 치울 때 |
| `onFolderCreate` | `folder-create` | `unknown` | 새 폴더를 청할 때 |
| `onFolderExpand` | `folder-expand` | `unknown` | 아직 읽지 않은(`lazy`) 나무 마디를 펼칠 때 |
| `onLoadMore` | `load-more` | `unknown` | `more` 인 동안 목록의 끝이 보일 때 |
| `onReload` | `reload` | `unknown` | 오류 화면에서 다시 읽기를 눌렀을 때 |
| `onSortChange` | `sort-change` | `unknown` | 정렬을 바꾸려 할 때(취소하면 바뀌지 않는다) |
| `onQueryChange` | `query-change` | `unknown` | 찾는 글이 바뀌었을 때(지웠을 때는 빈 글) — 글자를 조합하는 동안에는 알리지 않는다 |
| `onViewChange` | `view-change` | `unknown` | 목록 · 바둑판을 바꾸려 할 때(취소하면 바뀌지 않는다) |

## `<u-file-input>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onChange` | `change` | `unknown` | 선택된 파일이 바뀔 때 발생(선택·지우기 공통) |
| `onReject` | `reject` | `UFileInputRejectDetail` | 고르거나 놓은 파일 중 받지 않은 것이 있을 때 발생(`detail: { files: [{ file, reason }] }`) |

## `<u-file-item>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onRemove` | `remove` | `RemoveEventDetail` | 지우기를 눌렀을 때 발생 |

## `<u-form>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onChange` | `change` | `unknown` | 폼 컨트롤 값 변경 시 발생 |

## `<u-freshness>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onStaleChange` | `stale-change` | `FreshnessChangeDetail` | 낡았거나 다시 살아났다 |

## `<u-input>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onInput` | `input` | `unknown` | 입력값이 변경될 때 발생 |
| `onChange` | `change` | `unknown` | 값이 확정됐을 때 발생 — Enter 또는 blur 에서, 값이 바뀐 경우에만(네이티브 입력과 같다) |
| `onSearch` | `search` | `{ query: string }` | `type="search"` 에서 검색을 확정할 때(Enter · 지우기 버튼 · 값이 있는 Escape · `commit-delay` 만큼 치기를 멈춤) — `detail.query` 는 앞뒤 공백을 걷은 값 |

## `<u-menu>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onChange` | `change` | `unknown` | 선택된 아이템이 변경될 때 발생 |

## `<u-menu-button>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onPick` | `pick` | `PickEventDetail` | 항목을 골랐을 때(항목의 `pick` 이 올라온다) |

## `<u-menu-item>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onPick` | `pick` | `PickEventDetail` | 아이템 선택 시 발생 (하위 메뉴가 없는 경우) |

## `<u-pagination>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onPageChange` | `page-change` | `PageChangeDetail` | `{ page, pageSize }` — 쪽을 옮기거나 페이지 크기를 바꿨다(크기를 바꾸면 첫 장). 취소하면 그대로다. |

## `<u-popover>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onShow` | `show` | `ShowEventDetail` | 팝오버가 표시되기 직전 발생 (취소 가능) |
| `onHide` | `hide` | `HideEventDetail` | 팝오버가 닫히기 직전 발생 (취소 가능) |
| `onAfterShow` | `after-show` | `AfterShowEventDetail` | 팝오버가 열리고 전환까지 끝난 뒤 발생 (취소 불가) |
| `onAfterHide` | `after-hide` | `AfterHideEventDetail` | 팝오버가 닫히고 전환까지 끝나 화면에 남은 것이 없을 때 발생 (취소 불가) |

## `<u-radio>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onChange` | `change` | `unknown` | 사용자 상호작용(옵션 클릭·키보드)으로 선택 값이 변경될 때 발생. 네이티브 라디오와 동일하게 프로그램적 value 세팅·옵션 등록으로는 발화하지 않는다. |

## `<u-rating>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onChange` | `change` | `unknown` | 사용자 상호작용(심볼 클릭·키보드)으로 레이팅 값이 변경될 때 발생. 프로그램적 value 세팅으로는 발화하지 않는다. |

## `<u-relative-time>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onPass` | `pass` | `unknown` | 보이는 동안 시각이 막 지났다 — 이미 지난 시각을 준 것에는 나지 않는다 |

## `<u-scan-field>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onScan` | `scan` | `UScanFieldScanDetail` | Enter 로 한 코드가 끝났을 때(`detail: { code }`). 칸은 이미 비어 있다 |

## `<u-select>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onChange` | `change` | `unknown` | 사용자 상호작용(옵션 클릭·칩 제거·지우기)으로 선택 값이 변경될 때 발생. 네이티브 select와 동일하게 프로그램적 value 세팅·옵션 등록으로는 발화하지 않는다. |
| `onQueryChange` | `query-change` | `USelectQueryChangeDetail` | `searchable`일 때 검색어(선택지를 거르는 글자)가 바뀌면 발생(`detail: { query: string }`). IME 조합 중에는 내지 않고 조합이 끝날 때 확정된 글자로 한 번 낸다 — 조합 중인 음절(`ㅅ` · `성` → `서울`)로 서버를 치지 않는다. 로컬 필터링(이미 렌더된 `u-option`의 `hidden` 토글)과 별개로 발행되므로, 서버/원격 검색이 필요한 소비자는 이 이벤트를 구독해 자체적으로 옵션을 갱신할 수 있다. `search` 가 아니다 — `search` 는 «검색을 확정했다» 한 뜻만 가진다(`u-input type="search"`). |

## `<u-slider>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onInput` | `input` | `unknown` | 사용자 상호작용으로 값이 바뀔 때마다 발생 — 드래그하는 동안 값이 바뀔 때마다, 키보드는 조작마다 (`change` 바로 앞). 프로그램적 value 세팅으로는 발화하지 않는다. |
| `onChange` | `change` | `unknown` | 사용자 상호작용으로 값이 확정됐을 때 발생 — 드래그는 완료(pointerup) 시, 키보드는 조작마다. 프로그램적 value 세팅으로는 발화하지 않는다. |

## `<u-split-panel>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onShiftStart` | `shift-start` | `ShiftEventDetail` | 구분선 이동 시작 시 발생 |
| `onShift` | `shift` | `ShiftEventDetail` | 구분선 이동 중 발생 |
| `onShiftEnd` | `shift-end` | `ShiftEventDetail` | 구분선 이동 완료 시 발생 (포인터·키보드 공통) |

## `<u-steps>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onStepHighlight` | `step-highlight` | `StepHighlightDetail` | — |

## `<u-switch>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onChange` | `change` | `unknown` | 스위치 상태 변경 시 발생 |

## `<u-tab>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onRemove` | `remove` | `RemoveEventDetail` | 탭이 닫힐 때 발생. 이벤트 리스너에서 preventDefault()를 호출하면 탭이 닫히지 않습니다. |

## `<u-tab-panel>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onChange` | `change` | `unknown` | 탭을 클릭하거나 키보드로 선택했을 때만 발생한다. 최초 마운트 시 첫 탭이 자동 선택되는 경우나 `value` 프로퍼티를 직접 대입하는 경우는 사용자 조작이 아니므로 발생시키지 않는다(네이티브 select가 프로그래밍적 대입에는 change를 내지 않는 것과 동일한 관례). |

## `<u-textarea>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onInput` | `input` | `unknown` | 입력값이 변경될 때 발생 |
| `onChange` | `change` | `unknown` | 값이 확정됐을 때 발생 |
| `onMarkSelect` | `mark-select` | `MarkSelectDetail` | 캐럿이 `marks` 의 표시에 들어가거나(클릭 · 화살표) 거기서 나오면 발생 — `detail.mark` 와 `detail.key`, 나왔으면 둘 다 `null`. `selectMark()` 로는 나지 않는다 |

## `<u-tooltip>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onShow` | `show` | `ShowEventDetail` | 툴팁을 표시하기 직전 발생 (취소 가능) |
| `onHide` | `hide` | `HideEventDetail` | 툴팁을 숨기기 직전 발생 (취소 가능) |
| `onAfterShow` | `after-show` | `AfterShowEventDetail` | 툴팁이 열리고 전환까지 끝난 뒤 발생 (취소 불가) |
| `onAfterHide` | `after-hide` | `AfterHideEventDetail` | 툴팁이 닫히고 전환까지 끝나 화면에 남은 것이 없을 때 발생 (취소 불가) |

## `<u-tour>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onStep` | `step` | `UTourStepDetail` | 단계가 보였다(대상이 있는 단계는 대상이 보인 뒤). `detail: { index, step }` |
| `onStepSkip` | `step-skip` | `UTourStepDetail` | 대상이 끝내 보이지 않거나 `skip` 조건이 참이라 단계를 건너뛰었다. `detail: { index, step }` |
| `onStepMissing` | `step-missing` | `UTourStepDetail` | 대상이 끝내 보이지 않아 `missing` 안내를 보였다(건너뛰지 않았다). `detail: { index, step }` |
| `onFinish` | `finish` | `UTourFinishDetail` | 둘러보기가 끝났다. `detail: { reason, index }` — reason 은 completed(끝까지 함) · dismissed(사용자가 닫음) · cancelled(코드가 끝냄) |

## `<u-tree>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onChange` | `change` | `unknown` | 선택된 아이템이 변경될 때 발생 |

## `<u-tree-item>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onExpand` | `expand` | `ExpandEventDetail` | 노드 펼침 시 발생 |
| `onCollapse` | `collapse` | `CollapseEventDetail` | 노드 접힐 시 발생 |
| `onPick` | `pick` | `PickEventDetail` | 선택 시 발생 |
| `onCheck` | `check` | `CheckEventDetail` | 체크 시 발생 |

## `<u-unit-chart>`

| React prop | 이벤트 | detail | 설명 |
|---|---|---|---|
| `onUnitSelect` | `unit-select` | `UnitChartSelectDetail` | `selectable` 에서 고른 표가 바뀌었다(`{ index, name }`, 고른 것을 다시 누르면 `index` 가 `-1`) |
