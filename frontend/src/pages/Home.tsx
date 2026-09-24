import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, Klass } from '../lib/api';
import { formatDateTimeRo } from '../lib/format';

export function Home() {
  const [classes, setClasses] = useState<Klass[]>([]);
  const nav = useNavigate();

  useEffect(() => {
    api.classes.list().then(setClasses);
  }, []);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Bun venit</h1>
          <div className="sub">Selectează o clasă sau creează una nouă pentru a începe.</div>
        </div>
        <button className="btn btn-primary" onClick={() => nav('/clase/nou')}>
          + Clasă nouă
        </button>
      </div>

      {classes.length === 0 ? (
        <div className="card">
          <div className="empty">
            <h2 style={{ marginTop: 0 }}>Nicio clasă creată încă</h2>
            <p>Creează prima clasă pentru a începe arhivarea notelor și absențelor.</p>
            <button className="btn btn-primary" onClick={() => nav('/clase/nou')}>
              Creează prima clasă
            </button>
          </div>
        </div>
      ) : (
        <div className="grid cols-3">
          {classes.map((c) => (
            <Link key={c.id} to={`/clase/${c.id}`} className="card subject-card">
              <div className="head">
                <div>
                  <div className="name">{c.name}</div>
                  <div className="teacher">{c.profile || '—'}</div>
                </div>
                <span className="badge info">{c.school_year}</span>
              </div>
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, marginTop: 6 }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Elev</div>
                <div style={{ fontWeight: 500 }}>{c.student_name}</div>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-soft)' }}>
                Actualizat: {formatDateTimeRo(c.updated_at)}
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
