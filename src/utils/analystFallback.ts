import { CalculationSummary } from '../types/detailing';
import { formatDateRu, formatHours, formatRub } from './calculator';

export function buildAnalystContextString(params: {
  brand: string;
  year: number;
  summary: CalculationSummary;
  date: string;
  time: string | null;
}): string {
  const { brand, year, summary, date, time } = params;
  const items =
    summary.lines.length > 0
      ? summary.lines
          .map(
            (l) =>
              `- ${l.service.name}${l.qty > 1 ? ` (${l.qty} шт.)` : ''}: ${formatRub(l.lineTotal)}, ~${formatHours(l.lineHours)}`
          )
          .join('\n')
      : 'Услуги пока не отмечены.';

  return [
    `Автомобиль: ${brand} (${year} г.в.)`,
    `Слот записи: ${formatDateRu(date)}${time ? `, ${time}` : ' (время не выбрано)'}`,
    `Итоговая стоимость: ${formatRub(summary.totalPrice)}`,
    `Ориентировочное время в боксе: ${formatHours(summary.totalHours)}`,
    `Выбранные услуги (${summary.selectedCount}):\n${items}`,
  ].join('\n');
}

export function buildLocalAnalystReply(params: {
  question: string;
  brand: string;
  year: number;
  summary: CalculationSummary;
  date: string;
  time: string | null;
}): string {
  const { question, brand, year, summary, date, time } = params;
  const q = question.toLowerCase();

  if (summary.lines.length === 0) {
    return (
      `Сейчас для ${brand} (${year} г.в.) не отмечено ни одной услуги.\n\n` +
      `Популярные готовые связки:\n` +
      `• Базовый уход: Трёхфазная мойка (2 500 ₽) + Уход за кожей (5 500 ₽) + Антидождь (4 500 ₽) = 12 500 ₽.\n` +
      `• Защита свежего авто: Полиуретан зоны риска (35 000 ₽) + Защита фар (6 000 ₽) + Керамика кузова (22 000 ₽) = 63 000 ₽.\n\n` +
      `Отметьте нужные галочки в списке, и я подскажу очерёдность работ и экономию.`
    );
  }

  const hasPolishing = summary.lines.some((l) => l.service.id === 'body_polishing');
  const hasCeramic = summary.lines.some((l) => l.service.id === 'ceramic_coating');
  const hasPpf = summary.lines.some((l) => l.service.id === 'ppf_risk_zone');

  if (q.includes('очеред') || q.includes('поряд') || q.includes('риск') || q.includes('совет')) {
    const warnings: string[] = [];
    if ((hasCeramic || hasPpf) && !hasPolishing && year <= 2023) {
      warnings.push(
        `• Для ${brand} ${year} г.в. перед керамикой или полиуретаном желательно добавить восстановительную/мягкую полировку (18 000 ₽), чтобы не закрывать составом мелкие риски на лаке.`
      );
    }
    if (hasCeramic) {
      warnings.push(
        '• После нанесения керамики автомобилю требуется выдержка в сухом боксе и отказ от активной химии на мойке в первые 7 дней.'
      );
    }
    if (warnings.length === 0) {
      warnings.push('• Выбранный набор услуг технологически полностью совместим.');
    }

    return (
      `Разбор для ${brand} (${year} г.в.) на ${formatDateRu(date)}${time ? ` в ${time}` : ''}:\n` +
      `Итого ${formatRub(summary.totalPrice)}, время в боксе ~${formatHours(summary.totalHours)}.\n\n` +
      `Оптимальный порядок: сначала мойка и подкапотное пространство → химчистка/кожа и озонация → полировка кузова и стёкол → полиуретановая плёнка и керамика.\n\n` +
      warnings.join('\n')
    );
  }

  if (q.includes('оптим') || q.includes('бюджет') || q.includes('дешев') || q.includes('эконом')) {
    const sorted = [...summary.lines].sort((a, b) => b.lineTotal - a.lineTotal);
    const top = sorted[0];
    const savingTarget = Math.round(summary.totalPrice * 0.2);

    return (
      `Текущая сумма по смете для ${brand} (${year}): ${formatRub(summary.totalPrice)}.\n\n` +
      `Как можно снизить чек без потери базовой защиты:\n` +
      `• Самая крупная позиция — «${top.service.name}» (${formatRub(top.lineTotal)}). При ограниченном бюджете её можно вынести во второй этап визита.\n` +
      `• Если авто недавно с завода, вместо полной химчистки или глубокой полировки часто достаточно трёхфазной мойки и ухода за кожей.\n` +
      `• Ориентир комфортной оптимизации: ~${formatRub(savingTarget)}.`
    );
  }

  if (q.includes('слот') || q.includes('врем') || q.includes('успе') || q.includes('запис')) {
    const isLongJob = summary.totalHours >= 8;
    return (
      `По времени в боксе расчёт для ${brand} составляет ~${formatHours(summary.totalHours)}.\n` +
      (isLongJob
        ? `Так как длительность превышает 8 часов, лучше выбирать утренний слот (09:00) — это позволит выполнить подготовку в первый день, а защиту и сушку завершить без спешки.`
        : `Такой объём удобно закрыть в рамках выбранного слота (${time || '09:00 / 11:30'}) в течение одного рабочего дня.`)
    );
  }

  return (
    `Сводка по расчёту для ${brand} (${year} г.в.):\n` +
    `• Отмечено услуг: ${summary.selectedCount}\n` +
    `• Итоговая цена: ${formatRub(summary.totalPrice)}\n` +
    `• Ориентировочное время в боксе: ~${formatHours(summary.totalHours)}\n` +
    `• Выбранный слот: ${formatDateRu(date)}${time ? `, ${time}` : ' (не выбран)'}\n\n` +
    `Спросите меня про очерёдность работ, совместимость полировки и керамики, выбор утреннего слота или оптимизацию бюджета.`
  );
}
