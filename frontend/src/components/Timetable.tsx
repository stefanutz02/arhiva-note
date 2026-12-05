import { Fragment } from 'react';
import { ScheduleEntryWithSubject } from '../lib/api';
import { subjectBg, subjectFg } from '../lib/colors';

const DAY_NAMES = ['', 'Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'];

function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function displayName(subjectName: string): string {
  return subjectName.trim().toUpperCase() === 'PURTARE' ? 'Dirigenție' : subjectName;
}

function minutesToTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function Timetable({ entries }: { entries: ScheduleEntryWithSubject[] }) {
  if (entries.length === 0) {
    return (
      <div className="empty">
        Niciun interval definit. Adaugă orarul din meniul materiei (Setări clasă → editează materia).
      </div>
    );
  }

  const days = [1, 2, 3, 4, 5];

  // Determine global time range across all entries
  const allStarts = entries.map((e) => timeToMinutes(e.start_time));
  const allEnds = entries.map((e) => timeToMinutes(e.end_time));
  // Snap to hour boundaries
  let gridStart = Math.floor(Math.min(...allStarts) / 60) * 60;
  let gridEnd = Math.ceil(Math.max(...allEnds) / 60) * 60;
  if (gridStart === gridEnd) gridEnd = gridStart + 60;

  const SLOT = 15; // 15-minute slots
  const slotCount = Math.ceil((gridEnd - gridStart) / SLOT);
  const SLOT_HEIGHT = 20; // px per slot

  const byDay = new Map<number, ScheduleEntryWithSubject[]>();
  for (const d of days) byDay.set(d, []);
  for (const e of entries) {
    if (byDay.has(e.day_of_week)) byDay.get(e.day_of_week)!.push(e);
  }
  for (const d of days) {
    byDay.get(d)!.sort((a, b) => a.start_time.localeCompare(b.start_time));
  }

  const hourLabels: { y: number; label: string }[] = [];
  for (let m = gridStart; m <= gridEnd; m += 60) {
    hourLabels.push({
      y: ((m - gridStart) / SLOT) * SLOT_HEIGHT,
      label: minutesToTime(m),
    });
  }

  return (
    <div
      className="timetable"
      style={{
        gridTemplateRows: `36px ${slotCount * SLOT_HEIGHT}px`,
      }}
    >
      <div className="tt-head" style={{ gridRow: 1, gridColumn: 1 }}>
        Ora
      </div>
      {days.map((d, i) => (
        <div key={d} className="tt-head" style={{ gridRow: 1, gridColumn: i + 2 }}>
          {DAY_NAMES[d]}
        </div>
      ))}

      <div style={{ gridRow: 2, gridColumn: 1, position: 'relative' }} className="tt-cell tt-empty">
        {hourLabels.map((h, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              top: h.y,
              right: 6,
              fontSize: 10,
              color: 'var(--text-muted)',
            }}
          >
            {h.label}
          </div>
        ))}
      </div>

      {days.map((d, idx) => {
        const dayEntries = byDay.get(d)!;
        return (
          <div
            key={d}
            className="tt-cell"
            style={{
              gridRow: 2,
              gridColumn: idx + 2,
              position: 'relative',
              height: slotCount * SLOT_HEIGHT,
            }}
          >
            {hourLabels.map((h, i) => (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  top: h.y,
                  left: 0,
                  right: 0,
                  height: 1,
                  background: 'var(--border)',
                }}
              />
            ))}

            {dayEntries.map((e, i) => {
              const startMin = timeToMinutes(e.start_time);
              const endMin = timeToMinutes(e.end_time);
              const top = ((startMin - gridStart) / SLOT) * SLOT_HEIGHT;
              const height = ((endMin - startMin) / SLOT) * SLOT_HEIGHT;
              const bg = subjectBg(e.subject_name);
              const fg = subjectFg(e.subject_name);

              const prev = i > 0 ? dayEntries[i - 1] : null;
              let breakBlock = null;
              if (prev) {
                const prevEnd = timeToMinutes(prev.end_time);
                if (startMin > prevEnd) {
                  const bTop = ((prevEnd - gridStart) / SLOT) * SLOT_HEIGHT;
                  const bHeight = ((startMin - prevEnd) / SLOT) * SLOT_HEIGHT;
                  if (bHeight >= 8) {
                    breakBlock = (
                      <div
                        className="tt-break"
                        style={{ top: bTop, height: bHeight, position: 'absolute', left: 2, right: 2 }}
                      >
                        {bHeight >= 14 ? `Pauză ${startMin - prevEnd}'` : null}
                      </div>
                    );
                  }
                }
              }

              return (
                <Fragment key={e.id}>
                  {breakBlock}
                  <div
                    className="tt-session"
                    style={{
                      top,
                      height,
                      background: bg,
                      color: fg,
                      borderLeft: `3px solid ${fg}`,
                    }}
                    title={`${displayName(e.subject_name)} • ${e.start_time}–${e.end_time}${e.teacher ? ' • ' + e.teacher : ''}`}
                  >
                    <span className="time">
                      {e.start_time}–{e.end_time}
                    </span>
                    <span className="name">{displayName(e.subject_name)}</span>
                    {e.teacher && <span className="teacher">{e.teacher}</span>}
                  </div>
                </Fragment>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
