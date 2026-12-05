export type PeriodKind = 'module' | 'vacation' | 'green_week' | 'different_week' | 'holiday';

export type CalendarPeriod = {
  kind: string;
  name: string;
  start_date: string;
  end_date: string;
};

export const PERIOD_META: Record<
  string,
  { label: string; color: string; bg: string; priority: number }
> = {
  module:         { label: 'Modul',             color: 'var(--period-module-fg)', bg: 'var(--period-module-bg)', priority: 5 },
  vacation:       { label: 'Vacanță',           color: 'var(--period-vacation-fg)', bg: 'var(--period-vacation-bg)', priority: 4 },
  green_week:     { label: 'Săptămâna verde',   color: 'var(--period-green-fg)', bg: 'var(--period-green-bg)', priority: 3 },
  different_week: { label: 'Săptămâna altfel',  color: 'var(--period-different-fg)', bg: 'var(--period-different-bg)', priority: 2 },
  holiday:        { label: 'Sărbătoare legală', color: 'var(--period-holiday-fg)', bg: 'var(--period-holiday-bg)', priority: 1 },
};

const SCHOOL_KINDS = new Set(['module', 'green_week', 'different_week']);

function findByKind(dateIso: string, kind: string, periods: CalendarPeriod[]): CalendarPeriod | null {
  for (const p of periods) {
    if (p.kind === kind && dateIso >= p.start_date && dateIso <= p.end_date) return p;
  }
  return null;
}

function findSchoolPeriod(dateIso: string, periods: CalendarPeriod[]): CalendarPeriod | null {
  let best: CalendarPeriod | null = null;
  let bestPriority = 999;
  for (const p of periods) {
    if (!SCHOOL_KINDS.has(p.kind)) continue;
    if (dateIso >= p.start_date && dateIso <= p.end_date) {
      const pr = PERIOD_META[p.kind]?.priority ?? 99;
      if (pr < bestPriority) {
        best = p;
        bestPriority = pr;
      }
    }
  }
  return best;
}

const MONTH_NAMES = [
  'Ianuarie', 'Februarie', 'Martie', 'Aprilie', 'Mai', 'Iunie',
  'Iulie', 'August', 'Septembrie', 'Octombrie', 'Noiembrie', 'Decembrie',
];

const DOW = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

type CellInfo =
  | { kind: 'vacation' | 'module' | 'green_week' | 'different_week' | 'holiday'; period: CalendarPeriod }
  | { kind: 'weekend' }
  | null;

function classifyCell(dateIso: string, isWeekend: boolean, periods: CalendarPeriod[]): CellInfo {
  // 1. Vacation always wins (yellow, even on weekends)
  const vac = findByKind(dateIso, 'vacation', periods);
  if (vac) return { kind: 'vacation', period: vac };

  // 2. Weekend outside vacation → gray
  if (isWeekend) return { kind: 'weekend' };

  // 3. Otherwise, weekday during school
  const school = findSchoolPeriod(dateIso, periods);
  const holiday = findByKind(dateIso, 'holiday', periods);

  // 4. Holiday shown only if it falls on weekday inside a school period
  if (holiday && school) return { kind: 'holiday', period: holiday };
  if (school) {
    const k = school.kind as 'module' | 'green_week' | 'different_week';
    return { kind: k, period: school };
  }
  return null;
}

function MonthCard({
  year,
  month,
  periods,
}: {
  year: number;
  month: number;
  periods: CalendarPeriod[];
}) {
  const firstDay = new Date(year, month, 1);
  let startDow = firstDay.getDay() - 1;
  if (startDow < 0) startDow = 6;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: ({ day: number; iso: string } | null)[] = [];
  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, iso: `${year}-${pad(month + 1)}-${pad(d)}` });
  }
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="cal-month">
      <div className="cal-month-head">{MONTH_NAMES[month]} {year}</div>
      <div className="cal-dow">
        {DOW.map((d, i) => (
          <div key={i} className="cal-dow-cell">{d}</div>
        ))}
      </div>
      <div className="cal-grid">
        {cells.map((c, i) => {
          if (!c) return <div key={i} className="cal-cell cal-empty" />;
          const col = i % 7;
          const isWeekend = col === 5 || col === 6;
          const info = classifyCell(c.iso, isWeekend, periods);

          if (!info) {
            return (
              <div key={i} className="cal-cell">
                {c.day}
              </div>
            );
          }
          if (info.kind === 'weekend') {
            return (
              <div key={i} className="cal-cell cal-weekend" title="Weekend">
                {c.day}
              </div>
            );
          }
          const meta = PERIOD_META[info.kind];
          return (
            <div
              key={i}
              className="cal-cell"
              style={{ background: meta.bg, color: meta.color, fontWeight: 600 }}
              title={`${meta.label}: ${info.period.name}`}
            >
              {c.day}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function YearCalendar({
  startYear,
  endYear,
  periods,
}: {
  startYear: number;
  endYear: number;
  periods: CalendarPeriod[];
}) {
  const months: { year: number; month: number }[] = [];
  for (let m = 8; m < 20; m++) {
    const year = m < 12 ? startYear : endYear;
    const month = m % 12;
    months.push({ year, month });
  }

  const usedKinds = new Set(periods.map((p) => p.kind));

  return (
    <div className="year-calendar">
      <div className="cal-legend">
        {Object.entries(PERIOD_META)
          .filter(([k]) => usedKinds.has(k))
          .map(([k, m]) => (
            <div key={k} className="cal-legend-item">
              <span className="cal-legend-swatch" style={{ background: m.bg, borderColor: m.color }} />
              <span>{m.label}</span>
            </div>
          ))}
        <div className="cal-legend-item">
          <span
            className="cal-legend-swatch"
            style={{ background: 'var(--period-weekend-bg)', borderColor: 'var(--period-weekend-fg)' }}
          />
          <span>Weekend</span>
        </div>
        {usedKinds.size === 0 && (
          <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
            Adaugă perioade pentru a colora calendarul.
          </span>
        )}
      </div>
      <div className="cal-months">
        {months.map((m, i) => (
          <MonthCard key={i} year={m.year} month={m.month} periods={periods} />
        ))}
      </div>
    </div>
  );
}
