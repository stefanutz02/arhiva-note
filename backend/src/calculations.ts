import { db } from './db';

export type Grade = { id: number; subject_id: number; value: number; date: string; note: string | null };
export type Absence = { id: number; subject_id: number; date: string; reason: string | null; motivated: number };
export type Subject = {
  id: number;
  class_id: number;
  name: string;
  teacher: string | null;
  hours_per_week: number;
};

export function roundMatemathic(avg: number): number {
  return Math.round(avg);
}

export function rawAverage(grades: Grade[]): number {
  if (grades.length === 0) return 0;
  return grades.reduce((s, g) => s + g.value, 0) / grades.length;
}

export function subjectAverage(grades: Grade[]): number {
  return roundMatemathic(rawAverage(grades));
}

export function minGradesRequired(hoursPerWeek: number, subjectName?: string): number {
  if (subjectName && subjectName.trim().toUpperCase() === 'PURTARE') return 5;
  return hoursPerWeek + 3;
}

export function gradeNeededForTargetAverage(currentGrades: Grade[], target: number): number | null {
  for (let g = 1; g <= 10; g++) {
    const newAvg = (currentGrades.reduce((s, x) => s + x.value, 0) + g) / (currentGrades.length + 1);
    if (roundMatemathic(newAvg) >= target) return g;
  }
  return null;
}

export function simulateGrade(currentGrades: Grade[], next: number): number {
  const arr = [...currentGrades, { value: next } as Grade];
  return Math.round(rawAverage(arr) * 100) / 100;
}

export function predictFinalAverage(grades: Grade[], minRequired: number): number {
  if (grades.length === 0) return 0;
  const current = rawAverage(grades);
  if (grades.length < 2) return Math.round(current * 100) / 100;
  const sorted = [...grades].sort((a, b) => a.date.localeCompare(b.date));
  const half = Math.floor(sorted.length / 2);
  const firstHalf = sorted.slice(0, half).reduce((s, g) => s + g.value, 0) / Math.max(half, 1);
  const secondHalf =
    sorted.slice(half).reduce((s, g) => s + g.value, 0) / Math.max(sorted.length - half, 1);
  const trend = secondHalf - firstHalf;
  const remaining = Math.max(minRequired - grades.length, 0);
  const projected = Math.max(1, Math.min(10, current + trend * 0.4));
  const total = current * grades.length + projected * remaining;
  const result = total / (grades.length + remaining);
  return Math.round(result * 100) / 100;
}

export type RiskLevel = 'Scăzut' | 'Mediu' | 'Ridicat';

export function riskOfBeingCalled(
  grades: Grade[],
  minRequired: number,
): { level: RiskLevel; score: number; reason: string } {
  if (grades.length === 0) {
    return { level: 'Ridicat', score: 100, reason: 'Nicio notă înregistrată încă.' };
  }
  const sorted = [...grades].sort((a, b) => b.date.localeCompare(a.date));
  const lastDate = new Date(sorted[0].date);
  const daysSince = Math.floor((Date.now() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
  const deficit = Math.max(minRequired - grades.length, 0);

  let score = 0;
  score += Math.min(daysSince * 2, 60);
  score += deficit * 12;
  if (grades.length < minRequired / 2) score += 15;

  let level: RiskLevel = 'Scăzut';
  if (score >= 60) level = 'Ridicat';
  else if (score >= 30) level = 'Mediu';

  const reason =
    `Ultima notă acum ${daysSince} zile. ` +
    (deficit > 0 ? `Mai sunt necesare ${deficit} note până la minimul cerut.` : 'Numărul minim de note a fost atins.');

  return { level, score: Math.min(score, 100), reason };
}

export function suggestionsForSubject(grades: Grade[], minRequired: number) {
  const currentRounded = subjectAverage(grades);
  const target = Math.min(10, currentRounded + 1);
  const needed = gradeNeededForTargetAverage(grades, target);
  const sims = [10, 9, 8, 7].map((g) => ({ grade: g, average: simulateGrade(grades, g) }));
  return {
    currentAverage: currentRounded,
    rawAverage: Math.round(rawAverage(grades) * 100) / 100,
    targetAverage: target,
    gradeNeeded: needed,
    simulations: sims,
    predictedFinal: predictFinalAverage(grades, minRequired),
  };
}

export function getSubjectsWithStats(classId: number) {
  const subjects = db
    .prepare(`SELECT * FROM subjects WHERE class_id = ? ORDER BY name COLLATE NOCASE`)
    .all(classId) as Subject[];

  return subjects.map((s) => {
    const grades = db
      .prepare(`SELECT * FROM grades WHERE subject_id = ? ORDER BY date`)
      .all(s.id) as Grade[];
    const absences = db
      .prepare(`SELECT * FROM absences WHERE subject_id = ? ORDER BY date`)
      .all(s.id) as Absence[];
    const minReq = minGradesRequired(s.hours_per_week, s.name);
    const avgRaw = rawAverage(grades);
    return {
      ...s,
      grades,
      absences,
      minRequired: minReq,
      gradeCount: grades.length,
      progress: Math.min(grades.length / minReq, 1),
      average: subjectAverage(grades),
      averageRaw: Math.round(avgRaw * 100) / 100,
      absencesMotivated: absences.filter((a) => a.motivated).length,
      absencesUnmotivated: absences.filter((a) => !a.motivated).length,
      risk: riskOfBeingCalled(grades, minReq),
      suggestions: suggestionsForSubject(grades, minReq),
      predictedFinal: predictFinalAverage(grades, minReq),
    };
  });
}

export function classSummary(classId: number) {
  const subjects = getSubjectsWithStats(classId);
  const subjectsWithGrades = subjects.filter((s) => s.gradeCount > 0);
  const generalAverage =
    subjectsWithGrades.length > 0
      ? subjectsWithGrades.reduce((s, x) => s + x.average, 0) / subjectsWithGrades.length
      : 0;
  const totalGrades = subjects.reduce((s, x) => s + x.gradeCount, 0);
  const totalAbsences = subjects.reduce((s, x) => s + x.absences.length, 0);
  const totalMot = subjects.reduce((s, x) => s + x.absencesMotivated, 0);
  const totalUnmot = subjects.reduce((s, x) => s + x.absencesUnmotivated, 0);
  return {
    subjects,
    generalAverage: Math.round(generalAverage * 100) / 100,
    totalGrades,
    totalAbsences,
    totalMotivated: totalMot,
    totalUnmotivated: totalUnmot,
  };
}
