// Data for the "Attendance this week" chart.
// A day's rate = (present + late) / students marked. Days with no attendance have a null rate.

const toKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Always the last 7 days, oldest first
export const getWeekDays = (roster, today = new Date()) =>
  Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (6 - i));
    const key = toKey(date);
    let marked = 0;
    let attended = 0;
    let late = 0;
    roster.forEach((student) => {
      const status = student.attendance?.[key]?.status;
      if (!status) return;
      marked += 1;
      if (status === 'present' || status === 'late') attended += 1;
      if (status === 'late') late += 1;
    });
    return {
      label: DAY_NAMES[date.getDay()],
      date: date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }),
      rate: marked ? Math.round((attended / marked) * 100) : null,
      marked,
      attended,
      late,
      absent: marked - attended,
    };
  });

// Bar height from 0 to 1. The scale starts near the week's lowest day (never above 60%),
// so that 79% and 100% look clearly different.
export const barHeight = (rate, rates) => {
  const floor = Math.max(0, Math.min(60, Math.min(...rates) - 10));
  return 0.12 + 0.88 * ((rate - floor) / (100 - floor));
};

// The last 7 days for each class. `classes`: [{ id, name, studentIds }]
export const getClassWeeks = (classes, students, today = new Date()) =>
  classes
    .map(({ id, name, studentIds = [] }) => {
      const ids = new Set(studentIds);
      const roster = students.filter((s) => ids.has(s.id) || s.classId === id);
      return { id, name: name || 'Unnamed class', count: roster.length, week: getWeekDays(roster, today) };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

// Two initials for under a bar: "Weekend Quran A" -> "WQ", "Tajweed" -> "TA"
export const initials = (name) => {
  const words = String(name).trim().split(/\s+/);
  return (words.length > 1 ? words[0].charAt(0) + words[1].charAt(0) : words[0].slice(0, 2)).toUpperCase();
};

// One day across classes: the average is of the classes that have taken attendance
export const dayAverage = (classes, day) => {
  const rates = classes.map((c) => c.week[day]).filter((d) => d?.marked).map((d) => d.rate);
  return { average: rates.length ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length) : null, taken: rates.length };
};

// Class records with `students` set to everyone who belongs, counted the same way as class details
export const withRosters = (classes, students) =>
  classes.map((c) => {
    const listed = new Set(c.students || []);
    return { ...c, students: students.filter((s) => listed.has(s.id) || s.classId === c.id).map((s) => s.id) };
  });
