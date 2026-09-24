import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DATA_DIR = path.resolve(__dirname, '..', '..', 'data');
const BACKUP_DIR = path.resolve(__dirname, '..', '..', 'backups');
export const DB_FILE = path.join(DATA_DIR, 'archive.db');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });

export const db = new Database(DB_FILE);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  profile TEXT,
  school_year TEXT NOT NULL,
  student_name TEXT NOT NULL,
  student_cnp TEXT,
  student_school TEXT,
  head_teacher TEXT,
  created_at TEXT DEFAULT (datetime('now', 'localtime')),
  updated_at TEXT DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS year_periods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  ord INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  teacher TEXT,
  hours_per_week INTEGER NOT NULL DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS grades (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER NOT NULL,
  value INTEGER NOT NULL CHECK (value BETWEEN 1 AND 10),
  date TEXT NOT NULL,
  note TEXT,
  created_at TEXT DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS absences (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  reason TEXT,
  motivated INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id INTEGER,
  class_id INTEGER,
  old_value TEXT,
  new_value TEXT
);

CREATE TABLE IF NOT EXISTS schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS schedule_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER NOT NULL,
  day_of_week INTEGER NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  schedule_id INTEGER,
  alt_subject_id INTEGER,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE CASCADE,
  FOREIGN KEY (alt_subject_id) REFERENCES subjects(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_grades_subject ON grades(subject_id);
CREATE INDEX IF NOT EXISTS idx_absences_subject ON absences(subject_id);
CREATE INDEX IF NOT EXISTS idx_subjects_class ON subjects(class_id);
CREATE INDEX IF NOT EXISTS idx_periods_class ON year_periods(class_id);
CREATE INDEX IF NOT EXISTS idx_audit_ts ON audit_log(ts);
CREATE INDEX IF NOT EXISTS idx_schedule_subject ON schedule_entries(subject_id);
CREATE INDEX IF NOT EXISTS idx_schedules_class ON schedules(class_id);

CREATE TABLE IF NOT EXISTS homeworks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  class_id INTEGER NOT NULL,
  subject_id INTEGER,
  kind TEXT NOT NULL DEFAULT 'homework',
  title TEXT NOT NULL,
  description TEXT,
  deadline TEXT NOT NULL,
  archived INTEGER NOT NULL DEFAULT 0,
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS lessons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  description TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS attachments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_type TEXT NOT NULL,
  owner_id INTEGER NOT NULL,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  data BLOB NOT NULL,
  created_at TEXT DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_homeworks_class ON homeworks(class_id);
CREATE INDEX IF NOT EXISTS idx_lessons_subject ON lessons(subject_id);
CREATE INDEX IF NOT EXISTS idx_attachments_owner ON attachments(owner_type, owner_id);
`);

// Migrations for legacy databases
const periodsTable = db
  .prepare(`SELECT sql FROM sqlite_master WHERE type='table' AND name='year_periods'`)
  .get() as { sql: string } | undefined;
if (periodsTable && periodsTable.sql.includes("CHECK (kind IN ('module','vacation'))")) {
  db.exec(`
    CREATE TABLE year_periods_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      name TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      ord INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
    );
    INSERT INTO year_periods_new SELECT * FROM year_periods;
    DROP TABLE year_periods;
    ALTER TABLE year_periods_new RENAME TO year_periods;
    CREATE INDEX IF NOT EXISTS idx_periods_class ON year_periods(class_id);
  `);
}

const classesCols = db.prepare(`PRAGMA table_info(classes)`).all() as { name: string }[];
if (!classesCols.find((c) => c.name === 'head_teacher')) {
  db.exec(`ALTER TABLE classes ADD COLUMN head_teacher TEXT`);
}
if (!classesCols.find((c) => c.name === 'closed_at')) {
  db.exec(`ALTER TABLE classes ADD COLUMN closed_at TEXT`);
}

const absencesCols = db.prepare(`PRAGMA table_info(absences)`).all() as { name: string }[];
if (!absencesCols.find((c) => c.name === 'justification_file')) {
  db.exec(`ALTER TABLE absences ADD COLUMN justification_file TEXT`);
}

const seCols = db.prepare(`PRAGMA table_info(schedule_entries)`).all() as { name: string }[];
if (!seCols.find((c) => c.name === 'schedule_id')) {
  db.exec(`ALTER TABLE schedule_entries ADD COLUMN schedule_id INTEGER`);
}
if (!seCols.find((c) => c.name === 'alt_subject_id')) {
  db.exec(`ALTER TABLE schedule_entries ADD COLUMN alt_subject_id INTEGER`);
}

// Index AFTER columns exist (safe to run unconditionally now)
db.exec(`CREATE INDEX IF NOT EXISTS idx_schedule_entries_sched ON schedule_entries(schedule_id)`);

// Migrations: homeworks kind + subject_id
const hwCols = db.prepare(`PRAGMA table_info(homeworks)`).all() as { name: string }[];
if (hwCols.length > 0) {
  if (!hwCols.find((c) => c.name === 'kind')) {
    db.exec(`ALTER TABLE homeworks ADD COLUMN kind TEXT NOT NULL DEFAULT 'homework'`);
  }
  if (!hwCols.find((c) => c.name === 'subject_id')) {
    db.exec(`ALTER TABLE homeworks ADD COLUMN subject_id INTEGER`);
  }
}

// For orphaned entries (no schedule_id), create a default schedule per class
const orphanClasses = db
  .prepare(
    `SELECT DISTINCT s.class_id FROM schedule_entries se
     JOIN subjects s ON s.id = se.subject_id
     WHERE se.schedule_id IS NULL`,
  )
  .all() as { class_id: number }[];
for (const { class_id } of orphanClasses) {
  const startRow = db
    .prepare(
      `SELECT MIN(start_date) AS start FROM year_periods
       WHERE class_id = ? AND kind = 'module'`,
    )
    .get(class_id) as { start: string | null };
  const start = startRow.start ?? new Date().toISOString().slice(0, 10);
  const info = db
    .prepare(`INSERT INTO schedules (class_id, name, start_date) VALUES (?, ?, ?)`)
    .run(class_id, 'Orar inițial', start);
  const newId = Number(info.lastInsertRowid);
  db.prepare(
    `UPDATE schedule_entries SET schedule_id = ?
     WHERE schedule_id IS NULL
       AND subject_id IN (SELECT id FROM subjects WHERE class_id = ?)`,
  ).run(newId, class_id);
}

export function autoBackup(): void {
  try {
    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    const out = path.join(BACKUP_DIR, `archive-auto-${ts}.db`);
    fs.copyFileSync(DB_FILE, out);

    const files = fs
      .readdirSync(BACKUP_DIR)
      .filter((f) => f.startsWith('archive-auto-'))
      .map((f) => ({ f, t: fs.statSync(path.join(BACKUP_DIR, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t);
    for (const old of files.slice(10)) {
      fs.unlinkSync(path.join(BACKUP_DIR, old.f));
    }
  } catch (e) {
    console.warn('Auto-backup failed:', e);
  }
}

export { BACKUP_DIR, DATA_DIR };
