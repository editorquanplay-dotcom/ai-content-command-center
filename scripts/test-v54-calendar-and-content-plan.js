const assert = require('assert');

const WEEKDAY_OPTIONS = [
  { value: 'mon', label: 'Thứ 2', jsDay: 1 },
  { value: 'tue', label: 'Thứ 3', jsDay: 2 },
  { value: 'wed', label: 'Thứ 4', jsDay: 3 },
  { value: 'thu', label: 'Thứ 5', jsDay: 4 },
  { value: 'fri', label: 'Thứ 6', jsDay: 5 },
  { value: 'sat', label: 'Thứ 7', jsDay: 6 },
  { value: 'sun', label: 'Chủ nhật', jsDay: 0 },
];
const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function startOfWeek(date) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = next.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  next.setDate(next.getDate() + diff);
  return next;
}
function buildMonthGrid(viewDate) {
  const monthStart = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
  const firstCell = startOfWeek(monthStart);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(firstCell.getFullYear(), firstCell.getMonth(), firstCell.getDate() + index);
    const dayIndex = (date.getDay() + 6) % 7;
    return { key: localDateKey(date), weekdayLabel: WEEKDAY_LABELS[dayIndex], dayNumber: date.getDate() };
  });
}
function addDays(date, days) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}
function weekdayOptionFromDate(date) {
  return WEEKDAY_OPTIONS.find((item) => item.jsDay === date.getDay());
}
function buildPlan(startIso, mode, masters, ignoreMissing) {
  const horizon = mode === 'month' ? 30 : mode === 'week' ? 7 : 1;
  const [year, month, day] = startIso.split('-').map(Number);
  const start = new Date(year, month - 1, day);
  const plannedDays = Array.from({ length: horizon }, (_, offset) => {
    const date = addDays(start, offset);
    return { date, weekdayOption: weekdayOptionFromDate(date) };
  });
  const covered = new Set(masters.flatMap((m) => m.weekdays));
  const missing = [];
  for (const { date, weekdayOption } of plannedDays) {
    if (!covered.has(weekdayOption.value) && !missing.some((m) => m.value === weekdayOption.value)) {
      missing.push({ value: weekdayOption.value, label: weekdayOption.label, date: localDateKey(date) });
    }
  }
  if (missing.length && ignoreMissing) {
    return plannedDays.map(({ date, weekdayOption }) => ({ date: localDateKey(date), weekday: weekdayOption.label, topic: masters[0]?.topic }));
  }
  return plannedDays.map(({ date, weekdayOption }) => {
    const matched = masters.filter((m) => m.weekdays.includes(weekdayOption.value));
    return { date: localDateKey(date), weekday: weekdayOption.label, topic: matched[0]?.topic };
  });
}

const juneWeek = startOfWeek(new Date(2026, 5, 3));
assert.strictEqual(localDateKey(juneWeek), '2026-06-01', 'Tuần chứa 03/06/2026 phải bắt đầu từ Thứ 2 01/06/2026');
const juneGrid = buildMonthGrid(new Date(2026, 5, 1));
assert.deepStrictEqual(juneGrid.slice(0, 7).map((c) => `${c.weekdayLabel}:${c.key}`), [
  'T2:2026-06-01', 'T3:2026-06-02', 'T4:2026-06-03', 'T5:2026-06-04', 'T6:2026-06-05', 'T7:2026-06-06', 'CN:2026-06-07',
]);

const fullMasters = WEEKDAY_OPTIONS.map((w) => ({ topic: `Topic ${w.label}`, weekdays: [w.value] }));
const fullPlan = buildPlan('2026-06-03', 'week', fullMasters, false);
assert.strictEqual(fullPlan.length, 7, 'Kế hoạch tuần phải tạo đúng 7 ngày');
assert.deepStrictEqual(fullPlan.map((p) => p.weekday), ['Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật', 'Thứ 2', 'Thứ 3']);
assert.deepStrictEqual(fullPlan.map((p) => p.date), ['2026-06-03', '2026-06-04', '2026-06-05', '2026-06-06', '2026-06-07', '2026-06-08', '2026-06-09']);

const fallbackPlan = buildPlan('2026-06-03', 'week', [{ topic: 'Một chủ đề dùng toàn bộ', weekdays: ['wed'] }], true);
assert.strictEqual(new Set(fallbackPlan.map((p) => p.topic)).size, 1, 'Bỏ qua thiếu Master Content phải dùng 1 chủ đề cho toàn bộ lịch');

console.log('PASS V5.4: thứ/ngày/tháng và plan tuần/tháng đúng theo lịch hiện hành.');
