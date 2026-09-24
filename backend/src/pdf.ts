import PDFDocument from 'pdfkit';
import fs from 'fs';
import { db } from './db';
import {
  classSummary,
  suggestionsForSubject,
  riskOfBeingCalled,
} from './calculations';
import {
  computeSessionsByClass,
  computeYearStats,
  activeScheduleEntries,
  SubjectGrid,
} from './sessions';

type ClassRow = {
  id: number;
  name: string;
  profile: string | null;
  school_year: string;
  student_name: string;
  student_cnp: string | null;
  student_school: string | null;
  head_teacher: string | null;
  closed_at: string | null;
};

const FONT_REGULAR_CANDIDATES = [
  'C:\\Windows\\Fonts\\segoeui.ttf',
  'C:\\Windows\\Fonts\\calibri.ttf',
  'C:\\Windows\\Fonts\\arial.ttf',
  'C:\\Windows\\Fonts\\tahoma.ttf',
  '/Library/Fonts/Arial.ttf',
  '/System/Library/Fonts/Helvetica.ttc',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
];

const FONT_BOLD_CANDIDATES = [
  'C:\\Windows\\Fonts\\segoeuib.ttf',
  'C:\\Windows\\Fonts\\calibrib.ttf',
  'C:\\Windows\\Fonts\\arialbd.ttf',
  'C:\\Windows\\Fonts\\tahomabd.ttf',
  '/Library/Fonts/Arial Bold.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
];

function pickFont(candidates: string[]): string | null {
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return p;
    } catch {
      /* ignore */
    }
  }
  return null;
}

const FONT_REGULAR = pickFont(FONT_REGULAR_CANDIDATES);
const FONT_BOLD = pickFont(FONT_BOLD_CANDIDATES) || FONT_REGULAR;

function formatDateRo(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 36;
const CONTENT_W = PAGE_W - MARGIN * 2;

function setRegular(doc: PDFKit.PDFDocument) {
  if (FONT_REGULAR) doc.font(FONT_REGULAR);
  else doc.font('Helvetica');
}
function setBold(doc: PDFKit.PDFDocument) {
  if (FONT_BOLD) doc.font(FONT_BOLD);
  else doc.font('Helvetica-Bold');
}

function addA4Page(doc: PDFKit.PDFDocument) {
  doc.addPage({ size: 'A4', layout: 'portrait', margin: MARGIN });
}

function hr(doc: PDFKit.PDFDocument, color = '#e2e8f0') {
  doc
    .save()
    .strokeColor(color)
    .lineWidth(0.5)
    .moveTo(MARGIN, doc.y)
    .lineTo(PAGE_W - MARGIN, doc.y)
    .stroke()
    .restore();
  doc.moveDown(0.25);
}

// ─── COLORS ─────────────────────────────────────────────────────────────
const COLORS = {
  accent: '#2563eb',
  accentLight: '#dbeafe',
  success: '#16a34a',
  successLight: '#bbf7d0',
  successBg: '#f0fdf4',
  warning: '#ca8a04',
  warningLight: '#fde68a',
  warningBg: '#fffbeb',
  danger: '#dc2626',
  dangerLight: '#fecaca',
  dangerBg: '#fef2f2',
  text: '#0f172a',
  textMuted: '#64748b',
  textSoft: '#94a3b8',
  border: '#e2e8f0',
  bg: '#f8fafc',
  white: '#ffffff',
  purple: '#7c3aed',
  purpleLight: '#ddd6fe',
  green: '#059669',
  greenLight: '#a7f3d0',
};

function gradeColor(val: number): string {
  if (val >= 9) return COLORS.success;
  if (val >= 7) return COLORS.accent;
  if (val >= 5) return COLORS.warning;
  return COLORS.danger;
}

// ─── COMPACT WEEK GRID ──────────────────────────────────────────────────
function drawCompactWeeks(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  grid: SubjectGrid,
): number {
  if (grid.weeks.length === 0) {
    setRegular(doc);
    doc.fontSize(8).fillColor(COLORS.textMuted).text('Niciun modul definit.', x, y, { width: w });
    return y + 12;
  }

  const cellW = 30;
  const cellH = 16;
  const gap = 2;
  const perRow = Math.max(1, Math.floor((w + gap) / (cellW + gap)));

  let cx = x;
  let cy = y;
  let inRow = 0;

  for (const c of grid.weeks) {
    if (inRow >= perRow) {
      cx = x;
      cy += cellH + gap;
      inRow = 0;
    }

    let bg: string, fg: string, border: string;
    if (c.status === 'future') {
      bg = '#f1f5f9';
      fg = COLORS.textSoft;
      border = '#e2e8f0';
    } else if (c.expected === 0) {
      bg = '#f8fafc';
      fg = COLORS.textSoft;
      border = COLORS.border;
    } else if (c.attended === c.expected) {
      bg = COLORS.successLight;
      fg = COLORS.success;
      border = COLORS.success;
    } else if (c.attended === 0) {
      bg = COLORS.dangerLight;
      fg = COLORS.danger;
      border = COLORS.danger;
    } else {
      bg = COLORS.warningLight;
      fg = COLORS.warning;
      border = COLORS.warning;
    }

    doc.save();
    doc.roundedRect(cx, cy, cellW, cellH, 2).fillAndStroke(bg, border);
    doc.restore();

    setBold(doc);
    doc.fontSize(5).fillColor(fg).text(c.label, cx, cy + 1, { width: cellW, align: 'center' });
    const score = c.status === 'future' ? '—' : `${c.attended}/${c.expected}`;
    doc.fontSize(6).fillColor(fg).text(score, cx, cy + 7, { width: cellW, align: 'center' });
    setRegular(doc);

    cx += cellW + gap;
    inRow++;
  }
  return cy + cellH + 2;
}

// ─── CALENDAR ───────────────────────────────────────────────────────────
const MONTH_NAMES_RO = [
  'Ian', 'Feb', 'Mar', 'Apr', 'Mai', 'Iun',
  'Iul', 'Aug', 'Sep', 'Oct', 'Noi', 'Dec',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function inRangeIso(iso: string, p: { start_date: string; end_date: string }): boolean {
  return iso >= p.start_date && iso <= p.end_date;
}

type PdfPeriod = { kind: string; name: string; start_date: string; end_date: string };

// Priority per user spec:
//   1. Vacation → yellow (always, even on weekends)
//   2. Weekend (outside vacation) → gray (only in school year range)
//   3. Weekday in school period:
//      - Holiday → red (only shown when in school period weekday)
//      - green_week → green
//      - different_week → purple
//      - module → blue
function classifyPdfCell(
  iso: string,
  isWeekend: boolean,
  periods: PdfPeriod[],
): { bg: string; fg: string; border: string } | null {
  const vac = periods.find((p) => p.kind === 'vacation' && inRangeIso(iso, p));
  if (vac) return { bg: COLORS.warningLight, fg: COLORS.warning, border: COLORS.warning };

  const inSchoolPeriod = periods.some(
    (p) => ['module', 'green_week', 'different_week'].includes(p.kind) && inRangeIso(iso, p),
  );

  if (isWeekend) {
    if (inSchoolPeriod) return { bg: '#e2e8f0', fg: '#94a3b8', border: '#94a3b8' };
    return null;
  }

  // weekday
  const holiday = periods.find((p) => p.kind === 'holiday' && inRangeIso(iso, p));
  if (holiday && inSchoolPeriod)
    return { bg: COLORS.dangerLight, fg: COLORS.danger, border: COLORS.danger };

  const greenWeek = periods.find((p) => p.kind === 'green_week' && inRangeIso(iso, p));
  if (greenWeek) return { bg: COLORS.greenLight, fg: COLORS.green, border: COLORS.green };

  const diffWeek = periods.find((p) => p.kind === 'different_week' && inRangeIso(iso, p));
  if (diffWeek) return { bg: COLORS.purpleLight, fg: COLORS.purple, border: COLORS.purple };

  const moduleP = periods.find((p) => p.kind === 'module' && inRangeIso(iso, p));
  if (moduleP) return { bg: COLORS.accentLight, fg: COLORS.accent, border: COLORS.accent };

  return null;
}

// Layout constants — strict fixed sizes so headers never overlap with the date grid
const CAL_TITLE_H = 9;     // month title row
const CAL_DOW_H = 8;       // L M M J V S D row
const CAL_GAP = 2;         // gap between header and dates
const CAL_DATE_H = 8.5;    // each date row

function drawMonthMini(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  year: number,
  month: number,
  periods: PdfPeriod[],
): number {
  // ── Month title ────────────────────────────────────────────────────
  setBold(doc);
  doc.fontSize(7).fillColor(COLORS.text).text(
    `${MONTH_NAMES_RO[month]} ${year}`,
    x,
    y,
    { width: w, align: 'center', lineBreak: false },
  );
  setRegular(doc);

  // ── DoW headers ────────────────────────────────────────────────────
  const cellSize = (w - 2) / 7;
  const dowY = y + CAL_TITLE_H;
  const dow = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  doc.fontSize(5).fillColor(COLORS.textMuted);
  for (let i = 0; i < 7; i++) {
    doc.text(dow[i], x + 1 + i * cellSize, dowY, {
      width: cellSize,
      align: 'center',
      lineBreak: false,
    });
  }

  // ── Date grid ──────────────────────────────────────────────────────
  const gridStart = dowY + CAL_DOW_H + CAL_GAP;
  const firstDay = new Date(year, month, 1);
  let startDow = firstDay.getDay() - 1;
  if (startDow < 0) startDow = 6;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  let row = 0;
  let col = startDow;

  for (let d = 1; d <= daysInMonth; d++) {
    const cx = x + 1 + col * cellSize;
    const cy = gridStart + row * CAL_DATE_H;
    const iso = `${year}-${pad2(month + 1)}-${pad2(d)}`;
    const isWeekend = col >= 5;
    const cls = classifyPdfCell(iso, isWeekend, periods);

    if (cls) {
      doc.save();
      doc.rect(cx, cy, cellSize - 0.5, CAL_DATE_H - 0.5).fillAndStroke(cls.bg, cls.border);
      doc.restore();
      doc.fontSize(4.5).fillColor(cls.fg).text(String(d), cx, cy + 1, {
        width: cellSize - 0.5,
        align: 'center',
        lineBreak: false,
      });
    } else {
      doc.fontSize(4.5).fillColor(COLORS.textSoft).text(String(d), cx, cy + 1, {
        width: cellSize - 0.5,
        align: 'center',
        lineBreak: false,
      });
    }

    col++;
    if (col >= 7) {
      col = 0;
      row++;
    }
  }

  return gridStart + (row + 1) * CAL_DATE_H;
}

function drawCompactCalendar(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  startYear: number,
  endYear: number,
  periods: PdfPeriod[],
): number {
  const months: { year: number; month: number }[] = [];
  for (let m = 8; m < 20; m++) {
    const year = m < 12 ? startYear : endYear;
    months.push({ year, month: m % 12 });
  }

  // 6 columns × 2 rows — narrower months but no overlap between rows
  const cols = 6;
  const hGap = 6;
  const vGap = 8;
  const colW = (w - (cols - 1) * hGap) / cols;
  // Fixed row height: title (9) + dow (8) + gap (2) + 6 date rows (8.5 each = 51) = 70pt
  const rowH = CAL_TITLE_H + CAL_DOW_H + CAL_GAP + 6 * CAL_DATE_H + 4;

  for (let i = 0; i < months.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = x + col * (colW + hGap);
    const cy = y + row * (rowH + vGap);
    drawMonthMini(doc, cx, cy, colW, months[i].year, months[i].month, periods);
  }

  const totalRows = Math.ceil(months.length / cols);
  return y + totalRows * (rowH + vGap);
}

type CalMetrics = {
  titleFont: number;
  titleH: number;
  dowFont: number;
  dowH: number;
  gap: number;
  dateFont: number;
  dateH: number;
};

function drawMonthLarge(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  year: number,
  month: number,
  periods: PdfPeriod[],
  metrics: CalMetrics,
): number {
  const { titleFont, titleH, dowFont, dowH, gap, dateFont, dateH } = metrics;

  setBold(doc);
  doc.fontSize(titleFont).fillColor(COLORS.text).text(`${MONTH_NAMES_RO[month]} ${year}`, x, y, {
    width: w,
    align: 'center',
    lineBreak: false,
  });
  setRegular(doc);

  const cellSize = (w - 2) / 7;
  const dowY = y + titleH;
  const dow = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  doc.fontSize(dowFont).fillColor(COLORS.textMuted);
  for (let i = 0; i < 7; i++) {
    doc.text(dow[i], x + 1 + i * cellSize, dowY, {
      width: cellSize,
      align: 'center',
      lineBreak: false,
    });
  }

  const gridStart = dowY + dowH + gap;
  const firstDay = new Date(year, month, 1);
  let startDow = firstDay.getDay() - 1;
  if (startDow < 0) startDow = 6;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  let row = 0;
  let col = startDow;
  const textYOffset = (dateH - dateFont) / 2 - 1;

  for (let d = 1; d <= daysInMonth; d++) {
    const cx = x + 1 + col * cellSize;
    const cy = gridStart + row * dateH;
    const iso = `${year}-${pad2(month + 1)}-${pad2(d)}`;
    const isWeekend = col >= 5;
    const cls = classifyPdfCell(iso, isWeekend, periods);

    if (cls) {
      doc.save();
      doc.rect(cx, cy, cellSize - 1, dateH - 1).fillAndStroke(cls.bg, cls.border);
      doc.restore();
      doc.fontSize(dateFont).fillColor(cls.fg).text(String(d), cx, cy + textYOffset, {
        width: cellSize - 1,
        align: 'center',
        lineBreak: false,
      });
    } else {
      doc.fontSize(dateFont).fillColor(COLORS.textSoft).text(String(d), cx, cy + textYOffset, {
        width: cellSize - 1,
        align: 'center',
        lineBreak: false,
      });
    }

    col++;
    if (col >= 7) {
      col = 0;
      row++;
    }
  }

  return gridStart + (row + 1) * dateH;
}

function drawYearCalendarLarge(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  h: number,
  startYear: number,
  endYear: number,
  periods: PdfPeriod[],
): number {
  const months: { year: number; month: number }[] = [];
  for (let m = 8; m < 20; m++) {
    const year = m < 12 ? startYear : endYear;
    months.push({ year, month: m % 12 });
  }

  const cols = 6;
  const rows = 2;
  const hGap = 10;
  const vGap = 12;
  const colW = (w - (cols - 1) * hGap) / cols;
  const rowH = (h - (rows - 1) * vGap) / rows;

  const titleFont = 11;
  const titleH = 15;
  const dowFont = 7.5;
  const dowH = 11;
  const gap = 3;
  const dateAreaH = rowH - titleH - dowH - gap - 2;
  const dateH = dateAreaH / 6;
  const dateFont = Math.max(6, Math.min(9, dateH * 0.5));
  const metrics: CalMetrics = { titleFont, titleH, dowFont, dowH, gap, dateFont, dateH };

  for (let i = 0; i < months.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cx = x + col * (colW + hGap);
    const cy = y + row * (rowH + vGap);
    drawMonthLarge(doc, cx, cy, colW, months[i].year, months[i].month, periods, metrics);
  }

  return y + rows * rowH + (rows - 1) * vGap;
}

// ─── MINI CHART ─────────────────────────────────────────────────────────
function drawMiniChart(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  h: number,
  grades: { value: number; date: string }[],
) {
  doc.save();
  doc.lineWidth(0.5).strokeColor(COLORS.border);
  doc.roundedRect(x, y, w, h, 3).stroke();
  doc.restore();

  doc.save();
  for (let i = 2; i <= 10; i += 2) {
    const yy = y + h - (i / 10) * h;
    doc.moveTo(x + 14, yy).lineTo(x + w - 3, yy).strokeColor('#f1f5f9').stroke();
  }
  doc.restore();

  setRegular(doc);
  doc.fontSize(5).fillColor(COLORS.textSoft);
  for (let i = 0; i <= 10; i += 2) {
    const yy = y + h - (i / 10) * h;
    doc.text(String(i), x + 2, yy - 2, { width: 10, align: 'right' });
  }

  if (grades.length === 0) {
    doc.fontSize(8).fillColor(COLORS.textSoft).text('Fără note', x, y + h / 2 - 4, {
      width: w,
      align: 'center',
    });
    return;
  }

  const n = grades.length;
  const plotW = w - 18;
  const stepX = n > 1 ? plotW / (n - 1) : 0;
  const startX = x + 14;

  doc.save();
  doc.lineWidth(1.2).strokeColor(COLORS.accent);
  let prevX = 0;
  let prevY = 0;
  grades.forEach((g, i) => {
    const px = n === 1 ? startX + plotW / 2 : startX + i * stepX;
    const py = y + h - (g.value / 10) * h;
    if (i > 0) doc.moveTo(prevX, prevY).lineTo(px, py).stroke();
    prevX = px;
    prevY = py;
  });
  doc.restore();

  grades.forEach((g, i) => {
    const px = n === 1 ? startX + plotW / 2 : startX + i * stepX;
    const py = y + h - (g.value / 10) * h;
    doc.fillColor(COLORS.accent).circle(px, py, 2).fill();
    doc.fillColor(COLORS.white).circle(px, py, 1).fill();
  });
}

// ─── COMPACT ABSENCES ───────────────────────────────────────────────────
function drawAbsencesCompact(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  absences: { date: string; motivated: number; reason: string | null }[],
): number {
  if (absences.length === 0) {
    setRegular(doc);
    doc.fontSize(8).fillColor(COLORS.textMuted).text('Nicio absență.', x, y);
    return y + 12;
  }

  const sorted = [...absences].sort((a, b) => b.date.localeCompare(a.date));
  const itemsPerLine = 8;
  const itemW = w / itemsPerLine;

  let cx = x;
  let cy = y;

  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    if (i > 0 && i % itemsPerLine === 0) {
      cx = x;
      cy += 13;
    }

    const color = a.motivated ? COLORS.success : COLORS.danger;
    const marker = a.motivated ? 'M' : 'N';

    doc.save();
    doc
      .roundedRect(cx + 1, cy, itemW - 4, 11, 2)
      .fillAndStroke(a.motivated ? COLORS.successBg : COLORS.dangerBg, color);
    doc.restore();

    setRegular(doc);
    doc.fontSize(5).fillColor(color).text(
      `${formatDateRo(a.date)}(${marker})`,
      cx + 2,
      cy + 2,
      { width: itemW - 6, align: 'center' },
    );

    cx += itemW;
  }

  return cy + 14;
}

// ─── COMPACT SUGGESTIONS ────────────────────────────────────────────────
function drawSuggestionsCompact(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  grades: { id: number; subject_id: number; value: number; date: string; note: string | null }[],
  minRequired: number,
): number {
  const sugg = suggestionsForSubject(grades, minRequired);
  const risk = riskOfBeingCalled(grades, minRequired);

  let startY = y;

  const riskFg =
    risk.level === 'Scăzut' ? COLORS.success : risk.level === 'Mediu' ? COLORS.warning : COLORS.danger;

  setBold(doc);
  doc.fontSize(8).fillColor(riskFg).text(`Risc: ${risk.level} (${risk.score}%)`, x, startY, {
    width: w,
  });
  startY += 11;

  // Measure reason height to avoid overlapping the next line
  setRegular(doc);
  doc.fontSize(7);
  const reasonH = doc.heightOfString(risk.reason, { width: w });
  doc.fillColor(COLORS.textMuted).text(risk.reason, x, startY, { width: w });
  startY += reasonH + 5;

  const needed = sugg.gradeNeeded;
  const target = sugg.targetAverage;

  if (needed !== null) {
    setRegular(doc);
    doc.fontSize(7).fillColor(COLORS.text);
    const line1 = `Pentru media ${target} trebuie nota `;
    const line1H = doc.heightOfString(line1 + String(needed), { width: w });
    doc.text(line1, x, startY, { continued: true });
    setBold(doc);
    doc.fillColor(COLORS.accent).text(String(needed));
    setRegular(doc);
    startY += line1H + 2;
  } else {
    setRegular(doc);
    doc.fontSize(7);
    const txt = 'Media maximă atinsă.';
    const txtH = doc.heightOfString(txt, { width: w });
    doc.fillColor(COLORS.textMuted).text(txt, x, startY, { width: w });
    startY += txtH + 2;
  }

  setBold(doc);
  doc.fontSize(7);
  const predTxt = `Predicție finală: ${sugg.predictedFinal.toFixed(2)}`;
  const predH = doc.heightOfString(predTxt, { width: w });
  doc.fillColor(COLORS.accent).text(predTxt, x, startY, { width: w });
  setRegular(doc);
  startY += predH + 3;

  if (sugg.simulations.length > 0) {
    const simTexts = sugg.simulations.map((s) => `N${s.grade}=${s.average.toFixed(2)}`);
    const simStr = 'Simulare: ' + simTexts.join('  ');
    doc.fontSize(6);
    const simH = doc.heightOfString(simStr, { width: w });
    doc.fillColor(COLORS.textMuted).text(simStr, x, startY, { width: w });
    startY += simH + 2;
  }

  return startY;
}

// ─── SUBJECT BLOCK ──────────────────────────────────────────────────────
function drawSubjectBlock(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  maxH: number,
  s: ReturnType<typeof classSummary>['subjects'][number],
  grid: SubjectGrid | undefined,
  options: { showSuggestions: boolean },
): number {
  const isPurtare = s.name.trim().toUpperCase() === 'PURTARE';
  const displayName = isPurtare ? 'DIRIGENȚIE' : s.name;

  // Header
  setBold(doc);
  doc
    .fontSize(13)
    .fillColor(isPurtare ? COLORS.success : COLORS.accent)
    .text(displayName, x, y, { width: w, lineBreak: false });
  setRegular(doc);
  doc.fontSize(7.5).fillColor(COLORS.textMuted);
  const headerLine = [
    s.teacher ? `Prof. ${s.teacher}` : null,
    `${s.hours_per_week} ore/săpt`,
    `min. ${s.minRequired} note`,
    `${s.gradeCount} note acumulate`,
  ]
    .filter(Boolean)
    .join('   ·   ');
  doc.text(headerLine, x, y + 16, { width: w, lineBreak: false });

  const col1W = w * 0.62;
  const col2W = w * 0.34;
  const rowY = y + 28;
  const boxH = 58;

  // Left: chart
  drawMiniChart(doc, x, rowY, col1W, boxH, s.grades);

  // Right: average + progress box (FIXED — fits within boxH)
  const avgBoxX = x + col1W + 8;
  doc.save();
  doc.roundedRect(avgBoxX, rowY, col2W, boxH, 6).fillAndStroke(COLORS.bg, COLORS.border);
  doc.restore();

  const avgColor = gradeColor(s.average);

  setRegular(doc);
  doc.fontSize(6).fillColor(COLORS.textMuted).text('MEDIA', avgBoxX + 8, rowY + 5, {
    width: col2W - 16,
  });
  setBold(doc);
  doc.fontSize(22).fillColor(avgColor).text(
    s.gradeCount > 0 ? String(s.average) : '–',
    avgBoxX + 8,
    rowY + 13,
    { width: col2W - 16, lineBreak: false },
  );
  setRegular(doc);
  doc.fontSize(6).fillColor(COLORS.textMuted).text(
    s.gradeCount > 0 ? `neround. ${s.averageRaw.toFixed(2)}` : '',
    avgBoxX + 8,
    rowY + 36,
    { width: col2W - 16, lineBreak: false },
  );

  // Progress bar inside box - properly positioned
  const progW = col2W - 16;
  const progY = rowY + 45;
  doc.save();
  doc.roundedRect(avgBoxX + 8, progY, progW, 4, 2).fill('#e2e8f0');
  const pw = Math.min(s.progress, 1) * progW;
  const pColor =
    s.progress >= 1
      ? COLORS.success
      : s.progress >= 0.6
        ? COLORS.accent
        : s.progress >= 0.3
          ? COLORS.warning
          : COLORS.danger;
  if (pw > 0) doc.roundedRect(avgBoxX + 8, progY, pw, 4, 2).fill(pColor);
  doc.restore();
  doc.fontSize(5).fillColor(COLORS.textMuted).text(
    `${s.gradeCount}/${s.minRequired} (${Math.round(s.progress * 100)}%)`,
    avgBoxX + 8,
    progY + 5,
    { width: progW, align: 'center', lineBreak: false },
  );

  let curY = rowY + boxH + 4;

  // Notes
  setBold(doc);
  doc.fontSize(8).fillColor(COLORS.text).text('Note:', x, curY, { width: 30, lineBreak: false });
  setRegular(doc);
  if (s.grades.length === 0) {
    doc
      .fontSize(8)
      .fillColor(COLORS.textMuted)
      .text('—', x + 28, curY, { width: w - 28, lineBreak: false });
    curY += 12;
  } else {
    const sortedGrades = [...s.grades].sort((a, b) => b.date.localeCompare(a.date));
    const noteText = sortedGrades.map((g) => `${g.value}/${formatDateRo(g.date)}`).join('  ');
    const noteH = doc.heightOfString(noteText, { width: w - 28 });
    doc.fontSize(7.5).fillColor(COLORS.text).text(noteText, x + 28, curY, { width: w - 28 });
    curY += Math.min(noteH, 28) + 4;
  }

  // Absences header
  setBold(doc);
  doc
    .fontSize(8)
    .fillColor(COLORS.text)
    .text(
      `Absențe: ${s.absences.length} total · ${s.absencesMotivated} M · ${s.absencesUnmotivated} N`,
      x,
      curY,
      { width: w, lineBreak: false },
    );
  curY += 11;
  curY = drawAbsencesCompact(doc, x, curY, w, s.absences);

  // Bottom row: grid + (optional) suggestions
  if (!isPurtare && grid && grid.weeks.length > 0 && curY < y + maxH - 30) {
    const remainingH = y + maxH - curY;
    const leftW = options.showSuggestions ? w * 0.6 : w;
    const rightW = w - leftW - 8;

    setBold(doc);
    const pct =
      grid.expectedSoFar > 0
        ? Math.round((grid.attendedSoFar / grid.expectedSoFar) * 100)
        : 0;
    const pctColor =
      pct >= 90
        ? COLORS.success
        : pct >= 75
          ? COLORS.accent
          : pct >= 50
            ? COLORS.warning
            : COLORS.danger;
    doc.fontSize(8).fillColor(COLORS.text).text('Prezență: ', x, curY, { continued: true });
    doc.fillColor(pctColor).text(`${grid.attendedSoFar}/${grid.expectedSoFar} (${pct}%)`);
    setRegular(doc);

    const bottomY = curY;
    curY += 11;
    const gridEndY = drawCompactWeeks(doc, x, curY, leftW, grid);

    if (options.showSuggestions && rightW > 80 && remainingH > 60) {
      drawSuggestionsCompact(doc, x + leftW + 8, bottomY + 11, rightW, s.grades, s.minRequired);
    }

    curY = gridEndY;
  }

  return Math.min(curY, y + maxH);
}

// ─── SUMMARY TABLE ──────────────────────────────────────────────────────
function drawSummaryTable(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  subjects: ReturnType<typeof classSummary>['subjects'],
  options: { showMin: boolean },
): number {
  const colDefs = options.showMin
    ? [
        { name: 'Materie', frac: 0.32 },
        { name: 'Media', frac: 0.14 },
        { name: 'Note', frac: 0.14 },
        { name: 'Min.', frac: 0.12 },
        { name: 'Abs. M', frac: 0.14 },
        { name: 'Abs. N', frac: 0.14 },
      ]
    : [
        { name: 'Materie', frac: 0.4 },
        { name: 'Profesor', frac: 0.24 },
        { name: 'Media', frac: 0.12 },
        { name: 'Note', frac: 0.1 },
        { name: 'Abs. M', frac: 0.07 },
        { name: 'Abs. N', frac: 0.07 },
      ];
  const cols = colDefs.map((c) => w * c.frac);
  const rowH = 18;
  const headerH = 20;

  doc.save();
  doc.rect(x, y, w, headerH).fill(COLORS.bg);
  doc.restore();

  let cx = x;
  colDefs.forEach((h, i) => {
    setBold(doc);
    doc.fontSize(8).fillColor(COLORS.textMuted).text(h.name, cx + 4, y + 5, {
      width: cols[i] - 8,
      align: i === 0 ? 'left' : 'center',
    });
    cx += cols[i];
  });

  let rowY = y + headerH;
  subjects.forEach((s, idx) => {
    const isPurtare = s.name.trim().toUpperCase() === 'PURTARE';
    const displayName = isPurtare ? 'DIRIGENȚIE' : s.name;

    if (idx % 2 === 0) {
      doc.save();
      doc.rect(x, rowY, w, rowH).fill('#fafafa');
      doc.restore();
    }

    const avgColor = gradeColor(s.average);
    cx = x;

    setRegular(doc);
    doc.fontSize(9).fillColor(COLORS.text).text(displayName, cx + 4, rowY + 4, {
      width: cols[0] - 8,
      lineBreak: false,
    });
    cx += cols[0];

    if (options.showMin) {
      setBold(doc);
      doc.fontSize(9).fillColor(avgColor).text(
        s.gradeCount > 0 ? String(s.average) : '–',
        cx + 4,
        rowY + 4,
        { width: cols[1] - 8, align: 'center', lineBreak: false },
      );
      cx += cols[1];

      setRegular(doc);
      doc.fontSize(9).fillColor(COLORS.text).text(
        `${s.gradeCount}/${s.minRequired}`,
        cx + 4,
        rowY + 4,
        { width: cols[2] - 8, align: 'center', lineBreak: false },
      );
      cx += cols[2];

      doc.fontSize(9).fillColor(COLORS.textMuted).text(
        String(s.minRequired),
        cx + 4,
        rowY + 4,
        { width: cols[3] - 8, align: 'center', lineBreak: false },
      );
      cx += cols[3];

      doc.fontSize(9).fillColor(COLORS.success).text(
        String(s.absencesMotivated),
        cx + 4,
        rowY + 4,
        { width: cols[4] - 8, align: 'center', lineBreak: false },
      );
      cx += cols[4];

      doc.fontSize(9).fillColor(COLORS.danger).text(
        String(s.absencesUnmotivated),
        cx + 4,
        rowY + 4,
        { width: cols[5] - 8, align: 'center', lineBreak: false },
      );
    } else {
      // Final report layout (with Prof, no Min)
      setRegular(doc);
      doc.fontSize(8).fillColor(COLORS.textMuted).text(s.teacher || '—', cx + 4, rowY + 5, {
        width: cols[1] - 8,
        lineBreak: false,
      });
      cx += cols[1];

      setBold(doc);
      doc.fontSize(9).fillColor(avgColor).text(
        s.gradeCount > 0 ? String(s.average) : '–',
        cx + 4,
        rowY + 4,
        { width: cols[2] - 8, align: 'center', lineBreak: false },
      );
      cx += cols[2];

      setRegular(doc);
      doc.fontSize(9).fillColor(COLORS.text).text(
        String(s.gradeCount),
        cx + 4,
        rowY + 4,
        { width: cols[3] - 8, align: 'center', lineBreak: false },
      );
      cx += cols[3];

      doc.fontSize(9).fillColor(COLORS.success).text(
        String(s.absencesMotivated),
        cx + 4,
        rowY + 4,
        { width: cols[4] - 8, align: 'center', lineBreak: false },
      );
      cx += cols[4];

      doc.fontSize(9).fillColor(COLORS.danger).text(
        String(s.absencesUnmotivated),
        cx + 4,
        rowY + 4,
        { width: cols[5] - 8, align: 'center', lineBreak: false },
      );
    }

    rowY += rowH;
  });

  doc.save();
  doc.rect(x, y, w, rowY - y).stroke(COLORS.border);
  cx = x;
  for (let i = 1; i < colDefs.length; i++) {
    cx += cols[i - 1];
    doc.moveTo(cx, y).lineTo(cx, rowY).stroke(COLORS.border);
  }
  doc.restore();

  return rowY + 8;
}

// ─── HEADER COMMON ──────────────────────────────────────────────────────
function drawHeader(doc: PDFKit.PDFDocument, klass: ClassRow, title: string) {
  setBold(doc);
  doc.fontSize(10).fillColor(COLORS.text).text(
    klass.student_school || 'Arhiva Note',
    MARGIN,
    MARGIN,
    { width: CONTENT_W, align: 'center' },
  );
  doc.moveDown(1);
  setBold(doc);
  doc.fontSize(16).fillColor(COLORS.text).text(title, { width: CONTENT_W, align: 'center' });

  doc.moveDown(0.25);
  setRegular(doc);
  doc.fontSize(9).fillColor(COLORS.textMuted).text('pentru elevul', {
    width: CONTENT_W,
    align: 'center',
  });
  setBold(doc);
  doc.fontSize(12).fillColor(COLORS.text).text(klass.student_name, {
    width: CONTENT_W,
    align: 'center',
  });
  setRegular(doc);
  doc.fontSize(9).fillColor(COLORS.textMuted);
  if (klass.student_cnp) doc.text(`CNP ${klass.student_cnp}`, { width: CONTENT_W, align: 'center' });
  doc.text(`în ${klass.name}`, { width: CONTENT_W, align: 'center' });
  if (klass.profile) doc.text(`Profil: ${klass.profile}`, { width: CONTENT_W, align: 'center' });
  doc.text(`An școlar: ${klass.school_year}`, { width: CONTENT_W, align: 'center' });
  if (klass.head_teacher)
    doc.text(`Diriginte: ${klass.head_teacher}`, { width: CONTENT_W, align: 'center' });

  doc.moveDown(0.5);
  hr(doc);
}

function drawGeneralStats(
  doc: PDFKit.PDFDocument,
  summary: ReturnType<typeof classSummary>,
) {
  setBold(doc);
  doc.fontSize(10).fillColor(COLORS.text).text('SITUAȚIE GENERALĂ', MARGIN, doc.y, {
    width: CONTENT_W,
  });
  doc.moveDown(0.25);

  const boxW = CONTENT_W / 4 - 6;
  const boxY = doc.y;
  const boxH = 58;
  const stats = [
    {
      label: 'Media generală',
      value: summary.generalAverage.toFixed(2),
      color: COLORS.accent,
      bg: COLORS.accentLight,
    },
    { label: 'Total note', value: String(summary.totalGrades), color: COLORS.text, bg: COLORS.bg },
    {
      label: 'Absențe motivate',
      value: String(summary.totalMotivated),
      color: COLORS.success,
      bg: COLORS.successLight,
    },
    {
      label: 'Absențe nemotivate',
      value: String(summary.totalUnmotivated),
      color: COLORS.danger,
      bg: COLORS.dangerLight,
    },
  ];
  stats.forEach((s, i) => {
    const xx = MARGIN + i * (boxW + 8);
    doc.save();
    doc.roundedRect(xx, boxY, boxW, boxH, 6).fillAndStroke(s.bg, s.color);
    doc.restore();
    setRegular(doc);
    doc.fontSize(7).fillColor(COLORS.textMuted).text(s.label, xx + 8, boxY + 6, {
      width: boxW - 16,
    });
    setBold(doc);
    doc.fontSize(18).fillColor(s.color).text(s.value, xx + 8, boxY + 22, { width: boxW - 16 });
  });
  doc.y = boxY + boxH + 10;
}

function drawYearStructure(
  doc: PDFKit.PDFDocument,
  yearStats: NonNullable<ReturnType<typeof computeYearStats>>,
  periods: PdfPeriod[],
  startYear: number,
  endYear: number,
) {
  hr(doc);
  setBold(doc);
  doc.fontSize(10).fillColor(COLORS.text).text('STRUCTURA ANULUI ȘCOLAR', MARGIN, doc.y, {
    width: CONTENT_W,
  });
  doc.moveDown(0.15);
  setRegular(doc);
  doc.fontSize(8).fillColor(COLORS.textMuted).text(
    `${formatDateRo(yearStats.firstDay)} – ${formatDateRo(yearStats.lastDay)}`,
    MARGIN,
    doc.y,
    { width: CONTENT_W },
  );
  doc.moveDown(0.3);

  const ys = [
    { label: 'Zile total', value: String(yearStats.totalDays) },
    { label: 'Zile trecute', value: String(yearStats.daysPassed) },
    { label: 'Săpt. total', value: String(yearStats.totalWeeks) },
    { label: 'Săpt. trecute', value: String(yearStats.passedWeeks) },
    {
      label: 'Săpt. curentă',
      value: yearStats.currentWeekIdx > 0 ? `S${yearStats.currentWeekIdx}` : '—',
    },
  ];
  const ysBoxW = (CONTENT_W - 4 * 4) / 5;
  const ysY = doc.y;
  const ysH = 32;
  ys.forEach((s, i) => {
    const xx = MARGIN + i * (ysBoxW + 4);
    doc.save();
    doc.roundedRect(xx, ysY, ysBoxW, ysH, 4).fillAndStroke(COLORS.bg, COLORS.border);
    doc.restore();
    setRegular(doc);
    doc.fontSize(6).fillColor(COLORS.textMuted).text(s.label, xx + 4, ysY + 3, {
      width: ysBoxW - 8,
      align: 'center',
    });
    setBold(doc);
    doc.fontSize(11).fillColor(COLORS.text).text(s.value, xx + 4, ysY + 14, {
      width: ysBoxW - 8,
      align: 'center',
    });
  });
  doc.y = ysY + ysH + 8;

  const calEnd = drawCompactCalendar(doc, MARGIN, doc.y, CONTENT_W, startYear, endYear, periods);
  doc.y = calEnd + 6;

  const legendY = doc.y;
  const legendItems = [
    { label: 'modul', bg: COLORS.accentLight, border: COLORS.accent },
    { label: 'vacanță', bg: COLORS.warningLight, border: COLORS.warning },
    { label: 'săpt. verde', bg: COLORS.greenLight, border: COLORS.green },
    { label: 'săpt. altfel', bg: COLORS.purpleLight, border: COLORS.purple },
    { label: 'sărbătoare', bg: COLORS.dangerLight, border: COLORS.danger },
    { label: 'weekend', bg: '#e2e8f0', border: '#94a3b8' },
  ];
  let legX = MARGIN;
  legendItems.forEach((item) => {
    doc.save();
    doc.rect(legX, legendY, 8, 8).fillAndStroke(item.bg, item.border);
    doc.restore();
    setRegular(doc);
    doc.fontSize(6).fillColor(COLORS.textMuted).text(item.label, legX + 12, legendY);
    legX += doc.widthOfString(item.label) + 22;
  });
  doc.y = legendY + 14;
}

function drawFooterSignature(doc: PDFKit.PDFDocument, klass: ClassRow, tableEndY: number) {
  const footerY = Math.max(tableEndY + 10, PAGE_H - MARGIN - 90);

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const ts = `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

  setRegular(doc);
  doc.fontSize(8).fillColor(COLORS.textMuted).text(`Generat: ${ts}`, MARGIN, footerY, {
    width: CONTENT_W,
  });

  doc.moveDown(1.5);
  doc.text('Semnătura elevului:', MARGIN, doc.y, { width: CONTENT_W });
  doc.moveDown(1.5);
  doc
    .strokeColor(COLORS.text)
    .lineWidth(0.5)
    .moveTo(MARGIN, doc.y)
    .lineTo(MARGIN + 160, doc.y)
    .stroke();
  doc.moveDown(0.15);
  setBold(doc);
  doc.fontSize(8).fillColor(COLORS.text).text(klass.student_name, MARGIN, doc.y, { width: 160 });

  doc.moveDown(1.2);
  setRegular(doc);
  doc.fontSize(6).fillColor(COLORS.textSoft).text(
    'Document generat automat de Arhiva Note. Destinat exclusiv arhivării personale.',
    MARGIN,
    doc.y,
    { width: CONTENT_W, align: 'center' },
  );
}

// ─── DETAILED REPORT ────────────────────────────────────────────────────
export function buildReportPdf(classId: number): PDFKit.PDFDocument {
  const klass = db.prepare(`SELECT * FROM classes WHERE id = ?`).get(classId) as
    | ClassRow
    | undefined;
  if (!klass) throw new Error('Class not found');

  const summary = classSummary(classId);
  const sessionGrids = computeSessionsByClass(classId);
  const gridBySubject = new Map(sessionGrids.map((g) => [g.subjectId, g]));
  const yearStats = computeYearStats(classId);
  const periods = db
    .prepare(`SELECT kind, name, start_date, end_date FROM year_periods WHERE class_id = ?`)
    .all(classId) as PdfPeriod[];
  const yearMatch = klass.school_year.match(/(\d{4}).*?(\d{4})/);
  const startYear = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();
  const endYear = yearMatch ? Number(yearMatch[2]) : startYear + 1;

  const doc = new PDFDocument({
    size: 'A4',
    layout: 'portrait',
    margin: MARGIN,
    autoFirstPage: true,
    info: { Title: `Raport detaliat ${klass.student_name}`, Author: 'Arhiva Note' },
  });
  setRegular(doc);

  drawHeader(doc, klass, 'RAPORT DETALIAT');
  drawGeneralStats(doc, summary);
  if (yearStats) drawYearStructure(doc, yearStats, periods, startYear, endYear);

  // 2 subjects per page
  const halfH = (PAGE_H - MARGIN * 2 - 24) / 2;
  const subjects = summary.subjects;
  for (let i = 0; i < subjects.length; i += 2) {
    addA4Page(doc);
    drawSubjectBlock(doc, MARGIN, MARGIN, CONTENT_W, halfH, subjects[i], gridBySubject.get(subjects[i].id), {
      showSuggestions: true,
    });
    if (i + 1 < subjects.length) {
      doc
        .save()
        .strokeColor(COLORS.border)
        .lineWidth(0.5)
        .moveTo(MARGIN, MARGIN + halfH + 6)
        .lineTo(PAGE_W - MARGIN, MARGIN + halfH + 6)
        .stroke()
        .restore();
      drawSubjectBlock(
        doc,
        MARGIN,
        MARGIN + halfH + 12,
        CONTENT_W,
        halfH - 12,
        subjects[i + 1],
        gridBySubject.get(subjects[i + 1].id),
        { showSuggestions: true },
      );
    }
  }

  // Summary table
  addA4Page(doc);
  setBold(doc);
  doc.fontSize(14).fillColor(COLORS.accent).text('REZUMAT MATERII', MARGIN, MARGIN, {
    width: CONTENT_W,
  });
  doc.moveDown(0.4);
  const tableEndY = drawSummaryTable(doc, MARGIN, doc.y, CONTENT_W, subjects, { showMin: true });
  drawFooterSignature(doc, klass, tableEndY);

  return doc;
}

// ─── FINAL REPORT ───────────────────────────────────────────────────────
export function buildFinalReportPdf(classId: number): PDFKit.PDFDocument {
  const klass = db.prepare(`SELECT * FROM classes WHERE id = ?`).get(classId) as
    | ClassRow
    | undefined;
  if (!klass) throw new Error('Class not found');

  const summary = classSummary(classId);
  const sessionGrids = computeSessionsByClass(classId);
  const gridBySubject = new Map(sessionGrids.map((g) => [g.subjectId, g]));

  const doc = new PDFDocument({
    size: 'A4',
    layout: 'portrait',
    margin: MARGIN,
    autoFirstPage: true,
    info: { Title: `Raport final ${klass.student_name}`, Author: 'Arhiva Note' },
  });
  setRegular(doc);

  drawHeader(doc, klass, 'RAPORT FINAL');
  drawGeneralStats(doc, summary);

  // 2 subjects per page — NO suggestions / predictions / risk
  const halfH = (PAGE_H - MARGIN * 2 - 24) / 2;
  const subjects = summary.subjects;
  for (let i = 0; i < subjects.length; i += 2) {
    addA4Page(doc);
    drawSubjectBlock(doc, MARGIN, MARGIN, CONTENT_W, halfH, subjects[i], gridBySubject.get(subjects[i].id), {
      showSuggestions: false,
    });
    if (i + 1 < subjects.length) {
      doc
        .save()
        .strokeColor(COLORS.border)
        .lineWidth(0.5)
        .moveTo(MARGIN, MARGIN + halfH + 6)
        .lineTo(PAGE_W - MARGIN, MARGIN + halfH + 6)
        .stroke()
        .restore();
      drawSubjectBlock(
        doc,
        MARGIN,
        MARGIN + halfH + 12,
        CONTENT_W,
        halfH - 12,
        subjects[i + 1],
        gridBySubject.get(subjects[i + 1].id),
        { showSuggestions: false },
      );
    }
  }

  // Summary table without "Min." column
  addA4Page(doc);
  setBold(doc);
  doc.fontSize(14).fillColor(COLORS.accent).text('REZUMAT MATERII', MARGIN, MARGIN, {
    width: CONTENT_W,
  });
  doc.moveDown(0.4);
  const tableEndY = drawSummaryTable(doc, MARGIN, doc.y, CONTENT_W, subjects, { showMin: false });
  drawFooterSignature(doc, klass, tableEndY);

  return doc;
}

// ─── STATISTIC REPORT (charts only) ─────────────────────────────────────
export function buildStatisticReportPdf(classId: number): PDFKit.PDFDocument {
  const klass = db.prepare(`SELECT * FROM classes WHERE id = ?`).get(classId) as
    | ClassRow
    | undefined;
  if (!klass) throw new Error('Class not found');

  const summary = classSummary(classId);

  const doc = new PDFDocument({
    size: 'A4',
    layout: 'portrait',
    margin: MARGIN,
    autoFirstPage: true,
    info: { Title: `Raport statistic ${klass.student_name}`, Author: 'Arhiva Note' },
  });
  setRegular(doc);

  drawHeader(doc, klass, 'RAPORT STATISTIC');
  drawGeneralStats(doc, summary);

  // ── Bar chart: media per materie ──────────────────────────────────────
  hr(doc);
  setBold(doc);
  doc.fontSize(10).fillColor(COLORS.text).text('MEDII PE MATERII', MARGIN, doc.y, {
    width: CONTENT_W,
  });
  doc.moveDown(0.3);

  const subjects = summary.subjects.filter((s) => s.gradeCount > 0);
  const chartY = doc.y;
  const chartH = 220;
  const leftPad = 24;
  const barAreaW = CONTENT_W - leftPad - 6;

  // gridlines
  doc.save().strokeColor('#e2e8f0').lineWidth(0.4);
  for (let i = 0; i <= 10; i += 2) {
    const yy = chartY + chartH - (i / 10) * chartH;
    doc.moveTo(MARGIN + leftPad, yy).lineTo(MARGIN + leftPad + barAreaW, yy).stroke();
    setRegular(doc);
    doc.fontSize(6).fillColor(COLORS.textSoft).text(String(i), MARGIN, yy - 3, {
      width: leftPad - 4,
      align: 'right',
    });
  }
  doc.restore();

  if (subjects.length > 0) {
    const barW = (barAreaW - (subjects.length - 1) * 3) / subjects.length;
    subjects.forEach((s, i) => {
      const bx = MARGIN + leftPad + i * (barW + 3);
      const bh = (s.average / 10) * chartH;
      const by = chartY + chartH - bh;
      const color = gradeColor(s.average);
      doc.save();
      doc.rect(bx, by, barW, bh).fill(color);
      doc.restore();
      setBold(doc);
      doc.fontSize(6).fillColor(COLORS.text).text(String(s.average), bx, by - 8, {
        width: barW,
        align: 'center',
      });
      setRegular(doc);
      doc.save();
      doc.rotate(-45, { origin: [bx + barW / 2, chartY + chartH + 4] });
      const isPurtare = s.name.trim().toUpperCase() === 'PURTARE';
      doc.fontSize(5).fillColor(COLORS.textMuted).text(
        isPurtare ? 'DIRIGENȚIE' : s.name,
        bx - 30,
        chartY + chartH + 4,
        { width: 60, align: 'center' },
      );
      doc.restore();
    });
  }
  doc.y = chartY + chartH + 50;

  // ── Grade distribution ────────────────────────────────────────────────
  hr(doc);
  setBold(doc);
  doc.fontSize(10).fillColor(COLORS.text).text('DISTRIBUȚIA NOTELOR', MARGIN, doc.y, {
    width: CONTENT_W,
  });
  doc.moveDown(0.3);

  const dist: number[] = new Array(10).fill(0);
  for (const s of summary.subjects) {
    for (const g of s.grades) dist[g.value - 1]++;
  }
  const maxN = Math.max(...dist, 1);
  const dY = doc.y;
  const dH = 130;
  const dLeftPad = 24;
  const dBarAreaW = CONTENT_W - dLeftPad - 6;
  const dBarW = dBarAreaW / 10 - 3;

  doc.save().strokeColor('#e2e8f0').lineWidth(0.4);
  for (let i = 0; i <= 4; i++) {
    const yy = dY + dH - (i / 4) * dH;
    doc.moveTo(MARGIN + dLeftPad, yy).lineTo(MARGIN + dLeftPad + dBarAreaW, yy).stroke();
  }
  doc.restore();

  for (let i = 0; i < 10; i++) {
    const bx = MARGIN + dLeftPad + i * (dBarW + 3);
    const bh = (dist[i] / maxN) * dH;
    const by = dY + dH - bh;
    doc.save();
    doc.rect(bx, by, dBarW, bh).fill(gradeColor(i + 1));
    doc.restore();
    setBold(doc);
    doc.fontSize(6).fillColor(COLORS.text).text(String(dist[i]), bx, by - 8, {
      width: dBarW,
      align: 'center',
    });
    setRegular(doc);
    doc.fontSize(6).fillColor(COLORS.textMuted).text(String(i + 1), bx, dY + dH + 3, {
      width: dBarW,
      align: 'center',
    });
  }
  doc.y = dY + dH + 24;

  // ── Absențe motivate vs nemotivate (donut-ish bar) ────────────────────
  hr(doc);
  setBold(doc);
  doc.fontSize(10).fillColor(COLORS.text).text('ABSENȚE: MOTIVATE / NEMOTIVATE', MARGIN, doc.y, {
    width: CONTENT_W,
  });
  doc.moveDown(0.3);

  const totalAbs = summary.totalMotivated + summary.totalUnmotivated;
  if (totalAbs > 0) {
    const aY = doc.y;
    const aH = 18;
    const mW = (summary.totalMotivated / totalAbs) * CONTENT_W;
    const nW = (summary.totalUnmotivated / totalAbs) * CONTENT_W;
    doc.save();
    doc.rect(MARGIN, aY, mW, aH).fill(COLORS.success);
    doc.rect(MARGIN + mW, aY, nW, aH).fill(COLORS.danger);
    doc.restore();
    setBold(doc);
    doc.fontSize(8).fillColor(COLORS.white);
    if (mW > 30)
      doc.text(`${summary.totalMotivated} motivate`, MARGIN + 4, aY + 5, { width: mW - 8 });
    if (nW > 30)
      doc.text(`${summary.totalUnmotivated} nemotivate`, MARGIN + mW + 4, aY + 5, {
        width: nW - 8,
      });
    doc.y = aY + aH + 8;
  } else {
    setRegular(doc);
    doc.fontSize(9).fillColor(COLORS.textMuted).text('Nicio absență înregistrată.', MARGIN, doc.y);
    doc.moveDown(0.5);
  }

  drawFooterSignature(doc, klass, doc.y);
  return doc;
}

// ─── SCHEDULE PDF (A4 LANDSCAPE) ────────────────────────────────────────
const SUBJECT_PALETTE = [
  { bg: '#dbeafe', fg: '#1e40af' },
  { bg: '#bbf7d0', fg: '#166534' },
  { bg: '#fde68a', fg: '#854d0e' },
  { bg: '#ddd6fe', fg: '#5b21b6' },
  { bg: '#fecaca', fg: '#991b1b' },
  { bg: '#a7f3d0', fg: '#065f46' },
  { bg: '#fed7aa', fg: '#9a3412' },
  { bg: '#bae6fd', fg: '#075985' },
  { bg: '#e9d5ff', fg: '#6b21a8' },
  { bg: '#fce7f3', fg: '#9d174d' },
  { bg: '#cffafe', fg: '#155e75' },
  { bg: '#fef3c7', fg: '#78350f' },
];

function subjectColorPair(name: string): { bg: string; fg: string } {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return SUBJECT_PALETTE[Math.abs(h) % SUBJECT_PALETTE.length];
}

function truncateToWidth(doc: PDFKit.PDFDocument, text: string, maxWidth: number): string {
  if (doc.widthOfString(text) <= maxWidth) return text;
  const ELLIPSIS = '\u2026';
  let end = text.length;
  while (end > 0) {
    const candidate = text.slice(0, end).trimEnd() + ELLIPSIS;
    if (doc.widthOfString(candidate) <= maxWidth) return candidate;
    end--;
  }
  return ELLIPSIS;
}

function wrapToLines(doc: PDFKit.PDFDocument, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (!current || doc.widthOfString(candidate) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  if (lines.length <= maxLines) return lines;

  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = truncateToWidth(
    doc,
    `${kept[maxLines - 1]} ${lines.slice(maxLines).join(' ')}`,
    maxWidth,
  );
  return kept;
}

function timeToMin(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}
function minToTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function buildScheduleReportPdf(classId: number): PDFKit.PDFDocument {
  const klass = db.prepare(`SELECT * FROM classes WHERE id = ?`).get(classId) as
    | ClassRow
    | undefined;
  if (!klass) throw new Error('Class not found');

  const { schedule, entries } = activeScheduleEntries(classId);

  // Landscape A4: 842 × 595
  const PAGE_LW = 841.89;
  const PAGE_LH = 595.28;
  const M = 30;
  const CW = PAGE_LW - M * 2;
  const CH = PAGE_LH - M * 2;

  const doc = new PDFDocument({
    size: 'A4',
    layout: 'landscape',
    margin: M,
    autoFirstPage: true,
    info: { Title: `Orar ${klass.student_name}`, Author: 'Arhiva Note' },
  });
  setRegular(doc);

  // Header
  setBold(doc);
  doc.fontSize(18).fillColor(COLORS.text).text('ORAR SĂPTĂMÂNAL', M, M, {
    width: CW,
    align: 'center',
  });

  setRegular(doc);
  doc.fontSize(9).fillColor(COLORS.textMuted).text(klass.student_school || '', M, M + 24, {
    width: CW,
    align: 'center',
  });

  setBold(doc);
  doc.fontSize(11).fillColor(COLORS.accent).text(klass.name, M, M + 38, {
    width: CW,
    align: 'center',
  });

  setRegular(doc);
  const subParts: string[] = [];
  if (klass.profile) subParts.push(klass.profile);
  subParts.push(`Elev: ${klass.student_name}`);
  if (klass.head_teacher) subParts.push(`Diriginte: ${klass.head_teacher}`);
  doc.fontSize(9).fillColor(COLORS.textMuted).text(subParts.join('   ·   '), M, M + 52, {
    width: CW,
    align: 'center',
  });

  if (schedule) {
    doc.fontSize(8).fillColor(COLORS.textSoft).text(
      `Orar „${schedule.name}" valabil din ${formatDateRo(schedule.start_date)}`,
      M,
      M + 66,
      { width: CW, align: 'center' },
    );
  }

  // Grid
  const tableY = M + 84;
  const timeColW = 56;
  const dayColW = (CW - timeColW) / 5;
  const dayHeadH = 22;

  doc.save();
  doc.rect(M, tableY, CW, dayHeadH).fill(COLORS.accent);
  doc.restore();

  setBold(doc);
  doc.fontSize(10).fillColor(COLORS.white).text('ORA', M, tableY + 6, {
    width: timeColW,
    align: 'center',
    lineBreak: false,
  });
  const dayNames = ['LUNI', 'MARȚI', 'MIERCURI', 'JOI', 'VINERI'];
  for (let i = 0; i < 5; i++) {
    doc.text(dayNames[i], M + timeColW + i * dayColW, tableY + 6, {
      width: dayColW,
      align: 'center',
      lineBreak: false,
    });
  }

  // Compute time range
  let earliestMin = 24 * 60;
  let latestMin = 0;
  for (const e of entries) {
    const sm = timeToMin(e.start_time);
    const em = timeToMin(e.end_time);
    if (sm < earliestMin) earliestMin = sm;
    if (em > latestMin) latestMin = em;
  }
  if (entries.length === 0) {
    earliestMin = 8 * 60;
    latestMin = 14 * 60;
  }
  earliestMin = Math.floor(earliestMin / 60) * 60;
  latestMin = Math.ceil(latestMin / 60) * 60;
  if (latestMin <= earliestMin) latestMin = earliestMin + 60;

  const gridY = tableY + dayHeadH;
  const gridH = CH - (gridY - M) - 26;
  const totalMin = latestMin - earliestMin;
  const pxPerMin = gridH / totalMin;

  // Time column bg
  doc.save();
  doc.rect(M, gridY, timeColW, gridH).fill(COLORS.bg);
  doc.restore();

  setRegular(doc);
  doc.fontSize(8).fillColor(COLORS.textMuted);
  for (let m = earliestMin; m <= latestMin; m += 60) {
    const yy = gridY + (m - earliestMin) * pxPerMin;
    doc.text(minToTime(m), M, yy + 2, {
      width: timeColW - 4,
      align: 'right',
      lineBreak: false,
    });
    doc.save();
    doc.strokeColor(COLORS.border).lineWidth(0.4);
    doc.moveTo(M + timeColW, yy).lineTo(M + CW, yy).stroke();
    doc.restore();
  }

  for (let i = 0; i <= 5; i++) {
    const colX = M + timeColW + i * dayColW;
    doc.save();
    doc.strokeColor(COLORS.border).lineWidth(0.4);
    doc.moveTo(colX, gridY).lineTo(colX, gridY + gridH).stroke();
    doc.restore();
  }
  doc.save();
  doc.strokeColor(COLORS.border).lineWidth(0.4);
  doc.rect(M, gridY, CW, gridH).stroke();
  doc.restore();

  // Sessions per day with breaks
  const byDay = new Map<number, Array<(typeof entries)[number]>>();
  for (let d = 1; d <= 5; d++) byDay.set(d, []);
  for (const e of entries) {
    if (e.day_of_week >= 1 && e.day_of_week <= 5) byDay.get(e.day_of_week)!.push(e);
  }

  for (let d = 1; d <= 5; d++) {
    const colX = M + timeColW + (d - 1) * dayColW;
    const dayEntries = byDay.get(d)!.sort((a, b) => a.start_time.localeCompare(b.start_time));

    let prevEnd: number | null = null;

    for (const e of dayEntries) {
      const sm = timeToMin(e.start_time);
      const em = timeToMin(e.end_time);

      // Break before this session?
      if (prevEnd !== null && sm > prevEnd) {
        const by = gridY + (prevEnd - earliestMin) * pxPerMin;
        const bh = (sm - prevEnd) * pxPerMin;
        if (bh > 8) {
          doc.save();
          doc.rect(colX + 2, by, dayColW - 4, bh).fill('#f1f5f9');
          doc.restore();
          setRegular(doc);
          doc.fontSize(7).fillColor(COLORS.textMuted).text(
            `Pauză ${sm - prevEnd}'`,
            colX + 2,
            by + bh / 2 - 4,
            { width: dayColW - 4, align: 'center', lineBreak: false },
          );
        }
      }

      const sy = gridY + (sm - earliestMin) * pxPerMin;
      const sh = (em - sm) * pxPerMin;

      const isPurtare = e.subject_name.trim().toUpperCase() === 'PURTARE';
      const displayName = isPurtare ? 'DIRIGENȚIE' : e.subject_name;
      const col = isPurtare
        ? { bg: COLORS.successLight, fg: COLORS.success }
        : subjectColorPair(e.subject_name);

      doc.save();
      doc.roundedRect(colX + 2, sy + 1, dayColW - 4, sh - 2, 3).fillAndStroke(col.bg, col.fg);
      doc.restore();

      setRegular(doc);
      doc.fontSize(7).fillColor(col.fg).text(
        `${e.start_time}–${e.end_time}`,
        colX + 5,
        sy + 3,
        { width: dayColW - 10, lineBreak: false },
      );

      const textW = dayColW - 10;
      const blockBottom = sy + sh - 2;

      setBold(doc);
      doc.fontSize(9);
      const subjLineH = doc.currentLineHeight();
      const maxSubjLines = sh > 44 ? 2 : 1;
      const subjLines = wrapToLines(doc, displayName, textW, maxSubjLines);
      subjLines.forEach((line, i) => {
        doc.fillColor(col.fg).text(line, colX + 5, sy + 13 + i * subjLineH, {
          width: textW,
          lineBreak: false,
        });
      });
      let nextY = sy + 13 + subjLines.length * subjLineH + 1;

      if (e.teacher) {
        setRegular(doc);
        doc.fontSize(7);
        const teacherLineH = doc.currentLineHeight();
        if (nextY + teacherLineH <= blockBottom) {
          doc.fillColor(col.fg).text(truncateToWidth(doc, e.teacher, textW), colX + 5, nextY, {
            width: textW,
            lineBreak: false,
          });
          nextY += teacherLineH + 1;
        }
      }

      if (e.alternates_with) {
        setRegular(doc);
        doc.fontSize(6.5);
        const altLineH = doc.currentLineHeight();
        if (nextY + altLineH <= blockBottom) {
          const altLabel = `alt. ${e.alternates_with}`;
          doc.fillColor(col.fg).text(truncateToWidth(doc, altLabel, textW), colX + 5, nextY, {
            width: textW,
            lineBreak: false,
          });
        }
      }

      prevEnd = em;
    }
  }

  // Footer
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const ts = `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

  setRegular(doc);
  doc.fontSize(7).fillColor(COLORS.textSoft).text(
    `Generat: ${ts} · Arhiva Note · Document destinat exclusiv uzului personal`,
    M,
    M + CH - 14,
    { width: CW, align: 'center' },
  );

  return doc;
}

// ─── YEAR STRUCTURE PDF (A4 LANDSCAPE) ──────────────────────────────────
export function buildYearStructurePdf(classId: number): PDFKit.PDFDocument {
  const klass = db.prepare(`SELECT * FROM classes WHERE id = ?`).get(classId) as
    | ClassRow
    | undefined;
  if (!klass) throw new Error('Class not found');

  const yearStats = computeYearStats(classId);
  const periods = db
    .prepare(`SELECT kind, name, start_date, end_date FROM year_periods WHERE class_id = ?`)
    .all(classId) as PdfPeriod[];
  const yearMatch = klass.school_year.match(/(\d{4}).*?(\d{4})/);
  const startYear = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();
  const endYear = yearMatch ? Number(yearMatch[2]) : startYear + 1;

  // Landscape A4: 842 × 595 (same page geometry as the schedule PDF)
  const PAGE_LW = 841.89;
  const PAGE_LH = 595.28;
  const M = 30;
  const CW = PAGE_LW - M * 2;
  const CH = PAGE_LH - M * 2;

  const doc = new PDFDocument({
    size: 'A4',
    layout: 'landscape',
    margin: M,
    autoFirstPage: true,
    info: { Title: `Structura anului școlar ${klass.student_name}`, Author: 'Arhiva Note' },
  });
  setRegular(doc);

  // Header
  setBold(doc);
  doc.fontSize(18).fillColor(COLORS.text).text('STRUCTURA ANULUI ȘCOLAR', M, M, {
    width: CW,
    align: 'center',
  });

  setRegular(doc);
  doc.fontSize(9).fillColor(COLORS.textMuted).text(klass.student_school || '', M, M + 24, {
    width: CW,
    align: 'center',
  });

  setBold(doc);
  doc.fontSize(11).fillColor(COLORS.accent).text(klass.name, M, M + 38, {
    width: CW,
    align: 'center',
  });

  setRegular(doc);
  const subParts: string[] = [];
  if (klass.profile) subParts.push(klass.profile);
  subParts.push(`Elev: ${klass.student_name}`);
  if (klass.head_teacher) subParts.push(`Diriginte: ${klass.head_teacher}`);
  subParts.push(`An școlar ${klass.school_year}`);
  doc.fontSize(9).fillColor(COLORS.textMuted).text(subParts.join('   ·   '), M, M + 52, {
    width: CW,
    align: 'center',
  });

  let cursorY = M + 68;

  if (!yearStats) {
    setRegular(doc);
    doc.fontSize(10).fillColor(COLORS.textMuted).text(
      'Nicio perioadă definită pentru structura anului școlar.',
      M,
      cursorY,
      { width: CW, align: 'center' },
    );
    return doc;
  }

  setRegular(doc);
  doc.fontSize(9).fillColor(COLORS.textSoft).text(
    `${formatDateRo(yearStats.firstDay)} – ${formatDateRo(yearStats.lastDay)}   ·   ` +
      `${yearStats.totalDays} zile   ·   ${yearStats.totalWeeks} săptămâni`,
    M,
    cursorY,
    { width: CW, align: 'center' },
  );
  cursorY += 18;

  // Legend (drawn first, then footer, so the calendar can be sized to fill
  // exactly the remaining space between them)
  const legendItems = [
    { label: 'modul', bg: COLORS.accentLight, border: COLORS.accent },
    { label: 'vacanță', bg: COLORS.warningLight, border: COLORS.warning },
    { label: 'săpt. verde', bg: COLORS.greenLight, border: COLORS.green },
    { label: 'săpt. altfel', bg: COLORS.purpleLight, border: COLORS.purple },
    { label: 'sărbătoare', bg: COLORS.dangerLight, border: COLORS.danger },
    { label: 'weekend', bg: '#e2e8f0', border: '#94a3b8' },
  ];
  const legendH = 10;
  const footerY = M + CH - 14;
  const legendY = footerY - 8 - legendH;
  const calAvailH = legendY - 8 - cursorY;

  // Calendar (12 months, 6×2 grid) sized to fill nearly the whole page
  drawYearCalendarLarge(doc, M, cursorY, CW, calAvailH, startYear, endYear, periods);

  let legX = M;
  legendItems.forEach((item) => {
    doc.save();
    doc.rect(legX, legendY, 8, 8).fillAndStroke(item.bg, item.border);
    doc.restore();
    setRegular(doc);
    doc.fontSize(7).fillColor(COLORS.textMuted).text(item.label, legX + 12, legendY - 1);
    legX += doc.widthOfString(item.label) + 24;
  });

  // Footer
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const ts = `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

  setRegular(doc);
  doc.fontSize(7).fillColor(COLORS.textSoft).text(
    `Generat: ${ts} · Arhiva Note · Document destinat exclusiv uzului personal`,
    M,
    M + CH - 14,
    { width: CW, align: 'center' },
  );

  return doc;
}
