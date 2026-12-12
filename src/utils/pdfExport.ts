import { CalculationSummary } from '../types/detailing';
import { formatDateRu, formatHours, formatRubPdf } from './calculator';

export async function exportBookingEstimateToPdf(params: {
  brand: string;
  year: number;
  summary: CalculationSummary;
  date: string;
  time: string | null;
  clientName: string;
  clientContact: string;
  comment: string;
  bookingId?: string;
}): Promise<void> {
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

  const [pdfMakeRaw, robotoRaw] = await Promise.all([
    import('pdfmake/build/pdfmake'),
    import('pdfmake/build/fonts/Roboto'),
  ]);

  const pdfMake = (pdfMakeRaw as unknown as { default?: any }).default ?? pdfMakeRaw;
  const fontContainer = (robotoRaw as unknown as { default?: any }).default ?? robotoRaw;

  if (typeof pdfMake.addFontContainer === 'function') {
    pdfMake.addFontContainer(fontContainer);
  } else if (typeof pdfMake.addVirtualFileSystem === 'function' && fontContainer?.vfs) {
    pdfMake.addVirtualFileSystem(fontContainer.vfs);
    if (typeof pdfMake.addFonts === 'function' && fontContainer?.fonts) {
      pdfMake.addFonts(fontContainer.fonts);
    }
  }

  const createdStr = new Date().toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const rows: any[][] = [
    [
      { text: 'Услуга', style: 'th' },
      { text: 'Кол-во', style: 'th', alignment: 'right' },
      { text: 'Цена', style: 'th', alignment: 'right' },
      { text: 'Время', style: 'th', alignment: 'right' },
    ],
  ];

  if (summary.lines.length === 0) {
    rows.push([
      { text: 'Услуги не отмечены', colSpan: 4, style: 'cellMuted' },
      {},
      {},
      {},
    ]);
  } else {
    for (const line of summary.lines) {
      rows.push([
        {
          stack: [
            { text: line.service.name, style: 'cellBold' },
            { text: line.service.note, style: 'cellMuted', margin: [0, 1, 0, 0] },
          ],
        },
        { text: `${line.qty} ${line.service.unitLabel}`, style: 'cell', alignment: 'right' },
        { text: formatRubPdf(line.lineTotal), style: 'cellBold', alignment: 'right' },
        { text: formatHours(line.lineHours), style: 'cell', alignment: 'right' },
      ]);
    }
  }

  const docDefinition: any = {
    pageSize: 'A4',
    pageMargins: [36, 40, 36, 48],
    defaultStyle: {
      font: 'Roboto',
      fontSize: 9.5,
      color: '#0F172A',
      lineHeight: 1.35,
    },
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        {
          text: 'Intelligent Business Systems® · Allex Master® · WhatsApp +7 771 221 30 00 · t.me/AllexMaster',
          fontSize: 8,
          color: '#64748B',
          margin: [36, 12, 0, 0],
        },
        {
          text: `Стр. ${currentPage} из ${pageCount}`,
          fontSize: 8,
          color: '#64748B',
          alignment: 'right',
          margin: [0, 12, 36, 0],
        },
      ],
    }),
    content: [
      {
        columns: [
          {
            stack: [
              { text: 'DETAILING Терминал — Смета и запись', style: 'docTitle' },
              {
                text: bookingId ? `Заявка #${bookingId.slice(-4)}` : 'Предварительный расчёт',
                style: 'docSub',
                margin: [0, 2, 0, 0],
              },
            ],
          },
          {
            stack: [
              { text: 'Intelligent Business Systems®', style: 'brandRight', alignment: 'right' },
              { text: `Сформировано: ${createdStr}`, style: 'metaRight', alignment: 'right', margin: [0, 2, 0, 0] },
            ],
            width: 175,
          },
        ],
      },
      {
        canvas: [{ type: 'line', x1: 0, y1: 10, x2: 523, y2: 10, lineWidth: 1, lineColor: '#CBD5E1' }],
        margin: [0, 4, 0, 12],
      },
      { text: '1. Автомобиль, запись и контакты', style: 'sectionTitle' },
      {
        table: {
          widths: ['32%', '68%'],
          body: [
            [{ text: 'Марка и год выпуска', style: 'kvKey' }, { text: `${brand} (${year} г.в.)`, style: 'kvVal' }],
            [{ text: 'Выбранный слот', style: 'kvKey' }, { text: `${formatDateRu(date)}${time ? `, ${time}` : ' (время не выбрано)'}`, style: 'kvVal' }],
            [{ text: 'Клиент', style: 'kvKey' }, { text: `${clientName || '—'} · ${clientContact || '—'}`, style: 'kvVal' }],
            ...(comment.trim()
              ? [[{ text: 'Комментарий', style: 'kvKey' }, { text: comment.trim(), style: 'kvVal' }]]
              : []),
          ],
        },
        layout: 'lightHorizontalLines',
        margin: [0, 4, 0, 14],
      },
      { text: '2. Выбранные услуги', style: 'sectionTitle' },
      {
        table: {
          headerRows: 1,
          dontBreakRows: true,
          widths: ['*', 78, 76, 52],
          body: rows,
        },
        layout: {
          fillColor: (rowIndex: number) => (rowIndex === 0 ? '#0F172A' : rowIndex % 2 === 1 ? '#FFFFFF' : '#F8FAFC'),
          hLineColor: () => '#E2E8F0',
          vLineColor: () => '#E2E8F0',
          paddingTop: () => 5,
          paddingBottom: () => 5,
          paddingLeft: () => 6,
          paddingRight: () => 6,
        },
        margin: [0, 4, 0, 14],
      },
      {
        unbreakable: true,
        stack: [
          { text: '3. Итоговые показатели', style: 'sectionTitle' },
          {
            table: {
              widths: ['50%', '50%'],
              body: [
                [
                  { text: 'Итоговая стоимость работ', style: 'kvKey' },
                  { text: formatRubPdf(summary.totalPrice), style: 'totalVal', alignment: 'right' },
                ],
                [
                  { text: 'Ориентировочное время в боксе', style: 'kvKey' },
                  { text: formatHours(summary.totalHours), style: 'kvVal', alignment: 'right' },
                ],
              ],
            },
            layout: 'lightHorizontalLines',
          },
          ...(summary.ageNote
            ? [{ text: summary.ageNote, style: 'cellMuted', margin: [0, 6, 0, 0] }]
            : []),
        ],
      },
    ],
    styles: {
      docTitle: { fontSize: 15, bold: true, color: '#0F172A' },
      docSub: { fontSize: 9.5, color: '#475569' },
      brandRight: { fontSize: 10, bold: true, color: '#1E40AF' },
      metaRight: { fontSize: 8.5, color: '#64748B' },
      sectionTitle: { fontSize: 11, bold: true, color: '#0F172A', margin: [0, 4, 0, 4] },
      th: { fontSize: 8.5, bold: true, color: '#FFFFFF' },
      cell: { fontSize: 8.8, color: '#0F172A' },
      cellBold: { fontSize: 8.8, bold: true, color: '#0F172A' },
      cellMuted: { fontSize: 8.1, color: '#475569' },
      kvKey: { fontSize: 9, color: '#475569', bold: true },
      kvVal: { fontSize: 9, color: '#0F172A' },
      totalVal: { fontSize: 11, bold: true, color: '#1E40AF' },
    },
  };

  const slug = brand
    .toLowerCase()
    .replace(/[^a-zа-яё0-9]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28) || 'auto';

  await pdfMake.createPdf(docDefinition).download(`detailing_${slug}_${year}.pdf`);
}
