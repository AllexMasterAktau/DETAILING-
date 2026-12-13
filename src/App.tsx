import { useEffect, useMemo, useState } from 'react';
import { AdminModal } from './components/AdminModal';
import { AnalystModal } from './components/AnalystModal';
import { CalculatorBookingSection } from './components/CalculatorBookingSection';
import { DeveloperModal } from './components/DeveloperModal';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HistorySection } from './components/HistorySection';
import { MobileNav } from './components/MobileNav';
import { OverviewSection } from './components/OverviewSection';
import {
  AdminServiceItem,
  BookingRecord,
  PersistedState,
  SectionId,
} from './types/detailing';
import {
  calculateSummary,
  clampQty,
  getFirstAvailableTimeSlot,
  getInitialDemoBookedSlots,
  getTodayDateStr,
  isSlotBooked,
  resolveBrandName,
} from './utils/calculator';
import { buildCalculationRequestSummary } from './utils/messengers';
import { loadPersistedState, savePersistedState } from './utils/storage';

export default function App() {
  const [state, setState] = useState<PersistedState>(() => loadPersistedState());
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateStr());
  const [selectedTime, setSelectedTime] = useState<string | null>(() =>
    getFirstAvailableTimeSlot(loadPersistedState().bookedSlots, getTodayDateStr())
  );
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isAnalystOpen, setIsAnalystOpen] = useState(false);
  const [isDeveloperOpen, setIsDeveloperOpen] = useState(false);

  // Sync font scale class on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('font-scale-lg', 'font-scale-xl');
    if (state.fontScale === 'lg') root.classList.add('font-scale-lg');
    if (state.fontScale === 'xl') root.classList.add('font-scale-xl');
  }, [state.fontScale]);

  // Persist user selections, catalog prices/services, booked slots, and history locally in browser
  useEffect(() => {
    savePersistedState(state);
  }, [state]);

  // Hidden keyboard shortcut Ctrl + Shift + E to toggle Admin Mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'KeyE') {
        e.preventDefault();
        setIsAdminOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const resolvedBrand = useMemo(
    () => resolveBrandName(state.brandSelect, state.customBrand),
    [state.brandSelect, state.customBrand]
  );

  const summary = useMemo(
    () => calculateSummary(state.selectedServices, state.catalogServices, state.year),
    [state.selectedServices, state.catalogServices, state.year]
  );

  // Ensure selectedTime always points to a genuinely free slot (or null if date is full)
  const effectiveSelectedTime = useMemo(() => {
    if (selectedTime && !isSlotBooked(state.bookedSlots, selectedDate, selectedTime)) {
      return selectedTime;
    }
    return getFirstAvailableTimeSlot(state.bookedSlots, selectedDate);
  }, [selectedTime, state.bookedSlots, selectedDate]);

  const footerSummaryText = useMemo(() => {
    if (summary.selectedCount === 0) return undefined;
    return buildCalculationRequestSummary({
      brand: resolvedBrand,
      year: state.year,
      summary,
      date: selectedDate,
      time: effectiveSelectedTime,
      clientName: state.clientName,
      clientContact: state.clientContact,
      comment: state.comment,
    });
  }, [
    resolvedBrand,
    state.year,
    summary,
    selectedDate,
    effectiveSelectedTime,
    state.clientName,
    state.clientContact,
    state.comment,
  ]);

  const handleJump = (section: SectionId) => {
    const el = document.getElementById(section);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleToggleService = (serviceId: string) => {
    setState((prev) => {
      const next = { ...prev.selectedServices };
      if (next[serviceId] && next[serviceId] > 0) {
        delete next[serviceId];
      } else {
        next[serviceId] = 1;
      }
      return { ...prev, selectedServices: next };
    });
  };

  const handleChangeQty = (serviceId: string, qty: number) => {
    const svc = state.catalogServices.find((s) => s.id === serviceId);
    const clamped = clampQty(qty, svc?.maxQty ?? 10);
    setState((prev) => ({
      ...prev,
      selectedServices: {
        ...prev.selectedServices,
        [serviceId]: clamped,
      },
    }));
  };

  const handleChangeCatalogServices = (nextServices: AdminServiceItem[]) => {
    const activeIds = new Set(nextServices.filter((s) => s.active).map((s) => s.id));
    setState((prev) => {
      const prunedSelected: Record<string, number> = {};
      for (const [id, qty] of Object.entries(prev.selectedServices)) {
        if (activeIds.has(id) && qty > 0) {
          prunedSelected[id] = qty;
        }
      }
      return {
        ...prev,
        catalogServices: nextServices,
        selectedServices: prunedSelected,
      };
    });
  };

  const handleChangeDate = (nextDate: string) => {
    setSelectedDate(nextDate);
    setSelectedTime(getFirstAvailableTimeSlot(state.bookedSlots, nextDate));
  };

  const handleSubmitBooking = (): BookingRecord | null => {
    if (summary.selectedCount === 0) return null;
    if (!effectiveSelectedTime) return null;
    if (isSlotBooked(state.bookedSlots, selectedDate, effectiveSelectedTime)) {
      return null;
    }

    const bookingId = `bk-${Date.now()}`;
    const record: BookingRecord = {
      id: bookingId,
      createdAt: new Date().toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      brand: resolvedBrand,
      year: state.year,
      services: summary.lines.map((line) => ({
        id: line.service.id,
        name: line.service.name,
        qty: line.qty,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal,
        hours: line.lineHours,
      })),
      totalPrice: summary.totalPrice,
      totalHours: summary.totalHours,
      date: selectedDate,
      time: effectiveSelectedTime,
      clientName: state.clientName.trim(),
      clientContact: state.clientContact.trim(),
      comment: state.comment.trim(),
    };

    const nextBookedSlots = [
      ...state.bookedSlots,
      { date: selectedDate, time: effectiveSelectedTime, bookingId },
    ];

    setState((prev) => ({
      ...prev,
      bookedSlots: [
        ...prev.bookedSlots,
        { date: selectedDate, time: effectiveSelectedTime, bookingId },
      ],
      bookingHistory: [record, ...prev.bookingHistory].slice(0, 20),
    }));

    setSelectedTime(getFirstAvailableTimeSlot(nextBookedSlots, selectedDate));
    return record;
  };

  const handleReleaseBookingSlot = (bookingId: string) => {
    setState((prev) => ({
      ...prev,
      bookedSlots: prev.bookedSlots.filter((slot) => slot.bookingId !== bookingId),
      bookingHistory: prev.bookingHistory.filter((rec) => rec.id !== bookingId),
    }));
  };

  const handleResetAllDemoSlots = () => {
    const demoSlots = getInitialDemoBookedSlots();
    setState((prev) => ({
      ...prev,
      bookedSlots: demoSlots,
      bookingHistory: [],
    }));
    setSelectedTime(getFirstAvailableTimeSlot(demoSlots, selectedDate));
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        onJump={handleJump}
        onOpenAdmin={() => setIsAdminOpen(true)}
        selectedCount={summary.selectedCount}
        bookingsCount={state.bookingHistory.length}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
        <OverviewSection
          onJump={handleJump}
          onOpenAnalyst={() => setIsAnalystOpen(true)}
        />

        <CalculatorBookingSection
          brandSelect={state.brandSelect}
          customBrand={state.customBrand}
          resolvedBrand={resolvedBrand}
          year={state.year}
          onChangeBrandSelect={(brandSelect) =>
            setState((prev) => ({ ...prev, brandSelect }))
          }
          onChangeCustomBrand={(customBrand) =>
            setState((prev) => ({ ...prev, customBrand }))
          }
          onChangeYear={(year) => setState((prev) => ({ ...prev, year }))}
          selectedServices={state.selectedServices}
          services={state.catalogServices}
          onToggleService={handleToggleService}
          onChangeQty={handleChangeQty}
          onClearServices={() =>
            setState((prev) => ({ ...prev, selectedServices: {} }))
          }
          summary={summary}
          selectedDate={selectedDate}
          selectedTime={effectiveSelectedTime}
          onChangeDate={handleChangeDate}
          onChangeTime={(time) => setSelectedTime(time)}
          bookedSlots={state.bookedSlots}
          clientName={state.clientName}
          clientContact={state.clientContact}
          comment={state.comment}
          onChangeClientName={(clientName) =>
            setState((prev) => ({ ...prev, clientName }))
          }
          onChangeClientContact={(clientContact) =>
            setState((prev) => ({ ...prev, clientContact }))
          }
          onChangeComment={(comment) => setState((prev) => ({ ...prev, comment }))}
          onSubmitBooking={handleSubmitBooking}
          onOpenAnalyst={() => setIsAnalystOpen(true)}
        />

        <HistorySection
          bookings={state.bookingHistory}
          onReleaseBookingSlot={handleReleaseBookingSlot}
          onResetAllDemoSlots={handleResetAllDemoSlots}
        />
      </main>

      <Footer
        onOpenDeveloperModal={() => setIsDeveloperOpen(true)}
        brand={resolvedBrand}
        year={state.year}
        summaryText={footerSummaryText}
      />

      <MobileNav
        onJump={handleJump}
        selectedCount={summary.selectedCount}
        bookingsCount={state.bookingHistory.length}
      />

      <AdminModal
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        services={state.catalogServices}
        onChangeServices={handleChangeCatalogServices}
      />

      <AnalystModal
        isOpen={isAnalystOpen}
        onClose={() => setIsAnalystOpen(false)}
        brand={resolvedBrand}
        year={state.year}
        summary={summary}
        selectedDate={selectedDate}
        selectedTime={effectiveSelectedTime}
      />

      <DeveloperModal
        isOpen={isDeveloperOpen}
        onClose={() => setIsDeveloperOpen(false)}
        brand={resolvedBrand}
        year={state.year}
      />
    </div>
  );
}
