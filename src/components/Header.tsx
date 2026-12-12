import { SectionId } from '../types/detailing';

interface HeaderProps {
  onJump: (section: SectionId) => void;
  selectedCount: number;
  bookingsCount: number;
}

export function Header({
  onJump,
  selectedCount,
  bookingsCount,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Single-line wordmark */}
        <button
          type="button"
          onClick={() => onJump('overview')}
          className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 rounded"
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
