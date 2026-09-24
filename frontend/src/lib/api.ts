const BASE = '/api';

async function req<T>(url: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(BASE + url, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const body = await res.json();
      msg = body.error || msg;
    } catch {}
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  classes: {
    list: () => req<Klass[]>('/classes'),
    get: (id: number) => req<KlassDetail>(`/classes/${id}`),
    create: (
      data: Partial<Klass> & {
        periods?: { kind: string; name: string; start_date: string; end_date: string }[];
        subjects?: { name: string; teacher: string; hours_per_week: number }[];
      },
    ) => req<{ id: number }>('/classes', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: number, data: Partial<Klass>) =>
      req<{ ok: boolean }>(`/classes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: number) => req<{ ok: boolean }>(`/classes/${id}`, { method: 'DELETE' }),
    dashboard: (id: number) => req<Dashboard>(`/classes/${id}/dashboard`),
    close: (id: number) =>
      req<{ ok: boolean; closed_at: string }>(`/classes/${id}/close`, { method: 'POST' }),
    reopen: (id: number) =>
      req<{ ok: boolean }>(`/classes/${id}/reopen`, { method: 'POST' }),
    massMotivate: (
      subjectId: number,
      data: { start_date: string; end_date: string; reason?: string },
    ) =>
      req<{ ok: boolean; updated: number }>(`/subjects/${subjectId}/absences/mass-motivate`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    subjects: (id: number) => req<SubjectStats[]>(`/classes/${id}/subjects`),
    periods: (id: number) => req<YearPeriod[]>(`/classes/${id}/periods`),
    addPeriod: (
      id: number,
      data: { kind: string; name: string; start_date: string; end_date: string },
    ) => req<{ id: number }>(`/classes/${id}/periods`, { method: 'POST', body: JSON.stringify(data) }),
    addSubject: (id: number, data: { name: string; teacher: string; hours_per_week: number }) =>
      req<{ id: number }>(`/classes/${id}/subjects`, { method: 'POST', body: JSON.stringify(data) }),
  },
  periods: {
    update: (
      id: number,
      data: { kind: string; name: string; start_date: string; end_date: string },
    ) => req<{ ok: boolean }>(`/periods/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: number) => req<{ ok: boolean }>(`/periods/${id}`, { method: 'DELETE' }),
  },
  subjects: {
    get: (id: number) => req<SubjectDetail>(`/subjects/${id}`),
    update: (id: number, data: { name: string; teacher: string; hours_per_week: number }) =>
      req<{ ok: boolean }>(`/subjects/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: number) => req<{ ok: boolean }>(`/subjects/${id}`, { method: 'DELETE' }),
    addGrade: (id: number, data: { value: number; date: string; note?: string }) =>
      req<{ id: number }>(`/subjects/${id}/grades`, { method: 'POST', body: JSON.stringify(data) }),
    addAbsence: (id: number, data: { date: string; reason?: string; motivated?: boolean }) =>
      req<{ id: number }>(`/subjects/${id}/absences`, { method: 'POST', body: JSON.stringify(data) }),
  },
  grades: {
    update: (id: number, data: { value: number; date: string; note?: string }) =>
      req<{ ok: boolean }>(`/grades/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: number) => req<{ ok: boolean }>(`/grades/${id}`, { method: 'DELETE' }),
  },
  absences: {
    update: (id: number, data: { date: string; reason?: string; motivated: boolean }) =>
      req<{ ok: boolean }>(`/absences/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: number) => req<{ ok: boolean }>(`/absences/${id}`, { method: 'DELETE' }),
  },
  audit: {
    list: (classId?: number) =>
      req<AuditEntry[]>(`/audit${classId ? `?classId=${classId}` : ''}`),
  },
  schedule: {
    activeForClass: (classId: number) =>
      req<{ schedule: Schedule | null; entries: ActiveScheduleEntry[] }>(
        `/classes/${classId}/schedule`,
      ),
    listSchedules: (classId: number) =>
      req<Schedule[]>(`/classes/${classId}/schedules`),
    createSchedule: (classId: number, data: { name: string; start_date: string }) =>
      req<{ id: number }>(`/classes/${classId}/schedules`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    updateSchedule: (id: number, data: { name: string; start_date: string }) =>
      req<{ ok: boolean }>(`/schedules/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    deleteSchedule: (id: number) => req<{ ok: boolean }>(`/schedules/${id}`, { method: 'DELETE' }),
    listEntries: (scheduleId: number) =>
      req<ScheduleEntryFull[]>(`/schedules/${scheduleId}/entries`),
    addEntry: (
      scheduleId: number,
      data: {
        subject_id: number;
        alt_subject_id?: number | null;
        day_of_week: number;
        start_time: string;
        end_time: string;
      },
    ) =>
      req<{ id: number }>(`/schedules/${scheduleId}/entries`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    deleteEntry: (id: number) =>
      req<{ ok: boolean }>(`/schedule-entries/${id}`, { method: 'DELETE' }),
  },
  sessions: {
    forClass: (classId: number) => req<SubjectGrid[]>(`/classes/${classId}/sessions`),
    forSubject: (subjectId: number) => req<SubjectGrid>(`/subjects/${subjectId}/sessions`),
  },
  yearStats: {
    forClass: (classId: number) => req<YearStats>(`/classes/${classId}/year-stats`),
  },
  weekGrid: {
    forClass: (classId: number) => req<WeekGridData>(`/classes/${classId}/week-grid`),
  },
  backup: {
    exportUrl: `${BASE}/backup/export`,
    import: async (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      const r = await fetch(`${BASE}/backup/import`, { method: 'POST', body: fd });
      if (!r.ok) throw new Error('import_failed');
      return r.json();
    },
  },
  homeworks: {
    list: (opts?: { classId?: number; includeArchived?: boolean; kind?: HomeworkKind }) => {
      const params = new URLSearchParams();
      if (opts?.classId) params.set('classId', String(opts.classId));
      if (opts?.includeArchived) params.set('includeArchived', '1');
      if (opts?.kind) params.set('kind', opts.kind);
      const q = params.toString();
      return req<HomeworkRow[]>(`/homeworks${q ? `?${q}` : ''}`);
    },
    get: (id: number) => req<HomeworkDetail>(`/homeworks/${id}`),
    create: (
      classId: number,
      data: {
        title: string;
        description?: string;
        deadline: string;
        subject_id?: number | null;
        kind?: HomeworkKind;
      },
    ) =>
      req<{ id: number }>(`/classes/${classId}/homeworks`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (
      id: number,
      data: {
        title: string;
        description?: string;
        deadline: string;
        done?: boolean;
        subject_id?: number | null;
      },
    ) => req<{ ok: boolean }>(`/homeworks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: number) => req<{ ok: boolean }>(`/homeworks/${id}`, { method: 'DELETE' }),
  },
  lessons: {
    listForSubject: (subjectId: number, includeArchived = false) =>
      req<Lesson[]>(
        `/subjects/${subjectId}/lessons${includeArchived ? '?includeArchived=1' : ''}`,
      ),
    get: (id: number) => req<LessonDetail>(`/lessons/${id}`),
    create: (
      subjectId: number,
      data: { title: string; date: string; description?: string },
    ) =>
      req<{ id: number }>(`/subjects/${subjectId}/lessons`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (
      id: number,
      data: { title: string; date: string; description?: string },
    ) => req<{ ok: boolean }>(`/lessons/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id: number) => req<{ ok: boolean }>(`/lessons/${id}`, { method: 'DELETE' }),
  },
  attachments: {
    upload: async (ownerType: 'homework' | 'lesson', ownerId: number, files: File[]) => {
      const fd = new FormData();
      for (const f of files) fd.append('files', f);
      const r = await fetch(`${BASE}/attachments/${ownerType}/${ownerId}`, {
        method: 'POST',
        body: fd,
      });
      if (!r.ok) throw new Error('upload_failed');
      return r.json() as Promise<{ ids: number[] }>;
    },
    downloadUrl: (id: number) => `${BASE}/attachments/${id}`,
    remove: (id: number) => req<{ ok: boolean }>(`/attachments/${id}`, { method: 'DELETE' }),
  },
  reportUrl: (classId: number) => `${BASE}/classes/${classId}/report.pdf`,
  reportFinalUrl: (classId: number) => `${BASE}/classes/${classId}/report-final.pdf`,
  reportStatisticUrl: (classId: number) => `${BASE}/classes/${classId}/report-statistic.pdf`,
  reportScheduleUrl: (classId: number) => `${BASE}/classes/${classId}/report-orar.pdf`,
  reportYearStructureUrl: (classId: number) => `${BASE}/classes/${classId}/report-structura-an.pdf`,
  exportClassJsonUrl: (classId: number) => `${BASE}/classes/${classId}/export.json`,
  exportAllJsonUrl: `${BASE}/export.json`,
};

export type Klass = {
  id: number;
  name: string;
  profile: string | null;
  school_year: string;
  student_name: string;
  student_cnp: string | null;
  student_school: string | null;
  head_teacher: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
  first_module_start?: string | null;
  last_module_end?: string | null;
};

export type YearPeriod = {
  id: number;
  class_id: number;
  kind: string;
  name: string;
  start_date: string;
  end_date: string;
  ord: number;
};

export type KlassDetail = Klass & { periods: YearPeriod[] };

export type Grade = {
  id: number;
  subject_id: number;
  value: number;
  date: string;
  note: string | null;
};

export type Absence = {
  id: number;
  subject_id: number;
  date: string;
  reason: string | null;
  motivated: number;
};

export type Subject = {
  id: number;
  class_id: number;
  name: string;
  teacher: string | null;
  hours_per_week: number;
};

export type SubjectStats = Subject & {
  grades: Grade[];
  absences: Absence[];
  minRequired: number;
  gradeCount: number;
  progress: number;
  average: number;
  averageRaw: number;
  absencesMotivated: number;
  absencesUnmotivated: number;
  risk: { level: 'Scăzut' | 'Mediu' | 'Ridicat'; score: number; reason: string };
  suggestions: {
    currentAverage: number;
    rawAverage: number;
    targetAverage: number;
    gradeNeeded: number | null;
    simulations: { grade: number; average: number }[];
    predictedFinal: number;
  };
  predictedFinal: number;
};

export type Dashboard = {
  class: Klass;
  subjects: SubjectStats[];
  generalAverage: number;
  totalGrades: number;
  totalAbsences: number;
  totalMotivated: number;
  totalUnmotivated: number;
};

export type SubjectDetail = {
  subject: Subject;
  grades: Grade[];
  absences: Absence[];
  minRequired: number;
};

export type Schedule = {
  id: number;
  class_id: number;
  name: string;
  start_date: string;
  created_at: string;
};

export type ScheduleEntry = {
  id: number;
  schedule_id: number;
  subject_id: number;
  alt_subject_id: number | null;
  day_of_week: number;
  start_time: string;
  end_time: string;
};

export type ScheduleEntryFull = ScheduleEntry & {
  subject_name: string;
  alt_subject_name: string | null;
};

export type ActiveScheduleEntry = {
  id: number;
  schedule_id: number;
  subject_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  subject_name: string;
  teacher: string | null;
  alternates_with: string | null;
};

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

// Backwards-compat alias used by dashboard timetable
export type ScheduleEntryWithSubject = ActiveScheduleEntry;

export type Attachment = {
  id: number;
  filename: string;
  mime: string;
  size: number;
  created_at: string;
};

export type HomeworkKind = 'homework' | 'project';

export type HomeworkRow = {
  id: number;
  class_id: number;
  subject_id: number | null;
  kind: HomeworkKind;
  title: string;
  description: string | null;
  deadline: string;
  archived: number;
  done: number;
  created_at: string;
  class_name: string;
  school_year: string;
  subject_name: string | null;
};

export type HomeworkDetail = HomeworkRow & { attachments: Attachment[] };

export type Lesson = {
  id: number;
  subject_id: number;
  title: string;
  date: string;
  description: string | null;
  archived: number;
  created_at: string;
};

export type LessonDetail = Lesson & {
  subject_name: string;
  class_id: number;
  attachments: Attachment[];
};

export type AuditEntry = {
  id: number;
  ts: string;
  action: string;
  entity: string;
  entity_id: number | null;
  class_id: number | null;
  old_value: string | null;
  new_value: string | null;
};
