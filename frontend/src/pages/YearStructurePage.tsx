import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, KlassDetail, WeekGridData, YearPeriod } from '../lib/api';
import { Modal } from '../components/Modal';
import { DateInput, isoToRo } from '../components/DateInput';
import { YearCalendar, PERIOD_META } from '../components/YearCalendar';
import { WeekVisualizer } from '../components/WeekVisualizer';
import { Icon } from '../components/Icon';
import { confirmDialog } from '../lib/dialogs';
import { PageSkeleton } from '../components/ui';

function parseYears(schoolYear: string): { start: number; end: number } {
  const m = schoolYear.match(/(\d{4}).*?(\d{4})/);
  if (m) return { start: Number(m[1]), end: Number(m[2]) };
  const y = new Date().getFullYear();
  return { start: y, end: y + 1 };
}

export function YearStructurePage() {
  const { id } = useParams();
  const classId = Number(id);
  const nav = useNavigate();

  const [klass, setKlass] = useState<KlassDetail | null>(null);
  const [weekGrid, setWeekGrid] = useState<WeekGridData | null>(null);
  const [editingPeriod, setEditingPeriod] = useState<YearPeriod | null>(null);
  const [newPeriod, setNewPeriod] = useState(false);

  const load = async () => {
    const [k, g] = await Promise.all([
      api.classes.get(classId),
      api.weekGrid.forClass(classId).catch(() => null),
    ]);
    setKlass(k);
    setWeekGrid(g);
  };

  useEffect(() => {
    load();
  }, [classId]);

  if (!klass) return <PageSkeleton />;

  const years = parseYears(klass.school_year);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Structura anului școlar</h1>
          <div className="sub">
            {klass.school_year} · {klass.name}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => nav(`/clase/${classId}`)}><Icon name="arrowLeft" size={16} /> Înapoi la clasă</button>
          <button className="btn btn-primary" onClick={() => setNewPeriod(true)}><Icon name="plus" size={16} /> Adaugă perioadă</button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="section-title">Vizualizator săptămâni</div>
        {weekGrid ? (
          <WeekVisualizer data={weekGrid} />
        ) : (
          <div className="empty">
            Adaugă cel puțin un modul în structura anului pentru a vedea vizualizatorul.
          </div>
        )}
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="section-title">Calendar an școlar</div>
        <YearCalendar startYear={years.start} endYear={years.end} periods={klass.periods} />
      </div>

      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <div className="section-title" style={{ margin: 0 }}>
            Perioade definite ({klass.periods.length})
          </div>
          <button className="btn btn-sm btn-primary" onClick={() => setNewPeriod(true)}>
            <Icon name="plus" size={16} /> Adaugă
          </button>
        </div>
        {klass.periods.length === 0 ? (
          <div className="empty">Nicio perioadă definită.</div>
        ) : (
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
              {[...klass.periods]
                .sort((a, b) => a.start_date.localeCompare(b.start_date))
                .map((p) => {
                  const meta = PERIOD_META[p.kind];
                  return (
                    <tr key={p.id}>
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
                        <button className="btn btn-sm btn-ghost btn-icon" aria-label="Editează" title="Editează"
                          onClick={() => setEditingPeriod(p)}
                        ><Icon name="pencil" size={16} /></button>
                        <button className="btn btn-sm btn-ghost btn-icon danger" aria-label="Șterge" title="Șterge"
                          onClick={async () => {
                            if (await confirmDialog({ title: 'Ștergi această perioadă?', danger: true })) {
                              await api.periods.remove(p.id);
                              load();
                            }
                          }}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        )}
      </div>

      {(editingPeriod || newPeriod) && (
        <PeriodModal
          period={editingPeriod}
          onClose={() => {
            setEditingPeriod(null);
            setNewPeriod(false);
          }}
          onSave={async (data) => {
            if (editingPeriod) await api.periods.update(editingPeriod.id, data);
            else await api.classes.addPeriod(classId, data);
            load();
            setEditingPeriod(null);
            setNewPeriod(false);
          }}
        />
      )}
    </>
  );
}

function PeriodModal({
  period,
  onClose,
  onSave,
}: {
  period: YearPeriod | null;
  onClose: () => void;
  onSave: (d: { kind: string; name: string; start_date: string; end_date: string }) => void;
}) {
  const [kind, setKind] = useState<string>(period?.kind ?? 'module');
  const [name, setName] = useState(period?.name ?? '');
  const [start, setStart] = useState(period?.start_date ?? '');
  const [end, setEnd] = useState(period?.end_date ?? '');

  return (
    <Modal title={period ? 'Modifică perioadă' : 'Perioadă nouă'} onClose={onClose}>
      <div className="field">
        <label>Tip</label>
        <select className="select" value={kind} onChange={(e) => setKind(e.target.value)}>
          {Object.entries(PERIOD_META).map(([k, m]) => (
            <option key={k} value={k}>{m.label}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label>Nume</label>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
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
      <div className="modal-actions">
        <button className="btn" onClick={onClose}>Anulează</button>
        <button
          className="btn btn-primary"
          disabled={!name || !start || !end}
          onClick={() => onSave({ kind, name, start_date: start, end_date: end })}
        >
          Salvează
        </button>
      </div>
    </Modal>
  );
}
