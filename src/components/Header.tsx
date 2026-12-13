import { useRef } from 'react';
import { SectionId } from '../types/detailing';

interface HeaderProps {
  onJump: (section: SectionId) => void;
  onOpenAdmin: () => void;
  selectedCount: number;
  bookingsCount: number;
}

export function Header({
  onJump,
  onOpenAdmin,
  selectedCount,
  bookingsCount,
}: HeaderProps) {
  const tapTimestampsRef = useRef<number[]>([]);

  const handleBrandClick = () => {
    onJump('overview');
    const now = Date.now();
    const recent = tapTimestampsRef.current.filter((ts) => now - ts <= 2500);
    recent.push(now);

    if (recent.length >= 6) {
      tapTimestampsRef.current = [];
      onOpenAdmin();
    } else {
      tapTimestampsRef.current = recent;
    }
  };

  return (
    <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Single-line wordmark (6 rapid taps opens hidden admin mode) */}
        <button
          type="button"
          onClick={handleBrandClick}
          className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded select-none"
        >
          DETAILING Терминал
        </button>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="Разделы страницы"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onJump('overview')}
            className="py-1.5 border-b-2 border-transparent hover:text-slate-900 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0"
          >
            Обзор
          </button>
          <button
            type="button"
            onClick={() => onJump('calculator')}
            className="py-1.5 border-b-2 border-transparent hover:text-slate-900 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0"
          >
            Калькулятор{selectedCount > 0 ? ` (${selectedCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => onJump('booking')}
            className="py-1.5 border-b-2 border-transparent hover:text-slate-900 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0"
          >
            Слоты и запись
          </button>
          <button
            type="button"
            onClick={() => onJump('history')}
            className="py-1.5 border-b-2 border-transparent hover:text-slate-900 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0"
          >
            Заявки{bookingsCount > 0 ? ` (${bookingsCount})` : ''}
          </button>
        </nav>
      </div>
    </header>
  );
}
