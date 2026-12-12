import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface AnalystRequestBody {
  question?: unknown;
  history?: unknown;
  context?: unknown;
}

function sanitizeShortText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

const FORBIDDEN_OUTPUT_TERMS = [
  /\bgemini\b/gi,
  /\bllm\b/gi,
  /\bopenai\b/gi,
  /\bgpt\b/gi,
  /\bgoogle\b/gi,
  /искусственн[а-я]*\s+интеллект[а-я]*/gi,
  /нейросет[а-я]*/gi,
  /\bии\b/gi,
  /\bai\b/gi,
];

function scrubTechnicalTerms(text: string): string {
  let clean = text;
  for (const pattern of FORBIDDEN_OUTPUT_TERMS) {
    clean = clean.replace(pattern, 'аналитический модуль');
  }
  return clean;
}

const SYSTEM_INSTRUCTION = `Ты — старший технолог-аналитик детейлинг-студии и мастер-приёмщик.
Твоя задача — анализировать выбранные клиентом услуги детейлинга, марку и год выпуска автомобиля, итоговую смету, ориентировочное время в боксе и выбранный слот записи (дата + время), давая точные практические рекомендации на русском языке.

Правила ответа:
1. Отвечай кратко, по делу, с опорой на переданные цифры, марку/год и список услуг.
2. Подсказывай совместимость процедур (например, нужна ли полировка перед керамикой/плёнкой с учётом года авто), оптимальный порядок работ и подходит ли выбранное время слота под длительность в боксе.
3. Помогай при необходимости оптимизировать бюджет (что оставить обязательным сейчас, а что перенести на второй визит).
4. КРИТИЧЕСКОЕ ПРАВИЛО: Никогда не упоминай искусственный интеллект, нейросети, языковые модели, алгоритмы, провайдеров или названия технических движков. Общайся строго как человек-аналитик детейлинг-студии.
5. Длина ответа: 90–180 слов, без воды.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/analyst', async (req: Request, res: Response) => {
    const body = (req.body || {}) as AnalystRequestBody;
    const question = sanitizeShortText(body.question, 600);

    if (!question) {
      res.status(400).json({
        ok: false,
        fallbackRequired: true,
        message: 'Введите вопрос по текущему расчёту.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        ok: false,
        fallbackRequired: true,
        message: 'Используется локальный расчёт аналитика.',
      });
      return;
    }

    const contextSummary = sanitizeShortText(
      typeof body.context === 'string' ? body.context : JSON.stringify(body.context ?? {}),
      3500
    );

    const historyItems = Array.isArray(body.history)
      ? body.history
          .slice(-6)
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const role = (item as { role?: unknown }).role === 'analyst' ? 'Аналитик' : 'Клиент';
            const text = sanitizeShortText((item as { text?: unknown }).text, 400);
            return text ? `${role}: ${text}` : null;
          })
          .filter(Boolean)
          .join('\n')
      : '';

    const prompt = [
      'Текущий контекст расчёта:',
      contextSummary || 'Параметры расчёта не заполнены.',
      historyItems ? `\nПредыдущие реплики диалога:\n${historyItems}` : '',
      `\nВопрос клиента:\n${question}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 14000);

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          abortSignal: controller.signal,
        },
      });

      clearTimeout(timeout);

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          ok: false,
          fallbackRequired: true,
          message: 'Аналитик подготовил ответ по локальным правилам расчёта.',
        });
        return;
      }

      res.json({
        ok: true,
        reply: scrubTechnicalTerms(rawText),
      });
    } catch {
      res.status(502).json({
        ok: false,
        fallbackRequired: true,
        message: 'Связь с внешним контуром заняла слишком много времени — применён локальный разбор сметы.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
