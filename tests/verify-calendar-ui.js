'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const sync = fs.readFileSync(path.join(ROOT, 'sync.js'), 'utf8');

function assert(condition, message){
  if(!condition) throw new Error(message);
}

/* 공휴일도 그날의 일정이다 — 날짜 밑에 따로 적지 않고 근무·메모와 같은 칩으로 쌓는다
   (2026-11-28 사용자 요청). 전체 이름은 달력 아래 목록에서 읽는다. */
assert(app.includes('class="chip-hol"'), '달력 칸에 공휴일 이름이 표시되지 않습니다.');
assert(
  /<span class="cell-ev">\$\{holHtml\}/.test(app),
  '공휴일 칩이 메모와 같은 일정 묶음에 들어 있지 않습니다.'
);
assert(app.includes('function holidayShort('), '달력 칸에 쓸 짧은 공휴일 이름 규칙이 없습니다.');
assert(
  css.includes('.cell.has-tag .cell-hol{ display:none; }'),
  '태그가 있는 칸에서 공휴일 이름이 자리를 다투고 있습니다.'
);
assert(
  app.includes('function renderHolidayPanel()') && index.includes('id="holidayPanel"'),
  '달력 아래 이번 달 공휴일 목록이 없습니다.'
);
assert(app.includes('function holidaysInMonth('), '연속된 공휴일을 묶어 보여주는 처리가 없습니다.');
/* 탭마다 다른 영역을 보여 주므로, 달을 옮길 때 모든 탭의 내용을 함께 맞춰 둬야
   탭을 옮겼을 때 지난 달 공휴일·메모·요약이 남아 있지 않습니다. */
assert(
  /function renderCalendar\(\)\{[\s\S]*?renderHolidayPanel\(\);[\s\S]*?renderMonthGrid\([\s\S]*?renderMemoPanel\(\);[\s\S]*?renderSummary\(\);[\s\S]*?applyTab\(\);/.test(app),
  '달을 옮길 때 탭별 영역이 함께 갱신되지 않습니다.'
);
assert(
  app.includes('${DESIG[ti.tag].short}</span>'),
  '달력 카드의 정산 태그가 지근·지휴·특근 공통 라벨이 아닙니다.'
);
/* 갤럭시 캘린더처럼 — 날짜는 칸 가운데 위, 공휴일 이름은 그 아래 줄에 따로 적는다.
   한 칸에 네 가지를 한 줄로 욱여넣던 구조는 2026-11-28 에 풀었다. */
assert(
  app.includes('<span class="cell-top"><span class="dnum ${dnumCls}">${d}</span>${tagHtml}${isFam'),
  '날짜 줄에 정산 태그와 패밀리데이 표시가 함께 있지 않습니다.'
);

const cellRule = css.slice(css.indexOf('.cell{'), css.indexOf('.cell:hover'));
assert(
  /border:\s*0/.test(cellRule) && /background:\s*transparent/.test(cellRule),
  '달력 칸이 아직 테두리와 색 타일로 둘러싸여 있습니다 — 달력이 아니라 표로 보입니다.'
);
assert(
  /\.cell\.today \.dnum\{[^}]*border-radius|\.dnum\{[^}]*border-radius:\s*50%/.test(css),
  '오늘 날짜가 동그라미로 표시되지 않습니다.'
);
const runRule = css.slice(css.indexOf('.cell-memo.memo-run{'), css.indexOf('.cell-memo.memo-run.joins-left'));
assert(
  /-webkit-line-clamp:\s*1/.test(runRule) && /flex:\s*none/.test(runRule),
  '여러 날짜리 일정이 칸을 통째로 칠합니다 — 한 줄짜리 띠여야 합니다.'
);
/* 패밀리데이는 하트 그림 대신 글자로 적는다(사용자 요청 2026-11-26). */
assert(
  app.includes('class="fam-mark" title="${escapeHtml(famHint)}">패데<') && !app.includes('💛'),
  '패밀리데이 표시가 작은 글자 꼬리표가 아닙니다.'
);
assert(
  css.includes('.cell.has-tag .fam-mark{ display:none; }'),
  '정산 태그와 패밀리데이 표시가 같은 자리를 다투고 있습니다.'
);
/* ---------- 내 조 선택: 머리글 왼쪽에 다섯 조를 모두 펼친다 (사용자 요청 2026-11-28) ----------
   예전의 '내 조 / 전체' 토글은 머리글 가운데에 떠 있어 무엇을 고르는 자리인지 읽히지 않았다.
   보기 전환은 하단 탭이 맡고, 이 줄은 조 선택만 맡는다. */
assert(
  /<header class="app-header">[\s\S]*?id="groupBar"[\s\S]*?<\/header>/.test(index),
  '내 조 선택 줄이 머리글 안에 없습니다.'
);
assert(
  !index.includes('calendarViewTabs') && !css.includes('.calendar-view-tabs'),
  '머리글 가운데에 있던 보기 전환 토글이 아직 남아 있습니다.'
);
assert(
  app.includes('function renderGroupBar()') && app.includes("$('groupBar').addEventListener"),
  '머리글에서 조를 고를 수 없습니다.'
);
assert(
  /\.group-bar\{[^}]*display:flex;[^}]*\}/.test(css) && !/\.group-bar\{[^}]*justify-content:(center|flex-end)/.test(css),
  '내 조 선택 줄이 왼쪽으로 붙어 있지 않습니다.'
);
/* 조 칩에 오늘 근무 색 점을 달아 조를 바꾸지 않고도 누가 뭘 하는지 보이게 한다. */
assert(
  css.includes('.group-chip i{') && app.includes('<i aria-hidden="true"></i>${group}조'),
  '조 칩에 오늘 근무 표시가 없습니다.'
);

/* ---------- 하단 탭: 한 화면을 길게 밀지 않고 네 갈래로 나눈다 (사용자 요청 2026-11-28) ---------- */
assert(
  index.includes('id="tabbar"')
    && ['calendar', 'groups', 'memo', 'info'].every(tab => index.includes(`data-tab="${tab}"`)),
  '하단 탭(달력 · 조 비교 · 메모 · 요약)이 없습니다.'
);
assert(
  app.includes("const TABS = ['calendar', 'groups', 'memo', 'info'];")
    && app.includes('function applyTab()')
    && app.includes('function selectTab('),
  '탭 전환 처리가 없습니다.'
);
assert(
  app.includes("localStorage.setItem(TAB_KEY") && app.includes("localStorage.getItem(CALENDAR_VIEW_KEY) === 'all' ? 'groups'"),
  '보고 있던 탭이 기억되지 않거나, 지난 버전의 전체 보기 설정을 이어받지 않습니다.'
);
assert(
  /\.tabbar\{[\s\S]*?position:fixed;[\s\S]*?\}/.test(css)
    && css.includes('--safe-bottom: env(safe-area-inset-bottom')
    && /\.app\{[\s\S]*?padding: 0 12px calc\(var\(--tabbar-h\)/.test(css),
  '하단 탭이 고정되지 않았거나 본문 아래를 가립니다.'
);
/* 달력 칸 높이는 하단 탭이 차지한 높이까지 빼야 아래가 잘리지 않는다. */
assert(
  /--cell-h: clamp\([^;]*var\(--tabbar-h\)/.test(css),
  '달력 칸 높이가 하단 탭 높이를 고려하지 않습니다.'
);
/* 영역마다 어느 탭에 속하는지 적혀 있어야 applyTab이 하나의 기준으로 숨길 수 있다. */
['singleCalendar', 'allGroupsCalendar', 'teamBoard', 'memoPanel', 'holidayPanel', 'summary', 'legend'].forEach(id => {
  assert(
    new RegExp(`id="${id}"[^>]*data-tab-panel="`).test(index),
    `${id} 영역이 어느 탭에 속하는지 적혀 있지 않습니다.`
  );
});
/* 달력 탭에는 달력만 둔다 — 공휴일·요약·범례가 함께 있으면 달력이 다시 밀린다. */
assert(
  (index.match(/data-tab-panel="calendar"/g) || []).length === 1,
  '달력 탭에 달력 말고 다른 영역이 들어가 있습니다.'
);
/* 메모가 몇 개인지 탭에서 바로 보이게 한다. */
assert(
  index.includes('id="memoTabBadge"') && app.includes("const badge = $('memoTabBadge');"),
  '메모 탭에 개수 배지가 없습니다.'
);

/* ---------- 설정에서도 내 조를 바꾼다 ---------- */
assert(
  index.includes('id="setGroupPick"') && app.includes('function renderGroupPick()'),
  '설정에서 내 조를 고를 수 없습니다.'
);
assert(
  app.includes("$('setGroupPick').addEventListener") && css.includes('.pick-group{'),
  '설정의 내 조 선택이 동작하지 않습니다.'
);
assert(
  /renderSettings\(\)\{[\s\S]{0,120}renderGroupPick\(\);/.test(app),
  '설정을 열 때 내 조 선택이 현재 값으로 그려지지 않습니다.'
);

/* ---------- 화면 테마(밝게 · 어둡게 · 자동) ---------- */
assert(
  css.includes(':root[data-theme="dark"]{') && css.includes('color-scheme: dark;'),
  '어두운 화면 팔레트가 없습니다.'
);
/* 머리 스크립트가 첫 칠하기 전에 테마를 정하지 않으면 어두운 화면이 흰색으로 번쩍인다. */
assert(
  /<head>[\s\S]*?document\.documentElement\.dataset\.theme[\s\S]*?<\/head>/.test(index)
    && index.includes("localStorage.getItem('shiftcal.theme')"),
  '첫 칠하기 전에 테마를 정하는 머리 스크립트가 없습니다.'
);
assert(
  index.includes('id="setThemePick"') && app.includes('function renderThemePick()')
    && app.includes("$('setThemePick').addEventListener"),
  '설정에서 화면 테마를 고를 수 없습니다.'
);
assert(
  app.includes("prefers-color-scheme: dark") && app.includes("if(themeMode() === 'auto') applyTheme();"),
  "'자동'일 때 기기 설정 변화를 따라가지 않습니다."
);
assert(
  app.includes('meta[name="theme-color"]'),
  '테마를 바꿔도 브라우저 주소창 색이 그대로입니다.'
);
/* 색을 토큰으로 돌리지 않고 박아 두면 어두운 화면에서 흰 상자가 그대로 남는다.
   흰 바탕이 허용되는 곳은 QR 한 군데뿐이다. */
const whiteBackgrounds = css
  .split(/\r?\n/)
  .filter(line => /background:\s*#fff\b/i.test(line) && !/QR/.test(line));
assert(
  whiteBackgrounds.length === 1 && /172px/.test(whiteBackgrounds[0]),
  `어두운 화면에서 흰색으로 남는 바탕이 있습니다: ${whiteBackgrounds.join(' / ')}`
);
/* QR 만은 흰 바탕을 지켜야 카메라가 읽는다. */
assert(
  /\.sync-qr svg\{[\s\S]*?background:#fff;/.test(css),
  'QR 바탕이 흰색이 아니면 카메라가 읽지 못합니다.'
);

/* ---------- 달력을 좌우로 밀어 달 넘기기 (사용자 신고 2026-11-28: 폰에서 안 밀림) ----------
   세 가지가 각각 혼자서도 제스처를 막을 수 있다. 셋 다 지킨다. */
assert(app.includes('swipeGuardUntil'), '달력을 좌우로 밀어 달을 넘길 수 없습니다.');

/* 1) 미는 곳 — 달력 카드만이 아니라 월 제목 줄에서도 받아야 한다. */
const swipeZone = (app.match(/SWIPE_ZONE\s*=\s*'([^']+)'/) || [])[1];
assert(swipeZone, '스와이프를 받는 영역(SWIPE_ZONE)이 정의되어 있지 않습니다.');
assert(
  swipeZone.includes('.month-nav') && swipeZone.includes('#singleCalendar'),
  `달 제목 줄에서 밀면 반응하지 않습니다: ${swipeZone}`
);

/* 2) 기울기 — 엄지로 미는 자국은 호라서, 가로가 세로의 몇 배여야 한다는 조건을 두면
      현실적인 궤적(가로 150·세로 110)이 걸러진다. 가로가 세로보다 길면 받는다. */
assert(
  !/Math\.abs\(dy\)\s*\*\s*[\d.]+/.test(app),
  '스와이프 판정이 세로 이동에 배수를 곱해 비교합니다 — 엄지로 그리는 호가 거부됩니다.'
);
assert(
  app.includes('Math.abs(dx) > Math.abs(dy)'),
  '가로가 세로보다 길면 받는 판정이 아닙니다.'
);
const swipeMin = Number((app.match(/SWIPE_MIN\s*=\s*(\d+)/) || [])[1]);
assert(
  swipeMin > 0 && swipeMin <= 50,
  `스와이프 최소 거리가 깁니다(${swipeMin}px) — 짧게 미는 사람은 못 넘깁니다.`
);

/* 3) touch-action — 기본값이면 브라우저가 제스처를 스크롤로 가져가고,
      가져가는 순간 pointermove 가 끊겨 스와이프가 통째로 사라진다. */
['.month-nav{', '.calendar{'].forEach(selector => {
  const block = css.slice(css.indexOf(selector), css.indexOf('}', css.indexOf(selector)));
  assert(
    css.includes(selector) && /touch-action:\s*pan-y/.test(block),
    `${selector} 에 touch-action: pan-y 가 없습니다 — 폰에서 가로로 밀어도 반응하지 않습니다.`
  );
});

/* 넘길지 말지는 손을 뗄 때 정한다 — 터치에서 중간 pointermove 가 묶여 오기도 하고,
   미는 도중에 달을 바꾸면 따라오던 달력이 손가락 밑에서 튄다. */
assert(
  /addEventListener\('pointerup',\s*endSwipe\)/.test(app)
  && /const endSwipe\s*=/.test(app),
  '손을 뗄 때 스와이프를 판정하지 않습니다.'
);
assert(
  /addEventListener\('pointercancel',[\s\S]{0,60}endSwipe/.test(app),
  '브라우저가 제스처를 가져갔을 때 달력이 밀린 채로 남습니다.'
);

/* ---------- 미는 동안 달력이 손가락을 따라온다 ---------- */
assert(
  /const slide\s*=\s*\(x,\s*ms\)/.test(app) && app.includes('translateX('),
  '미는 동안 달력이 손가락을 따라오지 않습니다.'
);
assert(
  app.includes('commitSwipe('),
  '달을 넘길 때 빠졌다 들어오는 움직임이 없습니다.'
);
/* 모션을 줄여 달라고 한 사람에게는 애니메이션 없이 달만 바뀌어야 한다. */
assert(
  /prefers-reduced-motion/.test(app) && /reduceMotion\(\)\)\{\s*stepMonth/.test(app),
  '모션 줄이기 설정을 켠 사람에게도 애니메이션이 재생됩니다.'
);
assert(
  /prefers-reduced-motion/.test(css),
  'style.css 에 모션 줄이기 대응이 없습니다.'
);
/* 카드가 잘라 주지 않으면 민 날짜판이 카드 밖으로 비어져 나온다. */
assert(
  /\.calendar\{[^}]*overflow:\s*hidden/.test(css),
  '.calendar 가 민 날짜판을 잘라 주지 않습니다.'
);
/* 애니메이션이 끝나면 인라인 스타일을 비워야 다음 렌더가 끌려가지 않는다. */
assert(
  app.includes("el.style.transform = '';") && app.includes("el.style.opacity = '';"),
  '애니메이션이 끝난 뒤 달력에 인라인 위치가 남습니다.'
);
/* 민 직후의 click 은 통째로 막는다(달력 칸이 열리거나 달이 두 번 넘어가지 않게). */
const clickGuard = (app.match(
  /addEventListener\('click',\s*\(e\)=>\{[\s\S]*?\},\s*true\)/
) || [])[0];
assert(
  clickGuard && clickGuard.includes('swipeGuardUntil') && clickGuard.includes('stopPropagation()'),
  '민 직후의 click 을 막지 않아 날짜가 열리거나 달이 두 번 넘어갑니다.'
);
/* 막는 범위는 민 자리 안으로 한정해야 한다 — 화면 전체를 막으면 밀고 나서 바로
   하단 탭을 누른 손가락이 무시된다(실제로 그렇게 되는 것을 보고 좁혔다). */
assert(
  clickGuard.includes('closest(SWIPE_ZONE)'),
  '민 직후 화면 전체의 click 을 막고 있습니다 — 하단 탭이 눌리지 않습니다.'
);

/* ---------- 칸 메모: 칸을 키운 만큼 더 보여 준다 (사용자 신고 2026-11-28) ---------- */
const cellMemoTag = (app.match(/<span class="cell-memo[\s\S]{0,200}?<\/span>/) || [])[0] || '';
assert(
  cellMemoTag.includes('escapeHtml(memo)') && !/memoPreview\(/.test(cellMemoTag),
  '달력 칸 메모가 글자 수로 잘려 들어갑니다 — 칸을 키운 만큼 보여 줘야 합니다.'
);
assert(
  css.includes('-webkit-line-clamp:var(--memo-lines, 2);') && app.includes('function syncMemoLines()'),
  '칸 메모 줄 수가 칸 높이를 따라가지 않습니다.'
);
assert(
  /new ResizeObserver\(\(\)=> syncMemoLines\(\)\)/.test(app),
  '화면 크기가 바뀔 때 메모 줄 수를 다시 세지 않습니다.'
);
/* 메모 탭은 메모를 읽는 자리다 — 한 줄로 자르면 안 된다. */
assert(
  /\.memo-text\{[^}]*white-space:pre-wrap;/.test(css) && !/\.memo-text\{[^}]*white-space:nowrap;/.test(css),
  '메모 탭의 메모가 아직 한 줄로 잘립니다.'
);
/* 달력 한 칸 높이는 화면 높이를 따라간다(작은 폰은 한계값까지만). */
assert(
  css.includes('--cell-h: clamp(') && css.includes('100dvh') && css.includes('var(--rows)'),
  '달력 칸 높이가 화면 높이와 그 달의 줄 수를 따라가지 않습니다.'
);
assert(
  app.includes("gridEl.style.setProperty('--rows', Math.ceil((startDow + daysInMonth) / 7));"),
  '그 달이 쓰는 줄 수를 달력에 알려주지 않아 5줄 달에서 아래가 남습니다.'
);
/* 근무 칩이 메모 자리까지 늘어나면 안 된다(사용자 요청 2026-11-26). */
assert(
  !css.includes('.cell:not(.has-memo) .badge{'),
  '근무 칩이 메모 영역까지 침범하고 있습니다.'
);
/* '오늘 배치'는 조 비교 탭의 머리 카드다 — 달력 아래에 어정쩡하게 놓여 있지 않아야 한다.
   (사용자 지적 2026-11-28: 하단 5개 조 위치가 애매하다) */
assert(
  /id="teamBoard"[^>]*data-tab-panel="groups"/.test(index),
  '오늘 배치가 조 비교 탭에 들어가 있지 않습니다.'
);
assert(
  index.indexOf('id="teamBoard"') < index.indexOf('id="allGroupsCalendar"'),
  '조 비교 탭에서 오늘 배치가 월간 비교표보다 아래에 있습니다.'
);
assert(
  app.includes('<span class="sh-hol">🔴 ${escapeHtml(hol)}</span>'),
  '날짜 상세창에서 공휴일명을 확인할 수 없습니다.'
);
/* 날짜 줄은 날짜를 가운데 두고, 태그·패밀리데이는 그 위에 띄운다
   (예전의 3칸 고정 행 구조는 갤럭시 캘린더식으로 바꾸면서 없앴다). */
const topRule = css.slice(css.indexOf('.cell-top{'), css.indexOf('}', css.indexOf('.cell-top{')));
assert(
  /grid-template-columns:\s*1fr auto 1fr/.test(topRule),
  '날짜가 칸 가운데에 놓이지 않습니다.'
);
const dnumRule = css.slice(css.indexOf('.dnum{'), css.indexOf('}', css.indexOf('.dnum{')));
assert(/grid-column:\s*2/.test(dnumRule), '날짜가 가운데 칸에 있지 않습니다.');
/* 표시를 날짜 위에 띄우면 두 자리 날짜를 덮는다 — 20일에서 '패데'가 날짜를 가렸다.
   양옆 칸에 각각 둬서 겹치지 않게 한다. */
const tagRule = css.slice(css.indexOf('.cell-tag{'), css.indexOf('}', css.indexOf('.cell-tag{')));
const famRule = css.slice(css.indexOf('.fam-mark{'), css.indexOf('}', css.indexOf('.fam-mark{')));
assert(/grid-column:\s*3/.test(tagRule), '정산 태그가 날짜를 덮습니다.');
assert(/grid-column:\s*1/.test(famRule), '패밀리데이 표시가 날짜나 태그를 덮습니다.');
assert(
  !css.includes('border-left:2px solid rgba(182,107,22,.58)'),
  '달력 메모에 장식성 세로선이 다시 생겼습니다.'
);
assert(
  !css.includes('box-shadow:inset 3px 0 0 #4d9b8f'),
  '공동 메모 입력창에 장식성 세로선이 다시 생겼습니다.'
);
assert(
  index.includes('data-tab="groups"') && index.includes('id="allGroupsGrid"'),
  '전체 조 한눈에 보기의 화면 구조가 없습니다.'
);
assert(
  app.includes('function renderAllGroupsCalendar()') && app.includes('GROUPS.map(group=>'),
  'A/B/C/D 4행 가로 비교표 렌더링이 없습니다.'
);
assert(
  !index.includes('id="groupTabs"') && !index.includes('id="todayBanner"'),
  '예전의 중복된 내 조 선택 또는 오늘 근무 영역이 남아 있습니다.'
);
assert(
  index.includes('id="teamBoard"') && app.includes("$('teamBoard').addEventListener"),
  'A/B/C/D 오늘 배치에서 조를 선택하는 기능이 없습니다.'
);
assert(
  css.includes('grid-template-rows:28px repeat(var(--rows, 5), 68px);')
    && app.includes("grid.style.setProperty('--rows', GROUPS.length);"),
  '조별 비교표의 행 수가 조 개수를 따라가지 않습니다.'
);
assert(
  app.includes('<b>오늘 · ${todayLabel}</b>'),
  'A/B/C/D 오늘 배치 머리글에 오늘 날짜가 없습니다.'
);
assert(
  app.includes('class="team-time" title="${escapeHtml(timeText(t))}">${escapeHtml(compactTime(t))}')
    && app.includes('function compactTime(t)'),
  '선택한 조 카드에 오늘 근무 시간이 없습니다. (좁은 칸용 짧은 꼴 + 전체는 title)'
);

/* ---------- 오늘 배치: 한 줄에 다섯 조 · 스르륵 접기 ---------- */
assert(
  !/@media[^{]*\{\s*\.team-grid\{[^}]*grid-template-columns/.test(css),
  '좁은 화면에서 조 카드가 여러 줄로 접히고 있습니다.'
);
assert(
  css.includes('.team-grid-wrap{') && css.includes('grid-template-rows:0fr'),
  '오늘 배치가 높이 전환 없이 즉시 사라집니다(스르륵 접히지 않습니다).'
);
assert(
  app.includes('/* 다시 그리지 않고 클래스만 바꾼다')
    && app.includes("if(toggle) toggle.setAttribute('aria-expanded'"),
  '접을 때 다시 그려서 전환이 보이지 않습니다.'
);
assert(
  css.includes('@media (prefers-reduced-motion: reduce)'),
  '움직임을 줄이도록 설정한 사람을 위한 처리가 없습니다.'
);
assert(
  app.includes('const GROUPS = [OFFICE_GROUP, ...SHIFT_GROUPS];'),
  '기본 조(O조)가 첫 번째 자리에 있지 않습니다.'
);
assert(
  !app.includes('<b>${BASE_DATE} 기준</b>'),
  '오늘 배치 머리글에 과거 기준일이 남아 있습니다.'
);
assert(!css.includes('.today-banner') && !css.includes('.tb-time'), '삭제된 오늘 배너 CSS가 남아 있습니다.');
assert(index.includes('ver 2026.11.28'), '화면 버전 날짜가 2026.11.28으로 갱신되지 않았습니다.');
assert(!index.includes('ver 2026.11.26') && !index.includes('ver 2026.08.03'), '화면에 이전 버전 날짜가 남아 있습니다.');

/* ---------- 오늘 배치: 접고 펼치기 ---------- */
assert(
  app.includes('function toggleTeamBoard()') && app.includes("id=\"teamToggle\""),
  '오늘 배치를 접고 펼치는 버튼이 없습니다.'
);
assert(
  app.includes("localStorage.setItem(TEAM_BOARD_KEY"),
  '오늘 배치를 접어 둔 상태가 다음에 열 때까지 기억되지 않습니다.'
);

/* ---------- 기간 시트도 보기 전용을 따른다 ---------- */
assert(
  app.includes("function openRangeSheet(a, b){") && /function openRangeSheet[\s\S]{0,1200}const ro = !canEdit\(\);/.test(app),
  '기간 시트가 보기 전용 여부를 보지 않습니다.'
);
assert(
  /function openRangeSheet[\s\S]{0,2200}\$\('btnRevert'\)\.hidden = ro;/.test(app),
  '보기 전용인데도 기간 시트의 지우기 버튼이 열려 있습니다.'
);
assert(
  app.includes("if(!canEdit()) return;   // 보기 전용은 근무표를 지울 수 없다"),
  '되돌리기 버튼 처리에 권한 가드가 없습니다.'
);
assert(
  app.includes('function clearRange(group, days)') && app.includes("Sync.saveMemo(group, ds, '')"),
  '기간 되돌리기가 지운 메모를 공유방에 알리지 않습니다.'
);
assert(
  sync.includes('function scheduleMemoRetry()') && sync.includes('permission-denied'),
  '메모 업로드가 실패했을 때 다시 시도하는 처리가 없습니다.'
);

/* ---------- 메모를 쓰는 중에는 입력칸을 건드리지 않는다 ---------- */
assert(
  sync.includes('function typingMemo()') && sync.includes('if(typingMemo()) return;'),
  '메모 입력 중 원격 변경이 입력칸을 덮어쓰는 것을 막는 처리가 없습니다.'
);
assert(
  app.includes('if(memoBox.value !== memoText) memoBox.value = memoText;'),
  '값이 같은데도 입력칸을 다시 채워 커서가 끝으로 튑니다.'
);

/* ---------- 공유방 이름: 카카오 로그인 대신 직접 입력 ---------- */
assert(
  app.includes('id="syncNameInput"') && app.includes('id="syncNameSave"'),
  '공유방에 표시할 이름을 직접 입력하는 칸이 없습니다.'
);
assert(app.includes('function saveDisplayName('), '입력한 이름을 저장하는 처리가 없습니다.');
assert(
  !app.includes('kakaoIdentity') && !app.includes('btn-kakao-login'),
  '카카오 로그인 카드가 앱 화면에 아직 남아 있습니다.'
);
assert(
  !css.includes('.kakao-login-card') && !css.includes('.kakao-identity'),
  '카카오 로그인 카드 CSS가 남아 있습니다.'
);
assert(css.includes('.name-card'), '이름 입력 카드 스타일이 없습니다.');
assert(
  app.includes('typeof bridge.shareToKakao') && css.includes('.kakao-mark'),
  '카카오톡 초대 공유 기능이 사라졌습니다.'
);
assert(
  sync.includes("PROFILE_KEY = 'shiftcal.profile'") && sync.includes('saveProfileName('),
  '입력한 이름이 기기에 저장되지 않습니다.'
);
assert(
  !app.includes('!androidBridge() || !window.Sync || !Sync.isOn()'),
  '참여자 목록이 아직 Android 앱에서만 보입니다.'
);

/* ---------- 화면 가장자리 띠 (사용자 신고 2026-11-28: 갤럭시에서 '공유중' 라벨에 달력이 잘림) ----------
   달력 칸 높이를 100dvh 에서 끌어오면서 상태표시줄이 덮는 두께를 빼지 않으면,
   그 띠가 두꺼워질 때(화면 공유·녹화 중) 달력 아래가 화면 밖으로 밀린다. */
assert(
  /--safe-top:\s*env\(safe-area-inset-top/.test(css)
  && /--safe-bottom:\s*env\(safe-area-inset-bottom/.test(css),
  '화면 가장자리 띠 두께에 이름이 붙어 있지 않습니다.'
);
const cellHeightRules = css.split(/\r?\n/).filter(line => /--cell-h:\s*clamp\(/.test(line));
assert(cellHeightRules.length === 2, `--cell-h 선언이 2개가 아닙니다: ${cellHeightRules.length}`);
cellHeightRules.forEach(rule => assert(
  rule.includes('var(--safe-top)') && rule.includes('var(--safe-bottom)'),
  `달력 칸 높이가 화면 가장자리 띠를 빼지 않습니다 — 공유중 라벨이 뜨면 아래가 잘립니다: ${rule.trim()}`
));
assert(
  !/env\(safe-area-inset-(top|bottom)\)/.test(css.replace(/--safe-(top|bottom):[^;]+;/g, '')),
  '가장자리 띠를 토큰 말고 직접 읽는 곳이 남아 있습니다 — 두 곳의 값이 어긋납니다.'
);

/* ---------- 며칠에 걸친 일정 (사용자 요청 2026-11-28) ----------
   1월 1일~12일 해외여행처럼 이어진 일정은 칸마다 따로 뜨지 않고 한 띠로 보여야 한다. */
assert(app.includes('function memoRunAt('), '이어진 메모를 알아보는 처리가 없습니다.');
assert(
  app.includes('memo-run') && app.includes('joins-left') && app.includes('joins-right'),
  '이어진 일정이 띠로 이어지지 않습니다.'
);
/* 가운데 칸에까지 같은 글을 되풀이하면 이어진 것으로 보이지 않는다. */
assert(
  app.includes("showsText ? escapeHtml(memo) : ''"),
  '이어진 일정의 가운데 칸에도 같은 글이 되풀이됩니다.'
);
assert(
  /dateStr === run\.start \|\| dow === 0/.test(app),
  '주가 바뀌는 칸에서 일정 이름을 다시 적지 않습니다.'
);
/* 띠가 칸 사이 틈을 건너가지 못하면 끊겨 보인다. */
const bandRules = css.slice(css.indexOf('.cell-memo.memo-run{'), css.indexOf('.cell-memo-slot{'));
assert(
  /z-index:\s*1/.test(bandRules)
  && /margin-left:\s*calc\(-1/.test(bandRules)
  && /margin-right:\s*calc\(-1/.test(bandRules),
  '이어진 띠가 칸 사이에서 끊깁니다(음수 여백과 z-index 가 필요합니다).'
);
/* 메모 탭에서도 한 줄로 묶여야 한다. */
assert(
  app.includes('memo-span') && /shortDateText\(run\.start\)/.test(app),
  '메모 탭에서 여러 날짜리 일정이 날마다 따로 나열됩니다.'
);

/* ---------- 줄과 간격 (사용자 의견 2026-11-28) ----------
   "줄을 쳐주면 좋을듯", "칩이 둥글어서 날짜 사이가 뜬다 — 미세하게 떨어진 것처럼" */
const gridRule = css.slice(css.indexOf('.grid{'), css.indexOf('.cell{'));
assert(
  /repeating-linear-gradient/.test(gridRule) && gridRule.includes('var(--cell-gap)'),
  '주 단위 가로줄이 없습니다 — 글씨가 허공에 뜬 것처럼 보입니다.'
);
/* 세로 칸 구분선 — 칸 하나의 간격은 (전체 너비 + 칸 사이 간격) / 7 이다. */
assert(
  /background-size:\s*calc\(\(100% \+ var\(--cell-gap\)\) \/ 7\)/.test(gridRule),
  '세로 칸 구분선이 없거나 칸 너비와 어긋납니다.'
);
assert(
  /background-position:\s*-1px 0/.test(gridRule),
  '맨 왼쪽에 줄이 남아 달력이 상자처럼 보입니다.'
);
assert(
  /border-bottom:\s*1px solid var\(--line\)/.test(
    css.slice(css.indexOf('.weekdays{'), css.indexOf('.wd{'))
  ),
  '요일 줄 아래 선이 없습니다.'
);
const cellGap = Number((css.match(/--cell-gap:\s*(\d+)px/) || [])[1]);
assert(cellGap > 0 && cellGap <= 2, `날짜 사이가 벌어져 있습니다: ${cellGap}px`);
/* 칩 모서리가 둥글면 칸 사이가 더 떠 보인다 — 각지게 둔다. */
[['.badge{', 4], ['.chip-hol{', 3], ['.cell-memo{', 3]].forEach(([sel, max]) => {
  const rule = css.slice(css.indexOf(sel), css.indexOf('}', css.indexOf(sel)));
  const radius = Number((rule.match(/border-radius:\s*([\d.]+)px/) || [])[1]);
  assert(
    radius > 0 && radius <= max,
    `${sel} 모서리가 둥급니다(${radius}px) — 날짜 사이가 떠 보입니다.`
  );
});
/* 띠가 칸 밖으로 나가는 양은 칸 간격·여백에서 끌어와야 한다.
   숫자로 박아 두면 간격을 바꾼 날 띠가 끊기거나 겹친다. */
assert(
  /margin-left:\s*calc\(-1 \* \(var\(--cell-gap\) \+ var\(--cell-pad-x\)\)\)/.test(css),
  '이어진 띠의 번짐 폭이 칸 간격과 따로 놉니다.'
);

/* ---------- 머리글 한 줄: 로고·이름 · 내 조 · 설정 (사용자 제안 2026-12-04) ----------
   조 다섯 개를 늘어놓으면 이름·설정과 한 줄에 못 들어가 끝 조가 밀려났다.
   칩 하나만 두고 누르면 다음 조로 넘긴다(홈 화면 위젯과 같은 방식). */
assert(
  app.includes('function groupAfter('),
  '조 칩을 눌러 다음 조로 넘기는 처리가 없습니다.'
);
assert(
  /GROUPS\[\(i \+ 1\) % GROUPS\.length\]/.test(app),
  '마지막 조에서 처음 조로 돌아오지 않습니다.'
);
const barRender = app.slice(app.indexOf('function renderGroupBar()'), app.indexOf('function applyTab()'));
assert(
  !/GROUPS\.map\(/.test(barRender) && barRender.includes('data-cycle-to'),
  '머리글에 조가 여러 개 나열됩니다 — 이름·설정과 한 줄에 들어가지 않습니다.'
);
assert(
  barRender.includes('chip-next'),
  '누르면 다음 조로 간다는 표시가 없습니다.'
);
/* 한 번에 원하는 조로 가는 길은 설정에 남아 있어야 한다. */
assert(
  app.includes('function renderGroupPick()') && index.includes('id="setGroupPick"'),
  '설정에서 조를 바로 고를 수 없습니다 — 칩만으로는 네 번 눌러야 합니다.'
);
/* 앱 이름과 로고는 머리글 한 줄 안에 있어야 한다(제 줄을 차지하면 달력이 줄어든다). */
const headerTop = index.slice(index.indexOf('<div class="header-top">'), index.indexOf('</header>'));
['brand-logo', '교대캘린더', 'id="groupBar"', 'id="btnSettings"'].forEach(part => assert(
  headerTop.includes(part),
  `머리글 한 줄에 ${part} 가 없습니다.`
));

console.log('달력 카드 정보 구조 검사 통과');
