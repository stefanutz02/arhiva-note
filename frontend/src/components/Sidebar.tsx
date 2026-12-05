import { NavLink, useNavigate } from 'react-router-dom';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { api, Klass, HomeworkRow } from '../lib/api';
import { ThemePref, useTheme } from '../lib/theme';
import { formatDateRo } from '../lib/format';
import { Icon, IconName } from './Icon';

const linkClass = ({ isActive }: { isActive: boolean }) => 'nav-link' + (isActive ? ' active' : '');

export function Sidebar() {
  const [classes, setClasses] = useState<Klass[]>([]);
  const [homeworks, setHomeworks] = useState<HomeworkRow[]>([]);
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
  const todayIso = new Date().toISOString().slice(0, 10);

  const open = homeworks.filter((h) => !h.done);
  const overdue = (kind: string) => open.filter((h) => h.kind === kind && h.deadline < todayIso).length;
  const active = (kind: string) => open.filter((h) => h.kind === kind && h.deadline >= todayIso).length;

  const upcoming = useMemo(
    () =>
      open
        .filter((h) => h.deadline >= todayIso)
        .sort((a, b) => a.deadline.localeCompare(b.deadline))
        .slice(0, 5),
    [homeworks, todayIso],
  );

  return (
    <aside className="sidebar" id="sidebar" aria-label="Navigare principală">
      <div className="brand">
        <BrandMark />
        <div>
          <div className="title">Arhiva Note</div>
          <div className="sub">Date salvate local</div>
        </div>
      </div>

      <nav className="nav-group">
        <NavItem to="/" end icon="home" label="Acasă" />
        <NavItem
          to="/teme"
          icon="notebook"
          label="Teme"
          count={active('homework')}
          alert={overdue('homework')}
          alertLabel="restante"
        />
        <NavItem
          to="/proiecte"
          icon="target"
          label="Proiecte"
          count={active('project')}
          alert={overdue('project')}
          alertLabel="restante"
        />
        <NavItem to="/lectii" icon="book" label="Lecții" />
        <NavItem to="/rapoarte" icon="chart" label="Rapoarte" />
      </nav>

      {upcoming.length > 0 && (
        <Section title="Termene apropiate">
          <ul className="deadlines">
            {upcoming.map((h) => {
              const days = Math.ceil((new Date(h.deadline + 'T00:00:00').getTime() - Date.now()) / 86400000);
              const urgent = days <= 2;
              const path = h.kind === 'project' ? '/proiecte' : '/teme';
              return (
                <li key={h.id}>
                  <NavLink to={`${path}/${h.id}`} className={({ isActive }) => 'deadline' + (isActive ? ' active' : '')}>
                    <span className={'when' + (urgent ? ' urgent' : '')}>
                      {days <= 0 ? 'azi' : days === 1 ? 'mâine' : `${days} zile`}
                    </span>
                    <span className="what">
                      <span className="t">{h.title}</span>
                      <span className="m">
                        {h.subject_name || h.class_name} · {formatDateRo(h.deadline)}
                      </span>
                    </span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      <Section
        title="Clase"
        action={
          <button className="btn btn-icon btn-ghost btn-xs" aria-label="Clasă nouă" title="Clasă nouă" onClick={() => navigate('/clase/nou')}>
            <Icon name="plus" size={16} />
          </button>
        }
      >
        {classes.length === 0 ? (
          <button className="btn btn-sm nav-cta" onClick={() => navigate('/clase/nou')}>
            <Icon name="plus" size={16} /> Creează prima clasă
          </button>
        ) : (
          classes.map((c) => (
            <NavLink key={c.id} to={`/clase/${c.id}`} className={linkClass}>
              <span className={'class-dot' + (c.closed_at ? ' closed' : '')} aria-hidden="true">
                {c.closed_at ? <Icon name="lock" size={12} /> : null}
              </span>
              <span className="nav-text">
                <span className="truncate">{c.name}</span>
                <span className="nav-meta">
                  {c.school_year}
                  {c.closed_at ? ' · închisă' : ''}
                </span>
              </span>
            </NavLink>
          ))
        )}
      </Section>

      <YearStructures classes={classes} yearStatus={yearStatus} />

      <div className="sidebar-foot">
        <nav className="nav-group">
          <NavItem to="/audit" icon="history" label="Istoric modificări" />
          <NavItem to="/settings" icon="settings" label="Setări" />
        </nav>
        <ThemeSwitch />
      </div>
    </aside>
  );
}

function BrandMark() {
  return (
    <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--accent)" />
      <path d="M9 23 15 9h2l6 14" fill="none" stroke="var(--on-accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11.5 18h9" stroke="var(--on-accent)" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function NavItem({
  to,
  icon,
  label,
  end,
  count,
  alert,
  alertLabel,
}: {
  to: string;
  icon: IconName;
  label: string;
  end?: boolean;
  count?: number;
  alert?: number;
  alertLabel?: string;
}) {
  return (
    <NavLink to={to} end={end} className={linkClass}>
      <Icon name={icon} />
      <span className="nav-text">{label}</span>
      {alert ? (
        <span className="count danger" title={`${alert} ${alertLabel ?? ''}`}>
          {alert}
          <span className="sr-only"> {alertLabel}</span>
        </span>
      ) : count ? (
        <span className="count">{count}</span>
      ) : null}
    </NavLink>
  );
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="nav-block">
      <div className="nav-section">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function ThemeSwitch() {
  const { pref, setPref } = useTheme();
  const opts: { v: ThemePref; icon: IconName; label: string }[] = [
    { v: 'light', icon: 'sun', label: 'Luminoasă' },
    { v: 'dark', icon: 'moon', label: 'Întunecată' },
    { v: 'system', icon: 'monitor', label: 'Ca sistemul' },
  ];
  return (
    <div className="segmented" role="radiogroup" aria-label="Temă">
      {opts.map((o) => (
        <button
          key={o.v}
          role="radio"
          aria-checked={pref === o.v}
          className={'seg' + (pref === o.v ? ' on' : '')}
          onClick={() => setPref(o.v)}
          title={o.label}
        >
          <Icon name={o.icon} size={16} />
          <span className="sr-only">{o.label}</span>
        </button>
      ))}
    </div>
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

function YearStructures({ classes, yearStatus }: { classes: Klass[]; yearStatus: YearStatusMap }) {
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
    <Section title="Structura anului">
      {years.map(([year, cs]) => {
        const allClosed = cs.every((c) => c.closed_at);
        const kind = yearStatus.byYear.get(year);
        return (
          <NavLink key={year} to={`/clase/${cs[0].id}/structura`} className={linkClass}>
            <Icon name="calendar" />
            <span className="nav-text">
              <span>{year}</span>
              <span className="nav-meta">
                {cs.length} {cs.length === 1 ? 'clasă' : 'clase'}
              </span>
            </span>
            {kind === 'current' && <span className="badge info">curent</span>}
            {kind === 'future' && <span className="badge warning">viitor</span>}
            {kind === 'past' && allClosed && <span className="badge neutral">închis</span>}
          </NavLink>
        );
      })}
    </Section>
  );
}
