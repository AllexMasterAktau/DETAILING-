import { CalendarCheck2, Calculator, ClipboardList, Info } from 'lucide-react';
import { SectionId } from '../types/detailing';

interface MobileNavProps {
  onJump: (section: SectionId) => void;
  selectedCount: number;
  bookingsCount: number;
}

export function MobileNav({
  onJump,
  selectedCount,
  bookingsCount,
}: MobileNavProps) {
  const items: { id: SectionId; label: string; icon: typeof Info; badge?: number }[] = [
    { id: 'overview', label: 'Обзор', icon: Info },
    { id: 'calculator', label: 'Услуги', icon: Calculator, badge: selectedCount },
    { id: 'booking', label: 'Запись', icon: CalendarCheck2 },
    { id: 'history', label: 'Заявки', icon: ClipboardList, badge: bookingsCount },
  ];

  return (
    <nav
      aria-label="Мобильная навигация"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-13 bg-white/95 backdrop-blur-sm border-t border-slate-200"
    >
      <div className="grid grid-cols-4 h-full">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onJump(item.id)}
              className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-700 hover:text-blue-700 transition-colors"
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full px-1">
                {item.label}
                {item.badge && item.badge > 0 ? ` (${item.badge})` : ''}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
