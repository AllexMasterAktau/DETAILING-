import { useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  MessageSquareText,
  Minus,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CAR_BRANDS,
  CAR_YEARS,
  OTHER_BRAND_VALUE,
  TIME_SLOTS,
} from '../data/catalog';
import {
  AdminServiceItem,
  BookedSlot,
  BookingRecord,
  CalculationSummary,
  SelectedServicesMap,
} from '../types/detailing';
import {
  addDaysToDateStr,
  clampQty,
  formatDateRu,
  formatHours,
  formatRub,
  getTodayDateStr,
  isSlotBooked,
} from '../utils/calculator';
import {
  buildCalculationRequestSummary,
  buildSummaryFromBookingRecord,
  buildWhatsAppUrl,
  copyTextWithFallback,
  TELEGRAM_URL,
} from '../utils/messengers';
import { exportBookingEstimateToPdf } from '../utils/pdfExport';

interface CalculatorBookingSectionProps {
  brandSelect: string;
  customBrand: string;
  resolvedBrand: string;
  year: number;
  onChangeBrandSelect: (val: string) => void;
  onChangeCustomBrand: (val: string) => void;
  onChangeYear: (val: number) => void;
  selectedServices: SelectedServicesMap;
  services: AdminServiceItem[];
  onToggleService: (id: string) => void;
  onChangeQty: (id: string, qty: number) => void;
  onClearServices: () => void;
  summary: CalculationSummary;
  selectedDate: string;
  selectedTime: string | null;
  onChangeDate: (date: string) => void;
  onChangeTime: (time: string) => void;
  bookedSlots: BookedSlot[];
  clientName: string;
  clientContact: string;
  comment: string;
  onChangeClientName: (v: string) => void;
  onChangeClientContact: (v: string) => void;
  onChangeComment: (v: string) => void;
  onSubmitBooking: () => BookingRecord | null;
  onOpenAnalyst: () => void;
}

export function CalculatorBookingSection({
  brandSelect,
  customBrand,
  resolvedBrand,
  year,
  onChangeBrandSelect,
  onChangeCustomBrand,
  onChangeYear,
  selectedServices,
  services,
  onToggleService,
  onChangeQty,
  onClearServices,
  summary,
  selectedDate,
  selectedTime,
  onChangeDate,
  onChangeTime,
  bookedSlots,
  clientName,
  clientContact,
  comment,
  onChangeClientName,
  onChangeClientContact,
  onChangeComment,
  onSubmitBooking,
  onOpenAnalyst,
}: CalculatorBookingSectionProps) {
  const [brandFilter, setBrandFilter] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'manual'>('idle');
  const [showSummaryPreview, setShowSummaryPreview] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const dispatchBoxRef = useRef<HTMLDivElement | null>(null);
  const summaryTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const today = getTodayDateStr();
  const quickDates = [
    { label: 'Сегодня', value: today },
    { label: 'Завтра', value: addDaysToDateStr(today, 1) },
    { label: 'Через 2 дня', value: addDaysToDateStr(today, 2) },
    { label: 'Через 3 дня', value: addDaysToDateStr(today, 3) },
  ];

  const activeServices = useMemo(
    () => services.filter((s) => s.active),
    [services]
  );

  const filteredBrands = useMemo(() => {
    const q = brandFilter.trim().toLowerCase();
    if (!q) return CAR_BRANDS;
    return CAR_BRANDS.filter((b) => b.toLowerCase().includes(q));
  }, [brandFilter]);

  const handleBrandFilterChange = (val: string) => {
    setBrandFilter(val);
    const q = val.trim().toLowerCase();
    if (!q) return;
    const matches = CAR_BRANDS.filter((b) => b.toLowerCase().includes(q));
    if (matches.length > 0 && !matches.includes(brandSelect)) {
      setConfirmedBooking(null);
      onChangeBrandSelect(matches[0]);
    }
  };

  const freeSlotsCountForDate = useMemo(
    () => TIME_SLOTS.filter((t) => !isSlotBooked(bookedSlots, selectedDate, t)).length,
    [bookedSlots, selectedDate]
  );

  const activeSummaryText = useMemo(() => {
    if (confirmedBooking) {
      return buildSummaryFromBookingRecord(confirmedBooking);
    }
    return buildCalculationRequestSummary({
      brand: resolvedBrand,
      year,
      summary,
      date: selectedDate,
      time: selectedTime,
      clientName,
      clientContact,
      comment,
    });
  }, [
    confirmedBooking,
    resolvedBrand,
    year,
    summary,
    selectedDate,
    selectedTime,
    clientName,
    clientContact,
    comment,
  ]);

  const whatsappMeta = useMemo(
    () => buildWhatsAppUrl(activeSummaryText),
    [activeSummaryText]
  );

  const triggerCopyWithFeedback = async (textToCopy: string) => {
    const result = await copyTextWithFallback(textToCopy);
    setCopyStatus(result);
    if (result === 'manual') {
      setShowSummaryPreview(true);
      setTimeout(() => {
        if (summaryTextareaRef.current) {
          summaryTextareaRef.current.focus();
          summaryTextareaRef.current.select();
        }
      }, 60);
    } else {
      setTimeout(() => {
        setCopyStatus((prev) => (prev === 'copied' ? 'idle' : prev));
      }, 4500);
    }
  };

  const handleBookClick = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (summary.selectedCount === 0) {
      setFormError('Отметьте хотя бы одну услугу галочкой для расчёта и записи.');
      return;
    }
    if (brandSelect === OTHER_BRAND_VALUE && !customBrand.trim()) {
      setFormError('Укажите название марки автомобиля вручную.');
      return;
    }
    if (!selectedTime || isSlotBooked(bookedSlots, selectedDate, selectedTime)) {
      setFormError('Выбранный временной слот уже занят или не выбран. Выберите свободное время.');
      return;
    }

    const created = onSubmitBooking();
    if (!created) {
      setFormError('Этот слот уже занят. Пожалуйста, выберите другое свободное время.');
      return;
    }

    setConfirmedBooking(created);
    const createdText = buildSummaryFromBookingRecord(created);
    void triggerCopyWithFeedback(createdText);

    setTimeout(() => {
      dispatchBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 80);
  };

  const handleCopySummary = async () => {
    await triggerCopyWithFeedback(activeSummaryText);
  };

  const handleDownloadPdf = async () => {
    setPdfLoading(true);
    setPdfError(null);
    try {
      const pdfSummary: CalculationSummary = confirmedBooking
        ? {
            lines: confirmedBooking.services.map((s) => ({
              service: {
                id: s.id,
                name: s.name,
                defaultPrice: s.unitPrice,
                hours: s.hours,
                allowQty: s.qty > 1,
                unitLabel: 'услуга',
                maxQty: 10,
                note: '',
              },
              qty: s.qty,
              unitPrice: s.unitPrice,
              lineTotal: s.lineTotal,
              lineHours: s.hours,
            })),
            totalPrice: confirmedBooking.totalPrice,
            totalHours: confirmedBooking.totalHours,
            selectedCount: confirmedBooking.services.length,
            ageNote: null,
          }
        : summary;

      await exportBookingEstimateToPdf({
        brand: confirmedBooking ? confirmedBooking.brand : resolvedBrand,
        year: confirmedBooking ? confirmedBooking.year : year,
        summary: pdfSummary,
        date: confirmedBooking ? confirmedBooking.date : selectedDate,
        time: confirmedBooking ? confirmedBooking.time : selectedTime,
        clientName: confirmedBooking ? confirmedBooking.clientName : clientName,
        clientContact: confirmedBooking ? confirmedBooking.clientContact : clientContact,
        comment: confirmedBooking ? confirmedBooking.comment : comment,
        bookingId: confirmedBooking?.id,
      });
    } catch {
      setPdfError('Не удалось сформировать PDF в браузере. Используйте отправку текста в мессенджер.');
    } finally {
      setPdfLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT COLUMN: Vehicle + Checkboxes Calculator */}
      <section
        id="calculator"
        className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6 scroll-mt-20"
      >
        <div className="border-b border-slate-100 pb-4">
          <div className="text-xs text-slate-500">Калькулятор услуг</div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
            1. Автомобиль и галочки услуг
          </h2>
        </div>

        {/* Car Brand (<select> + search + Other) & Year (<select>) */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
          <div className="sm:col-span-8 space-y-2">
            <label htmlFor="brand-filter" className="block text-sm font-medium text-slate-700">
              Марка автомобиля ({CAR_BRANDS.length}+ марок)
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="brand-filter"
                type="search"
                value={brandFilter}
                onChange={(e) => handleBrandFilterChange(e.target.value)}
                placeholder="Быстрый фильтр марки: BMW, Zeekr, Geely, Lada..."
                className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <select
              id="brand-select"
              aria-label="Выбор марки автомобиля"
              value={brandSelect}
              onChange={(e) => {
                setConfirmedBooking(null);
                setCopyStatus('idle');
                onChangeBrandSelect(e.target.value);
              }}
              className="w-full min-h-[44px] px-3 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              {filteredBrands.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
              <option value={OTHER_BRAND_VALUE}>Другая марка (ввести вручную)</option>
            </select>

            {brandSelect === OTHER_BRAND_VALUE && (
              <input
                type="text"
                maxLength={60}
                value={customBrand}
                onChange={(e) => {
                  setConfirmedBooking(null);
                  setCopyStatus('idle');
                  onChangeCustomBrand(e.target.value);
                }}
                placeholder="Введите марку и модель вручную..."
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-blue-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            )}
          </div>

          <div className="sm:col-span-4 space-y-2">
            <label htmlFor="year-select" className="block text-sm font-medium text-slate-700">
              Год выпуска
            </label>
            <select
              id="year-select"
              value={year}
              onChange={(e) => {
                setConfirmedBooking(null);
                setCopyStatus('idle');
                onChangeYear(Number(e.target.value));
              }}
              className="w-full min-h-[44px] px-3 py-2 text-sm font-mono font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 tabular-nums"
            >
              {CAR_YEARS.map((y) => (
                <option key={y} value={y}>
                  {y} г.
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500">От 2026 до 1990 года</p>
          </div>
        </div>

        {/* Services Checkboxes List */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-800">
              Отметьте нужные услуги ({activeServices.length} позиций):
            </span>
            {summary.selectedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setConfirmedBooking(null);
                  setCopyStatus('idle');
                  onClearServices();
                }}
                className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-md inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Снять все галочки</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
            {activeServices.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500 bg-white">
                В прайс-листе пока нет активных услуг.
              </div>
            ) : (
              activeServices.map((svc) => {
                const qty = selectedServices[svc.id] || 0;
                const checked = qty > 0;
                const price = svc.defaultPrice;
                const lineTotal = checked ? price * qty : price;

                return (
                  <div
                    key={svc.id}
                    className={`p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      checked ? 'bg-blue-50/45' : 'bg-white hover:bg-slate-50/70'
                    }`}
                  >
                    <label className="flex items-start gap-3.5 cursor-pointer flex-1 min-w-0">
                      <span className="relative flex items-center justify-center shrink-0 mt-0.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setConfirmedBooking(null);
                            setCopyStatus('idle');
                            onToggleService(svc.id);
                          }}
                          className="peer sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={`w-6 h-6 rounded-md border flex items-center justify-center transition-colors ${
                            checked
                              ? 'bg-blue-700 border-blue-700 text-white'
                              : 'bg-white border-slate-300 text-transparent'
                          }`}
                        >
                          <Check className="w-4 h-4" />
                        </span>
                      </span>

                      <span className="space-y-0.5 min-w-0">
                        <span className="block text-sm sm:text-base font-medium text-slate-900 leading-snug">
                          {svc.name}
                        </span>
                        <span className="block text-xs text-slate-500 leading-snug">
                          {svc.note} · ~{formatHours(svc.hours)}
                        </span>
                      </span>
                    </label>

                    <div className="flex items-center justify-between sm:justify-end gap-3 pl-9 sm:pl-0 shrink-0">
                      {checked && svc.allowQty && (
                        <div className="flex items-center border border-slate-300 rounded-lg bg-white overflow-hidden">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmedBooking(null);
                              setCopyStatus('idle');
                              if (qty <= 1) {
                                onToggleService(svc.id);
                              } else {
                                onChangeQty(svc.id, qty - 1);
                              }
                            }}
                            aria-label={`Уменьшить количество для ${svc.name}`}
                            className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-100"
                          >
                            <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <span className="w-8 text-center font-mono text-xs font-semibold text-slate-900 tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmedBooking(null);
                              setCopyStatus('idle');
                              onChangeQty(svc.id, clampQty(qty + 1, svc.maxQty));
                            }}
                            disabled={qty >= svc.maxQty}
                            aria-label={`Увеличить количество для ${svc.name}`}
                            className="w-9 h-9 flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}

                      <div className="text-right">
                        <div
                          className={`font-mono text-sm sm:text-base font-semibold tabular-nums ${
                            checked ? 'text-blue-800' : 'text-slate-900'
                          }`}
                        >
                          {formatRub(lineTotal)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Instant Total Strip */}
        <div className="bg-slate-900 text-white rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-slate-300">
              {resolvedBrand} ({year} г.в.) · Выбрано услуг: {summary.selectedCount}
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums">
              {formatRub(summary.totalPrice)}
            </div>
            <div className="text-xs text-slate-300 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ориентировочно в боксе: ~{formatHours(summary.totalHours)}</span>
            </div>
            {summary.ageNote && (
              <div className="text-[11px] text-amber-300 pt-0.5">{summary.ageNote}</div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenAnalyst}
              className="min-h-[44px] px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <MessageSquareText className="w-4 h-4" aria-hidden="true" />
              <span>Спросить аналитика</span>
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={pdfLoading}
              className="min-h-[44px] px-3.5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {pdfLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="w-4 h-4" aria-hidden="true" />
              )}
              <span>PDF</span>
            </button>
          </div>
        </div>
      </section>

      {/* RIGHT COLUMN: Date & Free Time Slots + Client Booking Form */}
      <section
        id="booking"
        className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5 scroll-mt-20"
      >
        <div className="border-b border-slate-100 pb-4">
          <div className="text-xs text-slate-500">Запись без пересечений</div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
            2. Свободные дата и время
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Занятые слоты автоматически исключаются из доступных вариантов.
          </p>
        </div>

        <form onSubmit={handleBookClick} className="space-y-5">
          {/* Date selection */}
          <div className="space-y-2.5">
            <label htmlFor="booking-date" className="block text-sm font-medium text-slate-700">
              Дата визита
            </label>
            <div className="relative">
              <Calendar
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="booking-date"
                type="date"
                min={today}
                value={selectedDate}
                onChange={(e) => {
                  setConfirmedBooking(null);
                  setFormError(null);
                  if (e.target.value) onChangeDate(e.target.value);
                }}
                className="w-full min-h-[44px] pl-10 pr-3.5 py-2 text-sm font-mono font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {quickDates.map((qd) => (
                <button
                  key={qd.value}
                  type="button"
                  onClick={() => {
                    setConfirmedBooking(null);
                    setFormError(null);
                    onChangeDate(qd.value);
                  }}
                  className={`min-h-[36px] px-3 py-1 text-xs font-medium rounded-lg border transition-colors ${
                    selectedDate === qd.value
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {qd.label}
                </button>
              ))}
            </div>
          </div>

          {/* Time Slots Grid */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-700">
                Время записи на {formatDateRu(selectedDate)}
              </span>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                Свободно: {freeSlotsCountForDate} из {TIME_SLOTS.length}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {TIME_SLOTS.map((time) => {
                const booked = isSlotBooked(bookedSlots, selectedDate, time);
                const active = !booked && selectedTime === time;

                return (
                  <button
                    key={time}
                    type="button"
                    disabled={booked}
                    onClick={() => {
                      setConfirmedBooking(null);
                      setFormError(null);
                      onChangeTime(time);
                    }}
                    className={`min-h-[52px] px-3 py-2 rounded-lg border text-center transition-colors flex flex-col items-center justify-center ${
                      booked
                        ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                        : active
                          ? 'bg-blue-700 border-blue-700 text-white shadow-sm'
                          : 'bg-white border-slate-300 text-slate-900 hover:border-blue-600 hover:bg-blue-50/40'
                    }`}
                  >
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        booked ? 'line-through' : ''
                      }`}
                    >
                      {time}
                    </span>
                    <span
                      className={`text-[11px] ${
                        booked
                          ? 'text-slate-500 font-medium'
                          : active
                            ? 'text-blue-100'
                            : 'text-emerald-700'
                      }`}
                    >
                      {booked ? 'Занято' : 'Свободно'}
                    </span>
                  </button>
                );
              })}
            </div>

            {freeSlotsCountForDate === 0 && (
              <div className="p-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg">
                На выбранную дату все слоты уже заняты. Выберите другой день.
              </div>
            )}
          </div>

          {/* Client Contact Fields */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div>
              <label htmlFor="client-name" className="block text-xs font-medium text-slate-700 mb-1">
                Ваше имя (необязательно)
              </label>
              <input
                id="client-name"
                type="text"
                maxLength={80}
                value={clientName}
                onChange={(e) => {
                  setFormError(null);
                  setConfirmedBooking(null);
                  onChangeClientName(e.target.value);
                }}
                placeholder="Например: Алексей"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div>
              <label htmlFor="client-contact" className="block text-xs font-medium text-slate-700 mb-1">
                Телефон или ник в мессенджере (необязательно)
              </label>
              <input
                id="client-contact"
                type="text"
                maxLength={80}
                value={clientContact}
                onChange={(e) => {
                  setFormError(null);
                  setConfirmedBooking(null);
                  onChangeClientContact(e.target.value);
                }}
                placeholder="+7 777 ... или @username"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div>
              <label htmlFor="client-comment" className="block text-xs font-medium text-slate-700 mb-1">
                Комментарий (необязательно)
              </label>
              <textarea
                id="client-comment"
                rows={2}
                maxLength={300}
                value={comment}
                onChange={(e) => onChangeComment(e.target.value)}
                placeholder="Цвет кузова, модель, особые пожелания..."
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
          </div>

          {formError && (
            <div className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {formError}
            </div>
          )}

          {pdfError && (
            <div className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {pdfError}
            </div>
          )}

          <button
            type="submit"
            disabled={freeSlotsCountForDate === 0}
            className="w-full min-h-[48px] px-5 py-3 bg-blue-700 hover:bg-blue-800 disabled:opacity-45 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>
              Записаться{selectedTime ? ` на ${selectedTime}` : ''} · {formatRub(summary.totalPrice)}
            </span>
          </button>
        </form>

        {/* Confirmed Booking / Direct Dispatch Box */}
        <div ref={dispatchBoxRef} className="border-t border-slate-200 pt-4 space-y-3">
          {confirmedBooking ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>
                  Заявка #{confirmedBooking.id.slice(-4)} подтверждена: {formatDateRu(confirmedBooking.date)}, {confirmedBooking.time}
                </span>
              </div>
              <p className="text-xs text-emerald-800 leading-relaxed">
                Слот зафиксирован как «Занято».{' '}
                {copyStatus === 'copied'
                  ? 'Текст заявки скопирован в буфер обмена — нажмите WhatsApp или Telegram для отправки мастеру.'
                  : copyStatus === 'manual'
                    ? 'Выделите и скопируйте готовый текст ниже, затем нажмите Telegram или откройте WhatsApp.'
                    : 'Нажмите WhatsApp или Telegram ниже, чтобы сразу отправить готовую заявку мастеру.'}
              </p>
            </div>
          ) : (
            <div className="text-xs font-medium text-slate-600">
              Быстрая отправка текущей сметы и заявки:
            </div>
          )}

          {copyStatus === 'copied' && !confirmedBooking && (
            <div className="p-2.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
              Текст заявки скопирован в буфер обмена — можно сразу вставить в чат Telegram.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href={whatsappMeta.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp — Связаться с мастером"
              className="min-h-[48px] px-3.5 py-2.5 bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div>WhatsApp</div>
                <div className="text-[11px] font-normal text-emerald-100">
                  Связаться с мастером
                </div>
              </div>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>

            <a
              href={TELEGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Telegram — Связаться с мастером"
              onClick={() => void handleCopySummary()}
              className="min-h-[48px] px-3.5 py-2.5 bg-slate-900 hover:bg-blue-800 active:bg-blue-900 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div>Telegram</div>
                <div className="text-[11px] font-normal text-slate-300">
                  Связаться с мастером
                </div>
              </div>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopySummary()}
              className="flex-1 min-h-[42px] px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
            >
              {copyStatus === 'copied' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>Текст заявки скопирован</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Скопировать заявку</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowSummaryPreview((v) => !v)}
              className="min-h-[42px] px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg transition-colors"
            >
              {showSummaryPreview ? 'Скрыть текст' : 'Текст заявки'}
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={pdfLoading}
              className="min-h-[42px] px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Скачать PDF</span>
            </button>
          </div>

          {(showSummaryPreview || copyStatus === 'manual') && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-slate-600">
                Готовый текст заявки (нажмите на поле, чтобы выделить всё):
              </div>
              <textarea
                ref={summaryTextareaRef}
                readOnly
                rows={7}
                value={activeSummaryText}
                onFocus={(e) => e.currentTarget.select()}
                onClick={(e) => e.currentTarget.select()}
                className="w-full p-3 text-xs font-mono leading-relaxed text-slate-800 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
