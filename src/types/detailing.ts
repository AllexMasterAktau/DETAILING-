export type SectionId = 'overview' | 'calculator' | 'booking' | 'history';

export type FontScale = 'md' | 'lg' | 'xl';

export type PriceRoundingStep = 'none' | '100' | '500';

export interface DetailingService {
  id: string;
  name: string;
  defaultPrice: number;
  hours: number;
  allowQty: boolean;
  unitLabel: string;
  maxQty: number;
  note: string;
}

export interface AdminServiceItem extends DetailingService {
  active: boolean;
  isCustom?: boolean;
}

export type SelectedServicesMap = Record<string, number>;
export type CustomPricesMap = Record<string, number>;

export interface BookedSlot {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  bookingId?: string;
}

export interface BookingServiceSnapshot {
  id: string;
  name: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  hours: number;
}

export interface BookingRecord {
  id: string;
  createdAt: string;
  brand: string;
  year: number;
  services: BookingServiceSnapshot[];
  totalPrice: number;
  totalHours: number;
  date: string;
  time: string;
  clientName: string;
  clientContact: string;
  comment: string;
}

export interface CalculationLine {
  service: DetailingService;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  lineHours: number;
}

export interface CalculationSummary {
  lines: CalculationLine[];
  totalPrice: number;
  totalHours: number;
  selectedCount: number;
  ageNote: string | null;
}

export interface PersistedState {
  brandSelect: string;
  customBrand: string;
  year: number;
  selectedServices: SelectedServicesMap;
  customPrices: CustomPricesMap;
  catalogServices: AdminServiceItem[];
  bookedSlots: BookedSlot[];
  bookingHistory: BookingRecord[];
  fontScale: FontScale;
  clientName: string;
  clientContact: string;
  comment: string;
}

export interface AnalystMessage {
  id: string;
  role: 'user' | 'analyst';
  text: string;
  createdAt: string;
  modeLabel?: string;
}
