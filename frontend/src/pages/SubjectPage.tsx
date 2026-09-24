import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  LineChart,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api, SubjectGrid, SubjectStats } from '../lib/api';
import { Modal } from '../components/Modal';
import { formatDateRo } from '../lib/format';
import { DateInput } from '../components/DateInput';
import { NumberInput } from '../components/NumberInput';
import { SessionsGrid } from '../components/SessionsGrid';

export function SubjectPage() {
  const { subjectId } = useParams();
  const sid = Number(subjectId);
  const nav = useNavigate();
  const [stats, setStats] = useState<SubjectStats | null>(null);
  const [grid, setGrid] = useState<SubjectGrid | null>(null);
  const [classClosed, setClassClosed] = useState(false);
  const [showGrade, setShowGrade] = useState(false);
  const [showAbs, setShowAbs] = useState(false);
  const [showMassMotivate, setShowMassMotivate] = useState(false);

  const load = async () => {
    const detail = await api.subjects.get(sid);
    const [all, g, klass] = await Promise.all([
      api.classes.subjects(detail.subject.class_id),
      api.sessions.forSubject(sid).catch(() => null),
      api.classes.get(detail.subject.class_id),
    ]);
    setStats(all.find((s) => s.id === sid) ?? null);
    setGrid(g);
    setClassClosed(!!klass.closed_at);
  };

  useEffect(() => {
    load();
  }, [sid]);

  const chartData = useMemo(() => {
    if (!stats) return [];
    return [...stats.grades]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((g) => ({ date: formatDateRo(g.date), value: g.value }));
  }, [stats]);

  if (!stats) return <div className="empty">Se încarcă…</div>;

  const progClass =
    stats.progress >= 1 ? 'success' : stats.progress >= 0.6 ? '' : stats.progress >= 0.3 ? 'warning' : 'danger';
  const riskColor =
    stats.risk.level === 'Scăzut' ? 'low' : stats.risk.level === 'Mediu' ? 'medium' : 'high';

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{stats.name}</h1>
          <div className="sub">
            {stats.teacher || 'fără profesor'} · {stats.hours_per_week} ore/săpt · min. {stats.minRequired} note
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => nav(`/clase/${stats.class_id}`)}>← Înapoi</button>
        </div>
      </div>

      {classClosed && (
        <div className="card" style={{ marginBottom: 14, background: 'var(--warning-soft)', borderColor: 'var(--warning)' }}>
          🔒 An școlar închis — adăugarea de note și absențe este dezactivată.
        </div>
      )}

      <div className="grid cols-4" style={{ marginBottom: 18 }}>
        <div className="card stat">
          <span className="label">Media curentă</span>
          <span className="value">{stats.gradeCount > 0 ? stats.average : '–'}</span>
          <span className="delta">neround: {stats.averageRaw.toFixed(2)}</span>
        </div>
        <div className="card stat">
          <span className="label">Progres note</span>
          <span className="value">{stats.gradeCount}/{stats.minRequired}</span>
          <div className={`progress ${progClass}`}>
            <div style={{ width: `${Math.min(stats.progress * 100, 100)}%` }} />
          </div>
        </div>
        <div className="card stat">
          <span className="label">Absențe</span>
          <span className="value">{stats.absences.length}</span>
          <span className="delta">
            <span className="badge success">{stats.absencesMotivated} M</span>{' '}
            <span className="badge danger">{stats.absencesUnmotivated} N</span>
          </span>
        </div>
        <div className={`card risk-card ${riskColor}`}>
          <span className="label" style={{ color: 'inherit', opacity: 0.8 }}>Risc ascultare</span>
          <span className="value">{stats.risk.level}</span>
          <span style={{ fontSize: 11 }}>{stats.risk.reason}</span>
        </div>
      </div>

      <div className="grid cols-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <div className="section-title">Evoluția notelor</div>
          {chartData.length === 0 ? (
            <div className="empty">Fără note încă.</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={11} />
                <YAxis domain={[1, 10]} stroke="var(--text-muted)" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--bg-elev)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                  }}
                />
                <Line type="monotone" dataKey="value" stroke="var(--accent)" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card">
          <div className="section-title">Sugestii</div>
          {stats.suggestions.gradeNeeded ? (
            <div className="suggestion">
              Pentru media <strong>{stats.suggestions.targetAverage}</strong> trebuie cel puțin nota{' '}
              <strong>{stats.suggestions.gradeNeeded}</strong>.
            </div>
          ) : (
            <div className="suggestion">
              Media maximă rotunjită posibilă cu o singură notă a fost deja atinsă.
            </div>
          )}
          <div className="section-title" style={{ marginTop: 14 }}>Simulare note viitoare</div>
          <div className="kv">
            {stats.suggestions.simulations.map((s) => (
              <div key={s.grade} style={{ display: 'contents' }}>
                <span className="k">Dacă iei {s.grade}:</span>
                <span className="v">media devine {s.average.toFixed(2)}</span>
              </div>
            ))}
          </div>
          <div style={{ borderTop: '1px solid var(--border)', marginTop: 12, paddingTop: 12 }}>
            <div className="section-title" style={{ margin: 0 }}>Predicție medie finală</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--accent)' }}>
              {stats.predictedFinal.toFixed(2)}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              bazat pe istoric, tendință și media actuală
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="section-title">Prezență la ore (grid săptămânal)</div>
        {grid ? (
          <SessionsGrid grid={grid} />
        ) : (
          <div className="empty" style={{ padding: 20 }}>
            Nu s-a putut încărca grila. Verifică structura anului școlar (trebuie cel puțin un modul).
          </div>
        )}
      </div>

      <div className="two-col">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div className="section-title" style={{ margin: 0 }}>Note</div>
            {!classClosed && (
              <button className="btn btn-sm btn-primary" onClick={() => setShowGrade(true)}>+ Adaugă notă</button>
            )}
          </div>
          {stats.grades.length === 0 ? (
            <div className="empty">Nicio notă încă.</div>
          ) : (
            <div className="list">
              {[...stats.grades]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((g) => (
                  <div className="list-item" key={g.id}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span className="grade-pill">
                        <span className="v">{g.value}</span> / {formatDateRo(g.date)}
                      </span>
                      {g.note && <span className="meta">{g.note}</span>}
                    </div>
                    {!classClosed && (
                      <div className="actions">
                        <button
                          className="btn btn-sm btn-ghost"
                          onClick={async () => {
                            if (confirm('Ștergi această notă?')) {
                              await api.grades.remove(g.id);
                              load();
                            }
                          }}
                        >
                          🗑
                        </button>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 6, flexWrap: 'wrap' }}>
            <div className="section-title" style={{ margin: 0 }}>Absențe</div>
            {!classClosed && (
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-sm" onClick={() => setShowMassMotivate(true)}>
                  ✓ Motivează în masă
                </button>
                <button className="btn btn-sm btn-primary" onClick={() => setShowAbs(true)}>+ Adaugă absență</button>
              </div>
            )}
          </div>
          {stats.absences.length === 0 ? (
            <div className="empty">Nicio absență.</div>
          ) : (
            <div className="list">
              {[...stats.absences]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((a) => (
                  <div className="list-item" key={a.id}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className={'absence-pill' + (a.motivated ? ' motivated' : '')}>
                        {formatDateRo(a.date)}
                      </span>
                      {a.reason && <span className="meta">{a.reason}</span>}
                    </div>
                    {!classClosed && (
                    <div className="actions">
                      <button
                        className="btn btn-sm"
                        onClick={async () => {
                          await api.absences.update(a.id, {
                            date: a.date,
                            reason: a.reason ?? '',
                            motivated: !a.motivated,
                          });
                          load();
                        }}
                      >
                        {a.motivated ? 'Demotivează' : 'Motivează'}
                      </button>
                      <button
                        className="btn btn-sm btn-ghost"
                        onClick={async () => {
                          if (confirm('Ștergi această absență?')) {
                            await api.absences.remove(a.id);
                            load();
                          }
                        }}
                      >
                        🗑
                      </button>
                    </div>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      {showGrade && (
        <GradeModal
          onClose={() => setShowGrade(false)}
          onSave={async (data) => {
            await api.subjects.addGrade(sid, data);
            setShowGrade(false);
            load();
          }}
        />
      )}

      {showAbs && (
        <AbsenceModal
          onClose={() => setShowAbs(false)}
          onSave={async (data) => {
            await api.subjects.addAbsence(sid, data);
            setShowAbs(false);
            load();
          }}
        />
      )}

      {showMassMotivate && (
        <MassMotivateModal
          onClose={() => setShowMassMotivate(false)}
          onSave={async (data) => {
            const result = await api.classes.massMotivate(sid, data);
            setShowMassMotivate(false);
            alert(`Motivat: ${result.updated} absențe.`);
            load();
          }}
        />
      )}
    </>
  );
}

function MassMotivateModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (d: { start_date: string; end_date: string; reason: string }) => void;
}) {
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [reason, setReason] = useState('');
  const [file, setFile] = useState<File | null>(null);

  return (
    <Modal title="Motivează absențe în masă" onClose={onClose}>
      <div className="grid cols-2">
        <div className="field">
          <label>Data început (zz.ll.aaaa)</label>
          <DateInput value={start} onChange={setStart} />
        </div>
        <div className="field">
          <label>Data sfârșit (zz.ll.aaaa)</label>
          <DateInput value={end} onChange={setEnd} />
        </div>
      </div>
      <div className="field">
        <label>Justificare</label>
        <textarea
          className="textarea"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="ex: Adeverință medicală nr. 1234/15.10.2025"
        />
      </div>
      <div className="field">
        <label>Document de susținere (opțional)</label>
        <input
          type="file"
          accept="image/*,application/pdf,.doc,.docx"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="input"
          style={{ padding: 6 }}
        />
        {file && (
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {file.name} ({Math.round(file.size / 1024)} KB) — încărcarea fișierului va fi adăugată ulterior; deocamdată doar justificarea text este salvată.
          </div>
        )}
      </div>
      <div className="modal-actions">
        <button className="btn" onClick={onClose}>Anulează</button>
        <button
          className="btn btn-primary"
          disabled={!start || !end}
          onClick={() => onSave({ start_date: start, end_date: end, reason })}
        >
          Motivează toate
        </button>
      </div>
    </Modal>
  );
}

function GradeModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (d: { value: number; date: string; note?: string }) => void;
}) {
  const [value, setValue] = useState<number | ''>('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');

  const canSave = typeof value === 'number' && value >= 1 && value <= 10 && !!date;

  return (
    <Modal title="Notă nouă" onClose={onClose}>
      <div className="field">
        <label>Notă (1–10)</label>
        <NumberInput value={value} onChange={setValue} min={1} max={10} placeholder="1-10" />
      </div>
      <div className="field">
        <label>Data (zz.ll.aaaa)</label>
        <DateInput value={date} onChange={setDate} />
      </div>
      <div className="field">
        <label>Observație (opțional)</label>
        <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="modal-actions">
        <button className="btn" onClick={onClose}>Anulează</button>
        <button
          className="btn btn-primary"
          disabled={!canSave}
          onClick={() => canSave && onSave({ value: value as number, date, note })}
        >
          Adaugă
        </button>
      </div>
    </Modal>
  );
}

function AbsenceModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (d: { date: string; reason?: string; motivated?: boolean }) => void;
}) {
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [motivated, setMotivated] = useState(false);

  return (
    <Modal title="Absență nouă" onClose={onClose}>
      <div className="field">
        <label>Data (zz.ll.aaaa)</label>
        <DateInput value={date} onChange={setDate} />
      </div>
      <div className="field">
        <label>Motiv (opțional)</label>
        <textarea className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
        <input type="checkbox" checked={motivated} onChange={(e) => setMotivated(e.target.checked)} />
        Motivată
      </label>
      <div className="modal-actions">
        <button className="btn" onClick={onClose}>Anulează</button>
        <button className="btn btn-primary" disabled={!date} onClick={() => onSave({ date, reason, motivated })}>
          Adaugă
        </button>
      </div>
    </Modal>
  );
}
