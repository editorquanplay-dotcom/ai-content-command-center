
export function normalizeTime24(input?: string | Date | null): string {
  if (!input) return "09:00";

  if (input instanceof Date && !Number.isNaN(input.getTime())) {
    return `${String(input.getHours()).padStart(2, "0")}:${String(input.getMinutes()).padStart(2, "0")}`;
  }

  const raw = String(input).trim();
  const isoDateMatch = raw.match(/T(\d{2}):(\d{2})/);
  if (isoDateMatch) return `${isoDateMatch[1]}:${isoDateMatch[2]}`;

  const compact = raw.match(/^(\d{1,2})(\d{2})$/);
  if (compact) {
    const hour = Math.min(23, Math.max(0, Number(compact[1])));
    const minute = Math.min(59, Math.max(0, Number(compact[2])));
    return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  }

  const match = raw.match(/(\d{1,2})[:hH](\d{1,2})/);
  if (match) {
    const hour = Math.min(23, Math.max(0, Number(match[1])));
    const minute = Math.min(59, Math.max(0, Number(match[2])));
    return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  }

  const hourOnly = raw.match(/^(\d{1,2})$/);
  if (hourOnly) {
    const hour = Math.min(23, Math.max(0, Number(hourOnly[1])));
    return `${String(hour).padStart(2, "0")}:00`;
  }

  return "09:00";
}

export function normalizeDateIso(input?: string | Date | null): string {
  if (!input) return localDateKey(new Date());
  if (input instanceof Date && !Number.isNaN(input.getTime())) return localDateKey(input);

  const raw = String(input).trim();
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const vn = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (vn) return `${vn[3]}-${String(vn[2]).padStart(2, '0')}-${String(vn[1]).padStart(2, '0')}`;

  return localDateKey(new Date());
}

export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseToLocalDate(value?: string | Date | null): Date {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  const raw = String(value || '').trim();
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const vn = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (vn) return new Date(Number(vn[3]), Number(vn[2]) - 1, Number(vn[1]));
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function todayIso() {
  return localDateKey(new Date());
}
