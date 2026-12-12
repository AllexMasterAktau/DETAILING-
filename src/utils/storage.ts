import { CAR_BRANDS, DETAILING_SERVICES, OTHER_BRAND_VALUE, TIME_SLOTS } from '../data/catalog';
import {
  BookedSlot,
  BookingRecord,
  CustomPricesMap,
  FontScale,
  PersistedState,
  SelectedServicesMap,
} from '../types/detailing';
import {
  clampQty,
  getInitialDemoBookedSlots,
  sanitizePrice,
} from './calculator';

const STORAGE_KEY = 'ibs_detailing_calc_v2';

function sanitizeString(val: unknown, fallback = '', maxLen = 120): string {
  if (typeof val !== 'string') return fallback;
  return val.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, maxLen);
}

function isValidDateStr(str: unknown): str is string {
  return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
}

function isValidTimeStr(str: unknown): str is string {
  return typeof str === 'string' && TIME_SLOTS.includes(str);
}

export function getDefaultPersistedState(): PersistedState {
  return {
    brandSelect: 'BMW',
    customBrand: '',
    year: 2022,
    selectedServices: {
      three_phase_wash: 1,
      body_polishing: 1,
      ceramic_coating: 1,
    },
    customPrices: {},
    bookedSlots: getInitialDemoBookedSlots(),
    bookingHistory: [],
    fontScale: 'md',
    clientName: '',
    clientContact: '',
    comment: '',
  };
}

export function loadPersistedState(): PersistedState {
  const defaults = getDefaultPersistedState();
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return defaults;
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed || typeof parsed !== 'object') return defaults;

    const brandSelect =
      typeof parsed.brandSelect === 'string' &&
      (CAR_BRANDS.includes(parsed.brandSelect) || parsed.brandSelect === OTHER_BRAND_VALUE)
        ? parsed.brandSelect
        : defaults.brandSelect;

    const year =
      typeof parsed.year === 'number' &&
      Number.isInteger(parsed.year) &&
      parsed.year >= 1990 &&
      parsed.year <= 2026
        ? parsed.year
        : defaults.year;

    const serviceMap = new Map(DETAILING_SERVICES.map((s) => [s.id, s]));
    const selectedServices: SelectedServicesMap = {};
    if (parsed.selectedServices && typeof parsed.selectedServices === 'object') {
      for (const [id, qty] of Object.entries(parsed.selectedServices)) {
        const svc = serviceMap.get(id);
        if (!svc) continue;
        const num = Number(qty);
        if (Number.isFinite(num) && num > 0) {
          selectedServices[id] = svc.allowQty ? clampQty(num, svc.maxQty) : 1;
        }
      }
    }

    const customPrices: CustomPricesMap = {};
    if (parsed.customPrices && typeof parsed.customPrices === 'object') {
      for (const [id, price] of Object.entries(parsed.customPrices)) {
        const svc = serviceMap.get(id);
        if (!svc) continue;
        const sanitized = sanitizePrice(price, svc.defaultPrice);
        if (sanitized !== svc.defaultPrice) {
          customPrices[id] = sanitized;
        }
      }
    }

    const bookedSlots: BookedSlot[] = [];
    const seenSlots = new Set<string>();
    if (Array.isArray(parsed.bookedSlots)) {
      for (const slot of parsed.bookedSlots) {
        if (!slot || typeof slot !== 'object') continue;
        if (!isValidDateStr(slot.date) || !isValidTimeStr(slot.time)) continue;
        const key = `${slot.date}__${slot.time}`;
        if (seenSlots.has(key)) continue;
        seenSlots.add(key);
        bookedSlots.push({
          date: slot.date,
          time: slot.time,
          bookingId: typeof slot.bookingId === 'string' ? slot.bookingId : undefined,
        });
      }
    } else {
      bookedSlots.push(...defaults.bookedSlots);
    }

    const bookingHistory: BookingRecord[] = Array.isArray(parsed.bookingHistory)
      ? parsed.bookingHistory
          .filter(
            (b): b is BookingRecord =>
              Boolean(b && typeof b === 'object' && typeof b.id === 'string' && isValidDateStr(b.date))
          )
          .slice(0, 20)
      : [];

    const fontScale: FontScale =
      parsed.fontScale === 'md' || parsed.fontScale === 'lg' || parsed.fontScale === 'xl'
        ? parsed.fontScale
        : 'md';

    return {
      brandSelect,
      customBrand: sanitizeString(parsed.customBrand, '', 60),
      year,
      selectedServices,
      customPrices,
      bookedSlots,
      bookingHistory,
      fontScale,
      clientName: sanitizeString(parsed.clientName, '', 80),
      clientContact: sanitizeString(parsed.clientContact, '', 80),
      comment: sanitizeString(parsed.comment, '', 300),
    };
  } catch {
    return defaults;
  }
}

export function savePersistedState(state: PersistedState): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
