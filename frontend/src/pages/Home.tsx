import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, Klass } from '../lib/api';
import { formatDateTimeRo } from '../lib/format';
import { Icon } from '../components/Icon';
import { EmptyState } from '../components/ui';

export function Home() {
  const [classes, setClasses] = useState<Klass[] | null>(null);
  const nav = useNavigate();

  useEffect(() => {
    api.classes.list().then(setClasses).catch(() => setClasses([]));
  }, []);

  const sorted = classes ? [...classes].sort((a, b) => b.school_year.localeCompare(a.school_year)) : null;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Clasele tale</h1>
          <div className="sub">Alege o clasă ca să vezi notele, absențele și orarul.</div>
        </div>
        {classes && classes.length > 0 && (
          <div className="page-actions">
            <button className="btn btn-primary" onClick={() => nav('/clase/nou')}>
              <Icon name="plus" size={16} /> Clasă nouă
            </button>
          </div>
        )}
      </div>

      {sorted === null ? (
        <div className="grid cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton">
              <div className="sk" style={{ height: 170 }} />
            </div>
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="layers"
            title="Începe cu prima clasă"
            action={
              <button className="btn btn-primary" onClick={() => nav('/clase/nou')}>
                <Icon name="plus" size={16} /> Creează prima clasă
              </button>
            }
          >
            O clasă ține un an școlar: materiile, orarul, modulele și vacanțele. Notele și absențele le adaugi apoi pe
            fiecare materie.
          </EmptyState>
        </div>
      ) : (
        <div className="grid cols-3">
          {sorted.map((c) => (
            <Link key={c.id} to={`/clase/${c.id}`} className="subject-card class-card">
              <div className="head">
                <div style={{ minWidth: 0 }}>
                  <div className="name">{c.name}</div>
                  <div className="teacher">{c.profile || 'Fără profil'}</div>
                </div>
                {c.closed_at ? (
                  <span className="badge neutral">
                    <Icon name="lock" size={12} /> {c.school_year}
                  </span>
                ) : (
                  <span className="badge info">{c.school_year}</span>
                )}
              </div>
              <div className="student">
                <Icon name="user" size={16} />
                <strong>{c.student_name}</strong>
              </div>
              <div className="updated">Ultima modificare: {formatDateTimeRo(c.updated_at)}</div>
            </Link>
          ))}
          <Link to="/clase/nou" className="subject-card new-card">
            <Icon name="plus" size={20} />
            Adaugă o clasă
          </Link>
        </div>
      )}
    </>
  );
}
