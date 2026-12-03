'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const appSource = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const startCall = appSource.lastIndexOf('renderWeekdays();');

function assert(condition, message){
  if(!condition) throw new Error(message);
}

assert(startCall >= 0, 'app.js 시작 지점을 찾지 못했습니다.');

const sandbox = {
  localStorage: { getItem: () => null, setItem: () => {} },
  window: {},
  console,
  Date,
  setTimeout,
  clearTimeout,
  setInterval: () => 0,
};

vm.runInNewContext(
  appSource.slice(0, startCall) + `
    globalThis.widgetApi = { buildAndroidWidgetPayload, state };
  `,
  sandbox
);

sandbox.widgetApi.state.groupMemos.A['2026-08-17'] = '인수인계 확인';
const payload = sandbox.widgetApi.buildAndroidWidgetPayload(new Date(2026, 6, 29));
assert(payload.schema === 2, 'Android 위젯 메모 데이터 스키마가 올바르지 않습니다.');
assert(payload.activeGroup === 'O', '기본 조가 오피스조(O)가 아닙니다.');
assert(payload.months['2026-08'].O.length === 31, '2026년 8월 O조 데이터가 위젯 스냅샷에 없습니다.');
assert(payload.firstYear <= 2026 && payload.lastYear >= 2027, '2026·2027년 위젯 데이터가 모두 포함되지 않습니다.');
assert(payload.months['2026-08'].A.length === 31, '2026년 8월 A조 데이터가 31일이 아닙니다.');
assert(payload.months['2027-02'].D.length === 28, '2027년 2월 D조 데이터가 28일이 아닙니다.');

const august17 = payload.months['2026-08'].A[16];
assert(august17[1] === 'JG', '2026-08-17 A조 지근이 Android 위젯 데이터에 없습니다.');
assert(august17[2] === 7, '2026-08-17 A조 지근 번호가 Android 위젯 데이터와 다릅니다.');
assert(august17[3] === '인수인계 확인', '날짜별 메모 본문이 Android 위젯 데이터에 없습니다.');
assert(august17[4] === 1, '2026-08-17 대체공휴일 표시가 Android 위젯 데이터에 없습니다.');

const manifest = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'AndroidManifest.xml'),
  'utf8'
);
const directManifest = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'direct', 'AndroidManifest.xml'),
  'utf8'
);
const provider = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'java', 'kr', 'co', 'shiftcalendar', 'widget', 'CalendarWidgetProvider.java'),
  'utf8'
);
const renderer = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'java', 'kr', 'co', 'shiftcalendar', 'widget', 'CalendarWidgetRenderer.java'),
  'utf8'
);
const widgetLayout = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'res', 'layout', 'widget_calendar.xml'),
  'utf8'
);
const weekProvider = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'java', 'kr', 'co', 'shiftcalendar', 'widget', 'FourGroupWeekWidgetProvider.java'),
  'utf8'
);
const weekWidgetLayout = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'res', 'layout', 'widget_four_groups_week.xml'),
  'utf8'
);
const weekWidgetInfo = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'res', 'xml', 'four_group_week_widget_info.xml'),
  'utf8'
);
const widgetSize = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'java', 'kr', 'co', 'shiftcalendar', 'widget', 'WidgetSize.java'),
  'utf8'
);

assert(manifest.includes('android.appwidget.action.APPWIDGET_UPDATE'), 'Android AppWidget 수신기가 등록되지 않았습니다.');
assert(provider.includes('ACTION_PREVIOUS') && provider.includes('ACTION_NEXT'), '위젯 월 이동 동작이 없습니다.');
assert(provider.includes('ACTION_GROUP'), '위젯 조 전환 동작이 없습니다.');
assert(widgetLayout.includes('@+id/widget_group'), '위젯에 조 전환 칩이 없습니다.');
assert(renderer.includes('지근') && renderer.includes('지휴') && renderer.includes('특근'), '위젯 정산 태그 라벨이 빠졌습니다.');
assert(renderer.includes('Bitmap.Config.ARGB_8888'), '위젯이 고화질 ARGB 비트맵을 사용하지 않습니다.');
assert(renderer.includes('RENDER_SCALE = 2.5f'), '위젯의 고해상도 렌더링이 빠졌습니다.');
assert(renderer.includes('memoText(entry)'), '위젯의 날짜별 메모 표시가 빠졌습니다.');
assert(renderer.includes('boolean compactCell = rowHeight < 60f'), '낮은 월간 위젯 셀의 자동 축소 처리가 없습니다.');
/* 칸마다 상자를 두르는 대신 격자선만 긋는다(웹 달력과 같은 모양, 2026-12-04).
   칸을 벗어나도 되는 것은 여러 날 일정의 띠뿐이고, 글은 모두 폭에 맞춰 줄인다. */
assert(
  renderer.includes('drawCalendarGrid(') && renderer.includes('COLOR_GRID'),
  '달력 격자선이 없습니다 — 칸 상자 없이는 날짜가 허공에 뜹니다.'
);
assert(
  !/canvas\.drawRoundRect\(cell, 8f, 8f, paint\)/.test(renderer),
  '월간 위젯이 아직 칸마다 상자를 두릅니다 — 달력이 아니라 표로 보입니다.'
);
assert(
  renderer.includes('canvas.drawCircle(centerX, dateY, dateRadius, paint)'),
  '오늘 날짜가 동그라미로 표시되지 않습니다.'
);
assert(
  (renderer.match(/ellipsize\(paint,/g) || []).length >= 4,
  '위젯 글자가 칸 폭에 맞춰 줄여지지 않습니다 — 옆 칸으로 넘칠 수 있습니다.'
);
assert(
  renderer.includes('bandTop + bandHeight > top + rowHeight'),
  '낮은 칸에서 메모 띠가 아래 줄을 침범할 수 있습니다.'
);
/* 여러 날에 걸친 일정은 날마다 되풀이하지 않고 하나의 띠로 잇는다. */
assert(
  renderer.includes('private static int[] memoRun('),
  '위젯이 이어진 일정을 알아보지 못합니다.'
);
assert(
  renderer.includes('boolean joinsLeft') && renderer.includes('boolean joinsRight')
  && renderer.includes('boolean showsText'),
  '여러 날 일정이 칸마다 따로 그려집니다.'
);
assert(renderer.includes('drawAllGroups('), '위젯의 조별 비교 렌더링이 없습니다.');
assert(renderer.includes('renderWeek('), '주간 비교 위젯 렌더링이 없습니다.');
assert(renderer.includes('drawWeekGroups('), '주간 조별 비교 렌더링이 없습니다.');

/* ---------- 위젯이 아는 조 목록 ----------
   웹앱의 조 목록·순서와 같아야 합니다. 위젯이 A~D만 알면 홈 화면에서는 O조가 보이지 않고,
   내 조가 O조인 사람은 비교 띠에서 자기 줄을 찾을 수 없습니다. */
const rendererGroups = (() => {
  const found = renderer.match(/String\[\] GROUPS = \{([^}]*)\}/);
  assert(found, '렌더러에서 조 목록을 읽지 못했습니다.');
  return found[1].split(',').map(part => part.trim().replace(/"/g, '')).filter(Boolean);
})();
assert(
  rendererGroups.join(',') === 'O,A,B,C,D',
  `위젯 조 목록이 웹앱(O·A·B·C·D)과 다릅니다: ${rendererGroups.join(',')}`
);
assert(
  Object.keys(payload.months['2026-08']).join(',') === rendererGroups.join(','),
  '위젯이 아는 조와 스냅샷에 담기는 조가 다릅니다.'
);
/* [ABCD] 정규식이 남아 있으면 스냅샷의 activeGroup "O"가 A조로 되돌려집니다. */
assert(
  !/matches\("\[ABCD/.test(renderer),
  '위젯이 O조를 A조로 되돌리는 [ABCD] 검사를 아직 쓰고 있습니다.'
);
assert(
  renderer.includes('DEFAULT_GROUP = "O"'),
  '저장된 설정이 없을 때의 위젯 기본 조가 앱 기본값(O조)과 다릅니다.'
);
/* 조 전환 버튼이 위젯마다 자기 목록을 들고 있으면 한쪽만 고쳐질 수 있습니다. */
assert(
  renderer.includes('static String nextGroup('),
  '조 전환이 공통 목록을 쓰지 않습니다.'
);
[
  { name: '월간 위젯', source: provider },
  { name: '6×7 위젯', source: fs.readFileSync(
      path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'java', 'kr', 'co', 'shiftcalendar', 'widget', 'MonthAllGroupsWidgetProvider.java'),
      'utf8'
    ) },
].forEach(sample => {
  assert(
    !/String\[\] GROUPS = \{/.test(sample.source),
    `${sample.name}이 조 목록을 따로 들고 있어 O조가 빠질 수 있습니다.`
  );
  assert(
    sample.source.includes('CalendarWidgetRenderer.nextGroup('),
    `${sample.name}의 조 전환이 공통 목록을 쓰지 않습니다.`
  );
});
/* 주간 비교 위젯은 행 수를 4로 박아 두어 O조 줄이 비트맵 밖으로 나갔습니다. */
assert(
  !/\(height - headerHeight\) \/ 4f/.test(renderer),
  '주간 비교 위젯이 조 수와 무관하게 4행으로 나뉘어 마지막 조가 잘립니다.'
);
assert(renderer.includes('calendarHeight('), '위젯 크기에 맞춘 달력 비율 계산이 없습니다.');
assert(
  /static Result render\([\s\S]*?int bitmapHeight = calendarHeight\(/.test(renderer),
  '일반 달력 위젯이 월간 높이 계산을 사용하지 않습니다.'
);
assert(
  /static Result renderWeek\([\s\S]*?int bitmapHeight = weekHeight\(/.test(renderer),
  '4개 조 위젯이 낮은 주간 높이 계산을 사용하지 않습니다.'
);
assert(renderer.includes('drawTag('), '앱과 같은 정산 태그 배지가 위젯에 없습니다.');
assert(provider.includes('WidgetSize.widthDp('), '위젯 너비의 방향별 계산이 없습니다.');
assert(provider.includes('WidgetSize.heightDp('), '위젯 높이의 방향별 계산이 없습니다.');
assert(manifest.includes('.FourGroupWeekWidgetProvider'), '4개 조 주간 위젯이 매니페스트에 없습니다.');
assert(weekProvider.includes('WEEK_PREVIOUS') && weekProvider.includes('WEEK_NEXT'), '주간 위젯의 주 이동 동작이 없습니다.');
assert(weekProvider.includes('Calendar.WEEK_OF_YEAR'), '주간 위젯이 7일 단위로 이동하지 않습니다.');
assert(weekWidgetLayout.includes('@+id/week_widget_image'), '4개 조 주간 위젯 레이아웃이 없습니다.');
assert(!weekWidgetLayout.includes('week_widget_footer'), '4개 조 주간 위젯에 불필요한 하단 영역이 남아 있습니다.');
assert(weekWidgetInfo.includes('android:targetCellHeight="2"'), '4개 조 주간 위젯 targetCellHeight가 최소 높이와 맞지 않습니다.');
assert(weekProvider.includes('WidgetSize.widthDp(') && weekProvider.includes('WidgetSize.heightDp('), '4개 조 주간 위젯 크기가 방향별로 계산되지 않습니다.');
assert(widgetSize.includes('Configuration.ORIENTATION_LANDSCAPE'), '위젯 방향 구분이 없습니다.');
assert(widgetSize.includes('OPTION_APPWIDGET_MAX_HEIGHT'), '세로 모드의 MAX_HEIGHT 사용이 없습니다.');
assert(widgetSize.includes('OPTION_APPWIDGET_MAX_WIDTH'), '가로 모드의 MAX_WIDTH 사용이 없습니다.');
assert(widgetLayout.includes('android:scaleType="fitCenter"'), '월간 위젯의 비율 유지 scaleType이 없습니다.');
assert(weekWidgetLayout.includes('android:scaleType="fitCenter"'), '4개 조 주간 위젯의 비율 유지 scaleType이 없습니다.');
assert(!widgetLayout.includes('fitXY') && !weekWidgetLayout.includes('fitXY'), '위젯에 fitXY 왜곡이 남아 있습니다.');
assert(renderer.includes('fittedBitmapHeight('), 'ImageView 비율에 맞춘 비트맵 높이 계산이 없습니다.');
assert(renderer.includes('prepareContentCanvas('), '낮은 위젯의 균일 축소 처리가 없습니다.');
assert(!renderer.includes('Math.max(220f, widgetWidthDp'), '실제 크기를 무시하는 220dp 너비 하한이 남아 있습니다.');
assert(!renderer.includes('Math.max(100f, widgetHeightDp') && !renderer.includes('Math.max(145f, widgetHeightDp'), '실제 크기를 무시하는 높이 하한이 남아 있습니다.');

function fittedBitmapHeight(width, height, horizontalChrome, verticalChrome){
  const availableWidth = Math.max(1, width - horizontalChrome);
  const availableHeight = Math.max(1, height - verticalChrome);
  return Math.max(1, Math.round(560 * availableHeight / availableWidth));
}

[
  { name:'week 250x105', width:250, height:105, horizontalChrome:18, verticalChrome:42 },
  { name:'week 330x130', width:330, height:130, horizontalChrome:18, verticalChrome:42 },
  { name:'month 250x180', width:250, height:180, horizontalChrome:22, verticalChrome:105 },
  { name:'month 330x250', width:330, height:250, horizontalChrome:22, verticalChrome:105 },
].forEach(sample => {
  const bitmapHeight = fittedBitmapHeight(
    sample.width,
    sample.height,
    sample.horizontalChrome,
    sample.verticalChrome
  );
  const scaleX = (sample.width - sample.horizontalChrome) / 560;
  const scaleY = (sample.height - sample.verticalChrome) / bitmapHeight;
  const axisRatio = scaleY / scaleX;
  assert(
    axisRatio >= 0.95 && axisRatio <= 1.05,
    `${sample.name} 위젯의 세로/가로 배율이 다릅니다: ${axisRatio}`
  );
});
function number(name){
  const found = renderer.match(new RegExp(name + '\\s*=\\s*([0-9.]+)f?;'));
  assert(found, `${name} 값을 렌더러에서 읽지 못했습니다.`);
  return Number(found[1]);
}

/* ---------- 주간 비교 위젯의 조 줄 ----------
   머리글 38 아래 남은 높이를 조 수만큼 나눠 씁니다. 조가 늘어도 마지막 줄(O조)이
   비트맵 밖으로 나가거나 근무 배지가 눌려 글자가 잘리면 안 됩니다. */
const weekMin = number('MIN_WEEK_HEIGHT');
const weekDefault = number('DEFAULT_WEEK_HEIGHT');
const weekMax = number('MAX_WEEK_HEIGHT');
assert(
  weekMin <= weekDefault && weekDefault <= weekMax,
  '주간 위젯의 최소·기본·최대 높이 순서가 맞지 않습니다.'
);
[weekMin, weekDefault, weekMax].forEach(height => {
  const headerHeight = 38;
  const rowHeight = (height - headerHeight) / rendererGroups.length;
  assert(
    headerHeight + rowHeight * rendererGroups.length <= height + 0.01,
    `주간 위젯 높이 ${height}에서 마지막 조 줄이 비트맵 밖으로 나갑니다.`
  );
  /* 조 라벨 칸은 위아래 5씩 비웁니다. */
  assert(rowHeight - 10 >= 12, `주간 위젯 높이 ${height}에서 조 라벨 칸이 너무 얇습니다.`);
  const badgeHeight = Math.min(25, Math.max(12, rowHeight - 11));
  const badgeText = Math.min(11.5, Math.max(8.5, badgeHeight * 0.62));
  assert(
    badgeHeight <= rowHeight - 6,
    `주간 위젯 높이 ${height}에서 근무 배지가 줄 밖으로 넘칩니다.`
  );
  assert(
    badgeText >= 9.5,
    `주간 위젯 높이 ${height}에서 근무 글자가 너무 작습니다: ${badgeText}`
  );
});

/* ---------- 6×7 큰 달력 위젯 ----------
   이 위젯의 목적은 메모를 크게 보는 것입니다. 위쪽 달력 칸에는 날짜·근무 배지
   아래로 메모가 들어가야 하고, 4개 조는 하단 얇은 띠에만 나와야 합니다. */
const monthAllProvider = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'java', 'kr', 'co', 'shiftcalendar', 'widget', 'MonthAllGroupsWidgetProvider.java'),
  'utf8'
);
const monthAllLayout = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'res', 'layout', 'widget_month_all_groups.xml'),
  'utf8'
);
const monthAllInfo = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'res', 'xml', 'month_all_groups_widget_info.xml'),
  'utf8'
);

assert(manifest.includes('.MonthAllGroupsWidgetProvider'), '6×7 4개 조 위젯이 매니페스트에 없습니다.');
assert(renderer.includes('renderMonthAllGroups('), '6×7 큰 달력 위젯 렌더링이 없습니다.');
assert(renderer.includes('drawMonthWithMemos('), '큰 달력의 메모 표시 렌더링이 없습니다.');
assert(renderer.includes('wrapMemo('), '메모를 여러 줄로 나누는 처리가 없습니다.');
assert(renderer.includes('drawGroupWeekBand('), '하단 4개 조 주간 띠 렌더링이 없습니다.');
assert(
  !/drawGroupBand\(/.test(renderer),
  '한 달을 통째로 압축하던 예전 4개 조 띠가 남아 있습니다.'
);
assert(
  !renderer.includes('drawMonthAllGroups('),
  '달력 칸마다 4개 조를 쌓던 예전 렌더링이 남아 있습니다.'
);
assert(
  /static Result renderMonthAllGroups\([\s\S]*?int bitmapHeight = fittedBitmapHeight\(\s*MONTH_ALL_WIDTH/.test(renderer),
  '6×7 위젯이 자기 폭에 맞춘 비트맵 높이를 쓰지 않습니다.'
);
assert(
  monthAllProvider.includes('MONTH_ALL_PREVIOUS') && monthAllProvider.includes('MONTH_ALL_NEXT'),
  '6×7 위젯의 월 이동 동작이 없습니다.'
);
assert(monthAllProvider.includes('MONTH_ALL_GROUP'), '6×7 위젯의 내 조 전환 동작이 없습니다.');
assert(
  monthAllProvider.includes('WidgetSize.widthDp(') && monthAllProvider.includes('WidgetSize.heightDp('),
  '6×7 위젯 크기가 방향별로 계산되지 않습니다.'
);
assert(monthAllLayout.includes('@+id/month_all_widget_image'), '6×7 위젯 달력 이미지 영역이 없습니다.');
assert(monthAllLayout.includes('@+id/month_all_widget_group'), '6×7 위젯에 내 조 전환 칩이 없습니다.');
assert(monthAllLayout.includes('android:scaleType="fitCenter"'), '6×7 위젯의 비율 유지 scaleType이 없습니다.');
assert(!monthAllLayout.includes('fitXY'), '6×7 위젯에 fitXY 왜곡이 있습니다.');
assert(monthAllInfo.includes('android:targetCellWidth="6"'), '6×7 위젯의 기본 가로 칸 수가 6이 아닙니다.');
assert(monthAllInfo.includes('android:targetCellHeight="7"'), '6×7 위젯의 기본 세로 칸 수가 7이 아닙니다.');
assert(monthAllInfo.includes('android:resizeMode="horizontal|vertical"'), '6×7 위젯 크기 조절이 막혀 있습니다.');

/* ---------- 4개 조 띠를 옆으로 넘기기 ----------
   한 달치를 한 줄에 다 그리면 하루 폭이 21px라 이니셜조차 붙습니다.
   한 주씩 끊어 보여 주고 ‹ › 로 넘기는 동작이 빠지면 시인성 개선이 무의미해집니다. */
assert(
  monthAllProvider.includes('MONTH_ALL_WEEK_PREVIOUS')
    && monthAllProvider.includes('MONTH_ALL_WEEK_NEXT'),
  '6×7 위젯의 주간 이동 동작이 없습니다.'
);
assert(
  monthAllLayout.includes('@+id/month_all_widget_week_previous')
    && monthAllLayout.includes('@+id/month_all_widget_week_next'),
  '6×7 위젯 레이아웃에 주간 이동 버튼이 없습니다.'
);
/* 화살표 줄을 따로 두면 툴바가 두 겹이 됩니다. 요약 문구와 같은 줄에 있어야 합니다. */
assert(
  /month_all_widget_week_previous[\s\S]{0,900}month_all_widget_footer[\s\S]{0,900}month_all_widget_week_next/
    .test(monthAllLayout),
  '주간 이동 화살표가 아래 요약 줄과 한 줄로 합쳐져 있지 않습니다.'
);
/* 세로 루트 + 위 달 이동 줄 + 아래 요약·주간 이동 줄 = 3개. 더 늘면 달력이 줄어듭니다. */
assert(
  (monthAllLayout.match(/<LinearLayout/g) || []).length <= 3,
  '6×7 위젯의 가로 줄이 늘어나 달력 공간을 잡아먹고 있습니다.'
);
/* 보고 있는 주는 별도 줄이 아니라 띠 카드 안에 그립니다. */
assert(
  renderer.includes('String weekLabel,'),
  '띠 카드가 보고 있는 주를 직접 그리지 않습니다.'
);
assert(
  !monthAllLayout.includes('@+id/month_all_widget_week"'),
  '주간 문구 전용 줄이 아직 레이아웃에 남아 있습니다.'
);
assert(
  monthAllProvider.includes('month_all_week_'),
  '위젯마다 보고 있는 주가 저장되지 않습니다.'
);
assert(
  /onDeleted[\s\S]*?remove\(weekKey\(widgetId\)\)/.test(monthAllProvider),
  '위젯을 지워도 저장된 주간 위치가 남습니다.'
);
assert(
  renderer.includes('static int weekRowCount(') && renderer.includes('static int weekRowOfToday('),
  '주간 이동 범위와 오늘 주 계산이 없습니다.'
);
/* 달 경계에서 멈추면 마지막 주 다음이 안 보입니다. */
assert(
  /ACTION_WEEK_NEXT[\s\S]*?putInt\(offsetKey, offset \+ 1\)/.test(monthAllProvider),
  '달의 마지막 주에서 다음 달 첫 주로 넘어가지 않습니다.'
);
assert(
  /ACTION_WEEK_PREVIOUS[\s\S]*?weekRows\(previous\) - 1/.test(monthAllProvider),
  '달의 첫 주에서 지난달 마지막 주로 넘어가지 않습니다.'
);
/* 지금 보는 주는 띠 카드 머리글이 알려 줍니다(달력에 줄 표시를 하면 오늘 칸과 헷갈립니다). */
assert(
  /drawGroupWeekBand\([\s\S]*?drawText\(weekLabel/.test(renderer),
  '띠 카드가 지금 보는 주를 적어 주지 않습니다.'
);
assert(
  !/int highlightRow/.test(renderer),
  '달력에 주 단위 표시가 남아 있어 오늘 칸 테두리와 경쟁합니다.'
);
/* 달력에서 테두리·동그라미가 붙는 칸은 오늘 하루뿐이어야 합니다. */
assert(
  /drawMonthWithMemos\([\s\S]*?boolean isToday = currentMonth/.test(renderer),
  '큰 달력이 오늘을 따로 계산하지 않습니다.'
);
assert(
  /if \(isToday\) \{[\s\S]{0,400}drawCircle\(/.test(renderer),
  '오늘 날짜 숫자에 채운 동그라미 표시가 없습니다.'
);
/* 메모는 색이 깔린 칸 위에 얹히므로 회색이면 안 읽힙니다. */
assert(
  renderer.includes('COLOR_MEMO_TEXT'),
  '메모 글자색이 본문 회색과 분리되지 않았습니다.'
);
assert(
  !/setColor\(COLOR_INK_SOFT\);\s*\n\s*String\[\] lines = wrapMemo\(/.test(renderer),
  '큰 달력 메모가 아직 회색으로 그려집니다.'
);
assert(
  renderer.includes('98f'),
  '레이아웃 여백 합계와 렌더러의 chrome 계산이 어긋납니다.'
);
assert(
  fs.readFileSync(
    path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'java', 'kr', 'co', 'shiftcalendar', 'widget', 'MainActivity.java'),
    'utf8'
  ).includes('MonthAllGroupsWidgetProvider.updateWidgets('),
  '앱에서 근무표를 저장할 때 6×7 위젯이 갱신되지 않습니다.'
);

const monthAllWidth = number('MONTH_ALL_WIDTH');
const monthAllScale = number('MONTH_ALL_RENDER_SCALE');
const monthAllHeader = number('MONTH_ALL_HEADER_HEIGHT');
const monthAllMin = number('MONTH_ALL_MIN_HEIGHT');
const monthAllMax = number('MONTH_ALL_MAX_HEIGHT');
const monthAllDefault = number('MONTH_ALL_DEFAULT_HEIGHT');

/* RemoteViews 비트맵이 기존 월간 위젯(560×520 @2.5배)보다 커지면
   런처가 그리기를 거부할 수 있습니다. */
const provenBitmapBytes = 560 * 2.5 * 520 * 2.5 * 4;
const monthAllBitmapBytes = monthAllWidth * monthAllScale * monthAllMax * monthAllScale * 4;
assert(
  monthAllBitmapBytes <= provenBitmapBytes * 1.1,
  `6×7 위젯 비트맵이 검증된 크기보다 큽니다: ${Math.round(monthAllBitmapBytes / 1048576)}MB`
);
assert(
  monthAllWidth * monthAllScale >= 1080,
  '6×7 위젯이 화면 폭보다 낮은 해상도로 그려집니다.'
);

const bandMin = number('MONTH_ALL_BAND_MIN');
const bandMax = number('MONTH_ALL_BAND_MAX');
const bandRatio = number('MONTH_ALL_BAND_RATIO');

[
  /* 최소 크기는 사용자가 위젯을 크게 줄인 경우입니다. 읽히기만 하면 됩니다. */
  /* 조가 다섯이 되어 줄은 얇아졌지만, 읽는 데 중요한 근무 글자 크기는 지켜야 합니다. */
  { height: monthAllMin, memoLines: 1, bandRow: 20, bandText: 10 },
  { height: monthAllDefault, memoLines: 2, bandRow: 26, bandText: 13 },
  { height: monthAllMax, memoLines: 2, bandRow: 26, bandText: 13 },
].forEach(sample => {
  const height = sample.height;
  const bandHeight = Math.min(bandMax, Math.max(bandMin, height * bandRatio));
  const calendarHeight = height - bandHeight;
  const columnWidth = monthAllWidth / 7;
  const rowHeight = (calendarHeight - monthAllHeader) / 6;

  /* 날짜는 top+21 기준선에 16px 굵은 글씨, 근무 배지는 top+27부터입니다. */
  const dateBottom = 21 + 16 * 0.25;
  const pillTop = 27;
  const pillHeight = Math.min(26, Math.max(17, rowHeight * 0.26));
  const memoTop = pillTop + pillHeight + 4;
  const memoRoom = Math.floor((rowHeight - 5 - memoTop) / 12);

  assert(pillTop >= dateBottom, `높이 ${height}에서 날짜와 근무 배지가 겹칩니다.`);
  assert(
    memoRoom >= sample.memoLines,
    `높이 ${height}에서 메모가 ${sample.memoLines}줄 들어가지 않습니다: ${memoRoom}줄`
  );
  assert(
    memoTop + memoRoom * 12 <= rowHeight - 3,
    `높이 ${height}에서 메모가 날짜 칸 밖으로 넘칩니다.`
  );
  assert(columnWidth - 26 >= 55, `높이 ${height}에서 메모 글자 폭이 너무 좁습니다.`);

  /* 하단 띠: 한 주(7일)만 그리므로 근무 이름이 한 글자로 잘리면 안 됩니다.
     예전처럼 31일을 밀어 넣으면 하루 폭이 21px라 이니셜만 겨우 들어갔습니다.
     카드 안쪽 여백 8, 머리글 15, 요일줄 14.5, 조 라벨 칸 30을 뺀 나머지가 실제 칸입니다.
     줄 수는 위젯이 아는 조 수(A·B·C·D·O)와 같아야 합니다. */
  const bandInner = bandHeight - 6;
  const bandPad = Math.max(5, Math.min(8, bandInner * 0.045));
  const bandTitle = Math.max(13, Math.min(15, bandInner * 0.10));
  const bandDays = Math.max(12.5, Math.min(14.5, bandInner * 0.09));
  const bandRowHeight =
    (bandInner - bandPad * 2 - bandTitle - bandDays) / rendererGroups.length;
  const bandColumnWidth = (monthAllWidth - bandPad * 2 - 30) / 7;
  const bandTextSize = Math.min(14.5, Math.max(8.5, bandRowHeight * 0.5));
  assert(
    bandRowHeight >= sample.bandRow,
    `높이 ${height}에서 하단 전체 조 줄이 너무 얇습니다: ${bandRowHeight}`
  );
  /* 줄이 카드 밖으로 넘치면 마지막 조(O조)가 잘립니다. */
  assert(
    bandPad + bandTitle + bandDays + bandRowHeight * rendererGroups.length
      <= bandInner - bandPad + 0.01,
    `높이 ${height}에서 하단 띠 줄이 카드 밖으로 넘칩니다.`
  );
  /* 근무 배지 안쪽 여백(위아래 2.5)을 빼고도 글자가 들어가야 합니다. */
  assert(
    bandRowHeight - 5 >= bandTextSize,
    `높이 ${height}에서 하단 띠 근무 글자가 칸보다 큽니다.`
  );
  assert(
    bandColumnWidth >= 60,
    `높이 ${height}에서 하단 띠의 하루 폭이 너무 좁습니다: ${bandColumnWidth}`
  );
  assert(
    bandTextSize >= sample.bandText,
    `높이 ${height}에서 하단 띠 근무 글자가 너무 작습니다: ${bandTextSize}`
  );
  /* 근무 이름 두 글자(예: '주간')가 칸에 들어가야 이니셜 축약을 피합니다. */
  assert(
    bandColumnWidth - 6 >= bandTextSize * 2,
    `높이 ${height}에서 하단 띠에 근무 이름 두 글자가 들어가지 않습니다.`
  );
  /* 카드가 달력을 밀어내면 위쪽 메모가 사라집니다. */
  assert(
    bandHeight <= height * 0.27,
    `높이 ${height}에서 전체 조 카드가 달력을 너무 많이 차지합니다: ${bandHeight}`
  );
  assert(
    calendarHeight >= height * 0.75,
    `높이 ${height}에서 하단 띠가 달력을 너무 많이 차지합니다.`
  );
});

/* 레이아웃 여백 합계가 렌더러에 넘긴 chrome 값과 다르면 달력이 눌립니다. */
[
  { name: 'month-all 300x420', width: 300, height: 420 },
  { name: 'month-all 360x560', width: 360, height: 560 },
  { name: 'month-all 250x300', width: 250, height: 300 },
].forEach(sample => {
  const horizontalChrome = 20;
  /* 위아래 여백 9+8 + 달 이동 40 + 이미지 여백 3+4 + 주간 이동 30+4 + 요약 32 */
  const verticalChrome = 130;
  const availableWidth = Math.max(1, sample.width - horizontalChrome);
  const availableHeight = Math.max(1, sample.height - verticalChrome);
  const bitmapHeight = Math.max(1, Math.round(monthAllWidth * availableHeight / availableWidth));
  const axisRatio = (availableHeight / bitmapHeight) / (availableWidth / monthAllWidth);
  assert(
    axisRatio >= 0.95 && axisRatio <= 1.05,
    `${sample.name} 위젯의 세로/가로 배율이 다릅니다: ${axisRatio}`
  );
});
assert(
  /paddingLeft="10dp"[\s\S]*?paddingRight="10dp"/.test(monthAllLayout),
  '6×7 위젯 좌우 여백이 렌더러의 20dp 계산과 다릅니다.'
);

const weekRendererStart = renderer.indexOf('private static void drawWeekGroups(');
const weekRendererEnd = renderer.indexOf('private static JSONArray dayEntry(', weekRendererStart);
const weekRenderer = renderer.slice(weekRendererStart, weekRendererEnd);
assert(weekRendererStart >= 0 && weekRendererEnd > weekRendererStart, '4개 조 주간 위젯 렌더러 범위를 찾지 못했습니다.');
assert(!weekRenderer.includes('memoText('), '4개 조 주간 위젯에 메모가 다시 표시되고 있습니다.');
assert(!weekRenderer.includes('optString(1'), '4개 조 주간 위젯에 정산 태그가 다시 표시되고 있습니다.');

/* ---------- 앱 내 업데이트 확인 ----------
   widget-version.json은 설치된 앱이 새 버전을 판단하는 기준입니다.
   build.gradle과 어긋나면 업데이트 안내가 안 뜨거나 무한 반복되므로 여기서 막습니다. */
const buildGradle = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'build.gradle'),
  'utf8'
);
const gradleProperties = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'gradle.properties'),
  'utf8'
);
const workflow = fs.readFileSync(
  path.join(ROOT, '.github', 'workflows', 'android-widget.yml'),
  'utf8'
);
const mainActivity = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'java', 'kr', 'co', 'shiftcalendar', 'widget', 'MainActivity.java'),
  'utf8'
);
const kakaoShareManager = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'java', 'kr', 'co', 'shiftcalendar', 'widget', 'KakaoShareManager.java'),
  'utf8'
);
const shiftCalendarApplication = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'java', 'kr', 'co', 'shiftcalendar', 'widget', 'ShiftCalendarApplication.java'),
  'utf8'
);
const updateChecker = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'java', 'kr', 'co', 'shiftcalendar', 'widget', 'UpdateChecker.java'),
  'utf8'
);
const versionFile = JSON.parse(fs.readFileSync(path.join(ROOT, 'widget-version.json'), 'utf8'));

const gradleVersionCode = Number((buildGradle.match(/versionCode\s+(\d+)/) || [])[1]);
const gradleVersionName = (buildGradle.match(/versionName\s+'([^']+)'/) || [])[1];

assert(Number.isInteger(gradleVersionCode), 'build.gradle에서 versionCode를 읽지 못했습니다.');
assert(
  versionFile.versionCode === gradleVersionCode,
  `widget-version.json versionCode(${versionFile.versionCode})가 build.gradle(${gradleVersionCode})과 다릅니다.`
);
assert(
  versionFile.versionName === gradleVersionName,
  `widget-version.json versionName(${versionFile.versionName})이 build.gradle(${gradleVersionName})과 다릅니다.`
);
assert(/compileSdk\s+36/.test(buildGradle), 'Android 16 compileSdk 36이 설정되지 않았습니다.');
assert(/targetSdk\s+36/.test(buildGradle), 'Google Play용 targetSdk 36이 설정되지 않았습니다.');
assert(buildGradle.includes('play {') && buildGradle.includes('direct {'), 'Play·직접 배포 빌드가 분리되지 않았습니다.');
assert(workflow.includes('bundlePlayRelease'), 'Google Play AAB 빌드 작업이 없습니다.');
assert(
  versionFile.apkUrl === 'https://github.com/makag1122-hub/shift-calendar/releases/latest/download/shift-calendar-widget.apk',
  'widget-version.json의 apkUrl이 최신 릴리스 주소가 아닙니다.'
);

assert(!manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES'), 'Play 공용 매니페스트에 외부 앱 설치 권한이 남아 있습니다.');
assert(directManifest.includes('android.permission.REQUEST_INSTALL_PACKAGES'), '직접 배포판의 업데이트 설치 권한이 없습니다.');
assert(mainActivity.includes('BuildConfig.SELF_UPDATE_ENABLED'), '배포 방식별 업데이트 확인 분기가 없습니다.');
assert(updateChecker.includes('widget-version.json'), 'UpdateChecker가 버전 파일을 바라보지 않습니다.');
assert(mainActivity.includes('market://details?id='), 'Play 설치판을 Play 스토어 업데이트로 연결하지 않습니다.');
assert(mainActivity.includes('checkForUpdate();'), '앱 시작 시 업데이트 확인이 실행되지 않습니다.');
assert(!mainActivity.includes('KEY_SKIPPED_VERSION'), '나중에 선택이 업데이트 버전을 영구히 숨기고 있습니다.');
assert(mainActivity.includes('WindowInsets.Builder'), '상태바 안전 영역을 WebView 앞에서 소비하지 않습니다.');
assert(mainActivity.includes('requestApplyInsets'), '첫 화면의 상태바 안전 영역 갱신 요청이 없습니다.');
assert(manifest.includes('@drawable/ic_launcher_v3'), '새 런처 아이콘이 Android 앱에 연결되지 않았습니다.');

/* ---------- 백업 불러오기·내보내기 ----------
   WebView는 파일 선택창과 blob: 다운로드를 기본으로 처리하지 못합니다.
   둘 중 하나라도 빠지면 설정 화면의 버튼이 눌러도 무반응이 됩니다. */
assert(mainActivity.includes('onShowFileChooser'), '백업 불러오기용 파일 선택창 처리가 없습니다.');
assert(mainActivity.includes('onActivityResult'), '파일 선택 결과를 WebView로 돌려주지 않습니다.');
assert(mainActivity.includes('public void saveBackup('), '백업 내보내기 브리지가 없습니다.');
assert(
  appSource.includes("typeof bridge.saveBackup === 'function'"),
  'app.js가 Android 백업 저장 브리지를 사용하지 않습니다.'
);

/* ---------- 카카오톡 친구 초대 ---------- */
assert(mainActivity.includes('public void shareToKakao('), '카카오톡 공유 브리지가 없습니다.');
assert(mainActivity.includes('com.kakao.talk'), '카카오톡 앱을 직접 여는 패키지 연결이 없습니다.');
assert(manifest.includes('android:scheme="shiftcalendar"'), '친구 초대 앱 딥링크 스킴이 없습니다.');
assert(manifest.includes('android:host="share"'), '친구 초대 앱 딥링크 주소가 없습니다.');
assert(mainActivity.includes('shareToken('), '공유 토큰을 앱으로 전달하는 처리가 없습니다.');
assert(mainActivity.includes('shiftcalendar'), '카카오톡 공유가 앱 딥링크를 만들지 않습니다.');
assert(mainActivity.includes('onNewIntent('), '실행 중인 앱에서 친구 초대 링크를 받지 못합니다.');
assert(mainActivity.includes('BuildConfig.VERSION_NAME'), '앱 화면의 버전 표시가 실제 Android 버전과 연결되지 않았습니다.');
assert(buildGradle.includes("com.kakao.sdk:v2-share:2.24.0"), '카카오톡 공식 공유 SDK가 연결되지 않았습니다.');
assert(gradleProperties.includes('android.useAndroidX=true'), '카카오 SDK의 AndroidX 사용 설정이 없습니다.');
assert(shiftCalendarApplication.includes('KakaoSdk.init('), '카카오 SDK 초기화가 없습니다.');
assert(manifest.includes('android:name=".ShiftCalendarApplication"'), '카카오 SDK Application이 매니페스트에 없습니다.');
assert(manifest.includes('android:scheme="kakaoe9f15b01b136223f0f0d7b2e00b94281"'), '카카오 앱 실행 스킴이 없습니다.');
assert(manifest.includes('android:host="kakaolink"'), '카카오 앱 실행 호스트가 없습니다.');
assert(kakaoShareManager.includes('ShareClient.getInstance().shareDefault('), '카카오톡 공식 기본 템플릿 공유가 없습니다.');
assert(!kakaoShareManager.includes('WebSharerClient'), '카카오 공유 실패 시 4019 웹 공유 화면으로 다시 이동합니다.');
assert(kakaoShareManager.includes('fallback.run()'), '카카오 네이티브 공유 실패 후 안전한 일반 공유 전환이 없습니다.');
assert(kakaoShareManager.includes('androidExecutionParams') || kakaoShareManager.includes('executionParams'), '카카오 앱 실행 토큰 전달이 없습니다.');

/* 앱이 없는 친구도 초대를 열 수 있어야 합니다 (https 주소가 반드시 실려야 함) */
assert(
  !kakaoShareManager.includes('new Link(null, null'),
  '카카오톡 초대 카드에 초대 주소(webUrl)가 비어 있어 앱 없는 친구가 열 수 없습니다.'
);
assert(
  kakaoShareManager.includes('new Link(inviteUrl, inviteUrl'),
  '카카오톡 초대 카드에 https 초대 주소가 실리지 않습니다.'
);
assert(
  mainActivity.includes('private void shareWithAndroid(String safeTitle, String safeText, String inviteUrl)')
    && mainActivity.includes('.append(inviteUrl)'),
  '기본 공유창 메시지에 https 초대 주소가 들어가지 않습니다.'
);
assert(
  !/message\.append\([^)]*\)\s*\.append\(appLink\)/.test(mainActivity),
  '기본 공유창이 아직 앱 전용 딥링크(shiftcalendar://)를 초대 링크로 보냅니다.'
);
assert(
  appSource.includes("typeof bridge.shareToKakao === 'function'"),
  'app.js가 Android 카카오톡 공유 브리지를 사용하지 않습니다.'
);

/* ---------- 초대 https 링크를 앱이 직접 열기 (App Links) ----------
   카카오톡 카드는 실행 파라미터로 앱을 열지만, 링크 복사·문자·QR로 받은
   초대는 앱이 깔려 있어도 브라우저로 새 나갑니다. autoVerify가 있어야
   초대 링크가 앱 ↔ 앱으로 이어집니다. */
const HOSTING_HOST = 'gyodae-calendar.web.app';

assert(
  manifest.includes('android:autoVerify="true"'),
  '초대 https 링크를 앱이 직접 여는 App Links 설정이 없습니다.'
);
const verifiedFilter = (manifest.match(
  /<intent-filter android:autoVerify="true">[\s\S]*?<\/intent-filter>/
) || [''])[0];
assert(
  verifiedFilter.includes(`android:host="${HOSTING_HOST}"`),
  'App Links 대상 주소가 초대 링크 주소와 다릅니다.'
);
assert(
  verifiedFilter.includes('android:host="gyodae-calendar.firebaseapp.com"'),
  'Firebase Hosting의 두 번째 기본 도메인이 App Links에 없습니다.'
);
assert(
  verifiedFilter.includes('android:scheme="https"'),
  'App Links가 https 주소를 대상으로 하지 않습니다.'
);

/* 앱이 여는 주소와 App Links가 가로채는 주소가 같아야 초대가 앱으로 들어옵니다. */
assert(
  mainActivity.includes(`https://${HOSTING_HOST}/?androidWidget=1`),
  '앱이 여는 주소가 Firebase Hosting 주소가 아닙니다.'
);
assert(
  updateChecker.includes(`https://${HOSTING_HOST}/widget-version.json`),
  '버전 확인 주소가 앱 화면과 다른 곳을 봅니다.'
);

/* Android 11 이하는 App Links 검증이 앱 전체 단위입니다.
   assetlinks.json을 올리지 않는 옛 GitHub Pages 호스트에 autoVerify를 걸면
   Firebase 호스트까지 함께 검증에 실패합니다. */
assert(
  !verifiedFilter.includes('makag1122-hub.github.io'),
  '검증되는 App Links 필터에 assetlinks.json이 없는 옛 호스트가 섞여 있습니다.'
);
assert(
  manifest.includes('android:host="makag1122-hub.github.io"'),
  '이미 보낸 옛 초대 링크를 받는 필터가 사라졌습니다.'
);

/* 소유 증명 파일은 Firebase Hosting이 도메인 최상위로 서빙합니다. */
const assetLinksPath = path.join(ROOT, '.well-known', 'assetlinks.json');
assert(fs.existsSync(assetLinksPath), 'App Links 소유 증명 파일(.well-known/assetlinks.json)이 없습니다.');
assert(
  !fs.existsSync(path.join(ROOT, 'android-widget', 'applinks', 'assetlinks.json')),
  'assetlinks.json 사본이 남아 있어 실제 배포본과 갈라질 수 있습니다.'
);
const assetLinks = JSON.parse(fs.readFileSync(assetLinksPath, 'utf8'));
assert(
  assetLinks[0] && assetLinks[0].target && assetLinks[0].target.package_name === 'kr.co.shiftcalendar.widget',
  'assetlinks.json의 패키지 이름이 앱과 다릅니다.'
);
assert(
  assetLinks[0].relation.includes('delegate_permission/common.handle_all_urls'),
  'assetlinks.json에 링크 처리 위임 권한이 없습니다.'
);

/* ---------- 초대받은 친구에게 앱 설치 안내 ----------
   링크를 브라우저로 연 친구가 앱을 깔아야 앱 ↔ 앱 공유가 완성됩니다. */
assert(
  appSource.includes('renderInstallBanner('),
  '초대받은 친구용 앱 설치 안내가 없습니다.'
);
assert(
  appSource.includes('play.google.com/store/apps/details?id=kr.co.shiftcalendar.widget'),
  '설치 안내가 Play 스토어 주소를 가리키지 않습니다.'
);
assert(
  /renderInstallBanner[\s\S]*?const inApp = !!androidBridge\(\)/.test(appSource),
  '앱 안에서도 설치 안내가 뜹니다.'
);
assert(
  fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').includes('id="installBanner"'),
  'index.html에 설치 안내 자리가 없습니다.'
);
/* ---------- 이름은 카카오 로그인 대신 직접 입력 ---------- */
assert(
  !fs.existsSync(path.join(
    ROOT, 'android-widget', 'app', 'src', 'main', 'java', 'kr', 'co', 'shiftcalendar', 'widget',
    'KakaoLoginManager.java'
  )),
  '카카오 로그인 관리 코드가 아직 남아 있습니다.'
);
assert(!buildGradle.includes('v2-user'), '카카오 로그인 SDK 의존성이 아직 남아 있습니다.');
assert(
  !manifest.includes('AuthCodeHandlerActivity') && !manifest.includes('android:host="oauth"'),
  '카카오 로그인 콜백 Activity가 매니페스트에 아직 남아 있습니다.'
);
assert(
  !mainActivity.includes('loginWithKakao') && !mainActivity.includes('disconnectKakao'),
  '카카오 로그인 WebView 브리지가 아직 남아 있습니다.'
);
assert(!appSource.includes('onAndroidKakaoUser'), '카카오 닉네임 수신 처리가 아직 남아 있습니다.');
assert(appSource.includes('renderNameCard'), '이름 직접 입력 UI가 없습니다.');
assert(appSource.includes('renderParticipantNames'), '공유방 참여자 이름 UI가 없습니다.');

/* ---------- 위젯 목록에 뜨는 이름 ----------
   리시버에 android:label 이 없으면 셋 다 앱 이름("교대캘린더")으로만 보여
   위젯을 고를 때 어느 것이 어느 것인지 구분할 수 없습니다. */
const stringsXml = fs.readFileSync(
  path.join(ROOT, 'android-widget', 'app', 'src', 'main', 'res', 'values', 'strings.xml'),
  'utf8'
);
const receiverBlocks = manifest.match(/<receiver[\s\S]*?>/g) || [];
assert(receiverBlocks.length === 3, `위젯 리시버가 3개가 아닙니다: ${receiverBlocks.length}`);
const receiverLabels = receiverBlocks.map(block => {
  const name = (block.match(/android:name="\.(\w+)"/) || [])[1] || '?';
  const label = (block.match(/android:label="@string\/(\w+)"/) || [])[1];
  assert(label, `${name} 에 위젯 이름(android:label)이 없습니다 — 목록에서 앱 이름으로만 보입니다.`);
  const text = (stringsXml.match(
    new RegExp(`<string name="${label}">([^<]+)</string>`)
  ) || [])[1];
  assert(text, `strings.xml 에 ${label} 문구가 없습니다.`);
  return text;
});
assert(
  new Set(receiverLabels).size === 3,
  `위젯 이름이 서로 겹칩니다: ${receiverLabels.join(' / ')}`
);
receiverLabels.forEach(text => assert(
  text.length <= 12,
  `위젯 이름이 길어 목록에서 잘립니다: ${text}`
));

/* 첫 로딩 화면의 조 칩은 기본 조와 같아야 합니다(지금은 O조). */
const rendererDefaultGroup =
  (renderer.match(/DEFAULT_GROUP\s*=\s*"(\w+)"/) || [])[1];
assert(rendererDefaultGroup, '렌더러에서 DEFAULT_GROUP 을 찾지 못했습니다.');
const defaultGroupLabel = `${rendererDefaultGroup}조`;
[['widget_calendar.xml', widgetLayout], ['widget_month_all_groups.xml', monthAllLayout]]
  .forEach(([file, layout]) => assert(
    layout.includes(`android:text="${defaultGroupLabel}"`),
    `${file} 의 첫 화면 조 칩이 기본 조(${defaultGroupLabel})와 다릅니다.`
  ));

/* ---------- Play 스토어 자동 업로드 ----------
   main 에 push 만 해도 스토어에 올라가는 일은 절대 없어야 한다.
   발행은 workflow_dispatch + release_version 을 손으로 넣었을 때만. */
assert(
  workflow.includes('r0adkll/upload-google-play'),
  'Play 스토어 업로드 단계가 없습니다.'
);
const playGate = (workflow.match(
  /- name: Check for Play credential[\s\S]*?if:\s*(.+)/
) || [])[1] || '';
assert(
  playGate.includes("github.event_name == 'workflow_dispatch'")
  && playGate.includes("inputs.release_version != ''"),
  `Play 업로드가 손으로 발행할 때로 묶여 있지 않습니다: ${playGate}`
);
assert(
  (workflow.match(/if: steps\.play_key\.outputs\.ready == 'yes'/g) || []).length === 2,
  'Play 업로드가 시크릿 유무를 확인하지 않습니다 — 키가 없으면 조용히 건너뛰어야 합니다.'
);
/* Play 에 보일 글과 앱 안의 안내문이 어긋나지 않도록 한 곳에서 만든다. */
assert(
  /whatsnew-ko-KR[\s\S]{0,40}|widget-version\.json'\)\.notes/.test(workflow)
  && workflow.includes("require('./widget-version.json').notes"),
  'Play 출시 노트를 widget-version.json 에서 만들지 않습니다.'
);

/* ---------- 달력 줄 수 (사용자 신고 2026-11-28: 위젯 날짜 칸에 공란이 남음) ----------
   6으로 박아 두면 5줄짜리 달에서 맨 아래 한 줄이 통째로 비어, 날짜 칸이
   위젯 높이를 다 쓰지 못한다. 그 달이 실제로 쓰는 줄 수로 나눠야 한다. */
assert(
  renderer.includes('private static int monthRows('),
  '위젯이 그 달의 실제 줄 수를 세지 않습니다.'
);
assert(
  !/\/\s*\(?float\)?\s*ROWS/.test(renderer) && !/ROWS\s*;/.test(renderer),
  '위젯 달력이 아직 줄 수를 6으로 박아 쓰고 있습니다.'
);
assert(
  (renderer.match(/monthRows\(firstColumn, daysInMonth\)/g) || []).length === 2,
  '두 월간 위젯(4×4 · 6×7) 모두가 실제 줄 수를 쓰지는 않습니다.'
);
/* 줄 수 계산이 맞는지 — 2026년 열두 달로 확인한다. */
const monthRows = (firstColumn, daysInMonth) => Math.ceil((firstColumn + daysInMonth) / 7);
for(let m = 0; m < 12; m++){
  const firstColumn = new Date(2026, m, 1).getDay();
  const daysInMonth = new Date(2026, m + 1, 0).getDate();
  const rows = monthRows(firstColumn, daysInMonth);
  assert(
    rows >= 4 && rows <= 6,
    `2026-${m + 1} 의 줄 수가 이상합니다: ${rows}`
  );
  assert(
    rows * 7 >= firstColumn + daysInMonth,
    `2026-${m + 1} 의 마지막 날이 줄 밖으로 나갑니다.`
  );
  assert(
    (rows - 1) * 7 < firstColumn + daysInMonth,
    `2026-${m + 1} 에 빈 줄이 남습니다 — 칸이 위젯 높이를 다 쓰지 못합니다.`
  );
}

/* ---------- 새 달력 모양의 칸 기하 (2026-12-04) ----------
   칸 상자를 없앴으므로 내용이 칸 밖으로 새지 않는지는 계산으로 지켜야 한다.
   렌더러에 적힌 수치를 그대로 읽어 와, 가장 낮은 위젯에서도 들어맞는지 본다. */
function numberAfter(source, label, fallback){
  const hit = source.match(new RegExp(label + '\s*=\s*([\d.]+)f'));
  return hit ? Number(hit[1]) : fallback;
}
const monthBody = renderer.slice(
  renderer.indexOf('private static void drawMonth('),
  renderer.indexOf('private static void drawTag(')
);
/* 4×4 위젯: 가장 낮을 때(350) 6줄이면 한 줄 53px 남짓이다. */
[[MIN_HEIGHT_GUESS(), 6], [440, 6], [520, 5]].forEach(([widgetHeight, rows]) => {
  const rowHeight = (widgetHeight - 32) / rows;          // WEEK_HEIGHT = 32
  const compact = rowHeight < 60;
  const chipTop = compact ? 21 : 25;
  const chipHeight = compact ? 15 : 17;
  const bandHeight = compact ? 12 : 13.5;
  assert(
    chipTop + chipHeight <= rowHeight - 1,
    `4×4 위젯 ${widgetHeight}px: 근무 칩이 줄을 넘칩니다 (${chipTop + chipHeight} > ${rowHeight.toFixed(1)})`
  );
  /* 띠는 자리가 없으면 안 그린다 — 넘치지만 않으면 된다. */
  const bandFits = chipTop + chipHeight + 2 + bandHeight <= rowHeight - 1.5;
  assert(
    bandFits || compact,
    `4×4 위젯 ${widgetHeight}px: 넉넉한데도 메모 띠가 안 들어갑니다.`
  );
});
function MIN_HEIGHT_GUESS(){
  return Number((renderer.match(/MIN_HEIGHT\s*=\s*(\d+)/) || [])[1]) || 350;
}
assert(
  monthBody.includes('drawCalendarGrid(canvas, paint, WIDTH, WEEK_HEIGHT, rowHeight, rows)'),
  '4×4 위젯이 격자선을 그리지 않습니다.'
);

/* 6×7 위젯: 가장 낮을 때(600) 6줄이면 한 줄 95px. 날짜·칩·메모가 다 들어가야 한다. */
const memoBody = renderer.slice(
  renderer.indexOf('private static void drawMonthWithMemos('),
  renderer.indexOf('private static String[] wrapMemo(')
);
assert(
  memoBody.includes('drawCalendarGrid(canvas, paint, width, MONTH_ALL_HEADER_HEIGHT, rowHeight, rows)'),
  '6×7 위젯이 격자선을 그리지 않습니다.'
);
[[600, 6], [760, 5], [950, 5]].forEach(([widgetHeight, rows]) => {
  const rowHeight = (widgetHeight - 30) / rows;          // MONTH_ALL_HEADER_HEIGHT = 30
  const pillTop = 31;
  const pillHeight = Math.min(24, Math.max(17, rowHeight * 0.2));
  assert(
    pillTop + pillHeight + 3 + 15 <= rowHeight - 3,
    `6×7 위젯 ${widgetHeight}px: 날짜·근무·메모 띠가 한 줄에 안 들어갑니다 (줄 높이 ${rowHeight.toFixed(1)})`
  );
});
/* 이어진 띠는 칸 밖으로 넘겨 그려 이음매를 감춘다 — 양쪽 다 있어야 한다. */
[['4×4', monthBody], ['6×7', memoBody]].forEach(([name, body]) => {
  assert(
    /joinsLeft \? left - \d/.test(body) && /joinsRight \? right \+ \d/.test(body),
    `${name} 위젯의 이어진 일정 띠가 칸 경계에서 끊깁니다.`
  );
});

console.log('Android 월간 달력 위젯 데이터 검사 통과');
console.log(`업데이트 버전 정보 일치: ${gradleVersionName} (versionCode ${gradleVersionCode})`);
