import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, Klass, SubjectStats, Lesson } from '../lib/api';
import { Modal } from '../components/Modal';
import { DateInput } from '../components/DateInput';
import { formatDateRo } from '../lib/format';
import { Icon } from '../components/Icon';
import { confirmDialog } from '../lib/dialogs';

export function LessonsPage() {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const classId = params.get('class') ? Number(params.get('class')) : null;
  const subjectId = params.get('subject') ? Number(params.get('subject')) : null;

  const [classes, setClasses] = useState<Klass[]>([]);
  const [subjects, setSubjects] = useState<SubjectStats[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [editing, setEditing] = useState<Partial<Lesson> | null>(null);

  useEffect(() => {
    api.classes.list().then((cs) => {
      setClasses(cs);
      if (!classId && cs.length > 0) {
        setParams({ class: String(cs.find((c) => !c.closed_at)?.id ?? cs[0].id) });
      }
    });
  }, []);

  useEffect(() => {
    if (!classId) return;
    api.classes.subjects(classId).then((ss) => {
      setSubjects(ss);
      if (!subjectId && ss.length > 0) {
        setParams({ class: String(classId), subject: String(ss[0].id) });
      }
    });
  }, [classId]);

  useEffect(() => {
    if (!subjectId) {
      setLessons([]);
      return;
    }
    api.lessons.listForSubject(subjectId, includeArchived).then(setLessons);
  }, [subjectId, includeArchived]);

  const activeClass = useMemo(() => classes.find((c) => c.id === classId), [classes, classId]);
  const isClosed = !!activeClass?.closed_at;

  const reload = () => {
    if (subjectId) api.lessons.listForSubject(subjectId, includeArchived).then(setLessons);
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Lecții</h1>
          <div className="sub">Lecții cu documente (PDF / Word / PPT)</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label style={{ flex: 1, minWidth: 180 }}>
            Clasă
            <select
              className="input"
              value={classId ?? ''}
              onChange={(e) => setParams({ class: e.target.value })}
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.school_year}
                  {c.closed_at ? ' (închisă)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label style={{ flex: 1, minWidth: 180 }}>
            Materie
            <select
              className="input"
              value={subjectId ?? ''}
              onChange={(e) =>
                setParams({ class: String(classId), subject: e.target.value })
              }
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
            />
            Include arhivate
          </label>
          {subjectId && !isClosed && (
            <button
              className="btn btn-primary"
              onClick={() =>
                setEditing({ title: '', date: new Date().toISOString().slice(0, 10) })
              }
            >
              <Icon name="plus" size={16} /> Lecție nouă
            </button>
          )}
        </div>
      </div>

      {!subjectId ? (
        <div className="card empty">Selectează o clasă și o materie.</div>
      ) : lessons.length === 0 ? (
        <div className="card empty">Nicio lecție{includeArchived ? '' : ' activă'}.</div>
      ) : (
        <div style={{ display: 'grid', gap: 8 }}>
          {lessons.map((l) => (
            <div
              key={l.id}
              className="card"
              style={{
                margin: 0,
                padding: 12,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                opacity: l.archived ? 0.7 : 1,
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <Link to={`/lectii/${l.id}`} style={{ fontWeight: 600 }}>
                  {l.title}
                </Link>
                {l.description && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    {l.description.length > 100 ? l.description.slice(0, 100) + '…' : l.description}
                  </div>
                )}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>{formatDateRo(l.date)}</div>
              {!l.archived && !isClosed && (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-sm btn-ghost btn-icon" aria-label="Editează" title="Editează" onClick={() => setEditing(l)}><Icon name="pencil" size={16} /></button>
                  <button className="btn btn-sm btn-ghost btn-icon danger" aria-label="Șterge" title="Șterge"
                    onClick={async () => {
                      if (await confirmDialog({ title: `Ștergi lecția „${l.title}"?`, danger: true })) {
                        await api.lessons.remove(l.id);
                        reload();
                      }
                    }}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {editing && subjectId && (
        <Modal title={editing.id ? 'Editează lecția' : 'Lecție nouă'} onClose={() => setEditing(null)}>
          <LessonForm
            value={editing}
            onSave={async (v) => {
              if (editing.id) {
                await api.lessons.update(editing.id, v);
                setEditing(null);
                reload();
              } else {
                const r = await api.lessons.create(subjectId, v);
                setEditing(null);
                nav(`/lectii/${r.id}`);
              }
            }}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
    </>
  );
}

function LessonForm({
  value,
  onSave,
  onCancel,
}: {
  value: Partial<Lesson>;
  onSave: (v: { title: string; date: string; description?: string }) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(value.title || '');
  const [date, setDate] = useState(value.date || new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState(value.description || '');
  return (
    <div style={{ display: 'grid', gap: 10 }}>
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
        Data
        <DateInput value={date} onChange={setDate} />
      </label>
      <label>
        Descriere / notițe
        <textarea
          className="input"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onCancel}>
          Anulează
        </button>
        <button
          className="btn btn-primary"
          disabled={!title || !date}
          onClick={() => onSave({ title, date, description })}
        >
          Salvează
        </button>
      </div>
    </div>
  );
}
