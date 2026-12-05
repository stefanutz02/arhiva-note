import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, KlassDetail, Schedule, ScheduleEntryFull, SubjectStats } from '../lib/api';
import { Modal } from '../components/Modal';
import { DateInput, isoToRo } from '../components/DateInput';
import { NumberInput } from '../components/NumberInput';
import { TimeInput, isValidTime } from '../components/TimeInput';
import { Icon } from '../components/Icon';
import { confirmDialog, toast } from '../lib/dialogs';
import { PageSkeleton } from '../components/ui';

const CLASS_OPTIONS = ['Clasa a IX-a', 'Clasa a X-a', 'Clasa a XI-a', 'Clasa a XII-a'];

function parseYears(schoolYear: string): { start: number; end: number } {
  const m = schoolYear.match(/(\d{4}).*?(\d{4})/);
  if (m) return { start: Number(m[1]), end: Number(m[2]) };
  const y = new Date().getFullYear();
  return { start: y, end: y + 1 };
}

export function ClassSettings() {
  const { id } = useParams();
  const classId = Number(id);
  const nav = useNavigate();

  const [klass, setKlass] = useState<KlassDetail | null>(null);
  const [subjects, setSubjects] = useState<SubjectStats[]>([]);
  const [editingSubject, setEditingSubject] = useState<SubjectStats | null>(null);
  const [newSubject, setNewSubject] = useState(false);

  const load = async () => {
    const [k, s] = await Promise.all([api.classes.get(classId), api.classes.subjects(classId)]);
    setKlass(k);
    setSubjects(s);
  };

  useEffect(() => {
    load();
  }, [classId]);

  if (!klass) return <PageSkeleton />;

  const years = parseYears(klass.school_year);
  const isClosed = !!klass.closed_at;
  if (isClosed) {
    return (
      <>
        <div className="page-header">
          <div>
            <h1>Setări clasă</h1>
            <div className="sub">{klass.name} · {klass.school_year}</div>
          </div>
          <button className="btn" onClick={() => nav(`/clase/${classId}`)}><Icon name="arrowLeft" size={16} /> Înapoi</button>
        </div>
        <div className="card" style={{ background: 'var(--warning-soft)', borderColor: 'var(--warning)' }}>
          <Icon name="lock" size={16} style={{ display: 'inline', verticalAlign: -3, marginRight: 8 }} />Anul școlar e închis, așa că setările nu se pot modifica. Redeschide anul din pagina clasei.
        </div>
      </>
    );
  }

  const saveClass = async () => {
    await api.classes.update(classId, {
      name: klass.name,
      profile: klass.profile,
      school_year: klass.school_year,
      student_name: klass.student_name,
      student_cnp: klass.student_cnp,
      student_school: klass.student_school,
      head_teacher: klass.head_teacher,
    });
    window.dispatchEvent(new Event('classes:updated'));
    await load();
    toast('Modificările au fost salvate.');
  };

  const removeClass = async () => {
    if (!(await confirmDialog({ title: 'Ștergi această clasă cu toate datele?', danger: true }))) return;
    await api.classes.remove(classId);
    window.dispatchEvent(new Event('classes:updated'));
    nav('/');
  };

  const updateYears = (start: number | '', end: number | '') => {
    if (typeof start !== 'number' || typeof end !== 'number') return;
    setKlass({ ...klass, school_year: `${start}-${end}` });
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Setări clasă</h1>
          <div className="sub">{klass.name} · {klass.school_year}</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => nav(`/clase/${classId}`)}><Icon name="arrowLeft" size={16} /> Înapoi</button>
          <button className="btn btn-danger" onClick={removeClass}>Șterge clasa</button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="section-title">Date generale</div>
        <div className="grid cols-2">
          <div className="field">
            <label>Clasa</label>
            <select
              className="select"
              value={klass.name}
              onChange={(e) => setKlass({ ...klass, name: e.target.value })}
            >
              {[...new Set([klass.name, ...CLASS_OPTIONS])].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Profil</label>
            <input
              className="input"
              value={klass.profile ?? ''}
              onChange={(e) => setKlass({ ...klass, profile: e.target.value })}
            />
          </div>
          <div className="field">
            <label>An școlar - început</label>
            <NumberInput value={years.start} onChange={(v) => updateYears(v, years.end)} min={2000} max={2100} />
          </div>
          <div className="field">
            <label>An școlar - sfârșit</label>
            <NumberInput value={years.end} onChange={(v) => updateYears(years.start, v)} min={2000} max={2100} />
          </div>
        </div>

        <div className="section-title" style={{ marginTop: 12 }}>Elev</div>
        <div className="field">
          <label>Nume</label>
          <input
            className="input"
            value={klass.student_name}
            onChange={(e) => setKlass({ ...klass, student_name: e.target.value })}
          />
        </div>
        <div className="grid cols-2">
          <div className="field">
            <label>CNP</label>
            <input
              className="input"
              value={klass.student_cnp ?? ''}
              onChange={(e) => setKlass({ ...klass, student_cnp: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Școală</label>
            <input
              className="input"
              value={klass.student_school ?? ''}
              onChange={(e) => setKlass({ ...klass, student_school: e.target.value })}
            />
          </div>
        </div>

        <div className="section-title" style={{ marginTop: 12 }}>Diriginte</div>
        <div className="field">
          <label>Nume diriginte (se sincronizează automat la PURTARE)</label>
          <input
            className="input"
            value={klass.head_teacher ?? ''}
            onChange={(e) => setKlass({ ...klass, head_teacher: e.target.value })}
          />
        </div>

        <div className="modal-actions">
          <button className="btn btn-primary" onClick={saveClass}>Salvează</button>
        </div>
      </div>

      <div
        className="card"
        style={{
          marginBottom: 20,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
        }}
      >
        <div>
          <div style={{ fontWeight: 600 }}>Structura anului școlar</div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {klass.periods.length} perioade definite. Gestionează module, vacanțe, săptămâni speciale și sărbători legale pe pagina dedicată.
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => nav(`/clase/${classId}/structura`)}>
          Deschide structura
        </button>
      </div>

      <SchedulesSection classId={classId} subjects={subjects} />

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div className="section-title" style={{ margin: 0 }}>Materii</div>
          <button className="btn btn-sm btn-primary" onClick={() => setNewSubject(true)}><Icon name="plus" size={16} /> Adaugă</button>
        </div>
        <table>
          <thead>
            <tr><th>Materie</th><th>Profesor</th><th>Ore/săpt</th><th>Min. note</th><th></th></tr>
          </thead>
          <tbody>
            {subjects.map((s) => (
              <tr key={s.id}>
                <td>
                  <strong>{s.name}</strong>
                  {s.name === 'PURTARE' && (
                    <span className="badge info" style={{ marginLeft: 8 }}>diriginte</span>
                  )}
                </td>
                <td>{s.teacher || '—'}</td>
                <td>{s.hours_per_week}</td>
                <td>{s.minRequired}</td>
                <td style={{ textAlign: 'right' }}>
                  <button className="btn btn-sm btn-ghost btn-icon" aria-label="Editează" title="Editează" onClick={() => setEditingSubject(s)}><Icon name="pencil" size={16} /></button>
                  <button className="btn btn-sm btn-ghost btn-icon danger" aria-label="Șterge" title="Șterge"
                    onClick={async () => {
                      if (await confirmDialog({ title: `Ștergi materia ${s.name}?`, danger: true })) {
                        await api.subjects.remove(s.id);
                        load();
                      }
                    }}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(editingSubject || newSubject) && (
        <SubjectModal
          subject={editingSubject}
          isPurtare={editingSubject?.name === 'PURTARE'}
          onClose={() => {
            setEditingSubject(null);
            setNewSubject(false);
          }}
          onSave={async (data) => {
            if (editingSubject) await api.subjects.update(editingSubject.id, data);
            else await api.classes.addSubject(classId, data);
            load();
            setEditingSubject(null);
            setNewSubject(false);
          }}
        />
      )}
    </>
  );
}

export const DAY_OPTIONS = [
  { v: 1, name: 'Luni' },
  { v: 2, name: 'Marți' },
  { v: 3, name: 'Miercuri' },
  { v: 4, name: 'Joi' },
  { v: 5, name: 'Vineri' },
  { v: 6, name: 'Sâmbătă' },
  { v: 7, name: 'Duminică' },
];

function SubjectModal({
  subject,
  isPurtare,
  onClose,
  onSave,
}: {
  subject: SubjectStats | null;
  isPurtare: boolean;
  onClose: () => void;
  onSave: (d: { name: string; teacher: string; hours_per_week: number }) => void;
}) {
  const [name, setName] = useState(subject?.name ?? '');
  const [teacher, setTeacher] = useState(subject?.teacher ?? '');
  const [hours, setHours] = useState<number | ''>(isPurtare ? 1 : subject?.hours_per_week ?? 2);

  const minNotes = isPurtare ? 5 : (typeof hours === 'number' ? hours : 1) + 3;

  return (
    <Modal title={subject ? 'Modifică materie' : 'Materie nouă'} onClose={onClose}>
      <div className="field">
        <label>Denumire</label>
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={isPurtare}
        />
        {isPurtare && (
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            PURTARE este fixă: 1 oră dirigenție/săpt, minim 5 note (câte una pe modul).
          </div>
        )}
      </div>
      <div className="field">
        <label>Profesor</label>
        <input className="input" value={teacher ?? ''} onChange={(e) => setTeacher(e.target.value)} />
      </div>
      <div className="field">
        <label>Ore pe săptămână</label>
        <NumberInput
          value={isPurtare ? 1 : hours}
          onChange={setHours}
          min={1}
          max={10}
          disabled={isPurtare}
        />
        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
          Minim necesar de note = {minNotes}
          {isPurtare && ' (fix, câte una pe modul)'}
        </div>
      </div>

      <div
        style={{
          padding: 10,
          marginTop: 12,
          background: 'var(--bg)',
          borderRadius: 8,
          fontSize: 12,
          color: 'var(--text-muted)',
        }}
      >
        ℹ️ Orarul nu mai se setează aici. Mergi la secțiunea „Orare actualizate" din această pagină.
      </div>

      <div className="modal-actions">
        <button className="btn" onClick={onClose}>Închide</button>
        <button
          className="btn btn-primary"
          onClick={() =>
            onSave({
              name,
              teacher: teacher ?? '',
              hours_per_week: isPurtare ? 1 : typeof hours === 'number' ? hours : 1,
            })
          }
        >
          Salvează
        </button>
      </div>
    </Modal>
  );
}

// ─── Schedules section ─────────────────────────────────────────────────
export function SchedulesSection({
  classId,
  subjects,
}: {
  classId: number;
  subjects: SubjectStats[];
}) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftStart, setDraftStart] = useState('');

  const load = async () => {
    const s = await api.schedule.listSchedules(classId);
    setSchedules(s);
    if (s.length > 0 && openId === null) setOpenId(s[0].id);
  };

  useEffect(() => {
    load();
  }, [classId]);

  const create = async () => {
    if (!draftName || !draftStart) return;
    const { id } = await api.schedule.createSchedule(classId, {
      name: draftName,
      start_date: draftStart,
    });
    setDraftName('');
    setDraftStart('');
    setShowCreate(false);
    setOpenId(id);
    load();
  };

  const remove = async (id: number) => {
    if (!(await confirmDialog({ title: 'Ștergi acest orar și toate intervalele lui?', danger: true }))) return;
    await api.schedule.deleteSchedule(id);
    if (openId === id) setOpenId(null);
    load();
  };

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div className="section-title" style={{ margin: 0 }}>Orare actualizate</div>
        <button className="btn btn-sm btn-primary" onClick={() => setShowCreate(true)}>
          <Icon name="plus" size={16} /> Orar nou
        </button>
      </div>

      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10 }}>
        Orarul cu cea mai recentă dată de început (≤ ziua curentă) este orarul activ.
      </div>

      {schedules.length === 0 ? (
        <div className="empty">Niciun orar definit.</div>
      ) : (
        <div className="list">
          {schedules.map((s) => {
            const open = openId === s.id;
            return (
              <div
                key={s.id}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  background: 'var(--bg-elev)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 14px',
                    cursor: 'pointer',
                  }}
                  onClick={() => setOpenId(open ? null : s.id)}
                >
                  <div>
                    <strong>{s.name}</strong>
                    <span style={{ marginLeft: 10, color: 'var(--text-muted)', fontSize: 12 }}>
                      începe {isoToRo(s.start_date)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                    <button className="btn btn-sm btn-ghost btn-icon danger" aria-label="Șterge" title="Șterge"
                      onClick={(e) => {
                        e.stopPropagation();
                        remove(s.id);
                      }}
                    >
                      <Icon name="trash" size={16} />
                    </button>
                    <span style={{ color: 'var(--text-muted)', display: 'grid', transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 200ms var(--ease-out)' }}>
                      <Icon name="chevronRight" size={16} />
                    </span>
                  </div>
                </div>
                {open && <ScheduleEditor scheduleId={s.id} subjects={subjects} />}
              </div>
            );
          })}
        </div>
      )}

      {showCreate && (
        <Modal title="Orar nou" onClose={() => setShowCreate(false)}>
          <div className="field">
            <label>Nume</label>
            <input
              className="input"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="ex: Orar semestrul 2"
            />
          </div>
          <div className="field">
            <label>Data de începere (zz.ll.aaaa)</label>
            <DateInput value={draftStart} onChange={setDraftStart} />
          </div>
          <div className="modal-actions">
            <button className="btn" onClick={() => setShowCreate(false)}>Anulează</button>
            <button
              className="btn btn-primary"
              onClick={create}
              disabled={!draftName || !draftStart}
            >
              Creează
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ScheduleEditor({
  scheduleId,
  subjects,
}: {
  scheduleId: number;
  subjects: SubjectStats[];
}) {
  const [entries, setEntries] = useState<ScheduleEntryFull[]>([]);
  const [day, setDay] = useState(1);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [subjectId, setSubjectId] = useState<number | ''>('');
  const [useAlt, setUseAlt] = useState(false);
  const [altSubjectId, setAltSubjectId] = useState<number | ''>('');

  const load = async () => {
    setEntries(await api.schedule.listEntries(scheduleId));
  };

  useEffect(() => {
    load();
  }, [scheduleId]);

  const add = async () => {
    if (typeof subjectId !== 'number') {
      toast('Selectează o materie.', 'error');
      return;
    }
    if (!isValidTime(start) || !isValidTime(end)) {
      toast('Format oră invalid (HH:MM).', 'error');
      return;
    }
    if (start >= end) {
      toast('Ora de început trebuie să fie înainte de ora de sfârșit.', 'error');
      return;
    }
    if (useAlt && typeof altSubjectId !== 'number') {
      toast('Selectează a doua materie pentru alternanță.', 'error');
      return;
    }
    await api.schedule.addEntry(scheduleId, {
      subject_id: subjectId,
      alt_subject_id: useAlt ? (altSubjectId as number) : null,
      day_of_week: day,
      start_time: start,
      end_time: end,
    });
    setStart('');
    setEnd('');
    setSubjectId('');
    setAltSubjectId('');
    setUseAlt(false);
    load();
  };

  const remove = async (id: number) => {
    await api.schedule.deleteEntry(id);
    load();
  };

  return (
    <div style={{ padding: '0 14px 14px 14px', borderTop: '1px solid var(--border)' }}>
      <div
        className="grid"
        style={{ gridTemplateColumns: '1fr 1fr 1fr 1.4fr', gap: 8, marginTop: 10, marginBottom: 8 }}
      >
        <div className="field" style={{ margin: 0 }}>
          <label>Ziua</label>
          <select className="select" value={day} onChange={(e) => setDay(Number(e.target.value))}>
            {DAY_OPTIONS.map((d) => (
              <option key={d.v} value={d.v}>{d.name}</option>
            ))}
          </select>
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>De la</label>
          <TimeInput value={start} onChange={setStart} />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Până la</label>
          <TimeInput value={end} onChange={setEnd} />
        </div>
        <div className="field" style={{ margin: 0 }}>
          <label>Materia</label>
          <select
            className="select"
            value={subjectId}
            onChange={(e) =>
              setSubjectId(e.target.value === '' ? '' : Number(e.target.value))
            }
          >
            <option value="">— alege —</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer', marginBottom: 8 }}>
        <input
          type="checkbox"
          checked={useAlt}
          onChange={(e) => setUseAlt(e.target.checked)}
        />
        <span style={{ fontSize: 13 }}>
          Alternează cu altă materie (S1, S3, S5… = materia 1 · S2, S4, S6… = materia 2)
        </span>
      </label>

      {useAlt && (
        <div className="field" style={{ marginBottom: 10 }}>
          <label>A doua materie (săptămâni impare în alternanță)</label>
          <select
            className="select"
            value={altSubjectId}
            onChange={(e) =>
              setAltSubjectId(e.target.value === '' ? '' : Number(e.target.value))
            }
          >
            <option value="">— alege —</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      )}

      <button className="btn btn-sm btn-primary" onClick={add}><Icon name="plus" size={16} /> Adaugă interval</button>

      {entries.length > 0 && (
        <table style={{ marginTop: 10 }}>
          <thead>
            <tr>
              <th>Ziua</th>
              <th>Interval</th>
              <th>Materia</th>
              <th>Alternează cu</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td>{DAY_OPTIONS.find((d) => d.v === e.day_of_week)?.name ?? e.day_of_week}</td>
                <td>
                  {e.start_time} – {e.end_time}
                </td>
                <td><strong>{e.subject_name}</strong></td>
                <td>
                  {e.alt_subject_name ? (
                    <span className="badge info">{e.alt_subject_name}</span>
                  ) : (
                    '—'
                  )}
                </td>
                <td style={{ textAlign: 'right' }}>
                  <button className="btn btn-sm btn-ghost btn-icon danger" aria-label="Șterge" title="Șterge" onClick={() => remove(e.id)}><Icon name="trash" size={16} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
