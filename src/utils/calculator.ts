import { OTHER_BRAND_VALUE, TIME_SLOTS } from '../data/catalog';
import {
  AdminServiceItem,
  BookedSlot,
  CalculationLine,
  CalculationSummary,
  PriceRoundingStep,
  SelectedServicesMap,
} from '../types/detailing';

export const MAX_SERVICE_PRICE = 2_000_000;

export function safeNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const normalized = val.replace(',', '.').replace(/\s+/g, '').trim();
    if (!normalized) return fallback;
    const parsed = Number(normalized);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function clampQty(qty: unknown, maxQty = 10): number {
  const n = Math.floor(safeNumber(qty, 1));
  if (n < 1) return 1;
  if (n > maxQty) return maxQty;
  return n;
}

export function sanitizePrice(price: unknown, fallback: number): number {
  if (typeof price === 'string' && price.trim() === '') return fallback;
  const n = Math.round(safeNumber(price, fallback));
  if (!Number.isFinite(n) || n < 0) return fallback >= 0 ? fallback : 0;
  if (n > MAX_SERVICE_PRICE) return MAX_SERVICE_PRICE;
  return n;
}

export function validatePriceInput(
  raw: string
): { valid: true; value: number } | { valid: false; error: string } {
  const trimmed = raw.replace(/\s+/g, '').replace(',', '.').trim();
  if (!trimmed) {
    return { valid: false, error: 'Укажите цену (не пустое значение)' };
  }
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return { valid: false, error: 'Допустимы только числа' };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || Number.isNaN(num)) {
    return { valid: false, error: 'Некорректное число' };
  }
  if (num < 0) {
    return { valid: false, error: 'Цена не может быть отрицательной' };
  }
  if (num > MAX_SERVICE_PRICE) {
    return {
      valid: false,
      error: `Максимум ${new Intl.NumberFormat('ru-RU').format(MAX_SERVICE_PRICE)} ₽`,
    };
  }
  return { valid: true, value: Math.round(num) };
}

export function applyBulkPriceAdjustment(
  price: number,
  percent: number,
  rounding: PriceRoundingStep
): number {
  const safeBase = Number.isFinite(price) && price >= 0 ? price : 0;
  const safePct = Number.isFinite(percent) ? percent : 0;
  const adjusted = safeBase * (1 + safePct / 100);
  if (!Number.isFinite(adjusted) || adjusted <= 0) return 0;

  let result = Math.round(adjusted);
  if (rounding === '100') {
    result = Math.round(adjusted / 100) * 100;
  } else if (rounding === '500') {
    result = Math.round(adjusted / 500) * 500;
  }

  if (result < 0) return 0;
  if (result > MAX_SERVICE_PRICE) return MAX_SERVICE_PRICE;
  return result;
}

export function formatRub(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `${new Intl.NumberFormat('ru-RU').format(safe)} ₽`;
}

export function formatRubPdf(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `${new Intl.NumberFormat('ru-RU').format(safe)} RUB`;
}

export function formatHours(hours: number): string {
  const safe = Number.isFinite(hours) ? Math.max(0, hours) : 0;
  const rounded = Math.round(safe * 10) / 10;
  return `${rounded} ч`;
}

export function toLocalDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDateStr(): string {
  return toLocalDateString(new Date());
}

export function addDaysToDateStr(baseDateStr: string, days: number): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  if (!y || !m || !d) return getTodayDateStr();
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toLocalDateString(dt);
}

export function formatDateRu(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'short',
  });
}

export function getInitialDemoBookedSlots(): BookedSlot[] {
  const today = getTodayDateStr();
  const tomorrow = addDaysToDateStr(today, 1);
  const dayAfter = addDaysToDateStr(today, 2);
  return [
    { date: today, time: '11:30' },
    { date: today, time: '16:30' },
    { date: tomorrow, time: '09:00' },
    { date: tomorrow, time: '14:00' },
    { date: dayAfter, time: '11:30' },
  ];
}

export function isSlotBooked(
  bookedSlots: BookedSlot[],
  date: string,
  time: string
): boolean {
  return bookedSlots.some((s) => s.date === date && s.time === time);
}

export function getFirstAvailableTimeSlot(
  bookedSlots: BookedSlot[],
  date: string
): string | null {
  for (const time of TIME_SLOTS) {
    if (!isSlotBooked(bookedSlots, date, time)) {
      return time;
    }
  }
  return null;
}

export function resolveBrandName(brandSelect: string, customBrand: string): string {
  if (brandSelect === OTHER_BRAND_VALUE) {
    return customBrand.trim() || 'Другая марка';
  }
  return brandSelect || 'Автомобиль не выбран';
}

export function calculateSummary(
  selectedServices: SelectedServicesMap,
  catalogServices: AdminServiceItem[],
  year: number
): CalculationSummary {
  const lines: CalculationLine[] = [];

  for (const service of catalogServices) {
    if (!service.active) continue;
    const rawQty = selectedServices[service.id];
    if (!rawQty || rawQty <= 0) continue;
    const qty = service.allowQty ? clampQty(rawQty, service.maxQty) : 1;
    const unitPrice = sanitizePrice(service.defaultPrice, 0);

    lines.push({
      service,
      qty,
      unitPrice,
      lineTotal: unitPrice * qty,
      lineHours: Math.round(service.hours * qty * 10) / 10,
    });
  }

  const totalPrice = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const rawHours = lines.reduce((sum, l) => sum + l.lineHours, 0);
  const isOlderCar = Number.isFinite(year) && year <= 2015;
  const totalHours =
    Math.round((isOlderCar ? rawHours * 1.15 : rawHours) * 10) / 10;

  const ageNote =
    isOlderCar && lines.length > 0
      ? `Для авто ${year} г.в. заложено +15% времени в боксе на тщательную подготовку ЛКП и проёмов.`
      : null;

  return {
    lines,
    totalPrice,
    totalHours,
    selectedCount: lines.length,
    ageNote,
  };
}
