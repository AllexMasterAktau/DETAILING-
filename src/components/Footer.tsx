import { useState } from 'react';
import { Check, ExternalLink, Info } from 'lucide-react';
import {
  buildDeveloperQuickWhatsAppUrl,
  TELEGRAM_URL,
  WHATSAPP_DISPLAY,
} from '../utils/messengers';

interface FooterProps {
  onOpenDeveloperModal: () => void;
  brand?: string;
  year?: number;
}

export function Footer({ onOpenDeveloperModal, brand, year }: FooterProps) {
  const [tgHint, setTgHint] = useState(false);

  const waUrl = buildDeveloperQuickWhatsAppUrl(brand, year);

  const handleTgClick = async () => {
    try {
      const msg = brand
        ? `Здравствуйте! Пишу по калькулятору детейлинга (${brand}${year ? `, ${year}` : ''}).`
        : 'Здравствуйте! Пишу по терминалу «DETAILING Терминал» (Intelligent Business Systems®).';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(msg);
      }
      setTgHint(true);
      setTimeout(() => setTgHint(false), 3000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <footer className="border-t border-slate-200 bg-white mt-8 pb-20 lg:pb-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-sm font-semibold text-slate-900">
            Intelligent Business Systems® · Allex Master®
          </div>
          <div className="text-xs text-slate-500">
            Калькулятор и диагностика детейлинга · Локальная обработка данных в браузере
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span>WhatsApp {WHATSAPP_DISPLAY}</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>

          <a
            href={TELEGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void handleTgClick()}
            className="min-h-[44px] px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {tgHint ? (
              <>
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Текст скопирован · t.me/AllexMaster</span>
              </>
            ) : (
              <>
                <span>Telegram t.me/AllexMaster</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </>
            )}
          </a>

          <button
            type="button"
            onClick={onOpenDeveloperModal}
            className="min-h-[44px] px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Info className="w-3.5 h-3.5" aria-hidden="true" />
            <span>О проекте</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
