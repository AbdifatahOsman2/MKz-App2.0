// Turns a saved lesson record into the words shown to parents.

export const toDate = (value) => {
  if (!value) return null;
  // Firestore timestamps lose toDate() once saved to the on-device cache
  const date = value.toDate?.() || new Date(value.seconds != null ? value.seconds * 1000 : value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const lessonTitle = (lesson) => {
  const c = lesson?.content;
  if (typeof c === 'string' && c) return c;
  const surah = c?.surah || lesson?.surahName;
  if (surah) {
    const from = c?.fromAyah || lesson?.fromAyah;
    const to = c?.toAyah || lesson?.toAyah;
    return from && to ? `${surah} · Ayah ${from}–${to}` : String(surah);
  }
  return c?.categoryLabel || lesson?.title || `${lesson?.type || 'New'} lesson`;
};

// 'passed' | 'needsHelp' | 'homework' | 'inProgress' | null
export const lessonStatus = (lesson) => {
  const value = lesson?.content?.memorization || lesson?.content?.newStatus || lesson?.status;
  if (value === 'passed' || value === 'completed' || value === 'complete') return 'passed';
  if (value === 'needs help' || value === 'needsHelp' || value === 'needs_help') return 'needsHelp';
  if (value === 'homework') return 'homework';
  return value === 'inProgress' ? 'inProgress' : null;
};

export const STATUS_LABELS = {
  passed: 'Passed',
  needsHelp: 'Needs help',
  homework: 'Homework',
  inProgress: 'In progress',
};

// Newest first. Entries that only set homework are not "a lesson heard".
export const latestLesson = (lessons = []) => lessons.find((l) => lessonStatus(l) !== 'homework') || null;

export const pendingHomework = (lessons = []) =>
  lessons.find((l) => l.homework && l.homework.status !== 'completed' && l.homework.status !== 'needs_help') || null;

// Due dates are saved as YYYY-MM-DD; read them as a local day
export const formatDay = (value) => {
  const plain = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = plain ? new Date(...value.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0))) : toDate(value);
  return date ? date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : '';
};

export const todayKey = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
