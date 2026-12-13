import { useState } from 'react';
import { Check, ExternalLink, Info } from 'lucide-react';
import {
  buildDeveloperQuickWhatsAppUrl,
  buildWhatsAppUrl,
  TELEGRAM_URL,
} from '../utils/messengers';

interface FooterProps {
  onOpenDeveloperModal: () => void;
  brand?: string;
  year?: number;
  summaryText?: string;
}

export function Footer({
  onOpenDeveloperModal,
  brand,
  year,
  summaryText,
}: FooterProps) {
  const [tgHint, setTgHint] = useState(false);

  const waUrl = summaryText
    ? buildWhatsAppUrl(summaryText).url
    : buildDeveloperQuickWhatsAppUrl(brand, year);

  const handleTgClick = async () => {
    const msg =
      summaryText ||
      (brand
        ? `Здравствуйте! Пишу по калькулятору детейлинга (${brand}${year ? `, ${year}` : ''}).`
        : 'Здравствуйте! Пишу по терминалу «DETAILING Терминал» (Intelligent Business Systems®).');

    const fallbackCopy = () => {
      const ta = document.createElement('textarea');
      ta.value = msg;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    };

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(msg);
      } else {
        fallbackCopy();
      }
    } catch {
      try {
        fallbackCopy();
      } catch {
        // Ignore clipboard failures
      }
    }

    setTgHint(true);
    setTimeout(() => setTgHint(false), 3000);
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
            aria-label="WhatsApp — Связаться с мастером"
            className="min-h-[44px] px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span>WhatsApp · Связаться с мастером</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>

          <a
            href={TELEGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Telegram — Связаться с мастером"
            onClick={() => void handleTgClick()}
            className="min-h-[44px] px-3.5 py-2 bg-blue-700 hover:bg-blue-800 active:bg-blue-900 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {tgHint ? (
              <>
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Сводка скопирована · Telegram</span>
              </>
            ) : (
              <>
                <span>Telegram · Связаться с мастером</span>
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
