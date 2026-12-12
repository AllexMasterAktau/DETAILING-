import { useState } from 'react';
import { ArrowDown, ShieldCheck } from 'lucide-react';
import { SectionId } from '../types/detailing';

interface OverviewSectionProps {
  onJump: (section: SectionId) => void;
  onOpenAnalyst: () => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/detailing_studio_hero_1797093913804.jpg';

export function OverviewSection({
  onJump,
  onOpenAnalyst,
}: OverviewSectionProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section id="overview" className="scroll-mt-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-white border border-slate-200 rounded-xl p-5 sm:p-7">
        <div className="lg:col-span-7 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Intelligent Business Systems®</span>
              <span aria-hidden="true">·</span>
              <span>IPDS Терминал</span>
              <span aria-hidden="true">·</span>
              <span>Local-First расчёт</span>
            </div>

            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-[1.15]">
              Быстрый калькулятор детейлинга и запись на свободные слоты
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              Выберите марку и год автомобиля, отметьте услуги галочками, получите мгновенную
              смету и забронируйте свободные дату и время без пересечений.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onJump('calculator')}
              className="min-h-[44px] px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>Рассчитать стоимость</span>
              <ArrowDown className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onJump('booking')}
              className="min-h-[44px] px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Выбрать дату и время
            </button>

            <button
              type="button"
              onClick={onOpenAnalyst}
              className="min-h-[44px] px-4 py-2.5 border border-slate-300 hover:border-slate-400 text-slate-800 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Диалог с аналитиком
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-lg overflow-hidden border border-slate-200 bg-slate-900 min-h-[200px] flex items-end">
          {!imgFailed ? (
            <img
              src={HERO_IMAGE_PATH}
              alt="Пост детейлинга и инспекционного осмотра автомобиля"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 flex items-center justify-center p-6">
              <ShieldCheck className="w-12 h-12 text-slate-400" aria-hidden="true" />
            </div>
          )}
          <div className="relative z-10 w-full bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent p-4 text-white">
            <div className="text-xs text-slate-300">11 базовых услуг · Свободные окна</div>
            <div className="font-display text-sm sm:text-base font-semibold mt-0.5">
              Мойка, химчистка, полировка, керамика и бронеплёнка
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
