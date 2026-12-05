import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, HomeworkDetail, SubjectStats } from '../lib/api';
import { Attachments } from '../components/Attachments';
import { DateInput } from '../components/DateInput';
import { formatDateRo } from '../lib/format';
import { Icon } from '../components/Icon';
import { confirmDialog } from '../lib/dialogs';
import { PageSkeleton } from '../components/ui';

export function HomeworkDetailPage() {
  const { id } = useParams();
  const hwId = Number(id);
  const nav = useNavigate();
  const [h, setH] = useState<HomeworkDetail | null>(null);
  const [subjects, setSubjects] = useState<SubjectStats[]>([]);
  const [edit, setEdit] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState('');
  const [subjectId, setSubjectId] = useState<number | null>(null);

  const load = async () => {
    const d = await api.homeworks.get(hwId);
    setH(d);
    setTitle(d.title);
    setDescription(d.description || '');
    setDeadline(d.deadline);
    setSubjectId(d.subject_id);
    const ss = await api.classes.subjects(d.class_id).catch(() => []);
    setSubjects(ss);
  };

  useEffect(() => {
    load();
  }, [hwId]);

  if (!h) return <PageSkeleton />;
  const readOnly = !!h.archived;
  const isProject = h.kind === 'project';
  const backList = isProject ? '/proiecte' : '/teme';

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{h.title}</h1>
          <div className="sub">
            <Link to={`/clase/${h.class_id}`}>{h.class_name}</Link> · {h.school_year}
            {h.subject_name ? ` · ${h.subject_name}` : ''}
            {h.archived ? ' · ARHIVAT' : ''}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => nav(backList)}>
            <Icon name="arrowLeft" size={16} /> Înapoi
          </button>
          {!readOnly && (
            <>
              <button className="btn" onClick={() => setEdit((v) => !v)}>
                {edit ? 'Anulează' : <><Icon name="pencil" size={16} /> Editează</>}
              </button>
              <button
                className="btn btn-danger"
                onClick={async () => {
                  if (await confirmDialog({ title: `Ștergi ${isProject ? 'acest proiect' : 'această temă'}?`, danger: true })) {
                    await api.homeworks.remove(hwId);
                    nav(backList);
                  }
                }}
              >
                Șterge
              </button>
            </>
          )}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        {edit ? (
          <div style={{ display: 'grid', gap: 10 }}>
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
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label>
              Descriere
              <textarea
                className="input"
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            <label>
              Deadline
              <DateInput value={deadline} onChange={setDeadline} />
            </label>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button
                className="btn btn-primary"
                onClick={async () => {
                  await api.homeworks.update(hwId, {
                    title,
                    description,
                    deadline,
                    done: !!h.done,
                    subject_id: subjectId,
                  });
                  setEdit(false);
                  load();
                }}
              >
                Salvează
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            <div>
              <span className="badge neutral">Deadline</span>{' '}
              <strong>{formatDateRo(h.deadline)}</strong>{' '}
              {h.done ? <span className="badge success">făcut</span> : null}
            </div>
            {h.description && (
              <div style={{ whiteSpace: 'pre-wrap', color: 'var(--text)' }}>{h.description}</div>
            )}
            {!readOnly && (
              <div>
                <button
                  className="btn btn-sm"
                  onClick={async () => {
                    await api.homeworks.update(hwId, {
                      title: h.title,
                      description: h.description ?? undefined,
                      deadline: h.deadline,
                      done: !h.done,
                      subject_id: h.subject_id,
                    });
                    load();
                  }}
                >
                  {h.done ? <><Icon name="undo" size={16} /> Marchează ca nefăcută</> : <><Icon name="check" size={16} /> Marchează ca făcută</>}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="card">
        <Attachments
          ownerType="homework"
          ownerId={hwId}
          items={h.attachments}
          readOnly={readOnly}
          onChange={load}
        />
      </div>
    </>
  );
}
