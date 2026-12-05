import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, LessonDetail } from '../lib/api';
import { Attachments } from '../components/Attachments';
import { DateInput } from '../components/DateInput';
import { formatDateRo } from '../lib/format';
import { Icon } from '../components/Icon';
import { confirmDialog } from '../lib/dialogs';
import { PageSkeleton } from '../components/ui';

export function LessonDetailPage() {
  const { id } = useParams();
  const lessonId = Number(id);
  const nav = useNavigate();
  const [l, setL] = useState<LessonDetail | null>(null);
  const [edit, setEdit] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [description, setDescription] = useState('');

  const load = () =>
    api.lessons.get(lessonId).then((d) => {
      setL(d);
      setTitle(d.title);
      setDate(d.date);
      setDescription(d.description || '');
    });

  useEffect(() => {
    load();
  }, [lessonId]);

  if (!l) return <PageSkeleton />;
  const readOnly = !!l.archived;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{l.title}</h1>
          <div className="sub">
            <Link to={`/materii/${l.subject_id}`}>{l.subject_name}</Link> ·{' '}
            {formatDateRo(l.date)}
            {l.archived ? ' · ARHIVAT' : ''}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => nav(-1)}>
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
                  if (await confirmDialog({ title: 'Ștergi această lecție și toate documentele?', danger: true })) {
                    await api.lessons.remove(lessonId);
                    nav(-1);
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
              Titlu
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label>
              Data
              <DateInput value={date} onChange={setDate} />
            </label>
            <label>
              Descriere / notițe
              <textarea
                className="input"
                rows={6}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button
                className="btn btn-primary"
                onClick={async () => {
                  await api.lessons.update(lessonId, { title, date, description });
                  setEdit(false);
                  load();
                }}
              >
                Salvează
              </button>
            </div>
          </div>
        ) : l.description ? (
          <div style={{ whiteSpace: 'pre-wrap' }}>{l.description}</div>
        ) : (
          <div className="empty" style={{ fontSize: 13 }}>
            Fără descriere.
          </div>
        )}
      </div>

      <div className="card">
        <Attachments
          ownerType="lesson"
          ownerId={lessonId}
          items={l.attachments}
          readOnly={readOnly}
          onChange={load}
        />
      </div>
    </>
  );
}
