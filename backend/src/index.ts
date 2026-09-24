import express, { Request, Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { db, autoBackup, DB_FILE, BACKUP_DIR } from './db';
import { audit, listAudit } from './audit';
import { classSummary, getSubjectsWithStats, minGradesRequired } from './calculations';
import {
  buildReportPdf,
  buildFinalReportPdf,
  buildStatisticReportPdf,
  buildScheduleReportPdf,
  buildYearStructurePdf,
} from './pdf';
import {
  computeSessionsByClass,
  computeSessionsForSubject,
  activeScheduleEntries,
  computeYearStats,
  computeWeekGrid,
} from './sessions';

const app = express();
app.use(cors());
app.use(express.json({ limit: '20mb' }));

const upload = multer({ storage: multer.memoryStorage() });

autoBackup();

// Auto-close classes whose last module end_date has passed
function autoCloseExpiredClasses(): void {
  const today = new Date().toISOString().slice(0, 10);
  const rows = db
    .prepare(
      `SELECT c.id AS class_id, MAX(p.end_date) AS last_end
       FROM classes c
       JOIN year_periods p ON p.class_id = c.id AND p.kind = 'module'
       WHERE c.closed_at IS NULL
       GROUP BY c.id
       HAVING last_end < ?`,
    )
    .all(today) as { class_id: number; last_end: string }[];
  for (const r of rows) {
    const now = new Date().toISOString();
    db.prepare(`UPDATE classes SET closed_at = ? WHERE id = ?`).run(now, r.class_id);
    db.prepare(`UPDATE homeworks SET archived = 1 WHERE class_id = ?`).run(r.class_id);
    db.prepare(
      `UPDATE lessons SET archived = 1 WHERE subject_id IN (SELECT id FROM subjects WHERE class_id = ?)`,
    ).run(r.class_id);
    audit({
      action: 'auto_close',
      entity: 'class',
      entityId: r.class_id,
      classId: r.class_id,
      newValue: { closed_at: now, last_module_end: r.last_end },
    });
  }
}
autoCloseExpiredClasses();

// Helper: reject mutations on closed classes (for grades/absences/subjects/periods/settings)
function isClassClosed(classId: number): boolean {
  const row = db.prepare(`SELECT closed_at FROM classes WHERE id = ?`).get(classId) as
    | { closed_at: string | null }
    | undefined;
  return !!row?.closed_at;
}
function isSubjectInClosedClass(subjectId: number): boolean {
  const row = db
    .prepare(
      `SELECT c.closed_at AS closed_at FROM subjects s JOIN classes c ON c.id = s.class_id WHERE s.id = ?`,
    )
    .get(subjectId) as { closed_at: string | null } | undefined;
  return !!row?.closed_at;
}

// Middleware: block writes against closed classes for grades/absences/subjects/periods/schedules/class-update/homeworks
app.use((req, res, next) => {
  if (req.method === 'GET') return next();
  const url = req.path;
  // Whitelist: close/reopen always allowed
  if (/\/api\/classes\/\d+\/(close|reopen)$/.test(url)) return next();
  // Backup/restore allowed
  if (url.startsWith('/api/backup/')) return next();

  let classId: number | null = null;
  let m: RegExpMatchArray | null;
  if ((m = url.match(/^\/api\/classes\/(\d+)(\/|$)/))) {
    classId = Number(m[1]);
  } else if ((m = url.match(/^\/api\/subjects\/(\d+)/))) {
    const sid = Number(m[1]);
    const row = db
      .prepare(`SELECT class_id FROM subjects WHERE id = ?`)
      .get(sid) as { class_id: number } | undefined;
    if (row) classId = row.class_id;
  } else if ((m = url.match(/^\/api\/periods\/(\d+)/))) {
    const pid = Number(m[1]);
    const row = db.prepare(`SELECT class_id FROM year_periods WHERE id = ?`).get(pid) as
      | { class_id: number }
      | undefined;
    if (row) classId = row.class_id;
  } else if ((m = url.match(/^\/api\/grades\/(\d+)/))) {
    const gid = Number(m[1]);
    const row = db
      .prepare(
        `SELECT s.class_id AS class_id FROM grades g JOIN subjects s ON s.id = g.subject_id WHERE g.id = ?`,
      )
      .get(gid) as { class_id: number } | undefined;
    if (row) classId = row.class_id;
  } else if ((m = url.match(/^\/api\/absences\/(\d+)/))) {
    const aid = Number(m[1]);
    const row = db
      .prepare(
        `SELECT s.class_id AS class_id FROM absences a JOIN subjects s ON s.id = a.subject_id WHERE a.id = ?`,
      )
      .get(aid) as { class_id: number } | undefined;
    if (row) classId = row.class_id;
  } else if ((m = url.match(/^\/api\/schedules\/(\d+)/))) {
    const sid = Number(m[1]);
    const row = db.prepare(`SELECT class_id FROM schedules WHERE id = ?`).get(sid) as
      | { class_id: number }
      | undefined;
    if (row) classId = row.class_id;
  } else if ((m = url.match(/^\/api\/schedule-entries\/(\d+)/))) {
    const eid = Number(m[1]);
    const row = db
      .prepare(
        `SELECT s.class_id AS class_id FROM schedule_entries e JOIN schedules s ON s.id = e.schedule_id WHERE e.id = ?`,
      )
      .get(eid) as { class_id: number } | undefined;
    if (row) classId = row.class_id;
  } else if ((m = url.match(/^\/api\/homeworks\/(\d+)/))) {
    const hid = Number(m[1]);
    const row = db.prepare(`SELECT class_id FROM homeworks WHERE id = ?`).get(hid) as
      | { class_id: number }
      | undefined;
    if (row) classId = row.class_id;
  } else if ((m = url.match(/^\/api\/lessons\/(\d+)/))) {
    const lid = Number(m[1]);
    const row = db
      .prepare(
        `SELECT s.class_id AS class_id FROM lessons l JOIN subjects s ON s.id = l.subject_id WHERE l.id = ?`,
      )
      .get(lid) as { class_id: number } | undefined;
    if (row) classId = row.class_id;
  }

  if (classId != null && isClassClosed(classId)) {
    return res.status(403).json({ error: 'class_closed' });
  }
  next();
});

// CLASSES ----------------------------------------------------------------
app.get('/api/classes', (_req, res) => {
  autoCloseExpiredClasses();
  // Attach first/last module dates so frontend can decide current/future
  const rows = db
    .prepare(
      `SELECT c.*,
              (SELECT MIN(start_date) FROM year_periods WHERE class_id = c.id AND kind = 'module') AS first_module_start,
              (SELECT MAX(end_date) FROM year_periods WHERE class_id = c.id AND kind = 'module') AS last_module_end
         FROM classes c ORDER BY c.id DESC`,
    )
    .all();
  res.json(rows);
});

app.get('/api/classes/:id', (req, res) => {
  const id = Number(req.params.id);
  const klass = db.prepare(`SELECT * FROM classes WHERE id = ?`).get(id);
  if (!klass) return res.status(404).json({ error: 'not_found' });
  const periods = db
    .prepare(`SELECT * FROM year_periods WHERE class_id = ? ORDER BY start_date`)
    .all(id);
  res.json({ ...klass, periods });
});

app.post('/api/classes', (req, res) => {
  const {
    name,
    profile,
    school_year,
    student_name,
    student_cnp,
    student_school,
    head_teacher,
    periods,
    subjects,
  } = req.body;
  if (!name || !school_year || !student_name) {
    return res.status(400).json({ error: 'missing_fields' });
  }
  const info = db
    .prepare(
      `INSERT INTO classes (name, profile, school_year, student_name, student_cnp, student_school, head_teacher)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      name,
      profile ?? null,
      school_year,
      student_name,
      student_cnp ?? null,
      student_school ?? null,
      head_teacher ?? null,
    );
  const classId = Number(info.lastInsertRowid);

  if (Array.isArray(periods) && periods.length > 0) {
    const ins = db.prepare(
      `INSERT INTO year_periods (class_id, kind, name, start_date, end_date, ord) VALUES (?, ?, ?, ?, ?, ?)`,
    );
    periods.forEach(
      (p: { kind: string; name: string; start_date: string; end_date: string }, i: number) =>
        ins.run(classId, p.kind, p.name, p.start_date, p.end_date, i),
    );
  }

  if (Array.isArray(subjects) && subjects.length > 0) {
    const ins = db.prepare(
      `INSERT INTO subjects (class_id, name, teacher, hours_per_week) VALUES (?, ?, ?, ?)`,
    );
    subjects.forEach((s: { name: string; teacher?: string; hours_per_week: number }) =>
      ins.run(classId, s.name, s.teacher ?? '', s.hours_per_week),
    );
  }

  audit({ action: 'create', entity: 'class', entityId: classId, classId, newValue: req.body });
  res.json({ id: classId });
});

app.put('/api/classes/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT * FROM classes WHERE id = ?`).get(id) as
    | { head_teacher: string | null }
    | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  const { name, profile, school_year, student_name, student_cnp, student_school, head_teacher } =
    req.body;
  db.prepare(
    `UPDATE classes SET name=?, profile=?, school_year=?, student_name=?, student_cnp=?, student_school=?, head_teacher=?,
     updated_at = datetime('now','localtime') WHERE id = ?`,
  ).run(
    name,
    profile,
    school_year,
    student_name,
    student_cnp,
    student_school,
    head_teacher ?? null,
    id,
  );

  // Auto-sync PURTARE teacher to head_teacher
  if (head_teacher && head_teacher !== old.head_teacher) {
    db.prepare(`UPDATE subjects SET teacher = ? WHERE class_id = ? AND name = 'PURTARE'`).run(
      head_teacher,
      id,
    );
  }

  audit({ action: 'update', entity: 'class', entityId: id, classId: id, oldValue: old, newValue: req.body });
  res.json({ ok: true });
});

app.delete('/api/classes/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT * FROM classes WHERE id = ?`).get(id);
  if (!old) return res.status(404).json({ error: 'not_found' });
  db.prepare(`DELETE FROM classes WHERE id = ?`).run(id);
  audit({ action: 'delete', entity: 'class', entityId: id, oldValue: old });
  res.json({ ok: true });
});

// DASHBOARD ---------------------------------------------------------------
app.get('/api/classes/:id/dashboard', (req, res) => {
  const id = Number(req.params.id);
  const klass = db.prepare(`SELECT * FROM classes WHERE id = ?`).get(id);
  if (!klass) return res.status(404).json({ error: 'not_found' });
  const summary = classSummary(id);
  res.json({ class: klass, ...summary });
});

// PERIODS -----------------------------------------------------------------
app.get('/api/classes/:id/periods', (req, res) => {
  const id = Number(req.params.id);
  const rows = db
    .prepare(`SELECT * FROM year_periods WHERE class_id = ? ORDER BY start_date`)
    .all(id);
  res.json(rows);
});

app.post('/api/classes/:id/periods', (req, res) => {
  const id = Number(req.params.id);
  const { kind, name, start_date, end_date } = req.body;
  const info = db
    .prepare(
      `INSERT INTO year_periods (class_id, kind, name, start_date, end_date, ord) VALUES (?, ?, ?, ?, ?, 0)`,
    )
    .run(id, kind, name, start_date, end_date);
  audit({ action: 'create', entity: 'period', entityId: Number(info.lastInsertRowid), classId: id, newValue: req.body });
  res.json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/periods/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT * FROM year_periods WHERE id = ?`).get(id) as { class_id: number } | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  const { kind, name, start_date, end_date } = req.body;
  db.prepare(`UPDATE year_periods SET kind=?, name=?, start_date=?, end_date=? WHERE id=?`).run(
    kind,
    name,
    start_date,
    end_date,
    id,
  );
  audit({ action: 'update', entity: 'period', entityId: id, classId: old.class_id, oldValue: old, newValue: req.body });
  res.json({ ok: true });
});

app.delete('/api/periods/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT * FROM year_periods WHERE id = ?`).get(id) as { class_id: number } | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  db.prepare(`DELETE FROM year_periods WHERE id = ?`).run(id);
  audit({ action: 'delete', entity: 'period', entityId: id, classId: old.class_id, oldValue: old });
  res.json({ ok: true });
});

// SUBJECTS ----------------------------------------------------------------
app.get('/api/classes/:id/subjects', (req, res) => {
  const id = Number(req.params.id);
  res.json(getSubjectsWithStats(id));
});

app.get('/api/subjects/:id', (req, res) => {
  const id = Number(req.params.id);
  const subject = db.prepare(`SELECT * FROM subjects WHERE id = ?`).get(id) as
    | { class_id: number; hours_per_week: number; id: number; name: string }
    | undefined;
  if (!subject) return res.status(404).json({ error: 'not_found' });
  const grades = db
    .prepare(`SELECT * FROM grades WHERE subject_id = ? ORDER BY date DESC, id DESC`)
    .all(id);
  const absences = db
    .prepare(`SELECT * FROM absences WHERE subject_id = ? ORDER BY date DESC, id DESC`)
    .all(id);
  const minRequired = minGradesRequired(subject.hours_per_week, subject.name);
  res.json({ subject, grades, absences, minRequired });
});

app.post('/api/classes/:id/subjects', (req, res) => {
  const id = Number(req.params.id);
  const { name, teacher, hours_per_week } = req.body;
  const info = db
    .prepare(`INSERT INTO subjects (class_id, name, teacher, hours_per_week) VALUES (?, ?, ?, ?)`)
    .run(id, name, teacher ?? '', hours_per_week ?? 1);
  audit({
    action: 'create',
    entity: 'subject',
    entityId: Number(info.lastInsertRowid),
    classId: id,
    newValue: req.body,
  });
  res.json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/subjects/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT * FROM subjects WHERE id = ?`).get(id) as { class_id: number } | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  const { name, teacher, hours_per_week } = req.body;
  db.prepare(`UPDATE subjects SET name=?, teacher=?, hours_per_week=? WHERE id=?`).run(
    name,
    teacher,
    hours_per_week,
    id,
  );
  audit({ action: 'update', entity: 'subject', entityId: id, classId: old.class_id, oldValue: old, newValue: req.body });
  res.json({ ok: true });
});

app.delete('/api/subjects/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT * FROM subjects WHERE id = ?`).get(id) as { class_id: number } | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  db.prepare(`DELETE FROM subjects WHERE id = ?`).run(id);
  audit({ action: 'delete', entity: 'subject', entityId: id, classId: old.class_id, oldValue: old });
  res.json({ ok: true });
});

// GRADES ------------------------------------------------------------------
app.post('/api/subjects/:id/grades', (req, res) => {
  const subjectId = Number(req.params.id);
  const subj = db.prepare(`SELECT * FROM subjects WHERE id = ?`).get(subjectId) as { class_id: number } | undefined;
  if (!subj) return res.status(404).json({ error: 'not_found' });
  const { value, date, note } = req.body;
  if (typeof value !== 'number' || value < 1 || value > 10) {
    return res.status(400).json({ error: 'invalid_value' });
  }
  const info = db
    .prepare(`INSERT INTO grades (subject_id, value, date, note) VALUES (?, ?, ?, ?)`)
    .run(subjectId, value, date, note ?? null);
  audit({
    action: 'create',
    entity: 'grade',
    entityId: Number(info.lastInsertRowid),
    classId: subj.class_id,
    newValue: { value, date, note },
  });
  res.json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/grades/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT * FROM grades WHERE id = ?`).get(id) as
    | { subject_id: number }
    | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  const subj = db.prepare(`SELECT class_id FROM subjects WHERE id = ?`).get(old.subject_id) as
    | { class_id: number }
    | undefined;
  const { value, date, note } = req.body;
  db.prepare(`UPDATE grades SET value=?, date=?, note=? WHERE id = ?`).run(value, date, note ?? null, id);
  audit({
    action: 'update',
    entity: 'grade',
    entityId: id,
    classId: subj?.class_id ?? null,
    oldValue: old,
    newValue: req.body,
  });
  res.json({ ok: true });
});

app.delete('/api/grades/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT * FROM grades WHERE id = ?`).get(id) as
    | { subject_id: number }
    | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  const subj = db.prepare(`SELECT class_id FROM subjects WHERE id = ?`).get(old.subject_id) as
    | { class_id: number }
    | undefined;
  db.prepare(`DELETE FROM grades WHERE id = ?`).run(id);
  audit({ action: 'delete', entity: 'grade', entityId: id, classId: subj?.class_id ?? null, oldValue: old });
  res.json({ ok: true });
});

// ABSENCES ----------------------------------------------------------------
app.post('/api/subjects/:id/absences', (req, res) => {
  const subjectId = Number(req.params.id);
  const subj = db.prepare(`SELECT * FROM subjects WHERE id = ?`).get(subjectId) as { class_id: number } | undefined;
  if (!subj) return res.status(404).json({ error: 'not_found' });
  const { date, reason, motivated } = req.body;
  const info = db
    .prepare(`INSERT INTO absences (subject_id, date, reason, motivated) VALUES (?, ?, ?, ?)`)
    .run(subjectId, date, reason ?? null, motivated ? 1 : 0);
  audit({
    action: 'create',
    entity: 'absence',
    entityId: Number(info.lastInsertRowid),
    classId: subj.class_id,
    newValue: { date, reason, motivated: !!motivated },
  });
  res.json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/absences/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT * FROM absences WHERE id = ?`).get(id) as
    | { subject_id: number }
    | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  const subj = db.prepare(`SELECT class_id FROM subjects WHERE id = ?`).get(old.subject_id) as
    | { class_id: number }
    | undefined;
  const { date, reason, motivated } = req.body;
  db.prepare(`UPDATE absences SET date=?, reason=?, motivated=? WHERE id = ?`).run(
    date,
    reason ?? null,
    motivated ? 1 : 0,
    id,
  );
  audit({
    action: motivated ? 'motivate' : 'update',
    entity: 'absence',
    entityId: id,
    classId: subj?.class_id ?? null,
    oldValue: old,
    newValue: req.body,
  });
  res.json({ ok: true });
});

app.delete('/api/absences/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT * FROM absences WHERE id = ?`).get(id) as
    | { subject_id: number }
    | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  const subj = db.prepare(`SELECT class_id FROM subjects WHERE id = ?`).get(old.subject_id) as
    | { class_id: number }
    | undefined;
  db.prepare(`DELETE FROM absences WHERE id = ?`).run(id);
  audit({ action: 'delete', entity: 'absence', entityId: id, classId: subj?.class_id ?? null, oldValue: old });
  res.json({ ok: true });
});

// AUDIT -------------------------------------------------------------------
app.get('/api/audit', (req, res) => {
  const classId = req.query.classId ? Number(req.query.classId) : undefined;
  res.json(listAudit(classId));
});

// SCHEDULES (multiple per class) -----------------------------------------
const TIME_RE = /^([01]?\d|2[0-3]):[0-5]\d$/;

app.get('/api/classes/:id/schedules', (req, res) => {
  const id = Number(req.params.id);
  const rows = db
    .prepare(`SELECT * FROM schedules WHERE class_id = ? ORDER BY start_date DESC`)
    .all(id);
  res.json(rows);
});

app.post('/api/classes/:id/schedules', (req, res) => {
  const id = Number(req.params.id);
  const { name, start_date } = req.body;
  if (!name || !start_date) return res.status(400).json({ error: 'missing_fields' });
  const info = db
    .prepare(`INSERT INTO schedules (class_id, name, start_date) VALUES (?, ?, ?)`)
    .run(id, name, start_date);
  audit({
    action: 'create',
    entity: 'schedule',
    entityId: Number(info.lastInsertRowid),
    classId: id,
    newValue: req.body,
  });
  res.json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/schedules/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT * FROM schedules WHERE id = ?`).get(id) as
    | { class_id: number }
    | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  const { name, start_date } = req.body;
  db.prepare(`UPDATE schedules SET name = ?, start_date = ? WHERE id = ?`).run(name, start_date, id);
  audit({
    action: 'update',
    entity: 'schedule',
    entityId: id,
    classId: old.class_id,
    oldValue: old,
    newValue: req.body,
  });
  res.json({ ok: true });
});

app.delete('/api/schedules/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT * FROM schedules WHERE id = ?`).get(id) as
    | { class_id: number }
    | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  db.prepare(`DELETE FROM schedules WHERE id = ?`).run(id);
  audit({ action: 'delete', entity: 'schedule', entityId: id, classId: old.class_id, oldValue: old });
  res.json({ ok: true });
});

app.get('/api/schedules/:id/entries', (req, res) => {
  const id = Number(req.params.id);
  const rows = db
    .prepare(
      `SELECT se.*, s1.name AS subject_name, s2.name AS alt_subject_name
       FROM schedule_entries se
       JOIN subjects s1 ON s1.id = se.subject_id
       LEFT JOIN subjects s2 ON s2.id = se.alt_subject_id
       WHERE se.schedule_id = ?
       ORDER BY se.day_of_week, se.start_time`,
    )
    .all(id);
  res.json(rows);
});

app.post('/api/schedules/:id/entries', (req, res) => {
  const scheduleId = Number(req.params.id);
  const sched = db.prepare(`SELECT * FROM schedules WHERE id = ?`).get(scheduleId) as
    | { class_id: number }
    | undefined;
  if (!sched) return res.status(404).json({ error: 'not_found' });
  const { subject_id, alt_subject_id, day_of_week, start_time, end_time } = req.body;
  if (!TIME_RE.test(start_time) || !TIME_RE.test(end_time)) {
    return res.status(400).json({ error: 'invalid_time' });
  }
  if (start_time >= end_time) return res.status(400).json({ error: 'start_after_end' });
  if (!Number.isInteger(day_of_week) || day_of_week < 1 || day_of_week > 7) {
    return res.status(400).json({ error: 'invalid_day' });
  }
  const info = db
    .prepare(
      `INSERT INTO schedule_entries (schedule_id, subject_id, alt_subject_id, day_of_week, start_time, end_time)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(scheduleId, subject_id, alt_subject_id ?? null, day_of_week, start_time, end_time);
  audit({
    action: 'create',
    entity: 'schedule_entry',
    entityId: Number(info.lastInsertRowid),
    classId: sched.class_id,
    newValue: req.body,
  });
  res.json({ id: Number(info.lastInsertRowid) });
});

app.delete('/api/schedule-entries/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT * FROM schedule_entries WHERE id = ?`).get(id) as
    | { schedule_id: number }
    | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  const sched = db.prepare(`SELECT class_id FROM schedules WHERE id = ?`).get(old.schedule_id) as
    | { class_id: number }
    | undefined;
  db.prepare(`DELETE FROM schedule_entries WHERE id = ?`).run(id);
  audit({
    action: 'delete',
    entity: 'schedule_entry',
    entityId: id,
    classId: sched?.class_id ?? null,
    oldValue: old,
  });
  res.json({ ok: true });
});

// Active schedule for class (returns entries with subject info, alternation applied)
app.get('/api/classes/:id/schedule', (req, res) => {
  const id = Number(req.params.id);
  res.json(activeScheduleEntries(id));
});

// Sessions grid for whole class (each subject + cells)
app.get('/api/classes/:id/sessions', (req, res) => {
  const id = Number(req.params.id);
  res.json(computeSessionsByClass(id));
});

// Year-level stats (days/weeks total/passed/remaining)
app.get('/api/classes/:id/year-stats', (req, res) => {
  const id = Number(req.params.id);
  const stats = computeYearStats(id);
  if (!stats) return res.status(404).json({ error: 'no_modules' });
  res.json(stats);
});

// Full week visualizer: list of weeks with per-subject breakdown
app.get('/api/classes/:id/week-grid', (req, res) => {
  const id = Number(req.params.id);
  const data = computeWeekGrid(id);
  if (!data) return res.status(404).json({ error: 'no_modules' });
  res.json(data);
});

// Sessions grid for a single subject
app.get('/api/subjects/:id/sessions', (req, res) => {
  const id = Number(req.params.id);
  const grid = computeSessionsForSubject(id);
  if (!grid) return res.status(404).json({ error: 'not_found' });
  res.json(grid);
});

// CLOSE / REOPEN ----------------------------------------------------------
app.post('/api/classes/:id/close', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT closed_at FROM classes WHERE id = ?`).get(id) as
    | { closed_at: string | null }
    | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  const now = new Date().toISOString();
  db.prepare(`UPDATE classes SET closed_at = ? WHERE id = ?`).run(now, id);
  // Archive homeworks + lessons for this class
  db.prepare(`UPDATE homeworks SET archived = 1 WHERE class_id = ?`).run(id);
  db.prepare(
    `UPDATE lessons SET archived = 1 WHERE subject_id IN (SELECT id FROM subjects WHERE class_id = ?)`,
  ).run(id);
  audit({ action: 'close', entity: 'class', entityId: id, classId: id, oldValue: old, newValue: { closed_at: now } });
  res.json({ ok: true, closed_at: now });
});

app.post('/api/classes/:id/reopen', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT closed_at FROM classes WHERE id = ?`).get(id) as
    | { closed_at: string | null }
    | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  db.prepare(`UPDATE classes SET closed_at = NULL WHERE id = ?`).run(id);
  // Un-archive homeworks + lessons for this class
  db.prepare(`UPDATE homeworks SET archived = 0 WHERE class_id = ?`).run(id);
  db.prepare(
    `UPDATE lessons SET archived = 0 WHERE subject_id IN (SELECT id FROM subjects WHERE class_id = ?)`,
  ).run(id);
  audit({ action: 'reopen', entity: 'class', entityId: id, classId: id, oldValue: old, newValue: { closed_at: null } });
  res.json({ ok: true });
});

// HOMEWORKS ---------------------------------------------------------------
app.get('/api/homeworks', (req, res) => {
  const includeArchived = req.query.includeArchived === '1';
  const classId = req.query.classId ? Number(req.query.classId) : undefined;
  const kind = typeof req.query.kind === 'string' ? req.query.kind : undefined;
  let sql = `SELECT h.*, c.name AS class_name, c.school_year AS school_year,
                    s.name AS subject_name
             FROM homeworks h
             JOIN classes c ON c.id = h.class_id
             LEFT JOIN subjects s ON s.id = h.subject_id
             WHERE 1=1`;
  const params: (string | number)[] = [];
  if (!includeArchived) sql += ` AND h.archived = 0`;
  if (classId) {
    sql += ` AND h.class_id = ?`;
    params.push(classId);
  }
  if (kind) {
    sql += ` AND h.kind = ?`;
    params.push(kind);
  }
  sql += ` ORDER BY h.deadline ASC, h.id DESC`;
  res.json(db.prepare(sql).all(...params));
});

app.get('/api/homeworks/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = db
    .prepare(
      `SELECT h.*, c.name AS class_name, c.school_year, s.name AS subject_name
       FROM homeworks h
       JOIN classes c ON c.id = h.class_id
       LEFT JOIN subjects s ON s.id = h.subject_id
       WHERE h.id = ?`,
    )
    .get(id);
  if (!row) return res.status(404).json({ error: 'not_found' });
  const attachments = db
    .prepare(
      `SELECT id, filename, mime, size, created_at FROM attachments
       WHERE owner_type = 'homework' AND owner_id = ?`,
    )
    .all(id);
  res.json({ ...row, attachments });
});

app.post('/api/classes/:id/homeworks', (req, res) => {
  const classId = Number(req.params.id);
  const { title, description, deadline, subject_id, kind } = req.body;
  if (!title || !deadline) return res.status(400).json({ error: 'missing_fields' });
  const k = kind === 'project' ? 'project' : 'homework';
  const info = db
    .prepare(
      `INSERT INTO homeworks (class_id, subject_id, kind, title, description, deadline)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(classId, subject_id ?? null, k, title, description ?? null, deadline);
  audit({
    action: 'create',
    entity: k,
    entityId: Number(info.lastInsertRowid),
    classId,
    newValue: req.body,
  });
  res.json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/homeworks/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT * FROM homeworks WHERE id = ?`).get(id) as
    | { class_id: number; kind: string }
    | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  const { title, description, deadline, done, subject_id } = req.body;
  db.prepare(
    `UPDATE homeworks SET title=?, description=?, deadline=?, done=?, subject_id=? WHERE id=?`,
  ).run(title, description ?? null, deadline, done ? 1 : 0, subject_id ?? null, id);
  audit({
    action: 'update',
    entity: old.kind || 'homework',
    entityId: id,
    classId: old.class_id,
    oldValue: old,
    newValue: req.body,
  });
  res.json({ ok: true });
});

app.delete('/api/homeworks/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db.prepare(`SELECT * FROM homeworks WHERE id = ?`).get(id) as
    | { class_id: number }
    | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  db.prepare(`DELETE FROM attachments WHERE owner_type='homework' AND owner_id=?`).run(id);
  db.prepare(`DELETE FROM homeworks WHERE id = ?`).run(id);
  audit({ action: 'delete', entity: 'homework', entityId: id, classId: old.class_id, oldValue: old });
  res.json({ ok: true });
});

// LESSONS -----------------------------------------------------------------
app.get('/api/subjects/:id/lessons', (req, res) => {
  const subjectId = Number(req.params.id);
  const includeArchived = req.query.includeArchived === '1';
  let sql = `SELECT * FROM lessons WHERE subject_id = ?`;
  if (!includeArchived) sql += ` AND archived = 0`;
  sql += ` ORDER BY date DESC, id DESC`;
  res.json(db.prepare(sql).all(subjectId));
});

app.get('/api/lessons/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = db
    .prepare(
      `SELECT l.*, s.name AS subject_name, s.class_id FROM lessons l
       JOIN subjects s ON s.id = l.subject_id WHERE l.id = ?`,
    )
    .get(id);
  if (!row) return res.status(404).json({ error: 'not_found' });
  const attachments = db
    .prepare(
      `SELECT id, filename, mime, size, created_at FROM attachments
       WHERE owner_type = 'lesson' AND owner_id = ?`,
    )
    .all(id);
  res.json({ ...row, attachments });
});

app.post('/api/subjects/:id/lessons', (req, res) => {
  const subjectId = Number(req.params.id);
  const subj = db.prepare(`SELECT class_id FROM subjects WHERE id = ?`).get(subjectId) as
    | { class_id: number }
    | undefined;
  if (!subj) return res.status(404).json({ error: 'not_found' });
  const { title, date, description } = req.body;
  if (!title || !date) return res.status(400).json({ error: 'missing_fields' });
  const info = db
    .prepare(`INSERT INTO lessons (subject_id, title, date, description) VALUES (?, ?, ?, ?)`)
    .run(subjectId, title, date, description ?? null);
  audit({
    action: 'create',
    entity: 'lesson',
    entityId: Number(info.lastInsertRowid),
    classId: subj.class_id,
    newValue: req.body,
  });
  res.json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/lessons/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db
    .prepare(
      `SELECT l.*, s.class_id FROM lessons l JOIN subjects s ON s.id = l.subject_id WHERE l.id = ?`,
    )
    .get(id) as { class_id: number } | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  const { title, date, description } = req.body;
  db.prepare(`UPDATE lessons SET title=?, date=?, description=? WHERE id=?`).run(
    title,
    date,
    description ?? null,
    id,
  );
  audit({
    action: 'update',
    entity: 'lesson',
    entityId: id,
    classId: old.class_id,
    oldValue: old,
    newValue: req.body,
  });
  res.json({ ok: true });
});

app.delete('/api/lessons/:id', (req, res) => {
  const id = Number(req.params.id);
  const old = db
    .prepare(
      `SELECT l.*, s.class_id FROM lessons l JOIN subjects s ON s.id = l.subject_id WHERE l.id = ?`,
    )
    .get(id) as { class_id: number } | undefined;
  if (!old) return res.status(404).json({ error: 'not_found' });
  db.prepare(`DELETE FROM attachments WHERE owner_type='lesson' AND owner_id=?`).run(id);
  db.prepare(`DELETE FROM lessons WHERE id = ?`).run(id);
  audit({ action: 'delete', entity: 'lesson', entityId: id, classId: old.class_id, oldValue: old });
  res.json({ ok: true });
});

// ATTACHMENTS -------------------------------------------------------------
function ownerClassId(ownerType: string, ownerId: number): number | null {
  if (ownerType === 'homework') {
    const r = db.prepare(`SELECT class_id FROM homeworks WHERE id = ?`).get(ownerId) as
      | { class_id: number }
      | undefined;
    return r?.class_id ?? null;
  }
  if (ownerType === 'lesson') {
    const r = db
      .prepare(
        `SELECT s.class_id AS class_id FROM lessons l JOIN subjects s ON s.id = l.subject_id WHERE l.id = ?`,
      )
      .get(ownerId) as { class_id: number } | undefined;
    return r?.class_id ?? null;
  }
  return null;
}

app.post('/api/attachments/:ownerType/:ownerId', upload.array('files', 20), (req, res) => {
  const ownerType = req.params.ownerType;
  const ownerId = Number(req.params.ownerId);
  if (ownerType !== 'homework' && ownerType !== 'lesson') {
    return res.status(400).json({ error: 'invalid_owner_type' });
  }
  const classId = ownerClassId(ownerType, ownerId);
  if (classId == null) return res.status(404).json({ error: 'owner_not_found' });
  if (isClassClosed(classId)) return res.status(403).json({ error: 'class_closed' });

  const files = (req.files as Express.Multer.File[]) || [];
  if (files.length === 0) return res.status(400).json({ error: 'no_files' });
  const ins = db.prepare(
    `INSERT INTO attachments (owner_type, owner_id, filename, mime, size, data) VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const ids: number[] = [];
  const trans = db.transaction(() => {
    for (const f of files) {
      const info = ins.run(ownerType, ownerId, f.originalname, f.mimetype, f.size, f.buffer);
      ids.push(Number(info.lastInsertRowid));
    }
  });
  trans();
  audit({
    action: 'upload',
    entity: 'attachment',
    classId,
    newValue: { ownerType, ownerId, count: files.length, names: files.map((f) => f.originalname) },
  });
  res.json({ ids });
});

app.get('/api/attachments/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare(`SELECT * FROM attachments WHERE id = ?`).get(id) as
    | { filename: string; mime: string; data: Buffer }
    | undefined;
  if (!row) return res.status(404).json({ error: 'not_found' });
  res.setHeader('Content-Type', row.mime || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${encodeURIComponent(row.filename)}"`,
  );
  res.end(row.data);
});

app.delete('/api/attachments/:id', (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare(`SELECT * FROM attachments WHERE id = ?`).get(id) as
    | { owner_type: string; owner_id: number; filename: string }
    | undefined;
  if (!row) return res.status(404).json({ error: 'not_found' });
  const classId = ownerClassId(row.owner_type, row.owner_id);
  if (classId != null && isClassClosed(classId)) {
    return res.status(403).json({ error: 'class_closed' });
  }
  db.prepare(`DELETE FROM attachments WHERE id = ?`).run(id);
  audit({ action: 'delete', entity: 'attachment', entityId: id, classId, oldValue: { filename: row.filename } });
  res.json({ ok: true });
});

// MASS-MOTIVATE absences --------------------------------------------------
function normalizeDateStr(d: string | null | undefined): string {
  if (!d) return '';
  const s = d.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (m) {
    const pad = (n: string) => n.padStart(2, '0');
    return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  }
  return s;
}

app.post('/api/subjects/:id/absences/mass-motivate', (req, res) => {
  const subjectId = Number(req.params.id);
  const subj = db.prepare(`SELECT class_id FROM subjects WHERE id = ?`).get(subjectId) as
    | { class_id: number }
    | undefined;
  if (!subj) return res.status(404).json({ error: 'not_found' });
  const { start_date, end_date, reason } = req.body as {
    start_date: string;
    end_date: string;
    reason?: string;
  };
  if (!start_date || !end_date) return res.status(400).json({ error: 'missing_dates' });

  const start = normalizeDateStr(start_date);
  const end = normalizeDateStr(end_date);
  const reasonText = reason
    ? `[motivat în masă] ${reason}`
    : '[motivat în masă]';

  const rows = db
    .prepare(`SELECT id, date, reason FROM absences WHERE subject_id = ? AND motivated = 0`)
    .all(subjectId) as { id: number; date: string; reason: string | null }[];

  const matching = rows.filter((r) => {
    const iso = normalizeDateStr(r.date);
    return iso >= start && iso <= end;
  });

  const update = db.prepare(`UPDATE absences SET motivated = 1, reason = ? WHERE id = ?`);
  const trans = db.transaction((items: typeof matching) => {
    for (const it of items) {
      const combined =
        it.reason && it.reason.trim() ? `${it.reason} | ${reasonText}` : reasonText;
      update.run(combined, it.id);
    }
  });
  trans(matching);

  audit({
    action: 'mass_motivate',
    entity: 'absence',
    classId: subj.class_id,
    newValue: { subject_id: subjectId, start_date: start, end_date: end, reason, count: matching.length },
  });
  res.json({ ok: true, updated: matching.length });
});

// PDF reports -------------------------------------------------------------
function pdfFilename(prefix: string): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${prefix}-${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()}-${pad(now.getHours())}.${pad(now.getMinutes())}.pdf`;
}

function streamPdf(
  res: Response,
  builder: () => PDFKit.PDFDocument,
  filename: string,
  classId: number,
  entity: string,
) {
  try {
    const doc = builder();
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    doc.pipe(res);
    doc.end();
    audit({ action: 'export', entity, classId });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
}

app.get('/api/classes/:id/report.pdf', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  streamPdf(res, () => buildReportPdf(id), pdfFilename('raport-detaliat'), id, 'report_pdf');
});

app.get('/api/classes/:id/report-final.pdf', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const klass = db.prepare(`SELECT closed_at FROM classes WHERE id = ?`).get(id) as
    | { closed_at: string | null }
    | undefined;
  if (!klass) return res.status(404).json({ error: 'not_found' });
  if (!klass.closed_at) return res.status(400).json({ error: 'class_not_closed' });
  streamPdf(res, () => buildFinalReportPdf(id), pdfFilename('raport-final'), id, 'report_final_pdf');
});

app.get('/api/classes/:id/report-statistic.pdf', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  streamPdf(res, () => buildStatisticReportPdf(id), pdfFilename('raport-statistic'), id, 'report_statistic_pdf');
});

app.get('/api/classes/:id/report-orar.pdf', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  streamPdf(res, () => buildScheduleReportPdf(id), pdfFilename('orar'), id, 'report_schedule_pdf');
});

app.get('/api/classes/:id/report-structura-an.pdf', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  streamPdf(
    res,
    () => buildYearStructurePdf(id),
    pdfFilename('structura-an'),
    id,
    'report_year_structure_pdf',
  );
});

// JSON export -------------------------------------------------------------
app.get('/api/classes/:id/export.json', (req, res) => {
  const id = Number(req.params.id);
  const klass = db.prepare(`SELECT * FROM classes WHERE id = ?`).get(id);
  if (!klass) return res.status(404).json({ error: 'not_found' });
  const periods = db.prepare(`SELECT * FROM year_periods WHERE class_id = ?`).all(id);
  const subjects = db.prepare(`SELECT * FROM subjects WHERE class_id = ?`).all(id) as { id: number }[];
  const subjIds = subjects.map((s) => s.id);
  const grades = subjIds.length
    ? db
        .prepare(
          `SELECT * FROM grades WHERE subject_id IN (${subjIds.map(() => '?').join(',')})`,
        )
        .all(...subjIds)
    : [];
  const absences = subjIds.length
    ? db
        .prepare(
          `SELECT * FROM absences WHERE subject_id IN (${subjIds.map(() => '?').join(',')})`,
        )
        .all(...subjIds)
    : [];
  const schedules = db.prepare(`SELECT * FROM schedules WHERE class_id = ?`).all(id) as { id: number }[];
  const schedIds = schedules.map((s) => s.id);
  const entries = schedIds.length
    ? db
        .prepare(
          `SELECT * FROM schedule_entries WHERE schedule_id IN (${schedIds.map(() => '?').join(',')})`,
        )
        .all(...schedIds)
    : [];

  const filename = pdfFilename('export-clasa').replace('.pdf', '.json');
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.json({
    exported_at: new Date().toISOString(),
    class: klass,
    periods,
    subjects,
    grades,
    absences,
    schedules,
    schedule_entries: entries,
  });
  audit({ action: 'export', entity: 'class_json', classId: id });
});

app.get('/api/export.json', (_req, res) => {
  const classes = db.prepare(`SELECT * FROM classes`).all();
  const periods = db.prepare(`SELECT * FROM year_periods`).all();
  const subjects = db.prepare(`SELECT * FROM subjects`).all();
  const grades = db.prepare(`SELECT * FROM grades`).all();
  const absences = db.prepare(`SELECT * FROM absences`).all();
  const schedules = db.prepare(`SELECT * FROM schedules`).all();
  const entries = db.prepare(`SELECT * FROM schedule_entries`).all();
  const auditRows = db.prepare(`SELECT * FROM audit_log ORDER BY id DESC LIMIT 5000`).all();

  const filename = `arhiva-export-${new Date().toISOString().slice(0, 10)}.json`;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.json({
    exported_at: new Date().toISOString(),
    classes,
    periods,
    subjects,
    grades,
    absences,
    schedules,
    schedule_entries: entries,
    audit_log: auditRows,
  });
  audit({ action: 'export', entity: 'all_json' });
});

// BACKUP / RESTORE --------------------------------------------------------
app.get('/api/backup/export', (_req, res) => {
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="archive-${Date.now()}.db"`);
  const data = fs.readFileSync(DB_FILE);
  res.end(data);
  audit({ action: 'export', entity: 'database' });
});

app.post('/api/backup/import', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'no_file' });
  const buf = req.file.buffer;
  if (!buf || buf.length < 100 || buf.slice(0, 16).toString() !== 'SQLite format 3\0') {
    return res.status(400).json({ error: 'not_sqlite' });
  }
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  fs.copyFileSync(DB_FILE, path.join(BACKUP_DIR, `pre-import-${ts}.db`));
  fs.writeFileSync(DB_FILE, buf);
  res.json({ ok: true, restartRequired: true });
});

app.get('/api/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));

const PORT = Number(process.env.PORT) || 5174;
app.listen(PORT, () => {
  console.log(`Arhiva Note backend ascultă pe http://localhost:${PORT}`);
});
