import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  LineChart,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
  ReferenceLine,
} from 'recharts';
import { api, Dashboard, KlassDetail, ScheduleEntryWithSubject } from '../lib/api';
import { Timetable } from '../components/Timetable';
import { Icon } from '../components/Icon';
import { ChartTooltip, EmptyState, PageSkeleton } from '../components/ui';
import { confirmDialog } from '../lib/dialogs';
import { gradeTone } from '../lib/colors';
import { formatDateRo } from '../lib/format';

export function ClassDashboard() {
  const { id } = useParams();
  const classId = Number(id);
  const nav = useNavigate();
  const [data, setData] = useState<Dashboard | null>(null);
  const [klassDetail, setKlassDetail] = useState<KlassDetail | null>(null);
  const [schedule, setSchedule] = useState<ScheduleEntryWithSubject[]>([]);

  const load = async () => {
    const [d, k, s] = await Promise.all([
      api.classes.dashboard(classId),
      api.classes.get(classId),
      api.schedule.activeForClass(classId),
    ]);
    setData(d);
    setKlassDetail(k);
    setSchedule(s.entries);
  };
  useEffect(() => {
    load();
  }, [classId]);

  const nextVacation = useMemo(() => {
    if (!klassDetail) return null;
    const todayIso = new Date().toISOString().slice(0, 10);
    const upcoming = klassDetail.periods
      .filter((p) => p.kind === 'vacation' && p.start_date > todayIso)
      .sort((a, b) => a.start_date.localeCompare(b.start_date));
    if (upcoming.length === 0) return null;
    const v = upcoming[0];
    const start = new Date(v.start_date + 'T00:00:00');
    const days = Math.ceil((start.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    const weeks = Math.floor(days / 7);
    const remDays = days - weeks * 7;
    return { vacation: v, days, weeks, remDays };
  }, [klassDetail]);

  // Auto-close: if today is past the last module end date and class isn't closed yet
  useEffect(() => {
    if (!klassDetail || klassDetail.closed_at) return;
    const modules = klassDetail.periods.filter((p) => p.kind === 'module');
    if (modules.length === 0) return;
    const lastEnd = modules.reduce(
      (max, p) => (p.end_date > max ? p.end_date : max),
      modules[0].end_date,
    );
    const todayIso = new Date().toISOString().slice(0, 10);
    if (todayIso > lastEnd) {
      api.classes.close(classId).then(load).catch(() => {});
    }
  }, [klassDetail, classId]);

  if (!data) return <PageSkeleton />;

  const isClosed = !!klassDetail?.closed_at;

  const allGrades = data.subjects
    .flatMap((s) =>
      s.grades.map((g) => ({ date: g.date, value: g.value, subjectId: s.id })),
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  // Correct general average evolution: at each grade date, compute the average
  // of subject averages (subject avg = arithmetic mean of its grades so far,
  // mathematically rounded). Only subjects that have grades count.
  const perSubjectSums = new Map<number, { sum: number; count: number }>();
  const evolution = allGrades.map((g) => {
    const cur = perSubjectSums.get(g.subjectId) ?? { sum: 0, count: 0 };
    cur.sum += g.value;
    cur.count += 1;
    perSubjectSums.set(g.subjectId, cur);

    let totalRounded = 0;
    let n = 0;
    perSubjectSums.forEach((v) => {
      if (v.count === 0) return;
      const roundedAvg = Math.round(v.sum / v.count);
      totalRounded += roundedAvg;
      n += 1;
    });
    const gen = n > 0 ? totalRounded / n : 0;
    return { date: g.date, avg: Math.round(gen * 100) / 100 };
  });

  const dist = Array.from({ length: 10 }, (_, i) => ({
    grade: String(i + 1),
    n: allGrades.filter((g) => g.value === i + 1).length,
  }));

  const subjectsWithGrades = data.subjects.filter((s) => s.gradeCount > 0).length;
  const motivatedShare = data.totalAbsences > 0 ? data.totalMotivated / data.totalAbsences : 0;
  const genTone = data.totalGrades > 0 ? gradeTone(data.generalAverage) : 'none';

  const shortDate = (iso: string | number) => {
    const s = String(iso);
    return `${s.slice(8, 10)}.${s.slice(5, 7)}`;
  };

  const toggleYear = async () => {
    if (isClosed) {
      const ok = await confirmDialog({
        title: 'Redeschizi anul școlar?',
        body: 'Poți adăuga din nou note și absențe, de exemplu suplimentare. Raportul final rămâne disponibil.',
        confirmLabel: 'Redeschide anul',
      });
      if (!ok) return;
      await api.classes.reopen(classId);
    } else {
      const ok = await confirmDialog({
        title: 'Închizi anul școlar?',
        body: 'După închidere nu mai poți adăuga note sau absențe până nu redeschizi anul.',
        confirmLabel: 'Închide anul',
      });
      if (!ok) return;
      await api.classes.close(classId);
    }
    window.dispatchEvent(new Event('classes:updated'));
    load();
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{data.class.name}</h1>
          <div className="sub">
            {data.class.student_name} · {data.class.school_year}
            {data.class.profile && ` · ${data.class.profile}`}
          </div>
        </div>
        <div className="page-actions">
          <button className="btn" onClick={() => nav(`/rapoarte/${classId}`)}>
            <Icon name="chart" size={16} /> Rapoarte
          </button>
          <button className="btn" onClick={() => nav(`/clase/${classId}/structura`)}>
            <Icon name="calendar" size={16} /> Structura anului
          </button>
          <button className="btn" onClick={() => nav(`/clase/${classId}/setari`)}>
            <Icon name="settings" size={16} /> Setări
          </button>
          <button className="btn btn-ghost" onClick={toggleYear}>
            <Icon name={isClosed ? 'unlock' : 'lock'} size={16} />
            {isClosed ? 'Redeschide anul' : 'Închide anul'}
          </button>
        </div>
      </div>

      {isClosed && (
        <div className="callout success">
          <Icon name="flag" size={20} />
          <div className="body">
            <strong>An școlar încheiat</strong>
            <span>Situația e închisă. Redeschide anul doar dacă trebuie să adaugi suplimentare.</span>
          </div>
          <div className="actions">
            <a className="btn btn-success" href={api.reportFinalUrl(classId)} target="_blank" rel="noreferrer">
              <Icon name="download" size={16} /> Descarcă raportul final
            </a>
          </div>
        </div>
      )}

      <section className="summary" aria-label="Rezumat">
        <div className="summary-cell lead">
          <span className="label">Media generală</span>
          <span className={`num num-xl tone-${genTone}`}>
            {data.totalGrades > 0 ? data.generalAverage.toFixed(2) : '–'}
          </span>
          <span className="foot">Media mediilor pe materii, inclusiv purtarea</span>
        </div>
        <div className="summary-cell">
          <span className="label">Note</span>
          <span className="num num-lg">{data.totalGrades}</span>
          <span className="foot">
            la {subjectsWithGrades} din {data.subjects.length} materii
          </span>
        </div>
        <div className="summary-cell">
          <span className="label">Absențe</span>
          <span className="num num-lg">{data.totalAbsences}</span>
          {data.totalAbsences > 0 ? (
            <>
              <div
                className="split-bar"
                role="img"
                aria-label={`${data.totalMotivated} motivate, ${data.totalUnmotivated} nemotivate`}
              >
                <span className="a" style={{ flexGrow: motivatedShare }} />
                <span className="b" style={{ flexGrow: 1 - motivatedShare }} />
              </div>
              <div className="legend-row">
                <span className="k">
                  <i className="sw a" /> <strong>{data.totalMotivated}</strong> motivate
                </span>
                <span className="k">
                  <i className="sw b" /> <strong>{data.totalUnmotivated}</strong> nemotivate
                </span>
              </div>
            </>
          ) : (
            <span className="foot">Nicio absență până acum</span>
          )}
        </div>
        {nextVacation ? (
          <div className="summary-cell note">
            <span className="label">
              <Icon name="sun" size={15} /> Până la vacanță
            </span>
            <span className="num num-lg">
              {nextVacation.days} {nextVacation.days === 1 ? 'zi' : 'zile'}
            </span>
            <span className="foot">
              {nextVacation.vacation.name ? `${nextVacation.vacation.name}, ` : ''}
              din {formatDateRo(nextVacation.vacation.start_date)}
              {nextVacation.weeks > 0 &&
                ` · ${nextVacation.weeks} săpt.${nextVacation.remDays > 0 ? ` și ${nextVacation.remDays} z.` : ''}`}
            </span>
          </div>
        ) : (
          <div className="summary-cell">
            <span className="label">Materii</span>
            <span className="num num-lg">{data.subjects.length}</span>
            <span className="foot">în orarul clasei</span>
          </div>
        )}
      </section>

      <div className="grid cols-3 mb">
        <div className="card span-2">
          <div className="section-head">
            <h2 className="section-title">Evoluția mediei generale</h2>
            <span className="hint">Linia punctată marchează nota 5</span>
          </div>
          {evolution.length === 0 ? (
            <EmptyState icon="chart" title="Încă nu sunt note">
              Graficul apare după prima notă adăugată la o materie.
            </EmptyState>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={evolution} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={shortDate}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--border)' }}
                  padding={{ left: 16, right: 16 }}
                  tickMargin={6}
                  minTickGap={28}
                />
                <YAxis domain={[1, 10]} ticks={[1, 3, 5, 7, 10]} tickLine={false} axisLine={false} />
                <ReferenceLine y={5} stroke="var(--chart-2)" strokeDasharray="4 4" strokeOpacity={0.6} />
                <Tooltip
                  cursor={{ stroke: 'var(--border-strong)' }}
                  content={
                    <ChartTooltip
                      labelFormat={(l) => formatDateRo(String(l))}
                      format={(v) => `Media ${Number(v).toFixed(2)}`}
                    />
                  }
                />
                <Line
                  type="monotone"
                  dataKey="avg"
                  stroke="var(--chart-1)"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--bg-elev)' }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card">
          <div className="section-head">
            <h2 className="section-title">Distribuția notelor</h2>
            <span className="hint">roșu: sub 5</span>
          </div>
          {allGrades.length === 0 ? (
            <EmptyState icon="chart" title="Nimic de numărat încă" />
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={dist} margin={{ top: 8, right: 0, left: -26, bottom: 0 }} barCategoryGap={3}>
                <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                <XAxis dataKey="grade" tickLine={false} axisLine={{ stroke: 'var(--border)' }} interval={0} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: 'var(--bg-hover)' }}
                  content={
                    <ChartTooltip
                      labelFormat={(l) => `Nota ${l}`}
                      format={(v) => `${v} ${Number(v) === 1 ? 'notă' : 'note'}`}
                    />
                  }
                />
                <Bar dataKey="n" radius={[4, 4, 0, 0]}>
                  {dist.map((d) => (
                    <Cell key={d.grade} fill={Number(d.grade) < 5 ? 'var(--chart-2)' : 'var(--chart-1)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <h2 className="section-label">
        Materii <span className="hint">{data.subjects.length} în total</span>
      </h2>
      <div className="grid cols-3 mb-lg">
        {data.subjects.map((s) => {
          const progClass =
            s.progress >= 1 ? 'success' : s.progress >= 0.6 ? '' : s.progress >= 0.3 ? 'warning' : 'danger';
          const tone = s.gradeCount > 0 ? gradeTone(s.average) : 'none';
          return (
            <Link key={s.id} to={`/materii/${s.id}`} className="subject-card">
              <div className="head">
                <div style={{ minWidth: 0 }}>
                  <div className="name">{s.name}</div>
                  <div className="teacher">{s.teacher || 'Fără profesor'}</div>
                </div>
                <div className="avg">
                  <div className={`num num-lg tone-${tone}`}>{s.gradeCount > 0 ? s.average : '–'}</div>
                  {s.gradeCount > 0 && <div className="raw">{s.averageRaw.toFixed(2)}</div>}
                </div>
              </div>

              <div>
                <div className="meter-row">
                  <span>
                    {s.gradeCount} din {s.minRequired} note
                  </span>
                  <span>{Math.round(s.progress * 100)}%</span>
                </div>
                <div
                  className={`progress ${progClass}`}
                  role="progressbar"
                  aria-label={`Note la ${s.name}`}
                  aria-valuemin={0}
                  aria-valuemax={s.minRequired}
                  aria-valuenow={s.gradeCount}
                >
                  <div style={{ width: `${Math.min(s.progress * 100, 100)}%` }} />
                </div>
              </div>

              <div className="tags">
                <span className="badge neutral">
                  {s.absences.length} {s.absences.length === 1 ? 'absență' : 'absențe'}
                </span>
                {s.absencesUnmotivated > 0 && (
                  <span className="badge danger">{s.absencesUnmotivated} nemotivate</span>
                )}
                {s.risk.level === 'Ridicat' && s.gradeCount > 0 && (
                  <span className="badge warning">
                    <Icon name="alert" size={12} /> risc mare de ascultare
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </div>

      <div className="card">
        <div className="section-head">
          <h2 className="section-title">Orarul săptămânii</h2>
          <button className="btn btn-sm btn-ghost" onClick={() => nav(`/clase/${classId}/setari`)}>
            <Icon name="pencil" size={14} /> Editează orarul
          </button>
        </div>
        <Timetable entries={schedule} />
      </div>
    </>
  );
}
