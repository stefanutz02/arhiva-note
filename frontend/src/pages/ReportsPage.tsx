import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, Klass } from '../lib/api';
import { Icon } from '../components/Icon';
import { PageSkeleton } from '../components/ui';

type Item = {
  title: string;
  description: string;
  href: string;
  badge?: string;
  disabled?: boolean;
  disabledReason?: string;
};

export function ReportsPage() {
  const { id } = useParams();
  const classId = id ? Number(id) : null;
  const nav = useNavigate();
  const [klass, setKlass] = useState<Klass | null>(null);

  useEffect(() => {
    if (classId) api.classes.get(classId).then(setKlass);
  }, [classId]);

  if (classId === null) return <AllReports />;
  if (!klass) return <PageSkeleton />;

  const isClosed = !!klass.closed_at;

  const items: Item[] = [
    {
      title: 'Raport detaliat',
      description: 'Toate materiile + note, absențe, prezență, calendar an, statistici.',
      href: api.reportUrl(classId),
    },
    {
      title: 'Raport final',
      description: 'Generat doar după închiderea anului școlar. Format simplificat — fără minim note, fără predicții.',
      href: api.reportFinalUrl(classId),
      badge: isClosed ? 'an închis' : undefined,
      disabled: !isClosed,
      disabledReason: 'Disponibil doar după încheierea anului școlar.',
    },
    {
      title: 'Raport statistic',
      description: 'Doar grafice (medii pe materii, distribuția notelor) și date generale. Fără sugestii sau predicții.',
      href: api.reportStatisticUrl(classId),
    },
    {
      title: 'Orar săptămânal',
      description: 'PDF A4 landscape cu orarul săptămânal: materii color-coded, pauze între ore, profesori și diriginte.',
      href: api.reportScheduleUrl(classId),
      badge: 'landscape',
    },
    {
      title: 'Structura anului școlar',
      description: 'PDF A4 landscape cu structura anului: module, vacanțe, calendar complet și statistici (zile/săptămâni).',
      href: api.reportYearStructureUrl(classId),
      badge: 'landscape',
    },
    {
      title: 'Export JSON (clasă)',
      description: 'Toate datele clasei într-un singur fișier JSON: materii, note, absențe, orare, perioade.',
      href: api.exportClassJsonUrl(classId),
    },
  ];

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Rapoarte — {klass.name}</h1>
          <div className="sub">{klass.school_year} · {klass.student_name}</div>
        </div>
        <button className="btn" onClick={() => nav(`/clase/${classId}`)}><Icon name="arrowLeft" size={16} /> Înapoi la clasă</button>
      </div>

      <div className="grid cols-2">
        {items.map((it) => (
          <ReportCard key={it.title} item={it} />
        ))}
      </div>
    </>
  );
}

function AllReports() {
  const nav = useNavigate();
  const [classes, setClasses] = useState<Klass[]>([]);

  useEffect(() => {
    api.classes.list().then(setClasses);
  }, []);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Rapoarte — Total</h1>
          <div className="sub">Selectează o clasă pentru rapoarte specifice, sau exportă tot.</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="section-title">Export complet</div>
        <p style={{ marginTop: 0, color: 'var(--text-muted)' }}>
          Toate clasele, perioadele, materiile, notele, absențele, orarele și audit log-ul într-un fișier JSON.
        </p>
        <a className="btn btn-primary" href={api.exportAllJsonUrl}>
          <Icon name="download" size={16} /> Exportă tot (JSON)
        </a>
      </div>

      <div className="section-title">Rapoarte per clasă</div>
      <div className="grid cols-3">
        {classes.map((c) => (
          <div key={c.id} className="card subject-card" onClick={() => nav(`/rapoarte/${c.id}`)}>
            <div className="head">
              <div>
                <div className="name">{c.name}</div>
                <div className="teacher">{c.student_name}</div>
              </div>
              <span className="badge info">{c.school_year}</span>
            </div>
            {c.closed_at && <span className="badge success">An închis</span>}
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
              Click pentru rapoarte
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function ReportCard({ item }: { item: Item }) {
  return (
    <div className="card" style={{ opacity: item.disabled ? 0.55 : 1 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 10 }}>
        <div style={{ fontWeight: 600, fontSize: 15 }}>{item.title}</div>
        {item.badge && <span className="badge info">{item.badge}</span>}
      </div>
      <p style={{ marginTop: 6, color: 'var(--text-muted)', fontSize: 13 }}>{item.description}</p>
      {item.disabled ? (
        <div style={{ fontSize: 12, color: 'var(--warning)' }}>{item.disabledReason}</div>
      ) : (
        <a className="btn btn-primary" href={item.href} target="_blank" rel="noreferrer">
          <Icon name="download" size={16} /> Descarcă
        </a>
      )}
    </div>
  );
}
