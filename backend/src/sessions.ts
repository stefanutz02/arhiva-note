import { db } from './db';

type Period = { kind: string; name?: string; start_date: string; end_date: string };
type Schedule = { id: number; class_id: number; name: string; start_date: string };
type Entry = {
  id: number;
  schedule_id: number;
  subject_id: number;
  alt_subject_id: number | null;
  day_of_week: number;
  start_time: string;
  end_time: string;
};
type SubjectRow = { id: number; class_id: number; name: string; hours_per_week: number };

export type WeekStatus = 'past' | 'current' | 'future';

export type WeekCell = {
  label: string;
  startDate: string;
  endDate: string;
  expected: number;
  attended: number;
  missed: number;
  status: WeekStatus;
};

export type SubjectGrid = {
  subjectId: number;
  subjectName: string;
  hoursPerWeek: number;
  totalWeeks: number;
  passedWeeks: number;
  currentWeek: number;
  remainingWeeks: number;
  expectedSoFar: number;
  attendedSoFar: number;
  missedSoFar: number;
  weeks: WeekCell[];
};

export type YearStats = {
  firstDay: string;
  lastDay: string;
  totalDays: number;
  daysPassed: number;
  daysRemaining: number;
  totalWeeks: number;
  passedWeeks: number;
  currentWeekIdx: number;
  remainingWeeks: number;
  weeks: { label: string; startDate: string; endDate: string; status: WeekStatus }[];
};

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Normalize any stored date to ISO yyyy-mm-dd. Accepts both ISO and dd.mm.yyyy.
function normalizeDate(d: string | null | undefined): string {
  if (!d) return '';
  const s = d.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (m) return `${m[3]}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`;
  return s;
}

function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

function inRange(iso: string, ps: Period[]): boolean {
  return ps.some((p) => iso >= p.start_date && iso <= p.end_date);
}

function weeksBetween(a: Date, b: Date): number {
  const ms = b.getTime() - a.getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24 * 7));
}

type WeekInfo = { startDate: string; endDate: string; status: WeekStatus };

function buildSchoolWeeks(
  classId: number,
): { weeks: WeekInfo[]; firstDay: string; lastDay: string } | null {
  const periods = db
    .prepare(`SELECT * FROM year_periods WHERE class_id = ?`)
    .all(classId) as Period[];
  const modules = periods.filter((p) => p.kind === 'module');
  if (modules.length === 0) return null;

  const firstDay = modules.reduce(
    (min, p) => (p.start_date < min ? p.start_date : min),
    modules[0].start_date,
  );
  const lastDay = modules.reduce(
    (max, p) => (p.end_date > max ? p.end_date : max),
    modules[0].end_date,
  );

  const schoolPeriods = periods.filter((p) =>
    ['module', 'green_week', 'different_week'].includes(p.kind),
  );
  const vacations = periods.filter((p) => p.kind === 'vacation');

  const todayIso = isoDate(new Date());
  const weeks: WeekInfo[] = [];

  let mon = getMonday(new Date(firstDay + 'T00:00:00'));
  const lastMon = getMonday(new Date(lastDay + 'T00:00:00'));

  while (mon <= lastMon) {
    const sun = addDays(mon, 6);
    const fri = addDays(mon, 4);

    // School week if at least one Mon-Fri day is in a school period (not vacation)
    let isSchoolWeek = false;
    for (let i = 0; i < 5; i++) {
      const d = addDays(mon, i);
      const iso = isoDate(d);
      if (iso < firstDay || iso > lastDay) continue;
      if (inRange(iso, schoolPeriods) && !inRange(iso, vacations)) {
        isSchoolWeek = true;
        break;
      }
    }

    if (isSchoolWeek) {
      const start = isoDate(mon);
      const end = isoDate(fri);
      const sunIso = isoDate(sun);
      let status: WeekStatus;
      if (todayIso < start) status = 'future';
      else if (todayIso > sunIso) status = 'past';
      else status = 'current';
      weeks.push({ startDate: start, endDate: end, status });
    }

    mon = addDays(mon, 7);
  }

  return { weeks, firstDay, lastDay };
}

export function computeYearStats(classId: number): YearStats | null {
  const r = buildSchoolWeeks(classId);
  if (!r) return null;
  const { weeks, firstDay, lastDay } = r;

  const todayIso = isoDate(new Date());
  const first = new Date(firstDay + 'T00:00:00');
  const last = new Date(lastDay + 'T00:00:00');
  const today = new Date(todayIso + 'T00:00:00');

  const totalDays = Math.floor((last.getTime() - first.getTime()) / 86400000) + 1;
  let daysPassed = 0;
  if (today >= last) daysPassed = totalDays;
  else if (today >= first) daysPassed = Math.floor((today.getTime() - first.getTime()) / 86400000) + 1;

  const daysRemaining = Math.max(totalDays - daysPassed, 0);

  const passedWeeks = weeks.filter((w) => w.status === 'past').length;
  const currentIdx = weeks.findIndex((w) => w.status === 'current');
  const remainingWeeks =
    weeks.length - passedWeeks - (currentIdx >= 0 ? 1 : 0);

  return {
    firstDay,
    lastDay,
    totalDays,
    daysPassed,
    daysRemaining,
    totalWeeks: weeks.length,
    passedWeeks,
    currentWeekIdx: currentIdx + 1,
    remainingWeeks: Math.max(remainingWeeks, 0),
    weeks: weeks.map((w, i) => ({
      label: `S${i + 1}`,
      startDate: w.startDate,
      endDate: w.endDate,
      status: w.status,
    })),
  };
}

export function computeSessionsByClass(classId: number): SubjectGrid[] {
  const subjects = db
    .prepare(`SELECT * FROM subjects WHERE class_id = ? ORDER BY name COLLATE NOCASE`)
    .all(classId) as SubjectRow[];

  const r = buildSchoolWeeks(classId);
  if (!r) {
    return subjects.map((s) => ({
      subjectId: s.id,
      subjectName: s.name,
      hoursPerWeek: s.hours_per_week,
      totalWeeks: 0,
      passedWeeks: 0,
      currentWeek: 0,
      remainingWeeks: 0,
      expectedSoFar: 0,
      attendedSoFar: 0,
      missedSoFar: 0,
      weeks: [],
    }));
  }
  const { weeks } = r;

  const absencesRaw = db
    .prepare(
      `SELECT a.subject_id, a.date FROM absences a
       JOIN subjects s ON s.id = a.subject_id
       WHERE s.class_id = ?`,
    )
    .all(classId) as { subject_id: number; date: string }[];
  const absences = absencesRaw
    .map((a) => ({ subject_id: a.subject_id, date: normalizeDate(a.date) }))
    .filter((a) => !!a.date)
    .sort((a, b) => a.date.localeCompare(b.date));

  const passedWeeks = weeks.filter((w) => w.status === 'past').length;
  const currentIdx = weeks.findIndex((w) => w.status === 'current');

  return subjects.map((s) => {
    const isBehaviorOnly = s.name.trim().toUpperCase() === 'PURTARE';
    const cells: WeekCell[] = weeks.map((w, idx) => {
      const sunIso = isoDate(addDays(new Date(w.startDate + 'T00:00:00'), 6));
      const subjAbs = absences.filter(
        (a) => a.subject_id === s.id && a.date >= w.startDate && a.date <= sunIso,
      );
      const expected = s.hours_per_week;
      const missed = Math.min(subjAbs.length, expected);
      const attended = Math.max(expected - missed, 0);
      return {
        label: `S${idx + 1}`,
        startDate: w.startDate,
        endDate: w.endDate,
        expected,
        attended,
        missed,
        status: w.status,
      };
    });

    let expectedSoFar = 0;
    let attendedSoFar = 0;
    let missedSoFar = 0;
    for (const c of cells) {
      if (c.status === 'future') continue;
      expectedSoFar += c.expected;
      attendedSoFar += c.attended;
      missedSoFar += c.missed;
    }

    return {
      subjectId: s.id,
      subjectName: s.name,
      hoursPerWeek: isBehaviorOnly ? 1 : s.hours_per_week,
      totalWeeks: weeks.length,
      passedWeeks,
      currentWeek: currentIdx + 1,
      remainingWeeks: Math.max(weeks.length - passedWeeks - (currentIdx >= 0 ? 1 : 0), 0),
      expectedSoFar,
      attendedSoFar,
      missedSoFar,
      weeks: cells,
    };
  });
}

export type WeekItem = {
  startDate: string;
  endDate: string;
  kind: 'school' | 'vacation';
  label: string;
  status: WeekStatus;
  schoolNum: number | null;
  subjects: {
    subjectId: number;
    subjectName: string;
    expected: number;
    attended: number;
    missed: number;
  }[];
  totalExpected: number;
  totalAttended: number;
  totalMissed: number;
};

export type WeekGridData = {
  stats: {
    totalWeeks: number;
    schoolWeeks: number;
    vacationWeeks: number;
    currentWeek: number | null;
    totalDays: number;
    totalWorkdays: number;
    daysPassed: number;
    workdaysPassed: number;
    firstDay: string;
    lastDay: string;
  };
  weeks: WeekItem[];
};

export function computeWeekGrid(classId: number): WeekGridData | null {
  const periods = db
    .prepare(`SELECT * FROM year_periods WHERE class_id = ?`)
    .all(classId) as Period[];
  const subjects = db
    .prepare(
      `SELECT id, class_id, name, hours_per_week FROM subjects
       WHERE class_id = ? ORDER BY name COLLATE NOCASE`,
    )
    .all(classId) as SubjectRow[];
  const modules = periods.filter((p) => p.kind === 'module');
  if (modules.length === 0) return null;

  const firstDay = modules.reduce(
    (min, p) => (p.start_date < min ? p.start_date : min),
    modules[0].start_date,
  );
  const lastDay = modules.reduce(
    (max, p) => (p.end_date > max ? p.end_date : max),
    modules[0].end_date,
  );

  const schoolPeriods = periods.filter((p) =>
    ['module', 'green_week', 'different_week'].includes(p.kind),
  );
  const vacations = periods.filter((p) => p.kind === 'vacation');
  const holidays = periods.filter((p) => p.kind === 'holiday');

  const absencesRaw = db
    .prepare(
      `SELECT a.subject_id, a.date FROM absences a
       JOIN subjects s ON s.id = a.subject_id
       WHERE s.class_id = ?`,
    )
    .all(classId) as { subject_id: number; date: string }[];
  const absences = absencesRaw
    .map((a) => ({ subject_id: a.subject_id, date: normalizeDate(a.date) }))
    .filter((a) => !!a.date);

  const todayIso = isoDate(new Date());
  const weeks: WeekItem[] = [];

  let mon = getMonday(new Date(firstDay + 'T00:00:00'));
  const lastMon = getMonday(new Date(lastDay + 'T00:00:00'));
  let schoolNum = 0;
  let vacationNum = 0;

  while (mon <= lastMon) {
    const sun = addDays(mon, 6);
    const startIso = isoDate(mon);
    const fri = addDays(mon, 4);
    const sunIso = isoDate(sun);

    let hasSchoolDay = false;
    for (let i = 0; i < 5; i++) {
      const d = addDays(mon, i);
      const iso = isoDate(d);
      if (iso < firstDay || iso > lastDay) continue;
      if (inRange(iso, schoolPeriods) && !inRange(iso, vacations)) {
        hasSchoolDay = true;
        break;
      }
    }

    let kind: 'school' | 'vacation';
    let label: string;
    let snum: number | null = null;
    if (hasSchoolDay) {
      kind = 'school';
      schoolNum++;
      label = `S${schoolNum}`;
      snum = schoolNum;
    } else {
      kind = 'vacation';
      vacationNum++;
      const vacInWeek = vacations.find((v) => {
        for (let i = 0; i < 7; i++) {
          const iso = isoDate(addDays(mon, i));
          if (iso >= v.start_date && iso <= v.end_date) return true;
        }
        return false;
      });
      label = vacInWeek?.name ?? `Vacanță ${vacationNum}`;
    }

    let status: WeekStatus;
    if (todayIso < startIso) status = 'future';
    else if (todayIso > sunIso) status = 'past';
    else status = 'current';

    const subjectBreakdown = subjects.map((s) => {
      const expected = kind === 'school' ? s.hours_per_week : 0;
      const subjAbs = absences.filter(
        (a) => a.subject_id === s.id && a.date >= startIso && a.date <= sunIso,
      );
      const missed = Math.min(subjAbs.length, expected);
      const attended = Math.max(expected - missed, 0);
      return {
        subjectId: s.id,
        subjectName: s.name,
        expected,
        attended,
        missed,
      };
    });

    const totalExpected = subjectBreakdown.reduce((sum, x) => sum + x.expected, 0);
    const totalAttended = subjectBreakdown.reduce((sum, x) => sum + x.attended, 0);
    const totalMissed = subjectBreakdown.reduce((sum, x) => sum + x.missed, 0);

    weeks.push({
      startDate: startIso,
      endDate: isoDate(fri),
      kind,
      label,
      status,
      schoolNum: snum,
      subjects: subjectBreakdown,
      totalExpected,
      totalAttended,
      totalMissed,
    });

    mon = addDays(mon, 7);
  }

  const first = new Date(firstDay + 'T00:00:00');
  const last = new Date(lastDay + 'T00:00:00');
  const today = new Date(todayIso + 'T00:00:00');

  const totalDays = Math.floor((last.getTime() - first.getTime()) / 86400000) + 1;
  let daysPassed = 0;
  if (today >= last) daysPassed = totalDays;
  else if (today >= first) {
    daysPassed = Math.floor((today.getTime() - first.getTime()) / 86400000) + 1;
  }

  let totalWorkdays = 0;
  let workdaysPassed = 0;
  for (let d = new Date(first); d <= last; d.setDate(d.getDate() + 1)) {
    const dow = d.getDay();
    if (dow === 0 || dow === 6) continue;
    const iso = isoDate(d);
    if (!inRange(iso, schoolPeriods)) continue;
    if (inRange(iso, vacations)) continue;
    if (inRange(iso, holidays)) continue;
    totalWorkdays++;
    if (iso <= todayIso) workdaysPassed++;
  }

  const current = weeks.find((w) => w.status === 'current');

  return {
    stats: {
      totalWeeks: weeks.length,
      schoolWeeks: schoolNum,
      vacationWeeks: vacationNum,
      currentWeek: current?.schoolNum ?? null,
      totalDays,
      totalWorkdays,
      daysPassed: Math.max(daysPassed, 0),
      workdaysPassed,
      firstDay,
      lastDay,
    },
    weeks,
  };
}

export function computeSessionsForSubject(subjectId: number): SubjectGrid | null {
  const subj = db.prepare(`SELECT class_id FROM subjects WHERE id = ?`).get(subjectId) as
    | { class_id: number }
    | undefined;
  if (!subj) return null;
  const all = computeSessionsByClass(subj.class_id);
  return all.find((g) => g.subjectId === subjectId) ?? null;
}

export function activeScheduleEntries(classId: number) {
  const schedules = db
    .prepare(`SELECT * FROM schedules WHERE class_id = ? ORDER BY start_date`)
    .all(classId) as Schedule[];
  const today = isoDate(new Date());
  const active = schedules
    .filter((s) => s.start_date <= today)
    .reduce<Schedule | null>(
      (best, cur) => (!best || cur.start_date > best.start_date ? cur : best),
      null,
    );
  if (!active) return { schedule: null, entries: [] };

  const entries = db
    .prepare(
      `SELECT se.*, s1.name AS subject_name, s1.teacher AS teacher,
              s2.name AS alt_subject_name, s2.teacher AS alt_teacher
       FROM schedule_entries se
       JOIN subjects s1 ON s1.id = se.subject_id
       LEFT JOIN subjects s2 ON s2.id = se.alt_subject_id
       WHERE se.schedule_id = ?
       ORDER BY se.day_of_week, se.start_time`,
    )
    .all(active.id) as Array<
    Entry & {
      subject_name: string;
      teacher: string | null;
      alt_subject_name: string | null;
      alt_teacher: string | null;
    }
  >;

  const refMon = getMonday(new Date(active.start_date + 'T00:00:00'));
  const curMon = getMonday(new Date());
  const weekIdx = weeksBetween(refMon, curMon);

  const result = entries.map((e) => {
    const useAlt = e.alt_subject_id != null && weekIdx % 2 !== 0;
    const subject_name = useAlt && e.alt_subject_name ? e.alt_subject_name : e.subject_name;
    const teacher = useAlt && e.alt_teacher !== undefined ? e.alt_teacher : e.teacher;
    return {
      id: e.id,
      schedule_id: e.schedule_id,
      subject_id: useAlt && e.alt_subject_id ? e.alt_subject_id : e.subject_id,
      day_of_week: e.day_of_week,
      start_time: e.start_time,
      end_time: e.end_time,
      subject_name,
      teacher,
      alternates_with: e.alt_subject_name ?? null,
    };
  });

  return { schedule: active, entries: result };
}
