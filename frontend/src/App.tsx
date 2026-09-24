import { Routes, Route, Navigate } from 'react-router-dom';
import { Sidebar } from './components/Sidebar';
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
  return (
    <div className="app">
      <Sidebar />
      <main className="main">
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
      </main>
    </div>
  );
}
