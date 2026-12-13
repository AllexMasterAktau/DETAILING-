import { useState } from 'react';
import { CalendarX2, Check, Copy, Download, ExternalLink, RotateCcw } from 'lucide-react';
import { BookingRecord } from '../types/detailing';
import { formatDateRu, formatHours, formatRub } from '../utils/calculator';
import {
  buildSummaryFromBookingRecord,
  buildWhatsAppUrl,
  copyTextWithFallback,
  TELEGRAM_URL,
} from '../utils/messengers';
import { exportBookingEstimateToPdf } from '../utils/pdfExport';

interface HistorySectionProps {
  bookings: BookingRecord[];
  onReleaseBookingSlot: (bookingId: string) => void;
  onResetAllDemoSlots: () => void;
}

export function HistorySection({
  bookings,
  onReleaseBookingSlot,
  onResetAllDemoSlots,
}: HistorySectionProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyPdfId, setBusyPdfId] = useState<string | null>(null);

  const handleCopy = async (rec: BookingRecord) => {
    const text = buildSummaryFromBookingRecord(rec);
    await copyTextWithFallback(text);
    setCopiedId(rec.id);
    setTimeout(() => setCopiedId(null), 3000);
  };

  const handlePdf = async (rec: BookingRecord) => {
    setBusyPdfId(rec.id);
    try {
      await exportBookingEstimateToPdf({
        brand: rec.brand,
        year: rec.year,
        summary: {
          lines: rec.services.map((s) => ({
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
          totalPrice: rec.totalPrice,
          totalHours: rec.totalHours,
          selectedCount: rec.services.length,
          ageNote: null,
        },
        date: rec.date,
        time: rec.time,
        clientName: rec.clientName,
        clientContact: rec.clientContact,
        comment: rec.comment,
        bookingId: rec.id,
      });
    } finally {
      setBusyPdfId(null);
    }
  };

  return (
    <section
      id="history"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 scroll-mt-20"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
            История заявок и управление слотами (локально в браузере)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Все оформленные записи сохраняются в localStorage, а их слоты помечаются как занятые.
          </p>
        </div>

        <button
          type="button"
          onClick={onResetAllDemoSlots}
          className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Сбросить слоты к демо-расписанию</span>
        </button>
      </div>

      {bookings.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-500">
          Вы пока не оформили ни одной записи. Выберите услуги и свободный слот выше, затем нажмите
          «Записаться».
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {bookings.map((rec) => {
            const summaryText = buildSummaryFromBookingRecord(rec);
            const wa = buildWhatsAppUrl(summaryText);

            return (
              <div
                key={rec.id}
                className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                    <span>
                      {rec.brand} ({rec.year} г.в.)
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-blue-700 font-mono">
                      {formatDateRu(rec.date)}, {rec.time}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600">
                    {rec.services.map((s) => `${s.name}${s.qty > 1 ? ` × ${s.qty}` : ''}`).join(' · ')}
                  </div>

                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                    {(rec.clientName || rec.clientContact) && (
                      <>
                        <span>
                          Клиент: {[rec.clientName, rec.clientContact].filter(Boolean).join(' · ')}
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatRub(rec.totalPrice)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>~{formatHours(rec.totalHours)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={wa.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                  >
                    <span>WhatsApp</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>

                  <a
                    href={TELEGRAM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => void handleCopy(rec)}
                    className="min-h-[40px] px-3 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                  >
                    <span>Telegram</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>

                  <button
                    type="button"
                    onClick={() => void handleCopy(rec)}
                    className="min-h-[40px] px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
                  >
                    {copiedId === rec.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                        <span>Скопировано</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Текст</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={busyPdfId === rec.id}
                    onClick={() => void handlePdf(rec)}
                    className="min-h-[40px] px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{busyPdfId === rec.id ? '...' : 'PDF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onReleaseBookingSlot(rec.id)}
                    title="Отменить запись и освободить слот"
                    className="min-h-[40px] px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded-lg inline-flex items-center gap-1.5"
                  >
                    <CalendarX2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Освободить слот</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
