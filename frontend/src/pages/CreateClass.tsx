import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { DateInput, isoToRo } from '../components/DateInput';
import { NumberInput } from '../components/NumberInput';
import { YearCalendar, PERIOD_META } from '../components/YearCalendar';
import { Icon } from '../components/Icon';
import { toast } from '../lib/dialogs';

type PeriodDraft = {
  kind: string;
  name: string;
  start_date: string;
  end_date: string;
};

type SubjectDraft = {
  name: string;
  teacher: string;
  hours_per_week: number;
};

const CLASS_OPTIONS = ['Clasa a IX-a', 'Clasa a X-a', 'Clasa a XI-a', 'Clasa a XII-a'];
const DEFAULT_PROFILE = 'ȘTIINȚE ALE NATURII';

export function CreateClass() {
  const nav = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [klassName, setKlassName] = useState(CLASS_OPTIONS[1]);
  const [yearStart, setYearStart] = useState<number | ''>('');
  const [yearEnd, setYearEnd] = useState<number | ''>('');
  const [studentName, setStudentName] = useState('');
  const [studentCnp, setStudentCnp] = useState('');
  const [studentSchool, setStudentSchool] = useState('');
  const [headTeacher, setHeadTeacher] = useState('');

  const [periods, setPeriods] = useState<PeriodDraft[]>([]);
  const [draftPeriod, setDraftPeriod] = useState<PeriodDraft>({
    kind: 'module',
    name: '',
    start_date: '',
    end_date: '',
  });

  const [subjects, setSubjects] = useState<SubjectDraft[]>([]);
  const [draftSubject, setDraftSubject] = useState<SubjectDraft>({
    name: '',
    teacher: '',
    hours_per_week: 2,
  });

  const [busy, setBusy] = useState(false);

  const purtareSubject: SubjectDraft = {
    name: 'PURTARE',
    teacher: headTeacher,
    hours_per_week: 1,
  };

  const allSubjects = useMemo(
    () => [purtareSubject, ...subjects.filter((s) => s.name.toUpperCase() !== 'PURTARE')],
    [subjects, headTeacher],
  );

  const canNext1 =
    klassName && yearStart && yearEnd && Number(yearEnd) > Number(yearStart) && studentName;
  const canNext2 = periods.length > 0;
  const canSubmit = headTeacher && subjects.length > 0;

  const addPeriod = () => {
    if (!draftPeriod.name || !draftPeriod.start_date || !draftPeriod.end_date) return;
    if (draftPeriod.start_date > draftPeriod.end_date) {
      toast('Data început trebuie să fie înainte de data sfârșit.', 'error');
      return;
    }
    setPeriods((p) => [...p, draftPeriod]);
    setDraftPeriod({ kind: draftPeriod.kind, name: '', start_date: '', end_date: '' });
  };

  const removePeriod = (i: number) => setPeriods((p) => p.filter((_, idx) => idx !== i));

  const addSubject = () => {
    if (!draftSubject.name) return;
    if (draftSubject.name.toUpperCase() === 'PURTARE') {
      toast('PURTARE este adăugată automat din numele dirigintelui (1 oră dirigenție/săpt, minim 5 note — una pe modul).', 'error');
      return;
    }
    setSubjects((s) => [...s, draftSubject]);
    setDraftSubject({ name: '', teacher: '', hours_per_week: 2 });
  };

  const removeSubject = (i: number) => setSubjects((s) => s.filter((_, idx) => idx !== i));

  const submit = async () => {
    setBusy(true);
    try {
      const { id } = await api.classes.create({
        name: klassName,
        profile: DEFAULT_PROFILE,
        school_year: `${yearStart}-${yearEnd}`,
        student_name: studentName,
        student_cnp: studentCnp,
        student_school: studentSchool,
        head_teacher: headTeacher,
        periods,
        subjects: allSubjects,
      });
      window.dispatchEvent(new Event('classes:updated'));
      nav(`/clase/${id}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Clasă nouă</h1>
          <div className="sub">Configurare ghidată în 3 pași.</div>
        </div>
      </div>

      <div className="wizard-steps">
        <div className={`wizard-step ${step === 1 ? 'active' : step > 1 ? 'done' : ''}`}>
          <span className="num">1</span> Date generale
        </div>
        <div className={`wizard-step ${step === 2 ? 'active' : step > 2 ? 'done' : ''}`}>
          <span className="num">2</span> Structură an
        </div>
        <div className={`wizard-step ${step === 3 ? 'active' : ''}`}>
          <span className="num">3</span> Materii
        </div>
      </div>

      {step === 1 && (
        <div className="card">
          <div className="section-title">Clasa</div>
          <div className="grid cols-2">
            <div className="field">
              <label>Clasa</label>
              <select
                className="select"
                value={klassName}
                onChange={(e) => setKlassName(e.target.value)}
              >
                {CLASS_OPTIONS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Profil (auto)</label>
              <input className="input" value={DEFAULT_PROFILE} disabled />
            </div>
            <div className="field">
              <label>An școlar - început</label>
              <NumberInput
                value={yearStart}
                onChange={setYearStart}
                min={2000}
                max={2100}
                placeholder="2025"
              />
            </div>
            <div className="field">
              <label>An școlar - sfârșit</label>
              <NumberInput
                value={yearEnd}
                onChange={setYearEnd}
                min={2000}
                max={2100}
                placeholder="2026"
              />
            </div>
          </div>

          <div className="section-title" style={{ marginTop: 18 }}>Elev</div>
          <div className="field">
            <label>Nume</label>
            <input className="input" value={studentName} onChange={(e) => setStudentName(e.target.value)} />
          </div>
          <div className="grid cols-2">
            <div className="field">
              <label>CNP</label>
              <input className="input" value={studentCnp} onChange={(e) => setStudentCnp(e.target.value)} />
            </div>
            <div className="field">
              <label>Școală</label>
              <input
                className="input"
                value={studentSchool}
                onChange={(e) => setStudentSchool(e.target.value)}
              />
            </div>
          </div>

          <div className="section-title" style={{ marginTop: 18 }}>Diriginte</div>
          <div className="field">
            <label>Nume diriginte (se completează automat la PURTARE)</label>
            <input
              className="input"
              value={headTeacher}
              onChange={(e) => setHeadTeacher(e.target.value)}
              placeholder="ex: PROF. POPESCU MARIA"
            />
          </div>

          <div className="modal-actions">
            <button className="btn" onClick={() => nav(-1)}>Anulează</button>
            <button
              className="btn btn-primary"
              disabled={!canNext1}
              onClick={() => setStep(2)}
            >
              Continuă
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <>
          <div className="card" style={{ marginBottom: 18 }}>
            <div className="section-title">Adaugă perioadă</div>
            <div className="grid cols-4">
              <div className="field">
                <label>Tip</label>
                <select
                  className="select"
                  value={draftPeriod.kind}
                  onChange={(e) =>
                    setDraftPeriod({ ...draftPeriod, kind: e.target.value })
                  }
                >
                  {Object.entries(PERIOD_META).map(([k, m]) => (
                    <option key={k} value={k}>{m.label}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Nume</label>
                <input
                  className="input"
                  value={draftPeriod.name}
                  onChange={(e) => setDraftPeriod({ ...draftPeriod, name: e.target.value })}
                  placeholder="ex: Modulul 1"
                />
              </div>
              <div className="field">
                <label>Data început (zz.ll.aaaa)</label>
                <DateInput
                  value={draftPeriod.start_date}
                  onChange={(iso) => setDraftPeriod({ ...draftPeriod, start_date: iso })}
                />
              </div>
              <div className="field">
                <label>Data sfârșit (zz.ll.aaaa)</label>
                <DateInput
                  value={draftPeriod.end_date}
                  onChange={(iso) => setDraftPeriod({ ...draftPeriod, end_date: iso })}
                />
              </div>
            </div>
            <button className="btn btn-primary" onClick={addPeriod}><Icon name="plus" size={16} /> Adaugă perioadă</button>
          </div>

          {periods.length > 0 && (
            <div className="card" style={{ marginBottom: 18 }}>
              <div className="section-title">Perioade introduse ({periods.length})</div>
              <table>
                <thead>
                  <tr>
                    <th>Tip</th>
                    <th>Nume</th>
                    <th>Început</th>
                    <th>Sfârșit</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {periods.map((p, i) => {
                    const meta = PERIOD_META[p.kind];
                    return (
                      <tr key={i}>
                        <td>
                          <span
                            className="badge"
                            style={{ background: meta?.bg, color: meta?.color }}
                          >
                            {meta?.label ?? p.kind}
                          </span>
                        </td>
                        <td>{p.name}</td>
                        <td>{isoToRo(p.start_date)}</td>
                        <td>{isoToRo(p.end_date)}</td>
                        <td style={{ textAlign: 'right' }}>
                          <button className="btn btn-sm btn-ghost btn-icon danger" aria-label="Șterge" title="Șterge" onClick={() => removePeriod(i)}>
                            <Icon name="trash" size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="card" style={{ marginBottom: 18 }}>
            <div className="section-title">
              Calendar an școlar {yearStart}-{yearEnd}
            </div>
            <YearCalendar
              startYear={Number(yearStart) || new Date().getFullYear()}
              endYear={Number(yearEnd) || new Date().getFullYear() + 1}
              periods={periods}
            />
          </div>

          <div className="modal-actions">
            <button className="btn" onClick={() => setStep(1)}><Icon name="arrowLeft" size={16} /> Înapoi</button>
            <button className="btn btn-primary" disabled={!canNext2} onClick={() => setStep(3)}>
              Continuă
            </button>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <div className="card" style={{ marginBottom: 18 }}>
            <div className="section-title">Adaugă materie</div>
            <div className="grid cols-4">
              <div className="field" style={{ gridColumn: 'span 2' }}>
                <label>Materie</label>
                <input
                  className="input"
                  value={draftSubject.name}
                  onChange={(e) =>
                    setDraftSubject({ ...draftSubject, name: e.target.value.toUpperCase() })
                  }
                  placeholder="ex: MATEMATICĂ"
                />
              </div>
              <div className="field">
                <label>Profesor</label>
                <input
                  className="input"
                  value={draftSubject.teacher}
                  onChange={(e) => setDraftSubject({ ...draftSubject, teacher: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Ore/săpt</label>
                <NumberInput
                  value={draftSubject.hours_per_week}
                  onChange={(v) =>
                    setDraftSubject({
                      ...draftSubject,
                      hours_per_week: typeof v === 'number' ? v : 1,
                    })
                  }
                  min={1}
                  max={10}
                />
              </div>
            </div>
            <button className="btn btn-primary" onClick={addSubject}><Icon name="plus" size={16} /> Adaugă materie</button>
          </div>

          <div className="card">
            <div className="section-title">Materii ({allSubjects.length})</div>
            <table>
              <thead>
                <tr>
                  <th>Materie</th>
                  <th>Profesor</th>
                  <th>Ore/săpt</th>
                  <th>Min. note</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>PURTARE</strong>
                    <span className="badge info" style={{ marginLeft: 8 }}>auto</span>
                  </td>
                  <td>{headTeacher || <em style={{ color: 'var(--text-muted)' }}>(diriginte)</em>}</td>
                  <td>1</td>
                  <td>5</td>
                  <td />
                </tr>
                {subjects.map((s, i) => (
                  <tr key={i}>
                    <td><strong>{s.name}</strong></td>
                    <td>{s.teacher || '—'}</td>
                    <td>{s.hours_per_week}</td>
                    <td>{s.hours_per_week + 3}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn btn-sm btn-ghost btn-icon danger" aria-label="Șterge" title="Șterge" onClick={() => removeSubject(i)}><Icon name="trash" size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="modal-actions">
            <button className="btn" onClick={() => setStep(2)}><Icon name="arrowLeft" size={16} /> Înapoi</button>
            <button
              className="btn btn-primary"
              disabled={!canSubmit || busy}
              onClick={submit}
            >
              {busy ? 'Se creează…' : 'Creează clasa'}
            </button>
          </div>
        </>
      )}
    </>
  );
}
