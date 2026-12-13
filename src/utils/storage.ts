import { CAR_BRANDS, DETAILING_SERVICES, OTHER_BRAND_VALUE, TIME_SLOTS } from '../data/catalog';
import {
  AdminServiceItem,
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
  MAX_SERVICE_PRICE,
  sanitizePrice,
} from './calculator';

const STORAGE_KEY = 'ibs_detailing_calc_v2';

export function sanitizeString(val: unknown, fallback = '', maxLen = 120): string {
  if (typeof val !== 'string') return fallback;
  return val
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeInputPreserveSpaces(val: unknown, fallback = '', maxLen = 120): string {
  if (typeof val !== 'string') return fallback;
  return val.replace(/[\u0000-\u001F\u007F]/g, '').slice(0, maxLen);
}

function isValidDateStr(str: unknown): str is string {
  return typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);
}

function isValidTimeStr(str: unknown): str is string {
  return typeof str === 'string' && TIME_SLOTS.includes(str);
}

export function getDefaultCatalogServices(): AdminServiceItem[] {
  return DETAILING_SERVICES.map((svc) => ({
    ...svc,
    active: true,
    isCustom: false,
  }));
}

function normalizeCatalogServices(
  rawList: unknown,
  legacyCustomPrices: CustomPricesMap
): AdminServiceItem[] {
  const baseMap = new Map(DETAILING_SERVICES.map((s) => [s.id, s]));

  if (!Array.isArray(rawList) || rawList.length === 0) {
    return DETAILING_SERVICES.map((svc) => ({
      ...svc,
      defaultPrice:
        typeof legacyCustomPrices[svc.id] === 'number'
          ? sanitizePrice(legacyCustomPrices[svc.id], svc.defaultPrice)
          : svc.defaultPrice,
      active: true,
      isCustom: false,
    }));
  }

  const normalized: AdminServiceItem[] = [];
  const seenIds = new Set<string>();

  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const rawId = typeof obj.id === 'string' ? obj.id.trim().slice(0, 64) : '';
    if (!rawId || seenIds.has(rawId)) continue;
    if (rawId === '__proto__' || rawId === 'constructor' || rawId === 'prototype') continue;

    const base = baseMap.get(rawId);
    if (base) {
      seenIds.add(rawId);
      const cleanName = sanitizeString(obj.name, base.name, 140) || base.name;
      const cleanPrice = sanitizePrice(obj.defaultPrice, base.defaultPrice);
      const active = typeof obj.active === 'boolean' ? obj.active : true;
      normalized.push({
        ...base,
        name: cleanName,
        defaultPrice: cleanPrice,
        active,
        isCustom: false,
      });
    } else {
      const cleanName = sanitizeString(obj.name, '', 140);
      if (!cleanName) continue;
      const rawPrice = obj.defaultPrice;
      const numPrice =
        typeof rawPrice === 'number' && Number.isFinite(rawPrice) && rawPrice >= 0
          ? Math.min(MAX_SERVICE_PRICE, Math.round(rawPrice))
          : null;
      if (numPrice === null) continue;

      seenIds.add(rawId);
      const rawHours =
        typeof obj.hours === 'number' && Number.isFinite(obj.hours) && obj.hours > 0 && obj.hours <= 48
          ? Math.round(obj.hours * 10) / 10
          : 2;

      normalized.push({
        id: rawId,
        name: cleanName,
        defaultPrice: numPrice,
        hours: rawHours,
        allowQty: Boolean(obj.allowQty),
        unitLabel: sanitizeString(obj.unitLabel, 'услуга', 30) || 'услуга',
        maxQty: Boolean(obj.allowQty) ? 10 : 1,
        note: sanitizeString(obj.note, 'Пользовательская услуга прайса', 140) || 'Пользовательская услуга прайса',
        active: typeof obj.active === 'boolean' ? obj.active : true,
        isCustom: true,
      });
    }
  }

  // Ensure all baseline services exist even if missing from older snapshots
  for (const base of DETAILING_SERVICES) {
    if (!seenIds.has(base.id)) {
      normalized.push({
        ...base,
        active: true,
        isCustom: false,
      });
    }
  }

  return normalized;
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
    catalogServices: getDefaultCatalogServices(),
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

    const baseServiceMap = new Map(DETAILING_SERVICES.map((s) => [s.id, s]));
    const customPrices: CustomPricesMap = {};
    if (parsed.customPrices && typeof parsed.customPrices === 'object') {
      for (const [id, price] of Object.entries(parsed.customPrices)) {
        const svc = baseServiceMap.get(id);
        if (!svc) continue;
        const sanitized = sanitizePrice(price, svc.defaultPrice);
        if (sanitized !== svc.defaultPrice) {
          customPrices[id] = sanitized;
        }
      }
    }

    const catalogServices = normalizeCatalogServices(parsed.catalogServices, customPrices);
    const catalogMap = new Map(catalogServices.map((s) => [s.id, s]));

    const selectedServices: SelectedServicesMap = {};
    if (parsed.selectedServices && typeof parsed.selectedServices === 'object') {
      for (const [id, qty] of Object.entries(parsed.selectedServices)) {
        const svc = catalogMap.get(id);
        if (!svc || !svc.active) continue;
        const num = Number(qty);
        if (Number.isFinite(num) && num > 0) {
          selectedServices[id] = svc.allowQty ? clampQty(num, svc.maxQty) : 1;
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
      customBrand: sanitizeInputPreserveSpaces(parsed.customBrand, '', 60),
      year,
      selectedServices,
      customPrices,
      catalogServices,
      bookedSlots,
      bookingHistory,
      fontScale,
      clientName: sanitizeInputPreserveSpaces(parsed.clientName, '', 80),
      clientContact: sanitizeInputPreserveSpaces(parsed.clientContact, '', 80),
      comment: sanitizeInputPreserveSpaces(parsed.comment, '', 300),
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

export function buildCatalogExportPayload(services: AdminServiceItem[]): string {
  const payload = {
    app: 'DETAILING Терминал',
    vendor: 'Intelligent Business Systems®',
    version: 1,
    exportedAt: new Date().toISOString(),
    services: services.map((s) => ({
      id: s.id,
      name: s.name,
      defaultPrice: s.defaultPrice,
      active: s.active,
      hours: s.hours,
      allowQty: s.allowQty,
      unitLabel: s.unitLabel,
      note: s.note,
      isCustom: Boolean(s.isCustom),
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportedCatalogJson(
  rawText: string
): { ok: true; services: AdminServiceItem[] } | { ok: false; error: string } {
  if (!rawText || rawText.length > 512 * 1024) {
    return { ok: false, error: 'Файл пуст или превышает допустимый размер (512 КБ).' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Некорректный формат JSON. Проверьте структуру файла.' };
  }

  let candidateList: unknown = null;
  if (Array.isArray(parsed)) {
    candidateList = parsed;
  } else if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { services?: unknown }).services)) {
    candidateList = (parsed as { services: unknown[] }).services;
  }

  if (!Array.isArray(candidateList) || candidateList.length === 0) {
    return { ok: false, error: 'В JSON-файле не найден массив услуг (services).' };
  }

  // Validate at least one valid entry exists before normalizing
  let validEntryCount = 0;
  for (const item of candidateList) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const name = sanitizeString(obj.name, '', 140);
    const price = obj.defaultPrice;
    if (
      typeof obj.id === 'string' &&
      obj.id.trim().length > 0 &&
      name.length > 0 &&
      typeof price === 'number' &&
      Number.isFinite(price) &&
      price >= 0 &&
      price <= MAX_SERVICE_PRICE
    ) {
      validEntryCount += 1;
    }
  }

  if (validEntryCount === 0) {
    return {
      ok: false,
      error: 'Ни одна услуга в файле не прошла проверку (требуются поля id, name и неотрицательная цена defaultPrice).',
    };
  }

  const normalized = normalizeCatalogServices(candidateList, {});
  return { ok: true, services: normalized };
}
