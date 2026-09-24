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
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { api, Dashboard, KlassDetail, ScheduleEntryWithSubject } from '../lib/api';
import { Timetable } from '../components/Timetable';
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

  if (!data) return <div className="empty">Se încarcă…</div>;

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

  const absDist = [
    { name: 'Motivate', value: data.totalMotivated, color: '#10b981' },
    { name: 'Nemotivate', value: data.totalUnmotivated, color: '#ef4444' },
  ];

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
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {isClosed && (
            <a
              className="btn btn-primary"
              href={api.reportFinalUrl(classId)}
              target="_blank"
              rel="noreferrer"
              style={{ background: '#16a34a', borderColor: '#16a34a' }}
            >
              🏁 Raport Final
            </a>
          )}
          <button className="btn" onClick={() => nav(`/rapoarte/${classId}`)}>
            📊 Rapoarte
          </button>
          <button className="btn" onClick={() => nav(`/clase/${classId}/structura`)}>
            📅 Structură an
          </button>
          <button className="btn" onClick={() => nav(`/clase/${classId}/setari`)}>
            ⚙ Setări
          </button>
          {isClosed ? (
            <button
              className="btn"
              onClick={async () => {
                if (confirm('Redeschizi anul pentru a putea adăuga suplimentare?')) {
                  await api.classes.reopen(classId);
                  load();
                }
              }}
            >
              🔓 Redeschide an
            </button>
          ) : (
            <button
              className="btn"
              onClick={async () => {
                if (confirm('Închizi anul școlar manual?')) {
                  await api.classes.close(classId);
                  load();
                }
              }}
            >
              🔒 Închide an
            </button>
          )}
        </div>
      </div>

      {isClosed && (
        <div
          className="card"
          style={{
            marginBottom: 18,
            background: 'var(--success-soft)',
            borderColor: 'var(--success)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div>
            <strong style={{ color: 'var(--success)' }}>An școlar încheiat</strong>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Situația este încheiată automat. Folosește „Redeschide an" doar pentru a adăuga suplimentare.
            </div>
          </div>
          <a
            className="btn btn-primary"
            href={api.reportFinalUrl(classId)}
            target="_blank"
            rel="noreferrer"
          >
            🏁 Descarcă Raport Final
          </a>
        </div>
      )}

      <div className="grid cols-4" style={{ marginBottom: 20 }}>
        <div className="card stat">
          <span className="label">Media generală</span>
          <span className="value">{data.generalAverage.toFixed(2)}</span>
          <span className="delta">media aritmetică a mediilor (inclusiv PURTARE)</span>
        </div>
        <div className="card stat">
          <span className="label">Total note</span>
          <span className="value">{data.totalGrades}</span>
        </div>
        <div className="card stat">
          <span className="label">Total absențe</span>
          <span className="value">{data.totalAbsences}</span>
          <span className="delta">
            <span className="badge success">{data.totalMotivated} motivate</span>{' '}
            <span className="badge danger">{data.totalUnmotivated} nemotivate</span>
          </span>
        </div>
        {nextVacation ? (
          <div className="card stat" style={{ background: 'var(--warning-soft)' }}>
            <span className="label">Următoarea vacanță</span>
            <span className="value">{nextVacation.days} zile</span>
            <span className="delta">
              {nextVacation.weeks > 0
                ? `${nextVacation.weeks} săpt. ${nextVacation.remDays > 0 ? '+ ' + nextVacation.remDays + ' z.' : ''}`
                : 'sub o săptămână'}{' '}
              · începe {formatDateRo(nextVacation.vacation.start_date)}
            </span>
          </div>
        ) : (
          <div className="card stat">
            <span className="label">Materii</span>
            <span className="value">{data.subjects.length}</span>
          </div>
        )}
      </div>

      <div className="grid cols-3" style={{ marginBottom: 20 }}>
        <div className="card" style={{ gridColumn: 'span 2' }}>
          <div className="section-title">Evoluția mediei generale</div>
          {evolution.length === 0 ? (
            <div className="empty">Nu există încă note.</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={evolution}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={11} />
                <YAxis domain={[1, 10]} stroke="var(--text-muted)" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--bg-elev)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                  }}
                />
                <Line type="monotone" dataKey="avg" stroke="var(--accent)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card">
          <div className="section-title">Distribuția absențelor</div>
          {data.totalAbsences === 0 ? (
            <div className="empty">Nicio absență.</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={absDist} dataKey="value" nameKey="name" outerRadius={70} label>
                  {absDist.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="section-title">Distribuția notelor</div>
        {allGrades.length === 0 ? (
          <div className="empty">Nu există încă note.</div>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={dist}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="grade" stroke="var(--text-muted)" fontSize={11} />
              <YAxis stroke="var(--text-muted)" fontSize={11} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  background: 'var(--bg-elev)',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                }}
              />
              <Bar dataKey="n" fill="var(--accent)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="section-title">Orar săptămânal</div>
        <Timetable entries={schedule} />
      </div>

      <div className="section-title">Materii</div>
      <div className="grid cols-3">
        {data.subjects.map((s) => {
          const progClass =
            s.progress >= 1 ? 'success' : s.progress >= 0.6 ? '' : s.progress >= 0.3 ? 'warning' : 'danger';
          return (
            <Link key={s.id} to={`/materii/${s.id}`} className="subject-card">
              <div className="head">
                <div>
                  <div className="name">{s.name}</div>
                  <div className="teacher">{s.teacher || 'fără profesor'}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--accent)' }}>
                    {s.gradeCount > 0 ? s.average : '–'}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    media {s.gradeCount > 0 ? `(${s.averageRaw.toFixed(2)})` : ''}
                  </div>
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)' }}>
                  <span>
                    {s.gradeCount} / {s.minRequired} note
                  </span>
                  <span>{Math.round(s.progress * 100)}%</span>
                </div>
                <div className={`progress ${progClass}`}>
                  <div style={{ width: `${Math.min(s.progress * 100, 100)}%` }} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span className="badge neutral">{s.absences.length} abs.</span>
                {s.absencesUnmotivated > 0 && (
                  <span className="badge danger">{s.absencesUnmotivated} nemotivate</span>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
