import { useEffect, useRef, useState } from 'react';
import { Loader2, MessageSquareText, Send, X } from 'lucide-react';
import { AnalystMessage, CalculationSummary } from '../types/detailing';
import { formatDateRu, formatHours, formatRub } from '../utils/calculator';
import {
  buildAnalystContextString,
  buildLocalAnalystReply,
} from '../utils/analystFallback';

interface AnalystModalProps {
  isOpen: boolean;
  onClose: () => void;
  brand: string;
  year: number;
  summary: CalculationSummary;
  selectedDate: string;
  selectedTime: string | null;
}

const QUICK_SCENARIOS = [
  'Проверь правильную очерёдность работ и совместимость полировки с керамикой/плёнкой',
  'Как оптимизировать текущий бюджет на 15–20% без потери ключевой защиты?',
  'Подходит ли выбранное время слота под длительность работ в боксе?',
];

export function AnalystModal({
  isOpen,
  onClose,
  brand,
  year,
  summary,
  selectedDate,
  selectedTime,
}: AnalystModalProps) {
  const [messages, setMessages] = useState<AnalystMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (messages.length === 0) {
      setMessages([
        {
          id: 'welcome',
          role: 'analyst',
          createdAt: new Date().toLocaleTimeString('ru-RU', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          text:
            `Готов разобрать расчёт для «${brand} (${year} г.в.)»: ` +
            `${summary.selectedCount} усл., итог ${formatRub(summary.totalPrice)}, ` +
            `в боксе ~${formatHours(summary.totalHours)}, слот ${formatDateRu(selectedDate)}` +
            `${selectedTime ? `, ${selectedTime}` : ''}.\n\n` +
            `Выберите быстрый вопрос ниже или напишите свой.`,
        },
      ]);
    }
  }, [
    isOpen,
    messages.length,
    brand,
    year,
    summary.selectedCount,
    summary.totalPrice,
    summary.totalHours,
    selectedDate,
    selectedTime,
  ]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  if (!isOpen) return null;

  const sendQuestion = async (rawText: string) => {
    const question = rawText.trim();
    if (!question || isLoading) return;

    const userMsg: AnalystMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: question,
      createdAt: new Date().toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    const contextString = buildAnalystContextString({
      brand,
      year,
      summary,
      date: selectedDate,
      time: selectedTime,
    });

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);

      const res = await fetch('/api/analyst', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          context: contextString,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        reply?: string;
      } | null;

      if (res.ok && data?.ok && data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'analyst',
            text: data.reply as string,
            createdAt: new Date().toLocaleTimeString('ru-RU', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            modeLabel: 'Разбор сметы',
          },
        ]);
      } else {
        const localReply = buildLocalAnalystReply({
          question,
          brand,
          year,
          summary,
          date: selectedDate,
          time: selectedTime,
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'analyst',
            text: localReply,
            createdAt: new Date().toLocaleTimeString('ru-RU', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            modeLabel: 'Локальный расчёт',
          },
        ]);
      }
    } catch {
      const localReply = buildLocalAnalystReply({
        question,
        brand,
        year,
        summary,
        date: selectedDate,
        time: selectedTime,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'analyst',
          text: localReply,
          createdAt: new Date().toLocaleTimeString('ru-RU', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          modeLabel: 'Локальный расчёт',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="analyst-dialog-title"
    >
      <div className="bg-white w-full sm:max-w-2xl h-[88vh] sm:h-[640px] sm:rounded-xl rounded-t-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <MessageSquareText className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="analyst-dialog-title" className="font-display text-base font-semibold truncate">
                Диалог с аналитиком
              </h2>
              <div className="text-xs text-slate-300 truncate font-mono tabular-nums">
                {brand} ({year}) · {formatRub(summary.totalPrice)} · {summary.selectedCount} усл.
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть диалог с аналитиком"
            className="w-10 h-10 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Quick Scenarios */}
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-2 shrink-0">
          {QUICK_SCENARIOS.map((prompt, idx) => (
            <button
              key={idx}
              type="button"
              disabled={isLoading}
              onClick={() => void sendQuestion(prompt)}
              className="text-left text-xs px-3 py-2 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-slate-700 rounded-lg transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Transcript */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div className="text-[11px] text-slate-500 mb-1 flex items-center gap-2">
                <span>{msg.role === 'user' ? 'Вы' : 'Аналитик'}</span>
                <span aria-hidden="true">·</span>
                <span>{msg.createdAt}</span>
                {msg.modeLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{msg.modeLabel}</span>
                  </>
                )}
              </div>
              <div
                className={`max-w-[90%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-blue-700 text-white'
                    : 'bg-slate-100 text-slate-900 border border-slate-200'
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-700" aria-hidden="true" />
              <span>Аналитик проверяет смету и выбранный слот...</span>
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="p-3 sm:p-4 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={input}
            maxLength={500}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Спросите про очерёдность услуг, бюджет или время слота..."
            className="flex-1 min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            aria-label="Отправить вопрос аналитику"
            className="min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-blue-800 disabled:opacity-45 text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center gap-1.5 shrink-0"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Отправить</span>
          </button>
        </form>
      </div>
    </div>
  );
}
