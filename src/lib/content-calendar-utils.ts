
import { localDateKey, parseToLocalDate } from '@/lib/content-studio-time';

export const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export function startOfWeek(date: Date) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = next.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  next.setDate(next.getDate() + diff);
  return next;
}

export function buildMonthGrid(viewDate: Date) {
  const monthStart = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
  const firstCell = startOfWeek(monthStart);
  const cells = [] as {
    date: Date;
    key: string;
    inCurrentMonth: boolean;
    dayNumber: number;
    weekdayLabel: string;
  }[];

  for (let index = 0; index < 42; index += 1) {
    const date = new Date(firstCell.getFullYear(), firstCell.getMonth(), firstCell.getDate() + index);
    const dayIndex = (date.getDay() + 6) % 7;
    cells.push({
      date,
      key: localDateKey(date),
      inCurrentMonth: date.getMonth() === viewDate.getMonth(),
      dayNumber: date.getDate(),
      weekdayLabel: WEEKDAY_LABELS[dayIndex],
    });
  }

  return cells;
}

export function monthTitle(viewDate: Date) {
  return `Tháng ${String(viewDate.getMonth() + 1).padStart(2, '0')}/${viewDate.getFullYear()}`;
}

export function itemDateKey(item: any) {
  return String(item.schedule_date || item['lịch_đăng'] || '').slice(0, 10);
}

export function humanDateLabel(value?: string | Date | null) {
  const date = parseToLocalDate(value);
  const dayIndex = (date.getDay() + 6) % 7;
  return `${WEEKDAY_LABELS[dayIndex]}, ${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`;
}
