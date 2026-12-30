import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { currentScore } from '../utils/behavior';
import { lessonTitle, lessonStatus, latestLesson, pendingHomework, formatDay, todayKey, STATUS_LABELS } from '../utils/lessonText';
import { fonts } from '../theme';

// One child on the parent home screen: today's attendance, behavior, latest lesson and homework
export default function ChildCard({ child, onPress }) {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const firstName = child.firstName || child.name?.split(' ')[0] || 'Student';
  const fullName = child.name || `${firstName} ${child.lastName || ''}`.trim();
  const details = [`${child.studyType || 'Quran'} program`, child.age ? `${child.age} years` : null].filter(Boolean).join(' · ');

  const attendance = {
    present: [theme.green, t('parentHome.presentToday', 'Present today')],
    late: [theme.amber, t('parentHome.lateToday', 'Arrived late today')],
    absent: [theme.red, t('parentHome.absentToday', 'Absent today')],
  }[child.attendance?.[todayKey()]?.status] || [theme.muted, t('parentHome.notMarked', 'Attendance not marked yet today')];

  const score = currentScore(child);
  const [scoreColor, scoreLabel] =
    score >= 90 ? [theme.green, t('childView.excellent', 'Excellent')]
    : score >= 70 ? [theme.green, t('childView.good', 'Good')]
    : score >= 50 ? [theme.amber, t('childView.fair', 'Fair')]
    : [theme.red, t('childView.needsImprovement', 'Needs improvement')];

  const lesson = latestLesson(child.lessons);
  const status = lessonStatus(lesson);
  const statusColors = {
    passed: [theme.green, theme.greenSoft],
    needsHelp: [theme.red, theme.redSoft],
    inProgress: [theme.amber, theme.amberSoft],
  }[status];
  const homework = pendingHomework(child.lessons);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint="Opens this child's profile"
      style={[styles.card, { backgroundColor: theme.card }]}
    >
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: theme.navySoft }]}>
          <Text style={[styles.initial, { color: theme.navy }]}>{firstName.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.name, { color: theme.ink }]} numberOfLines={1}>{fullName}</Text>
          <Text style={[styles.small, { color: theme.muted }]}>{details}</Text>
          <View style={styles.attendance}>
            <View style={[styles.dot, { backgroundColor: attendance[0] }]} />
            <Text style={[styles.attendanceText, { color: attendance[0] }]}>{attendance[1]}</Text>
          </View>
        </View>
        <ChevronRight size={20} color={theme.muted} />
      </View>

      <View style={[styles.section, { borderTopColor: theme.track }]}>
        <View style={styles.line}>
          <Text style={[styles.label, { color: theme.muted }]}>{t('parentHome.behavior', 'Behavior')}</Text>
          <Text style={[styles.score, { color: scoreColor }]}>{score} · {scoreLabel}</Text>
        </View>
        <View style={[styles.track, { backgroundColor: theme.track }]}>
          <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, score))}%`, backgroundColor: scoreColor }]} />
        </View>
      </View>

      <View style={[styles.section, { borderTopColor: theme.track }]}>
        <View style={styles.line}>
          <Text style={[styles.label, { color: theme.muted }]}>{t('parentHome.lastLesson', 'Latest lesson')}</Text>
          {statusColors ? (
            <Text style={[styles.pill, { color: statusColors[0], backgroundColor: statusColors[1] }]}>{STATUS_LABELS[status]}</Text>
          ) : null}
        </View>
        <Text style={[styles.lesson, { color: theme.ink }]}>
          {lesson ? lessonTitle(lesson) : t('parentHome.noLessons', 'No lessons yet')}
        </Text>
        {lesson ? <Text style={[styles.small, { color: theme.muted }]}>{formatDay(lesson.date)}</Text> : null}
      </View>

      {homework ? (
        <View style={[styles.homework, { backgroundColor: theme.amberSoft }]}>
          <Text style={[styles.homeworkLabel, { color: theme.amber }]}>
            {t('parentHome.homework', 'Homework')}
            {homework.homework.dueDate ? ` · Due ${formatDay(homework.homework.dueDate)}` : ''}
          </Text>
          <Text style={[styles.lesson, { color: theme.ink }]}>
            {homework.homework.title || homework.homework.description || lessonTitle(homework)}
          </Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, padding: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: fonts.bold, fontSize: 21 },
  name: { fontFamily: fonts.bold, fontSize: 18 },
  small: { fontFamily: fonts.regular, fontSize: 12, marginTop: 1 },
  attendance: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  attendanceText: { fontFamily: fonts.semiBold, fontSize: 12 },
  section: { borderTopWidth: 1, marginTop: 12, paddingTop: 12 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  label: { fontFamily: fonts.semiBold, fontSize: 13 },
  score: { fontFamily: fonts.bold, fontSize: 14 },
  track: { height: 7, borderRadius: 4, marginTop: 8, overflow: 'hidden' },
  fill: { height: 7, borderRadius: 4 },
  pill: { fontFamily: fonts.bold, fontSize: 11, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  lesson: { fontFamily: fonts.bold, fontSize: 16, marginTop: 4 },
  homework: { borderRadius: 14, padding: 12, marginTop: 12 },
  homeworkLabel: { fontFamily: fonts.bold, fontSize: 12 },
});
