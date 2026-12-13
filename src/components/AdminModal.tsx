import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Eye,
  EyeOff,
  Percent,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AdminServiceItem, PriceRoundingStep } from '../types/detailing';
import {
  applyBulkPriceAdjustment,
  formatRub,
  getTodayDateStr,
  validatePriceInput,
} from '../utils/calculator';
import {
  buildCatalogExportPayload,
  getDefaultCatalogServices,
  parseImportedCatalogJson,
  sanitizeString,
} from '../utils/storage';

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  services: AdminServiceItem[];
  onChangeServices: (next: AdminServiceItem[]) => void;
}

export function AdminModal({
  isOpen,
  onClose,
  services,
  onChangeServices,
}: AdminModalProps) {
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [priceErrors, setPriceErrors] = useState<Record<string, string>>({});
  const [nameDrafts, setNameDrafts] = useState<Record<string, string>>({});
  const [nameErrors, setNameErrors] = useState<Record<string, string>>({});

  // Bulk percentage adjustment state
  const [bulkPercent, setBulkPercent] = useState('10');
  const [roundingStep, setRoundingStep] = useState<PriceRoundingStep>('100');
  const [bulkError, setBulkError] = useState<string | null>(null);

  // Add custom service form state
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newActive, setNewActive] = useState(true);
  const [newFormError, setNewFormError] = useState<string | null>(null);

  // Import/export/reset feedback & confirmation
  const [statusMessage, setStatusMessage] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync fresh drafts whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    const pDrafts: Record<string, string> = {};
    const nDrafts: Record<string, string> = {};
    for (const s of services) {
      pDrafts[s.id] = String(s.defaultPrice);
      nDrafts[s.id] = s.name;
    }
    setPriceDrafts(pDrafts);
    setNameDrafts(nDrafts);
    setPriceErrors({});
    setNameErrors({});
    setBulkError(null);
    setNewFormError(null);
    setStatusMessage(null);
    setConfirmResetOpen(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeCount = services.filter((s) => s.active).length;

  const handlePriceDraftChange = (id: string, rawVal: string) => {
    setPriceDrafts((prev) => ({ ...prev, [id]: rawVal }));
    setStatusMessage(null);

    const validation = validatePriceInput(rawVal);
    if (!validation.valid) {
      setPriceErrors((prev) => ({ ...prev, [id]: validation.error }));
      return;
    }

    setPriceErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });

    onChangeServices(
      services.map((s) =>
        s.id === id ? { ...s, defaultPrice: validation.value } : s
      )
    );
  };

  const handleNameDraftChange = (id: string, rawVal: string) => {
    setNameDrafts((prev) => ({ ...prev, [id]: rawVal }));
    setStatusMessage(null);

    const clean = sanitizeString(rawVal, '', 140);
    if (!clean) {
      setNameErrors((prev) => ({
        ...prev,
        [id]: 'Название услуги не может быть пустым',
      }));
      return;
    }

    setNameErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });

    onChangeServices(
      services.map((s) => (s.id === id ? { ...s, name: clean } : s))
    );
  };

  const handleToggleActive = (id: string) => {
    setStatusMessage(null);
    onChangeServices(
      services.map((s) => (s.id === id ? { ...s, active: !s.active } : s))
    );
  };

  const handleDeleteCustomService = (id: string) => {
    setStatusMessage(null);
    onChangeServices(services.filter((s) => s.id !== id));
    setPriceDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setNameDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setPriceErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setNameErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleApplyBulk = () => {
    setBulkError(null);
    setStatusMessage(null);
    const cleaned = bulkPercent.replace(',', '.').replace(/\s+/g, '').trim();
    if (!cleaned || !/^[+-]?\d+(\.\d+)?$/.test(cleaned)) {
      setBulkError('Введите корректный процент, например +10 или -15.');
      return;
    }
    const pct = Number(cleaned);
    if (!Number.isFinite(pct) || Number.isNaN(pct)) {
      setBulkError('Некорректное значение процента.');
      return;
    }
    if (pct < -90 || pct > 500) {
      setBulkError('Допустимый диапазон изменения: от -90% до +500%.');
      return;
    }

    const updated = services.map((s) => ({
      ...s,
      defaultPrice: applyBulkPriceAdjustment(s.defaultPrice, pct, roundingStep),
    }));

    const nextDrafts: Record<string, string> = {};
    for (const s of updated) {
      nextDrafts[s.id] = String(s.defaultPrice);
    }

    onChangeServices(updated);
    setPriceDrafts(nextDrafts);
    setPriceErrors({});

    const roundingLabel =
      roundingStep === 'none'
        ? 'без округления'
        : roundingStep === '100'
          ? 'с округлением до 100 ₽'
          : 'с округлением до 500 ₽';
    const sign = pct > 0 ? `+${pct}%` : `${pct}%`;
    setStatusMessage({
      type: 'ok',
      text: `Ко всем ценам применена корректировка ${sign} (${roundingLabel}).`,
    });
  };

  const handleAddService = (e: React.FormEvent) => {
    e.preventDefault();
    setNewFormError(null);
    setStatusMessage(null);

    const cleanTitle = sanitizeString(newName, '', 140);
    if (!cleanTitle) {
      setNewFormError('Введите название новой услуги.');
      return;
    }

    const priceValidation = validatePriceInput(newPrice);
    if (!priceValidation.valid) {
      setNewFormError(priceValidation.error);
      return;
    }

    const newItem: AdminServiceItem = {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanTitle,
      defaultPrice: priceValidation.value,
      hours: 2,
      allowQty: false,
      unitLabel: 'услуга',
      maxQty: 1,
      note: 'Пользовательская услуга прайса',
      active: newActive,
      isCustom: true,
    };

    const nextList = [...services, newItem];
    onChangeServices(nextList);
    setPriceDrafts((prev) => ({
      ...prev,
      [newItem.id]: String(newItem.defaultPrice),
    }));
    setNameDrafts((prev) => ({ ...prev, [newItem.id]: newItem.name }));
    setNewName('');
    setNewPrice('');
    setNewActive(true);
    setStatusMessage({
      type: 'ok',
      text: `Услуга «${newItem.name}» добавлена (${formatRub(newItem.defaultPrice)}).`,
    });
  };

  const handleExportJson = () => {
    setStatusMessage(null);
    try {
      const json = buildCatalogExportPayload(services);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `detailing_price_list_${getTodayDateStr()}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setStatusMessage({
        type: 'ok',
        text: 'Прайс-лист выгружен в JSON-файл локально.',
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Не удалось сформировать JSON-файл.',
      });
    }
  };

  const handleImportFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setStatusMessage(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const rawText = await file.text();
      const parsed = parseImportedCatalogJson(rawText);
      if (!parsed.ok) {
        setStatusMessage({ type: 'error', text: parsed.error });
        return;
      }

      onChangeServices(parsed.services);
      const pDrafts: Record<string, string> = {};
      const nDrafts: Record<string, string> = {};
      for (const s of parsed.services) {
        pDrafts[s.id] = String(s.defaultPrice);
        nDrafts[s.id] = s.name;
      }
      setPriceDrafts(pDrafts);
      setNameDrafts(nDrafts);
      setPriceErrors({});
      setNameErrors({});
      setStatusMessage({
        type: 'ok',
        text: `Импортировано позиций прайса: ${parsed.services.length}. Цены обновлены.`,
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Не удалось прочитать выбранный файл.',
      });
    }
  };

  const handleConfirmReset = () => {
    const defaults = getDefaultCatalogServices();
    onChangeServices(defaults);
    const pDrafts: Record<string, string> = {};
    const nDrafts: Record<string, string> = {};
    for (const s of defaults) {
      pDrafts[s.id] = String(s.defaultPrice);
      nDrafts[s.id] = s.name;
    }
    setPriceDrafts(pDrafts);
    setNameDrafts(nDrafts);
    setPriceErrors({});
    setNameErrors({});
    setConfirmResetOpen(false);
    setStatusMessage({
      type: 'ok',
      text: 'Прайс-лист сброшен к базовым ценам и составу услуг.',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
    >
      <div className="bg-white w-full sm:max-w-4xl max-h-[92vh] rounded-t-2xl sm:rounded-xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 id="admin-modal-title" className="font-display text-base sm:text-lg font-semibold truncate">
              Режим администратора — управление прайсом
            </h2>
            <p className="text-xs text-slate-300 mt-0.5 truncate">
              Активно для клиента: {activeCount} из {services.length} услуг · Изменения сохраняются в localStorage
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть панель администратора"
            className="w-10 h-10 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {statusMessage && (
            <div
              className={`p-3 rounded-lg border text-xs font-medium ${
                statusMessage.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          {/* Bulk Percentage Adjustment */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Percent className="w-4 h-4 text-blue-700" aria-hidden="true" />
              <span>Быстрая массовая корректировка всех цен</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-4 space-y-1">
                <label htmlFor="bulk-percent" className="block text-xs font-medium text-slate-700">
                  Изменение, % (напр. +10 или -15)
                </label>
                <input
                  id="bulk-percent"
                  type="text"
                  inputMode="decimal"
                  value={bulkPercent}
                  onChange={(e) => {
                    setBulkError(null);
                    setBulkPercent(e.target.value);
                  }}
                  placeholder="+10"
                  className="w-full min-h-[42px] px-3 py-2 font-mono text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>

              <div className="sm:col-span-4 space-y-1">
                <label htmlFor="bulk-rounding" className="block text-xs font-medium text-slate-700">
                  Шаг округления
                </label>
                <select
                  id="bulk-rounding"
                  value={roundingStep}
                  onChange={(e) => setRoundingStep(e.target.value as PriceRoundingStep)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                >
                  <option value="none">Без округления</option>
                  <option value="100">Округлять до 100 ₽</option>
                  <option value="500">Округлять до 500 ₽</option>
                </select>
              </div>

              <div className="sm:col-span-4">
                <button
                  type="button"
                  onClick={handleApplyBulk}
                  className="w-full min-h-[42px] px-4 py-2 bg-slate-900 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors"
                >
                  Применить ко всем ценам
                </button>
              </div>
            </div>

            {bulkError && (
              <p className="text-xs font-medium text-red-700">{bulkError}</p>
            )}
          </div>

          {/* Interactive Service Rows */}
          <div className="space-y-3">
            <div className="text-sm font-semibold text-slate-900">
              Услуги прайс-листа ({services.length})
            </div>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden bg-white">
              {services.map((svc) => {
                const pVal = priceDrafts[svc.id] ?? String(svc.defaultPrice);
                const nVal = nameDrafts[svc.id] ?? svc.name;
                const pErr = priceErrors[svc.id];
                const nErr = nameErrors[svc.id];

                return (
                  <div
                    key={svc.id}
                    className={`p-3.5 sm:p-4 space-y-2 ${
                      svc.active ? 'bg-white' : 'bg-slate-50/80'
                    }`}
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-start md:items-center">
                      {/* Name input */}
                      <div className="md:col-span-6 space-y-1">
                        <input
                          type="text"
                          maxLength={140}
                          value={nVal}
                          onChange={(e) => handleNameDraftChange(svc.id, e.target.value)}
                          aria-label={`Название услуги ${svc.name}`}
                          className={`w-full min-h-[40px] px-3 py-1.5 text-sm font-medium rounded-lg border focus:outline-none focus:ring-2 focus:ring-blue-700 ${
                            nErr
                              ? 'border-red-400 bg-red-50/40 text-red-900'
                              : 'border-slate-300 bg-white text-slate-900'
                          }`}
                        />
                        {nErr && (
                          <div className="text-[11px] text-red-700">{nErr}</div>
                        )}
                      </div>

                      {/* Price input */}
                      <div className="md:col-span-3 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={pVal}
                            onChange={(e) => handlePriceDraftChange(svc.id, e.target.value)}
                            aria-label={`Цена для ${svc.name}`}
                            className={`w-full min-h-[40px] px-3 py-1.5 text-right font-mono text-sm font-semibold rounded-lg border tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700 ${
                              pErr
                                ? 'border-red-400 bg-red-50/40 text-red-900'
                                : 'border-slate-300 bg-slate-50 text-slate-900'
                            }`}
                          />
                          <span className="text-xs text-slate-500 shrink-0">₽</span>
                        </div>
                        {pErr && (
                          <div className="text-[11px] text-red-700">{pErr}</div>
                        )}
                      </div>

                      {/* Visibility & Delete */}
                      <div className="md:col-span-3 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(svc.id)}
                          className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-1.5 ${
                            svc.active
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                              : 'bg-slate-100 border-slate-300 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {svc.active ? (
                            <>
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Активна</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Скрыта</span>
                            </>
                          )}
                        </button>

                        {svc.isCustom && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomService(svc.id)}
                            aria-label={`Удалить пользовательскую услугу ${svc.name}`}
                            title="Удалить услугу"
                            className="min-h-[40px] px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded-lg inline-flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add New Custom Service Form */}
          <form
            onSubmit={handleAddService}
            className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Plus className="w-4 h-4 text-blue-700" aria-hidden="true" />
              <span>Добавить новую услугу вручную</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-6 space-y-1">
                <label htmlFor="new-svc-name" className="block text-xs font-medium text-slate-700">
                  Название услуги
                </label>
                <input
                  id="new-svc-name"
                  type="text"
                  maxLength={140}
                  value={newName}
                  onChange={(e) => {
                    setNewFormError(null);
                    setNewName(e.target.value);
                  }}
                  placeholder="Например: Полировка хрома и вставок"
                  className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>

              <div className="sm:col-span-3 space-y-1">
                <label htmlFor="new-svc-price" className="block text-xs font-medium text-slate-700">
                  Цена, ₽
                </label>
                <input
                  id="new-svc-price"
                  type="text"
                  inputMode="numeric"
                  value={newPrice}
                  onChange={(e) => {
                    setNewFormError(null);
                    setNewPrice(e.target.value);
                  }}
                  placeholder="3500"
                  className="w-full min-h-[42px] px-3 py-2 text-right font-mono text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                />
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  className="w-full min-h-[42px] px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Добавить услугу</span>
                </button>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={newActive}
                onChange={(e) => setNewActive(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
              />
              <span>Сразу показывать услугу в списке для клиента (активна)</span>
            </label>

            {newFormError && (
              <p className="text-xs font-medium text-red-700">{newFormError}</p>
            )}
          </form>
        </div>

        {/* Footer: Export / Import JSON & Reset with Confirmation */}
        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 space-y-3 shrink-0">
          {confirmResetOpen && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs font-medium text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                <span>
                  Сбросить прайс-лист к базовым ценам и удалить пользовательские услуги?
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg"
                >
                  Подтвердить сброс
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Экспорт прайса JSON</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg inline-flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Импорт прайса JSON</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleImportFileChange(e)}
                className="sr-only"
              />

              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded-lg inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Сбросить прайс к базовым ценам</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-800 rounded-lg"
            >
              Готово
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
