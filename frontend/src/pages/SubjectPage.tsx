import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  LineChart,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { api, SubjectGrid, SubjectStats } from '../lib/api';
import { Modal } from '../components/Modal';
import { formatDateRo } from '../lib/format';
import { DateInput } from '../components/DateInput';
import { NumberInput } from '../components/NumberInput';
import { SessionsGrid } from '../components/SessionsGrid';
import { Icon } from '../components/Icon';
import { BackLink, ChartTooltip, EmptyState, PageSkeleton } from '../components/ui';
import { confirmDialog, toast } from '../lib/dialogs';
import { gradeTone } from '../lib/colors';

export function SubjectPage() {
  const { subjectId } = useParams();
  const sid = Number(subjectId);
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
      .map((g) => ({ date: g.date, value: g.value }));
  }, [stats]);

  if (!stats) return <PageSkeleton />;

  const progClass =
    stats.progress >= 1 ? 'success' : stats.progress >= 0.6 ? '' : stats.progress >= 0.3 ? 'warning' : 'danger';
  const riskColor =
    stats.risk.level === 'Scăzut' ? 'low' : stats.risk.level === 'Mediu' ? 'medium' : 'high';
  const tone = stats.gradeCount > 0 ? gradeTone(stats.average) : 'none';
  const total = stats.absences.length;
  const motivatedShare = total > 0 ? stats.absencesMotivated / total : 0;
  const shortDate = (iso: string | number) => {
    const s = String(iso);
    return `${s.slice(8, 10)}.${s.slice(5, 7)}`;
  };

  const removeGrade = async (id: number, value: number, date: string) => {
    const ok = await confirmDialog({
      title: `Ștergi nota ${value} din ${formatDateRo(date)}?`,
      body: 'Media se recalculează imediat.',
      confirmLabel: 'Șterge nota',
      danger: true,
    });
    if (!ok) return;
    await api.grades.remove(id);
    toast('Nota a fost ștearsă.');
    load();
  };

  const removeAbsence = async (id: number, date: string) => {
    const ok = await confirmDialog({
      title: `Ștergi absența din ${formatDateRo(date)}?`,
      confirmLabel: 'Șterge absența',
      danger: true,
    });
    if (!ok) return;
    await api.absences.remove(id);
    toast('Absența a fost ștearsă.');
    load();
  };

  return (
    <>
      <BackLink to={`/clase/${stats.class_id}`}>Înapoi la clasă</BackLink>
      <div className="page-header">
        <div>
          <h1>{stats.name}</h1>
          <div className="sub">
            {stats.teacher || 'Fără profesor'} · {stats.hours_per_week} ore pe săptămână · minimum {stats.minRequired} note
          </div>
        </div>
        {!classClosed && (
          <div className="page-actions">
            <button className="btn" onClick={() => setShowAbs(true)}>
              <Icon name="plus" size={16} /> Absență
            </button>
            <button className="btn btn-primary" onClick={() => setShowGrade(true)}>
              <Icon name="plus" size={16} /> Adaugă notă
            </button>
          </div>
        )}
      </div>

      {classClosed && (
        <div className="callout warning">
          <Icon name="lock" size={20} />
          <div className="body">
            <strong>Anul școlar e închis</strong>
            <span>Nu poți adăuga note sau absențe. Redeschide anul din pagina clasei dacă e nevoie.</span>
          </div>
        </div>
      )}

      <section className="summary" aria-label="Rezumat materie">
        <div className="summary-cell lead">
          <span className="label">Media curentă</span>
          <span className={`num num-xl tone-${tone}`}>{stats.gradeCount > 0 ? stats.average : '–'}</span>
          <span className="foot">
            {stats.gradeCount > 0 ? `Nerotunjită: ${stats.averageRaw.toFixed(2)}` : 'Fără note încă'}
          </span>
        </div>
        <div className="summary-cell">
          <span className="label">Note adunate</span>
          <span className="num num-lg">
            {stats.gradeCount}
            <span style={{ color: 'var(--text-soft)', fontSize: '0.6em' }}> / {stats.minRequired}</span>
          </span>
          <div
            className={`progress ${progClass}`}
            role="progressbar"
            aria-label="Note adunate"
            aria-valuemin={0}
            aria-valuemax={stats.minRequired}
            aria-valuenow={stats.gradeCount}
          >
            <div style={{ width: `${Math.min(stats.progress * 100, 100)}%` }} />
          </div>
          <span className="foot">
            {stats.gradeCount >= stats.minRequired
              ? 'Minimul de note e atins'
              : `Mai trebuie ${stats.minRequired - stats.gradeCount}`}
          </span>
        </div>
        <div className="summary-cell">
          <span className="label">Absențe</span>
          <span className="num num-lg">{total}</span>
          {total > 0 ? (
            <>
              <div
                className="split-bar"
                role="img"
                aria-label={`${stats.absencesMotivated} motivate, ${stats.absencesUnmotivated} nemotivate`}
              >
                <span className="a" style={{ flexGrow: motivatedShare }} />
                <span className="b" style={{ flexGrow: 1 - motivatedShare }} />
              </div>
              <div className="legend-row">
                <span className="k">
                  <i className="sw a" /> <strong>{stats.absencesMotivated}</strong> motivate
                </span>
                <span className="k">
                  <i className="sw b" /> <strong>{stats.absencesUnmotivated}</strong> nemotivate
                </span>
              </div>
            </>
          ) : (
            <span className="foot">Nicio absență</span>
          )}
        </div>
        <div className={`summary-cell risk-card ${riskColor}`} style={{ borderRadius: 0 }}>
          <span className="label">
            <Icon name={riskColor === 'low' ? 'checkCircle' : 'alert'} size={15} /> Risc de ascultare
          </span>
          <span className="value">{stats.risk.level}</span>
          <span className="reason">{stats.risk.reason}</span>
        </div>
      </section>

      <div className="grid cols-3 mb">
        <div className="card span-2">
          <div className="section-head">
            <h2 className="section-title">Evoluția notelor</h2>
            <span className="hint">Linia punctată marchează nota 5</span>
          </div>
          {chartData.length === 0 ? (
            <EmptyState icon="chart" title="Încă nu sunt note">
              Adaugă prima notă și graficul apare aici.
            </EmptyState>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={shortDate}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--border)' }}
                  padding={{ left: 16, right: 16 }}
                  tickMargin={6}
                  minTickGap={24}
                />
                <YAxis domain={[1, 10]} ticks={[1, 3, 5, 7, 10]} tickLine={false} axisLine={false} />
                <ReferenceLine y={5} stroke="var(--chart-2)" strokeDasharray="4 4" strokeOpacity={0.6} />
                <Tooltip
                  cursor={{ stroke: 'var(--border-strong)' }}
                  content={
                    <ChartTooltip labelFormat={(l) => formatDateRo(String(l))} format={(v) => `Nota ${v}`} />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="var(--chart-1)"
                  strokeWidth={2}
                  dot={{ r: 4, fill: 'var(--chart-1)', stroke: 'var(--bg-elev)', strokeWidth: 2 }}
                  activeDot={{ r: 6, strokeWidth: 2, stroke: 'var(--bg-elev)' }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card">
          <h2 className="section-title">Ce urmează</h2>
          <div className="suggestion">
            <Icon name="sparkle" size={16} />
            <span>
              {stats.suggestions.gradeNeeded ? (
                <>
                  Pentru media <strong>{stats.suggestions.targetAverage}</strong> ai nevoie de cel puțin nota{' '}
                  <strong>{stats.suggestions.gradeNeeded}</strong>.
                </>
              ) : (
                'Cea mai mare medie rotunjită posibilă cu încă o notă e deja atinsă.'
              )}
            </span>
          </div>

          <table className="sim-table" aria-label="Simulare note viitoare">
            <tbody>
              {stats.suggestions.simulations.map((s) => {
                const diff = s.average - stats.averageRaw;
                return (
                  <tr key={s.grade}>
                    <td>Dacă iei {s.grade}</td>
                    <td>
                      {s.average.toFixed(2)}
                      {stats.gradeCount > 0 && Math.abs(diff) >= 0.005 && (
                        <span className={diff > 0 ? 'delta-up' : 'delta-down'}>
                          {diff > 0 ? '+' : '−'}
                          {Math.abs(diff).toFixed(2)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div style={{ borderTop: '1px solid var(--border)', marginTop: 12, paddingTop: 14 }}>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 500 }}>Media finală estimată</div>
            <div className={`num num-md tone-${gradeTone(stats.predictedFinal)}`} style={{ marginTop: 6 }}>
              {stats.predictedFinal.toFixed(2)}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              Din notele de până acum și tendința lor
            </div>
          </div>
        </div>
      </div>

      <div className="two-col mb">
        <div className="card">
          <div className="section-head">
            <h2 className="section-title">
              Note <span className="badge neutral">{stats.grades.length}</span>
            </h2>
            {!classClosed && (
              <button className="btn btn-sm btn-primary" onClick={() => setShowGrade(true)}>
                <Icon name="plus" size={14} /> Adaugă notă
              </button>
            )}
          </div>
          {stats.grades.length === 0 ? (
            <EmptyState icon="notebook" title="Nicio notă încă" />
          ) : (
            <div className="list">
              {[...stats.grades]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((g) => (
                  <div className="list-item" key={g.id}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      <span className="grade-pill">
                        <span className={'v' + (g.value < 5 ? ' tone-fail' : '')}>{g.value}</span>
                        <span className="tnum">{formatDateRo(g.date)}</span>
                      </span>
                      {g.note && <span className="meta truncate">{g.note}</span>}
                    </div>
                    {!classClosed && (
                      <div className="actions">
                        <button
                          className="btn btn-sm btn-icon btn-ghost danger"
                          aria-label={`Șterge nota ${g.value} din ${formatDateRo(g.date)}`}
                          title="Șterge"
                          onClick={() => removeGrade(g.id, g.value, g.date)}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="section-head">
            <h2 className="section-title">
              Absențe <span className="badge neutral">{total}</span>
            </h2>
            {!classClosed && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button className="btn btn-sm" onClick={() => setShowMassMotivate(true)}>
                  <Icon name="check" size={14} /> Motivează pe o perioadă
                </button>
                <button className="btn btn-sm btn-primary" onClick={() => setShowAbs(true)}>
                  <Icon name="plus" size={14} /> Adaugă absență
                </button>
              </div>
            )}
          </div>
          {total === 0 ? (
            <EmptyState icon="checkCircle" title="Nicio absență" />
          ) : (
            <div className="list">
              {[...stats.absences]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((a) => (
                  <div className="list-item" key={a.id}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <span className={'absence-pill' + (a.motivated ? ' motivated' : '')}>
                        {formatDateRo(a.date)}
                      </span>
                      <span className="meta truncate">{a.reason || (a.motivated ? 'Motivată' : 'Nemotivată')}</span>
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
                            toast(a.motivated ? 'Absența e acum nemotivată.' : 'Absența e acum motivată.');
                            load();
                          }}
                        >
                          {a.motivated ? 'Anulează motivarea' : 'Motivează'}
                        </button>
                        <button
                          className="btn btn-sm btn-icon btn-ghost danger"
                          aria-label={`Șterge absența din ${formatDateRo(a.date)}`}
                          title="Șterge"
                          onClick={() => removeAbsence(a.id, a.date)}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <h2 className="section-title">Prezența pe săptămâni</h2>
        {grid ? (
          <SessionsGrid grid={grid} />
        ) : (
          <div className="empty" style={{ padding: 20 }}>
            Grila nu se poate afișa. Adaugă cel puțin un modul în structura anului școlar.
          </div>
        )}
      </div>

      {showGrade && (
        <GradeModal
          onClose={() => setShowGrade(false)}
          onSave={async (data) => {
            await api.subjects.addGrade(sid, data);
            setShowGrade(false);
            toast(`Nota ${data.value} a fost adăugată.`);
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
            toast('Absența a fost adăugată.');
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
            toast(
              result.updated === 1 ? 'O absență a fost motivată.' : `${result.updated} absențe au fost motivate.`,
            );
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
    <Modal title="Motivează absențele dintr-o perioadă" onClose={onClose}>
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
          Motivează absențele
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
        <label>Nota (1–10)</label>
        <NumberInput value={value} onChange={setValue} min={1} max={10} placeholder="1-10" />
      </div>
      <div className="field">
        <label>Data (zz.ll.aaaa)</label>
        <DateInput value={date} onChange={setDate} />
      </div>
      <div className="field">
        <label>Observație <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(opțional)</span></label>
        <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="modal-actions">
        <button className="btn" onClick={onClose}>Anulează</button>
        <button
          className="btn btn-primary"
          disabled={!canSave}
          onClick={() => canSave && onSave({ value: value as number, date, note })}
        >
          Adaugă nota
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
        <label>Motiv <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(opțional)</span></label>
        <textarea className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <label className="check">
        <input type="checkbox" checked={motivated} onChange={(e) => setMotivated(e.target.checked)} />
        Absență motivată
      </label>
      <div className="modal-actions">
        <button className="btn" onClick={onClose}>Anulează</button>
        <button className="btn btn-primary" disabled={!date} onClick={() => onSave({ date, reason, motivated })}>
          Adaugă absența
        </button>
      </div>
    </Modal>
  );
}
