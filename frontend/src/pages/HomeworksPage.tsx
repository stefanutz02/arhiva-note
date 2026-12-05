import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, HomeworkKind, HomeworkRow, Klass, SubjectStats } from '../lib/api';
import { Modal } from '../components/Modal';
import { DateInput } from '../components/DateInput';
import { formatDateRo } from '../lib/format';
import { Icon } from '../components/Icon';
import { EmptyState } from '../components/ui';
import { confirmDialog } from '../lib/dialogs';

const LABELS: Record<HomeworkKind, { title: string; one: string; newLabel: string }> = {
  homework: { title: 'Teme', one: 'temă', newLabel: 'Temă nouă' },
  project: { title: 'Proiecte', one: 'proiect', newLabel: 'Proiect nou' },
};

export function HomeworksPage({ kind }: { kind: HomeworkKind }) {
  const { id } = useParams();
  const filterClassId = id ? Number(id) : undefined;
  const nav = useNavigate();
  const lbl = LABELS[kind];

  const [items, setItems] = useState<HomeworkRow[]>([]);
  const [classes, setClasses] = useState<Klass[]>([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [editing, setEditing] = useState<Partial<HomeworkRow> | null>(null);
  const [classForNew, setClassForNew] = useState<number | null>(filterClassId ?? null);
  const [subjectsForClass, setSubjectsForClass] = useState<SubjectStats[]>([]);

  const load = () => {
    window.dispatchEvent(new Event('homeworks:updated'));
    return api.homeworks
      .list({ classId: filterClassId, includeArchived, kind })
      .then(setItems)
      .catch(() => setItems([]));
  };

  useEffect(() => {
    load();
    api.classes.list().then(setClasses);
  }, [filterClassId, includeArchived, kind]);

  // Load subjects when class changes in the modal
  useEffect(() => {
    if (!classForNew) {
      setSubjectsForClass([]);
      return;
    }
    api.classes.subjects(classForNew).then(setSubjectsForClass).catch(() => setSubjectsForClass([]));
  }, [classForNew]);

  const today = new Date().toISOString().slice(0, 10);
  const groups = useMemo(() => {
    const upcoming: HomeworkRow[] = [];
    const overdue: HomeworkRow[] = [];
    const archived: HomeworkRow[] = [];
    for (const h of items) {
      if (h.archived) archived.push(h);
      else if (h.deadline < today && !h.done) overdue.push(h);
      else upcoming.push(h);
    }
    return { upcoming, overdue, archived };
  }, [items, today]);

  const activeClasses = classes.filter((c) => !c.closed_at);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{lbl.title}</h1>
          <div className="sub">
            {filterClassId
              ? `Doar clasa #${filterClassId}`
              : `${items.filter((i) => !i.archived).length} active · ${items.length} total`}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <label className="check" style={{ fontSize: 13.5, marginRight: 4 }}>
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
            />
            Include arhivate
          </label>
          {activeClasses.length > 0 && (
            <button
              className="btn btn-primary"
              onClick={() => {
                setClassForNew(filterClassId ?? activeClasses[0].id);
                setEditing({
                  title: '',
                  description: '',
                  deadline: today,
                  subject_id: null,
                });
              }}
            >
              <Icon name="plus" size={16} /> {lbl.newLabel}
            </button>
          )}
        </div>
      </div>

      {activeClasses.length === 0 && (
        <div className="card empty">Nu există clase active. Creează sau redeschide o clasă.</div>
      )}

      {activeClasses.length > 0 && items.filter((i) => !i.archived).length === 0 && (
        <div className="card">
          <EmptyState icon={kind === 'project' ? 'target' : 'notebook'} title={kind === 'project' ? 'Niciun proiect de făcut' : 'Nicio temă de făcut'}>
            {kind === 'project'
              ? 'Adaugă un proiect cu termenul lui și îl vezi în meniul lateral când se apropie.'
              : 'Adaugă o temă cu termenul ei și o vezi în meniul lateral când se apropie.'}
          </EmptyState>
        </div>
      )}

      <Section
        title="Restante"
        rows={groups.overdue}
        variant="danger"
        onEdit={(h) => {
          setClassForNew(h.class_id);
          setEditing(h);
        }}
        reload={load}
      />
      <Section
        title="De făcut"
        rows={groups.upcoming}
        variant=""
        onEdit={(h) => {
          setClassForNew(h.class_id);
          setEditing(h);
        }}
        reload={load}
      />
      {includeArchived && (
        <Section
          title="Arhivate (ani închiși)"
          rows={groups.archived}
          variant="muted"
          onEdit={() => {}}
          reload={load}
        />
      )}

      {editing && (
        <Modal
          title={editing.id ? `Editează ${lbl.one}` : lbl.newLabel}
          onClose={() => setEditing(null)}
        >
          <HomeworkForm
            value={editing}
            classes={activeClasses}
            classForNew={classForNew}
            setClassForNew={setClassForNew}
            subjects={subjectsForClass}
            onSave={async (v) => {
              if (editing.id) {
                await api.homeworks.update(editing.id, {
                  title: v.title,
                  description: v.description,
                  deadline: v.deadline,
                  done: !!editing.done,
                  subject_id: v.subject_id,
                });
                setEditing(null);
                load();
              } else if (classForNew) {
                const r = await api.homeworks.create(classForNew, {
                  title: v.title,
                  description: v.description,
                  deadline: v.deadline,
                  subject_id: v.subject_id,
                  kind,
                });
                setEditing(null);
                nav(`/${kind === 'project' ? 'proiecte' : 'teme'}/${r.id}`);
              }
            }}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
    </>
  );
}

function Section({
  title,
  rows,
  variant,
  onEdit,
  reload,
}: {
  title: string;
  rows: HomeworkRow[];
  variant: 'danger' | 'muted' | '';
  onEdit: (h: HomeworkRow) => void;
  reload: () => void;
}) {
  if (rows.length === 0) return null;
  return (
    <div className="card" style={{ marginBottom: 18, opacity: variant === 'muted' ? 0.7 : 1 }}>
      <div className="section-title">
        {title} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>({rows.length})</span>
      </div>
      <div style={{ display: 'grid', gap: 8 }}>
        {rows.map((h) => {
          const today = new Date().toISOString().slice(0, 10);
          const daysLeft = Math.ceil(
            (new Date(h.deadline + 'T00:00:00').getTime() - Date.now()) / 86400000,
          );
          const detailPath = h.kind === 'project' ? `/proiecte/${h.id}` : `/teme/${h.id}`;
          return (
            <div
              key={h.id}
              className="card"
              style={{
                margin: 0,
                padding: 12,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                borderColor: variant === 'danger' ? 'var(--danger)' : undefined,
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Link to={detailPath} style={{ fontWeight: 600 }}>
                    {h.title}
                  </Link>
                  <span className="badge neutral" style={{ fontSize: 10 }}>
                    {h.class_name}
                  </span>
                  {h.subject_name && (
                    <span className="badge info" style={{ fontSize: 10 }}>
                      {h.subject_name}
                    </span>
                  )}
                  {h.done ? <span className="badge success">făcut</span> : null}
                </div>
                {h.description && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    {h.description.length > 120 ? h.description.slice(0, 120) + '…' : h.description}
                  </div>
                )}
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{formatDateRo(h.deadline)}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {h.deadline < today && !h.done
                    ? `restant ${-daysLeft} z.`
                    : daysLeft === 0
                      ? 'azi'
                      : `în ${daysLeft} z.`}
                </div>
              </div>
              {!h.archived && (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn btn-sm"
                    onClick={async () => {
                      await api.homeworks.update(h.id, {
                        title: h.title,
                        description: h.description ?? undefined,
                        deadline: h.deadline,
                        done: !h.done,
                        subject_id: h.subject_id,
                      });
                      reload();
                    }}
                  >
                    <Icon name={h.done ? 'undo' : 'check'} size={16} />
                  </button>
                  <button className="btn btn-sm btn-ghost btn-icon" aria-label="Editează" title="Editează" onClick={() => onEdit(h)}><Icon name="pencil" size={16} /></button>
                  <button className="btn btn-sm btn-ghost btn-icon danger" aria-label="Șterge" title="Șterge"
                    onClick={async () => {
                      if (await confirmDialog({ title: `Ștergi „${h.title}"?`, danger: true })) {
                        await api.homeworks.remove(h.id);
                        reload();
                      }
                    }}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function HomeworkForm({
  value,
  classes,
  classForNew,
  setClassForNew,
  subjects,
  onSave,
  onCancel,
}: {
  value: Partial<HomeworkRow>;
  classes: Klass[];
  classForNew: number | null;
  setClassForNew: (n: number) => void;
  subjects: SubjectStats[];
  onSave: (v: {
    title: string;
    description?: string;
    deadline: string;
    subject_id: number | null;
  }) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(value.title || '');
  const [description, setDescription] = useState(value.description || '');
  const [deadline, setDeadline] = useState(
    value.deadline || new Date().toISOString().slice(0, 10),
  );
  const [subjectId, setSubjectId] = useState<number | null>(value.subject_id ?? null);
  const isNew = !value.id;
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {isNew && (
        <label>
          Clasă
          <select
            className="input"
            value={classForNew ?? ''}
            onChange={(e) => {
              setClassForNew(Number(e.target.value));
              setSubjectId(null);
            }}
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.school_year}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Materie
        <select
          className="input"
          value={subjectId ?? ''}
          onChange={(e) => setSubjectId(e.target.value ? Number(e.target.value) : null)}
        >
          <option value="">— fără materie specifică —</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Titlu
        <input
          className="input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus
        />
      </label>
      <label>
        Descriere
        <textarea
          className="input"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <label>
        Deadline
        <DateInput value={deadline} onChange={setDeadline} />
      </label>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onCancel}>
          Anulează
        </button>
        <button
          className="btn btn-primary"
          disabled={!title || !deadline}
          onClick={() => onSave({ title, description, deadline, subject_id: subjectId })}
        >
          Salvează
        </button>
      </div>
    </div>
  );
}
