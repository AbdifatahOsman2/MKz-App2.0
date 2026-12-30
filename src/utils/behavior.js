// The one place a behavior score is worked out.
// Every student starts at 100 and loses the points of every record. It never resets.

const clamp = (n) => Math.max(0, Math.min(100, n));

export const scoreFromIncidents = (incidents = []) =>
  [...incidents]
    .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
    // An admin override sets the score outright; later records count down from there
    .reduce((score, i) => clamp(i.isOverride ? Number(i.newScore) : score - (Number(i.pointsDeducted) || 0)), 100);

export const behaviorStatus = (score) =>
  score >= 90 ? 'excellent' : score >= 70 ? 'good' : score >= 50 ? 'needs_improvement' : 'suspended';

export const applyScores = (students, incidents) => {
  const byStudent = new Map();
  incidents.forEach((i) => {
    if (!byStudent.has(i.studentId)) byStudent.set(i.studentId, []);
    byStudent.get(i.studentId).push(i);
  });
  return students.map((student) => {
    const score = scoreFromIncidents(byStudent.get(student.id));
    return { ...student, behaviorScore: score, behaviorStatus: behaviorStatus(score) };
  });
};

// For students that already went through applyScores or withBehaviorScores
export const currentScore = (student) => student.behaviorScore ?? 100;
