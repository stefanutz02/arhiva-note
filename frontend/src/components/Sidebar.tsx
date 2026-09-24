import { NavLink, useNavigate } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { api, Klass, HomeworkRow } from '../lib/api';
import { useTheme } from '../lib/theme';
import { formatDateRo } from '../lib/format';

export function Sidebar() {
  const [classes, setClasses] = useState<Klass[]>([]);
  const [homeworks, setHomeworks] = useState<HomeworkRow[]>([]);
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();

  const reloadHomeworks = () =>
    api.homeworks
      .list({ includeArchived: false })
      .then(setHomeworks)
      .catch(() => setHomeworks([]));

  useEffect(() => {
    api.classes.list().then(setClasses).catch(() => setClasses([]));
    reloadHomeworks();
    const onUpdate = () => {
      api.classes.list().then(setClasses).catch(() => {});
      reloadHomeworks();
    };
    window.addEventListener('classes:updated', onUpdate);
    window.addEventListener('homeworks:updated', onUpdate);
    return () => {
      window.removeEventListener('classes:updated', onUpdate);
      window.removeEventListener('homeworks:updated', onUpdate);
    };
  }, []);

  const yearStatus = useMemo(() => computeYearStatus(classes), [classes]);
  const currentYear = yearStatus.current;

  const todayIso = new Date().toISOString().slice(0, 10);

  const themes = homeworks.filter((h) => h.kind === 'homework');
  const projects = homeworks.filter((h) => h.kind === 'project');

  const upcomingTeme = useMemo(
    () =>
      themes
        .filter((h) => !h.done && h.deadline >= todayIso)
        .sort((a, b) => a.deadline.localeCompare(b.deadline))
        .slice(0, 5),
    [themes, todayIso],
  );
  const upcomingProiecte = useMemo(
    () =>
      projects
        .filter((h) => !h.done && h.deadline >= todayIso)
        .sort((a, b) => a.deadline.localeCompare(b.deadline))
        .slice(0, 5),
    [projects, todayIso],
  );
  const overdueTeme = themes.filter((h) => !h.done && h.deadline < todayIso).length;
  const overdueProiecte = projects.filter((h) => !h.done && h.deadline < todayIso).length;

  const temeYear = themes.filter((h) => h.school_year === currentYear).length;
  const proiecteYear = projects.filter((h) => h.school_year === currentYear).length;

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="logo">A</div>
        <div>
          <div className="title">Arhiva Note</div>
          <div className="sub">Local · v1.0</div>
        </div>
      </div>

      <NavLink to="/" end className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
        <span className="icon">⌂</span> Acasă
      </NavLink>
      <NavLink to="/rapoarte" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
        <span className="icon">📊</span> Rapoarte
      </NavLink>
      <NavLink to="/audit" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
        <span className="icon">≡</span> Audit log
      </NavLink>
      <NavLink to="/settings" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
        <span className="icon">⚙</span> Setări
      </NavLink>

      <DeadlineSection
        title="Teme"
        icon="📝"
        path="/teme"
        rows={upcomingTeme}
        overdue={overdueTeme}
        totalYear={temeYear}
        yearLabel={currentYear}
      />

      <DeadlineSection
        title="Proiecte"
        icon="🎯"
        path="/proiecte"
        rows={upcomingProiecte}
        overdue={overdueProiecte}
        totalYear={proiecteYear}
        yearLabel={currentYear}
      />

      <div className="nav-section">Lecții</div>
      <NavLink to="/lectii" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
        <span className="icon">📚</span> Lecții
      </NavLink>

      <div className="nav-section">Clase</div>
      {classes.length === 0 && (
        <div style={{ padding: '8px 12px', color: 'var(--text-muted)', fontSize: 12 }}>
          Nicio clasă încă.
        </div>
      )}
      {classes.map((c) => (
        <NavLink
          key={c.id}
          to={`/clase/${c.id}`}
          className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}
        >
          <span className="icon">{c.closed_at ? '🔒' : '◆'}</span>
          <div style={{ overflow: 'hidden' }}>
            <div
              style={{
                fontSize: 13,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {c.name}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.school_year}</div>
          </div>
        </NavLink>
      ))}

      <button className="btn btn-sm" style={{ marginTop: 8 }} onClick={() => navigate('/clase/nou')}>
        + Clasă nouă
      </button>

      <YearStructures classes={classes} yearStatus={yearStatus} />

      <div className="theme-toggle">
        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Temă</span>
        <button className="btn btn-sm" onClick={toggle}>
          {theme === 'light' ? '☾ Dark' : '☀ Light'}
        </button>
      </div>
    </aside>
  );
}

function DeadlineSection({
  title,
  icon,
  path,
  rows,
  overdue,
  totalYear,
  yearLabel,
}: {
  title: string;
  icon: string;
  path: string;
  rows: HomeworkRow[];
  overdue: number;
  totalYear: number;
  yearLabel: string | null;
}) {
  return (
    <>
      <div className="nav-section">
        {title}
        {totalYear > 0 && (
          <span style={{ marginLeft: 6, fontSize: 10, color: 'var(--text-muted)' }}>
            · {totalYear} an curent
          </span>
        )}
      </div>
      <NavLink to={path} end className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
        <span className="icon">{icon}</span>
        <div style={{ overflow: 'hidden' }}>
          <div style={{ fontSize: 13 }}>
            Toate
            {overdue > 0 && (
              <span className="badge danger" style={{ marginLeft: 6, fontSize: 9, padding: '1px 6px' }}>
                {overdue} restante
              </span>
            )}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{yearLabel ?? '—'}</div>
        </div>
      </NavLink>
      {rows.length > 0 && (
        <div style={{ padding: '4px 12px 8px' }}>
          {rows.map((h) => {
            const days = Math.ceil(
              (new Date(h.deadline + 'T00:00:00').getTime() - Date.now()) / 86400000,
            );
            const urgent = days <= 2;
            return (
              <NavLink
                key={h.id}
                to={`${path}/${h.id}`}
                className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}
                style={{ padding: '4px 8px', marginLeft: 8 }}
              >
                <span style={{ fontSize: 11, color: urgent ? 'var(--danger)' : 'var(--text-muted)', width: 36 }}>
                  {days === 0 ? 'azi' : days === 1 ? 'mâine' : `${days}z`}
                </span>
                <div style={{ overflow: 'hidden' }}>
                  <div
                    style={{
                      fontSize: 12,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {h.title}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                    {formatDateRo(h.deadline)} · {h.class_name}
                    {h.subject_name ? ` · ${h.subject_name}` : ''}
                  </div>
                </div>
              </NavLink>
            );
          })}
        </div>
      )}
    </>
  );
}

type YearKind = 'past' | 'current' | 'future';
type YearStatusMap = { byYear: Map<string, YearKind>; current: string | null };

function computeYearStatus(classes: Klass[]): YearStatusMap {
  const today = new Date().toISOString().slice(0, 10);
  // Aggregate min(first_module_start) / max(last_module_end) per year
  const agg = new Map<string, { start: string | null; end: string | null }>();
  for (const c of classes) {
    const cur = agg.get(c.school_year) ?? { start: null, end: null };
    const s = c.first_module_start ?? null;
    const e = c.last_module_end ?? null;
    if (s && (!cur.start || s < cur.start)) cur.start = s;
    if (e && (!cur.end || e > cur.end)) cur.end = e;
    agg.set(c.school_year, cur);
  }
  const byYear = new Map<string, YearKind>();
  for (const [year, { start, end }] of agg) {
    if (start && start > today) byYear.set(year, 'future');
    else if (end && end < today) byYear.set(year, 'past');
    else if (start && end && start <= today && today <= end) byYear.set(year, 'current');
    else byYear.set(year, 'past'); // fallback (no modules defined)
  }
  // Current = first year tagged 'current'; if none, fallback to most recent non-future
  let current: string | null = null;
  for (const [y, k] of byYear) if (k === 'current') current = current ?? y;
  if (!current) {
    const past = Array.from(byYear.entries())
      .filter(([, k]) => k === 'past')
      .map(([y]) => y)
      .sort((a, b) => b.localeCompare(a));
    current = past[0] ?? null;
  }
  return { byYear, current };
}

function YearStructures({
  classes,
  yearStatus,
}: {
  classes: Klass[];
  yearStatus: YearStatusMap;
}) {
  const years = useMemo(() => {
    const map = new Map<string, Klass[]>();
    for (const c of classes) {
      if (!map.has(c.school_year)) map.set(c.school_year, []);
      map.get(c.school_year)!.push(c);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [classes]);

  if (years.length === 0) return null;

  return (
    <>
      <div className="nav-section">Structură an</div>
      {years.map(([year, cs]) => {
        const allClosed = cs.every((c) => c.closed_at);
        const kind = yearStatus.byYear.get(year);
        return (
          <NavLink
            key={year}
            to={`/clase/${cs[0].id}/structura`}
            className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}
          >
            <span className="icon">📅</span>
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: 13 }}>
                {year}
                {kind === 'current' && (
                  <span
                    className="badge info"
                    style={{ marginLeft: 6, fontSize: 9, padding: '1px 6px' }}
                  >
                    curent
                  </span>
                )}
                {kind === 'future' && (
                  <span
                    className="badge warning"
                    style={{ marginLeft: 6, fontSize: 9, padding: '1px 6px' }}
                  >
                    viitor
                  </span>
                )}
                {kind === 'past' && allClosed && (
                  <span
                    className="badge neutral"
                    style={{ marginLeft: 6, fontSize: 9, padding: '1px 6px' }}
                  >
                    închis
                  </span>
                )}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {cs.length} {cs.length === 1 ? 'clasă' : 'clase'}
              </div>
            </div>
          </NavLink>
        );
      })}
    </>
  );
}
