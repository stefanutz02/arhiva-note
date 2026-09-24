import { SubjectGrid, WeekCell } from '../lib/api';
import { isoToRo } from './DateInput';

function cellClass(c: WeekCell): string {
  if (c.status === 'future') return 'wg-cell wg-future';
  if (c.expected === 0) return 'wg-cell wg-empty';
  if (c.attended === c.expected) return 'wg-cell wg-full';
  if (c.attended === 0) return 'wg-cell wg-none';
  return 'wg-cell wg-partial';
}

export function SessionsGrid({ grid }: { grid: SubjectGrid }) {
  if (grid.totalWeeks === 0) {
    return (
      <div className="empty" style={{ padding: '20px' }}>
        Niciun modul definit pentru anul școlar. Adaugă perioade în Structura anului școlar.
      </div>
    );
  }

  const pct = grid.expectedSoFar > 0 ? (grid.attendedSoFar / grid.expectedSoFar) * 100 : 0;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          gap: 14,
          marginBottom: 12,
          flexWrap: 'wrap',
          fontSize: 12,
          color: 'var(--text-muted)',
        }}
      >
        <span>
          Săpt. totale: <strong style={{ color: 'var(--text)' }}>{grid.totalWeeks}</strong>
        </span>
        <span>
          Trecute: <strong style={{ color: 'var(--text)' }}>{grid.passedWeeks}</strong>
        </span>
        {grid.currentWeek > 0 && (
          <span>
            Curentă: <strong style={{ color: 'var(--accent)' }}>S{grid.currentWeek}</strong>
          </span>
        )}
        <span>
          Rămase: <strong style={{ color: 'var(--text)' }}>{grid.remainingWeeks}</strong>
        </span>
        <span>
          Ore/săpt: <strong style={{ color: 'var(--text)' }}>{grid.hoursPerWeek}</strong>
        </span>
        <span>
          Prezență:{' '}
          <strong style={{ color: 'var(--text)' }}>
            {grid.attendedSoFar}/{grid.expectedSoFar} ({pct.toFixed(0)}%)
          </strong>
        </span>
      </div>

      <div className="weeks-grid">
        {grid.weeks.map((w, i) => (
          <div
            key={i}
            className={cellClass(w)}
            title={`${w.label} • ${isoToRo(w.startDate)} - ${isoToRo(w.endDate)} • ${
              w.status === 'future' ? 'viitor' : `${w.attended}/${w.expected} ore`
            }`}
          >
            <span className="wg-label">{w.label}</span>
            <span className="wg-score">
              {w.status === 'future' ? '—' : `${w.attended}/${w.expected}`}
            </span>
            <span className="wg-dates">
              {isoToRo(w.startDate).slice(0, 5)}–{isoToRo(w.endDate).slice(0, 5)}
            </span>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 14, marginTop: 12, fontSize: 11, color: 'var(--text-muted)' }}>
        <span><span className="legend-swatch wg-full" /> Prezent</span>
        <span><span className="legend-swatch wg-partial" /> Parțial</span>
        <span><span className="legend-swatch wg-none" /> Absent total</span>
        <span><span className="legend-swatch wg-future" /> Viitor</span>
      </div>
    </div>
  );
}
