import { useState } from 'react';
import { RotateCcw, Save, X } from 'lucide-react';
import { DETAILING_SERVICES } from '../data/catalog';
import { CustomPricesMap } from '../types/detailing';
import { sanitizePrice } from '../utils/calculator';

interface PriceEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  customPrices: CustomPricesMap;
  onSavePrices: (next: CustomPricesMap) => void;
}

export function PriceEditorModal({
  isOpen,
  onClose,
  customPrices,
  onSavePrices,
}: PriceEditorModalProps) {
  const [draft, setDraft] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const s of DETAILING_SERVICES) {
      initial[s.id] = String(customPrices[s.id] ?? s.defaultPrice);
    }
    return initial;
  });

  if (!isOpen) return null;

  const handleSave = () => {
    const next: CustomPricesMap = {};
    for (const s of DETAILING_SERVICES) {
      const sanitized = sanitizePrice(draft[s.id], s.defaultPrice);
      if (sanitized !== s.defaultPrice) {
        next[s.id] = sanitized;
      }
    }
    onSavePrices(next);
    onClose();
  };

  const handleReset = () => {
    const resetDraft: Record<string, string> = {};
    for (const s of DETAILING_SERVICES) {
      resetDraft[s.id] = String(s.defaultPrice);
    }
    setDraft(resetDraft);
    onSavePrices({});
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="price-editor-title"
    >
      <div className="bg-white w-full sm:max-w-xl max-h-[88vh] rounded-t-2xl sm:rounded-xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div>
            <h2 id="price-editor-title" className="font-display text-base font-semibold">
              Настроить базовые цены прайса
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Изменения сохраняются локально в браузере (RUB)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройку цен"
            className="w-10 h-10 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 divide-y divide-slate-100">
          {DETAILING_SERVICES.map((svc) => (
            <div
              key={svc.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900">{svc.name}</div>
                <div className="text-xs text-slate-500">
                  По умолчанию: {svc.defaultPrice.toLocaleString('ru-RU')} ₽
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="number"
                  min={100}
                  max={2000000}
                  step={100}
                  value={draft[svc.id] ?? String(svc.defaultPrice)}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, [svc.id]: e.target.value }))
                  }
                  aria-label={`Цена для ${svc.name}`}
                  className="w-32 min-h-[42px] px-3 py-1.5 text-right font-mono text-sm font-semibold bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700 tabular-nums"
                />
                <span className="text-xs text-slate-500">₽</span>
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[42px] px-3.5 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 bg-white border border-slate-300 rounded-lg inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Сбросить по умолчанию</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-200 rounded-lg"
            >
              Отмена
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Сохранить цены</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
