// The totals behind AI insights. Only these leave the device: no student names, phones or notes.
import { getWeekDays, getClassWeeks, dayAverage } from './attendanceTrend';
import { toDate, lessonStatus, pendingHomework } from './lessonText';
import { currentScore } from './behavior';

const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : null);

export const buildSnapshot = (students, classes, today = new Date()) => {
  const roster = students.filter((s) => s.status !== 'inactive');
  const week = getWeekDays(roster, today);
  const marked = week.reduce((n, d) => n + d.marked, 0);
  const attended = week.reduce((n, d) => n + d.attended, 0);

  const weeks = getClassWeeks(
    classes.map((c) => ({ id: c.id, name: c.name, studentIds: c.students || [] })),
    roster,
    today
  ).filter((c) => c.count);
  const { average, taken } = dayAverage(weeks, 6);

  const scores = roster.map(currentScore);

  const since = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
  let passed = 0;
  let needsHelp = 0;
  let homeworkOpen = 0;
  roster.forEach((s) => {
    (s.lessons || []).forEach((lesson) => {
      const date = toDate(lesson.date);
      if (!date || date < since) return;
      const status = lessonStatus(lesson);
      if (status === 'passed') passed += 1;
      if (status === 'needsHelp') needsHelp += 1;
    });
    if (pendingHomework(s.lessons)) homeworkOpen += 1;
  });

  return {
    students: roster.length,
    classes: weeks.length,
    attendanceThisWeekPercent: percent(attended, marked),
    attendanceTodayPercent: average,
    classesThatTookAttendanceToday: taken,
    classesNotTakenToday: weeks.filter((c) => !c.week[6].marked).map((c) => c.name).slice(0, 6),
    behaviorAverage: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    studentsBelow70Behavior: scores.filter((n) => n < 70).length,
    lessonsHeardThisWeek: passed + needsHelp,
    lessonsPassedPercent: percent(passed, passed + needsHelp),
    studentsWithOpenHomework: homeworkOpen,
  };
};

const TONES = ['good', 'attention', 'neutral'];

export const REPORT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    summary: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { text: { type: 'STRING' }, tone: { type: 'STRING', enum: TONES } },
        required: ['text', 'tone'],
      },
    },
  },
  required: ['summary'],
};

export const reportPrompt = (snapshot, audience) => `You help the ${audience} of a weekend Islamic school that teaches Quran and Arabic.
Give an overhead view of what is going on, as one short paragraph of 3 to 5 sentences, returned one sentence at a time.

Rules:
- Use only the figures given. Never calculate new ones, never invent numbers or names.
- There is no earlier period to compare with, so never say something rose, fell, improved or dropped.
- Do not mention inactive students or overdue homework.
- A null figure means nothing was recorded. Say so plainly rather than treating it as zero.
- Weekly figures cover the last 7 days. Say "this week", never "this term" or "this year".
- Write numbers as digits. Warm, plain and direct. No headings, lists or greetings.
- tone: "good" for something going well, "attention" for something to follow up, otherwise "neutral".

Figures:
${JSON.stringify(snapshot)}`;

// Keeps only what the screen can show
export const cleanReport = (raw) => {
  const summary = (Array.isArray(raw?.summary) ? raw.summary : [])
    .filter((s) => typeof s?.text === 'string' && s.text.trim())
    .slice(0, 5)
    .map((s) => ({ text: s.text.trim(), tone: TONES.includes(s.tone) ? s.tone : 'neutral' }));
  if (!summary.length) throw new Error('bad-report');
  return { summary };
};
