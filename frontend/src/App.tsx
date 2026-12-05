import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Sidebar } from './components/Sidebar';
import { Icon } from './components/Icon';
import { DialogHost } from './lib/dialogs';
import { Home } from './pages/Home';
import { CreateClass } from './pages/CreateClass';
import { ClassDashboard } from './pages/ClassDashboard';
import { ClassSettings } from './pages/ClassSettings';
import { SubjectPage } from './pages/SubjectPage';
import { YearStructurePage } from './pages/YearStructurePage';
import { ReportsPage } from './pages/ReportsPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { SettingsPage } from './pages/SettingsPage';
import { HomeworksPage } from './pages/HomeworksPage';
import { HomeworkDetailPage } from './pages/HomeworkDetailPage';
import { LessonsPage } from './pages/LessonsPage';
import { LessonDetailPage } from './pages/LessonDetailPage';

export default function App() {
  const [navOpen, setNavOpen] = useState(false);
  const location = useLocation();

  // Close the mobile drawer on navigation and scroll the new page to the top.
  useEffect(() => {
    setNavOpen(false);
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  useEffect(() => {
    if (!navOpen) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && setNavOpen(false);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [navOpen]);

  return (
    <div className={'app' + (navOpen ? ' nav-open' : '')}>
      <a className="skip-link" href="#continut">
        Sari la conținut
      </a>

      <header className="topbar">
        <button
          className="btn btn-icon btn-ghost"
          aria-label={navOpen ? 'Închide meniul' : 'Deschide meniul'}
          aria-expanded={navOpen}
          aria-controls="sidebar"
          onClick={() => setNavOpen((v) => !v)}
        >
          <Icon name={navOpen ? 'x' : 'menu'} size={20} />
        </button>
        <span className="topbar-title">Arhiva Note</span>
      </header>

      <Sidebar />
      <div className="scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />

      <main className="main" id="continut" tabIndex={-1}>
        <div className="page" key={location.pathname}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/clase/nou" element={<CreateClass />} />
            <Route path="/clase/:id" element={<ClassDashboard />} />
            <Route path="/clase/:id/setari" element={<ClassSettings />} />
            <Route path="/clase/:id/structura" element={<YearStructurePage />} />
            <Route path="/rapoarte" element={<ReportsPage />} />
            <Route path="/rapoarte/:id" element={<ReportsPage />} />
            <Route path="/materii/:subjectId" element={<SubjectPage />} />
            <Route path="/teme" element={<HomeworksPage kind="homework" />} />
            <Route path="/teme/clasa/:id" element={<HomeworksPage kind="homework" />} />
            <Route path="/teme/:id" element={<HomeworkDetailPage />} />
            <Route path="/proiecte" element={<HomeworksPage kind="project" />} />
            <Route path="/proiecte/clasa/:id" element={<HomeworksPage kind="project" />} />
            <Route path="/proiecte/:id" element={<HomeworkDetailPage />} />
            <Route path="/lectii" element={<LessonsPage />} />
            <Route path="/lectii/:id" element={<LessonDetailPage />} />
            <Route path="/audit" element={<AuditLogPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>

      <DialogHost />
    </div>
  );
}
