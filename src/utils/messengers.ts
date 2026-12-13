import { BookingRecord, CalculationSummary } from '../types/detailing';
import { formatDateRu, formatHours, formatRub } from './calculator';

export const WHATSAPP_NUMBER = '77712213000';
export const WHATSAPP_DISPLAY = '+7 771 221 30 00';
export const TELEGRAM_URL = 'https://t.me/AllexMaster';
export const TELEGRAM_HANDLE = '@AllexMaster';

export function cleanLine(text: string, maxLen = 140): string {
  return text
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export async function copyTextWithFallback(
  text: string
): Promise<'copied' | 'manual'> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(text);
      return 'copied';
    }
  } catch {
    // Fall through to execCommand fallback
  }

  try {
    if (typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) return 'copied';
    }
  } catch {
    // Fall through to manual select mode
  }

  return 'manual';
}

export function buildCalculationRequestSummary(params: {
  brand: string;
  year: number;
  summary: CalculationSummary;
  date: string;
  time: string | null;
  clientName: string;
  clientContact: string;
  comment: string;
  bookingId?: string;
}): string {
  const {
    brand,
    year,
    summary,
    date,
    time,
    clientName,
    clientContact,
    comment,
    bookingId,
  } = params;

  const lines: string[] = [
    bookingId
      ? `Заявка на детейлинг #${cleanLine(bookingId.slice(-4), 12)} (DETAILING Терминал)`
      : 'Расчёт детейлинга (DETAILING Терминал)',
    `Авто: ${cleanLine(brand, 60)} (${year} г.в.)`,
    `Слот записи: ${formatDateRu(date)}${time ? `, ${time}` : ' (время не выбрано)'}`,
  ];

  if (summary.lines.length > 0) {
    lines.push('Выбранные услуги:');
    for (const line of summary.lines) {
      const qtySuffix = line.qty > 1 ? ` × ${line.qty}` : '';
      lines.push(
        `• ${cleanLine(line.service.name, 90)}${qtySuffix} — ${formatRub(line.lineTotal)}`
      );
    }
  } else {
    lines.push('Услуги: предварительная консультация');
  }

  lines.push(`Итоговая сумма: ${formatRub(summary.totalPrice)}`);
  lines.push(`Ориентировочное время: ~${formatHours(summary.totalHours)}`);

  const safeName = cleanLine(clientName, 60);
  const safeContact = cleanLine(clientContact, 60);
  if (safeName || safeContact) {
    lines.push(
      `Клиент: ${[safeName, safeContact].filter(Boolean).join(' · ')}`
    );
  }

  const safeComment = cleanLine(comment, 180);
  if (safeComment) {
    lines.push(`Комментарий: ${safeComment}`);
  }

  lines.push('Intelligent Business Systems®');
  return lines.join('\n');
}

export function buildSummaryFromBookingRecord(record: BookingRecord): string {
  const lines: string[] = [
    `Заявка на детейлинг #${cleanLine(record.id.slice(-4), 12)} (DETAILING Терминал)`,
    `Авто: ${cleanLine(record.brand, 60)} (${record.year} г.в.)`,
    `Слот записи: ${formatDateRu(record.date)}, ${record.time}`,
    'Выбранные услуги:',
    ...record.services.map((s) => {
      const qtySuffix = s.qty > 1 ? ` × ${s.qty}` : '';
      return `• ${cleanLine(s.name, 90)}${qtySuffix} — ${formatRub(s.lineTotal)}`;
    }),
    `Итоговая сумма: ${formatRub(record.totalPrice)}`,
    `Ориентировочное время: ~${formatHours(record.totalHours)}`,
  ];

  const safeName = cleanLine(record.clientName, 60);
  const safeContact = cleanLine(record.clientContact, 60);
  if (safeName || safeContact) {
    lines.push(`Клиент: ${[safeName, safeContact].filter(Boolean).join(' · ')}`);
  }

  const safeComment = cleanLine(record.comment, 180);
  if (safeComment) {
    lines.push(`Комментарий: ${safeComment}`);
  }

  lines.push('Intelligent Business Systems®');
  return lines.join('\n');
}

export function buildWhatsAppUrl(summaryText: string): {
  url: string;
  encodedLength: number;
  wasTruncated: boolean;
} {
  const MAX_LEN = 1800;
  let text = summaryText;
  let encoded = encodeURIComponent(text);
  let wasTruncated = false;

  if (encoded.length > MAX_LEN) {
    wasTruncated = true;
    const rows = summaryText.split('\n');
    while (
      rows.length > 5 &&
      encodeURIComponent(rows.join('\n')).length > MAX_LEN - 80
    ) {
      rows.splice(Math.floor(rows.length / 2), 1);
    }
    text = `${rows.join('\n')}\n(Список сокращён для ссылки — полная смета в PDF)`;
    encoded = encodeURIComponent(text);
  }

  return {
    url: `https://wa.me/${WHATSAPP_NUMBER}?text=${encoded}`,
    encodedLength: encoded.length,
    wasTruncated,
  };
}

export function buildDeveloperQuickWhatsAppUrl(brand?: string, year?: number): string {
  const text = brand
    ? `Здравствуйте! Пишу по калькулятору детейлинга (${cleanLine(brand, 50)}${year ? `, ${year}` : ''}).`
    : 'Здравствуйте! Пишу по проекту «DETAILING Терминал» (Intelligent Business Systems®).';
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}
