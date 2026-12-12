import { BookingRecord, CalculationSummary } from '../types/detailing';
import { formatDateRu, formatHours, formatRub } from './calculator';

export const WHATSAPP_NUMBER = '77712213000';
export const WHATSAPP_DISPLAY = '+7 771 221 30 00';
export const TELEGRAM_URL = 'https://t.me/AllexMaster';
export const TELEGRAM_HANDLE = '@AllexMaster';

function cleanLine(text: string, maxLen = 140): string {
  return text.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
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
      ? `Запись на детейлинг #${bookingId.slice(-4)} (DETAILING Терминал)`
      : 'Расчёт детейлинга (DETAILING Терминал)',
    `Авто: ${cleanLine(brand, 60)} (${year} г.в.)`,
    `Слот записи: ${formatDateRu(date)}${time ? `, время ${time}` : ' (время не выбрано)'}`,
  ];

  if (summary.lines.length > 0) {
    lines.push('Выбранные услуги:');
    for (const line of summary.lines) {
      const qtySuffix = line.qty > 1 ? ` × ${line.qty}` : '';
      lines.push(`• ${line.service.name}${qtySuffix} — ${formatRub(line.lineTotal)}`);
    }
  } else {
    lines.push('Услуги: предварительная консультация');
  }

  lines.push(`Итоговая стоимость: ${formatRub(summary.totalPrice)}`);
  lines.push(`Ориентировочное время: ~${formatHours(summary.totalHours)}`);

  if (clientName.trim() || clientContact.trim()) {
    lines.push(
      `Клиент: ${cleanLine(clientName || '—', 50)} · ${cleanLine(clientContact || '—', 50)}`
    );
  }
  if (comment.trim()) {
    lines.push(`Комментарий: ${cleanLine(comment, 140)}`);
  }

  lines.push('Intelligent Business Systems®');
  return lines.join('\n');
}

export function buildSummaryFromBookingRecord(record: BookingRecord): string {
  const lines: string[] = [
    `Запись на детейлинг #${record.id.slice(-4)} (DETAILING Терминал)`,
    `Авто: ${cleanLine(record.brand, 60)} (${record.year} г.в.)`,
    `Дата и время: ${formatDateRu(record.date)}, ${record.time}`,
    'Выбранные услуги:',
    ...record.services.map((s) => {
      const qtySuffix = s.qty > 1 ? ` × ${s.qty}` : '';
      return `• ${s.name}${qtySuffix} — ${formatRub(s.lineTotal)}`;
    }),
    `Итоговая стоимость: ${formatRub(record.totalPrice)}`,
    `Ориентировочное время: ~${formatHours(record.totalHours)}`,
    `Клиент: ${cleanLine(record.clientName || '—', 50)} · ${cleanLine(record.clientContact || '—', 50)}`,
  ];
  if (record.comment.trim()) {
    lines.push(`Комментарий: ${cleanLine(record.comment, 140)}`);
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
    while (rows.length > 5 && encodeURIComponent(rows.join('\n')).length > MAX_LEN - 60) {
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
