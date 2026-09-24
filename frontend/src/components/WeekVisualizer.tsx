import { useState } from 'react';
import { WeekGridData, WeekItem } from '../lib/api';
import { isoToRo } from './DateInput';
import { Modal } from './Modal';

function cellClassName(w: WeekItem): string {
  const parts = ['wv-cell', `wv-${w.kind}`, `wv-${w.status}`];
  if (w.kind === 'school' && w.totalExpected > 0) {
    if (w.totalAttended === w.totalExpected) parts.push('wv-full');
    else if (w.totalAttended === 0) parts.push('wv-none');
    else parts.push('wv-partial');
  }
  return parts.join(' ');
}

export function WeekVisualizer({ data }: { data: WeekGridData }) {
  const [open, setOpen] = useState<WeekItem | null>(null);
  const s = data.stats;

  return (
    <>
      <div
        className="grid"
        style={{
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: 8,
          marginBottom: 18,
        }}
      >
        <StatBox label="Săptămâni total" value={String(s.totalWeeks)} sub={`${s.schoolWeeks} școlare · ${s.vacationWeeks} vacanță`} />
        <StatBox
          label="Săpt. curentă"
          value={s.currentWeek !== null ? `S${s.currentWeek}` : '—'}
          sub={s.currentWeek !== null ? `din ${s.schoolWeeks}` : 'în afara perioadei'}
          accent={s.currentWeek !== null}
        />
        <StatBox label="Zile total (cu vacanță)" value={String(s.totalDays)} sub={`${s.daysPassed} trecute`} />
        <StatBox label="Zile lucrătoare" value={String(s.totalWorkdays)} sub={`${s.workdaysPassed} trecute`} />
      </div>

      <div className="week-strip">
        {data.weeks.map((w, i) => (
          <button
            key={i}
            type="button"
            className={cellClassName(w)}
            onClick={() => setOpen(w)}
            title={`${w.label} • ${isoToRo(w.startDate)} – ${isoToRo(w.endDate)}`}
          >
            <span className="wv-label">{w.label}</span>
            <span className="wv-dates">
              {isoToRo(w.startDate).slice(0, 5)}–{isoToRo(w.endDate).slice(0, 5)}
            </span>
            {w.kind === 'school' && w.totalExpected > 0 && (
              <span className="wv-score">
                {w.status === 'future'
                  ? '—'
                  : `${w.totalAttended}/${w.totalExpected}`}
              </span>
            )}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 14, marginTop: 12, fontSize: 11, color: 'var(--text-muted)' }}>
        <span><span className="wv-legend wv-school wv-full" /> Săpt. școlară (prezent)</span>
        <span><span className="wv-legend wv-school wv-partial" /> Parțial</span>
        <span><span className="wv-legend wv-school wv-none" /> Absent total</span>
        <span><span className="wv-legend wv-school wv-future" /> Viitor</span>
        <span><span className="wv-legend wv-vacation" /> Vacanță</span>
        <span><span className="wv-legend wv-school wv-current" /> Săpt. curentă</span>
      </div>

      {open && <WeekDetail week={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function StatBox({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <div className="card stat" style={accent ? { background: 'var(--accent-soft)' } : undefined}>
      <span className="label">{label}</span>
      <span className="value">{value}</span>
      {sub && <span className="delta">{sub}</span>}
    </div>
  );
}

function WeekDetail({ week, onClose }: { week: WeekItem; onClose: () => void }) {
  const subjectsWithHours = week.subjects.filter((s) => s.expected > 0);

  return (
    <Modal
      title={`${week.label} • ${isoToRo(week.startDate)} – ${isoToRo(week.endDate)}`}
      onClose={onClose}
    >
      {week.kind === 'vacation' ? (
        <div className="empty" style={{ padding: 30 }}>
          Săptămână de vacanță. Nu sunt ore programate.
        </div>
      ) : (
        <>
          <div
            style={{
              display: 'flex',
              gap: 14,
              marginBottom: 14,
              padding: '10px 12px',
              borderRadius: 8,
              background: 'var(--bg)',
              fontSize: 13,
            }}
          >
            <span>
              Total ore: <strong>{week.totalExpected}</strong>
            </span>
            <span>
              Prezent: <strong style={{ color: 'var(--success)' }}>{week.totalAttended}</strong>
            </span>
            <span>
              Absent: <strong style={{ color: 'var(--danger)' }}>{week.totalMissed}</strong>
            </span>
            {week.totalExpected > 0 && (
              <span>
                Procent:{' '}
                <strong>
                  {Math.round((week.totalAttended / week.totalExpected) * 100)}%
                </strong>
              </span>
            )}
          </div>

          <table>
            <thead>
              <tr>
                <th>Materia</th>
                <th style={{ textAlign: 'center' }}>Ore așteptate</th>
                <th style={{ textAlign: 'center' }}>Ore prezent</th>
                <th style={{ textAlign: 'center' }}>Ore lipsă</th>
              </tr>
            </thead>
            <tbody>
              {subjectsWithHours.map((s) => (
                <tr key={s.subjectId}>
                  <td>
                    <strong>{s.subjectName}</strong>
                  </td>
                  <td style={{ textAlign: 'center' }}>{s.expected}</td>
                  <td style={{ textAlign: 'center', color: 'var(--success)', fontWeight: 600 }}>
                    {s.attended}
                  </td>
                  <td style={{ textAlign: 'center', color: 'var(--danger)', fontWeight: 600 }}>
                    {s.missed > 0 ? s.missed : '–'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <div className="modal-actions">
        <button className="btn" onClick={onClose}>
          Închide
        </button>
      </div>
    </Modal>
  );
}
