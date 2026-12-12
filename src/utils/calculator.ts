import { DETAILING_SERVICES, OTHER_BRAND_VALUE, TIME_SLOTS } from '../data/catalog';
import {
  BookedSlot,
  CalculationLine,
  CalculationSummary,
  CustomPricesMap,
  SelectedServicesMap,
} from '../types/detailing';

export function safeNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Number(val.replace(',', '.').replace(/\s+/g, '').trim());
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
  const n = Math.round(safeNumber(price, fallback));
  if (n < 100) return 100;
  if (n > 2000000) return 2000000;
  return n;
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
  customPrices: CustomPricesMap,
  year: number
): CalculationSummary {
  const lines: CalculationLine[] = [];

  for (const service of DETAILING_SERVICES) {
    const rawQty = selectedServices[service.id];
    if (!rawQty || rawQty <= 0) continue;
    const qty = service.allowQty ? clampQty(rawQty, service.maxQty) : 1;
    const customPrice = customPrices[service.id];
    const unitPrice =
      typeof customPrice === 'number' && Number.isFinite(customPrice) && customPrice > 0
        ? sanitizePrice(customPrice, service.defaultPrice)
        : service.defaultPrice;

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
