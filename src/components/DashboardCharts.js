import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import ExpandableChartCard from './ExpandableChartCard';
import { barHeight } from '../utils/attendanceTrend';
import { behaviorStatus } from '../utils/behavior';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../theme';

// Charts shared by the teacher home, admin dashboard and class details
const GREEN = '#72DC6A';
const AMBER = '#F6C35B';
const RED = '#F29A8E';

export const attendanceColor = (rate) => (rate >= 90 ? GREEN : rate >= 75 ? AMBER : RED);
const scoreColor = (score) => (score >= 90 ? GREEN : score >= 70 ? AMBER : RED);
const STANDING = { excellent: 'Excellent', good: 'Good', needs_improvement: 'Needs improvement', suspended: 'Suspended' };
const standing = (score) => STANDING[behaviorStatus(score)];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const takenDays = (week) => week.filter((d) => d.marked);

// `days` are days with attendance, oldest first
export const weekBars = (days) =>
  days.map((d, i) => ({
    h: barHeight(d.rate, days.map((x) => x.rate)),
    color: attendanceColor(d.rate),
    point: i,
    label: d.label,
    value: `${d.rate}%`,
  }));

export function AttendanceWeekCard({ week = [], cardBg }) {
  const { theme } = useTheme();
  // Only the days attendance was taken; with none, the chart shows its grey placeholder
  const days = takenDays(week);
  const bars = weekBars(days);
  const points = days.map((d) => ({
    title: d.date,
    value: `${d.rate}%`,
    detail: `${d.attended} of ${d.marked} attended · ${d.late} late · ${d.absent} absent`,
  }));
  return (
    <ExpandableChartCard
      title="Attendance this week"
      cardBg={cardBg}
      columns={bars.length > 0}
      // Say why it is empty, on the card itself
      cardBody={
        days.length ? undefined : (
          <Text style={[styles.meta, styles.empty, { color: theme.muted }]}>No attendance taken in the last 7 days.</Text>
        )
      }
      bars={bars}
      points={points}
      initialPoint={days.length ? days.length - 1 : null}
      emptyText="No attendance taken this week yet. It will show here after it is taken."
    />
  );
}

// One bar per student, lowest score first. For a single teacher or class.
export function StudentBehaviorCard({ title = 'Behavior', scores = [], average, suspended, atRisk, cardBg }) {
  const { theme } = useTheme();
  return (
    <ExpandableChartCard
      title={title}
      cardBg={cardBg}
      header={
        <View style={styles.numbers}>
          {[
            [average, 'Average'],
            [suspended, 'Suspended'],
            [atRisk, 'At risk'],
          ].map(([number, label]) => (
            <View key={label} style={{ flex: 1 }}>
              <Text style={[styles.number, { color: theme.ink }]}>{number}</Text>
              <Text style={[styles.meta, { color: theme.muted }]}>{label}</Text>
            </View>
          ))}
        </View>
      }
      bars={scores.map((s, i) => ({ h: s.score / 100, color: scoreColor(s.score), point: i }))}
      labels={scores.length > 1 ? ['Lowest score', 'Highest score'] : undefined}
      points={scores.map((s) => ({
        title: s.name,
        value: String(s.score),
        detail: s.className ? `${standing(s.score)} · ${s.className}` : standing(s.score),
      }))}
      summary={{ title: 'Class average', value: String(average), detail: plural(scores.length, 'student') }}
      emptyText="No students to show yet."
    />
  );
}

export function ClassSizesCard({ classes = [], cardBg }) {
  const max = Math.max(1, ...classes.map((c) => Math.max(c.enrolled, c.capacity)));
  const over = classes.filter((c) => c.enrolled > c.capacity).length;
  const students = classes.reduce((sum, c) => sum + c.enrolled, 0);
  return (
    <ExpandableChartCard
      title="Class sizes"
      cardBg={cardBg}
      bars={classes.map((c, i) => ({ h: c.enrolled / max, color: c.enrolled > c.capacity ? AMBER : GREEN, point: i }))}
      labels={classes.length > 1 ? ['Largest', 'Smallest'] : undefined}
      points={classes.map((c) => ({
        title: c.name,
        value: `${c.enrolled} of ${c.capacity}`,
        detail: c.enrolled > c.capacity ? `${c.enrolled - c.capacity} over capacity` : `${c.capacity - c.enrolled} places left`,
      }))}
      summary={{
        title: 'Average class',
        value: String(classes.length ? Math.round(students / classes.length) : 0),
        detail: `${plural(classes.length, 'class').replace('classs', 'classes')} · ${over} over capacity`,
      }}
      emptyText="No classes yet."
    />
  );
}

const styles = StyleSheet.create({
  numbers: { flexDirection: 'row', gap: 8, marginTop: 10 },
  number: { fontFamily: fonts.bold, fontSize: 28, letterSpacing: -0.5 },
  meta: { fontFamily: fonts.regular, fontSize: 13 },
  empty: { marginTop: 12 },
});
