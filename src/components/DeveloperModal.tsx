import { useState } from 'react';
import { Check, Copy, ExternalLink, Lock, X } from 'lucide-react';
import {
  buildDeveloperQuickWhatsAppUrl,
  TELEGRAM_HANDLE,
  TELEGRAM_URL,
  WHATSAPP_DISPLAY,
} from '../utils/messengers';

interface DeveloperModalProps {
  isOpen: boolean;
  onClose: () => void;
  brand?: string;
  year?: number;
}

export function DeveloperModal({ isOpen, onClose, brand, year }: DeveloperModalProps) {
  const [tgCopied, setTgCopied] = useState(false);

  if (!isOpen) return null;

  const waUrl = buildDeveloperQuickWhatsAppUrl(brand, year);
  const quickText = brand
    ? `Здравствуйте! Пишу по терминалу «DETAILING Терминал» (${brand}${year ? `, ${year}` : ''}).`
    : 'Здравствуйте! Пишу по терминалу «DETAILING Терминал» (Intelligent Business Systems®).';

  const handleTelegramClick = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(quickText);
        setTgCopied(true);
        setTimeout(() => setTgCopied(false), 3500);
      }
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dev-modal-title"
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h2 id="dev-modal-title" className="font-display text-base font-semibold">
              О проекте и связь с разработчиком
            </h2>
            <div className="text-xs text-slate-300 mt-0.5">
              Intelligent Business Systems® · Allex Master®
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно о проекте"
            className="w-10 h-10 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <p>
              <strong className="text-slate-900">«Калькулятор и диагностика детейлинга»</strong> —
              автономный терминал расчёта смет, загрузки бокса и технологических рисков для
              детейлинг-студий и автовладельцев.
            </p>
            <p className="text-xs text-slate-500 flex items-start gap-2">
              <Lock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Принцип Local-First: загружаемые таблицы и фото осмотра обрабатываются локально в
                браузере и не передаются третьим лицам.
              </span>
            </p>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="text-xs font-semibold text-slate-500">
              Прямые контакты разработчика (связь в 1 клик):
            </div>

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[50px] px-4 py-3 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-between"
            >
              <div>
                <div>Написать в WhatsApp</div>
                <div className="text-xs font-mono font-normal text-emerald-100">
                  {WHATSAPP_DISPLAY}
                </div>
              </div>
              <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>

            <a
              href={TELEGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void handleTelegramClick()}
              className="w-full min-h-[50px] px-4 py-3 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-between"
            >
              <div>
                <div>Написать в Telegram</div>
                <div className="text-xs font-mono font-normal text-blue-100">
                  {TELEGRAM_HANDLE} · https://t.me/AllexMaster
                </div>
              </div>
              <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={() => void handleTelegramClick()}
              className="w-full min-h-[42px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-2"
            >
              {tgCopied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <span>Текст обращения скопирован для Telegram</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Скопировать шаблон сообщения</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
