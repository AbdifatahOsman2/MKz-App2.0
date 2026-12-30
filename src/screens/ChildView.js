import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useNavigation, useRoute } from '@react-navigation/native';
import { AlertCircle } from 'lucide-react-native';
import { getStudentById, db } from '../services/firebase.js';
import { doc, getDoc } from 'firebase/firestore';
import AlrahmaHeader from '../components/AlrahmaHeader';
import { fonts } from '../theme';
import { currentScore } from '../utils/behavior';
import { withBehaviorScores } from '../services/behaviorScores';
import { lessonTitle, lessonStatus, formatDay, STATUS_LABELS } from '../utils/lessonText';
import { QURAN_SURAHS } from '../utils/quranData';

const findSurah = (lessonOrStudent) => {
  const num = Number(lessonOrStudent?.surahNumber || lessonOrStudent?.content?.surahNumber || lessonOrStudent?.currentSurahNumber || lessonOrStudent?.content?.surah);
  if (num && Array.isArray(QURAN_SURAHS)) {
    const byNum = QURAN_SURAHS.find((s) => Number(s.number) === num);
    if (byNum) return byNum;
  }
  const name = lessonOrStudent?.surahName || lessonOrStudent?.currentSurah;
  if (name && Array.isArray(QURAN_SURAHS)) {
    const byName = QURAN_SURAHS.find(
      (s) => (s.name || '').toLowerCase() === String(name).toLowerCase()
    );
    if (byName) return byName;
  }
  return null;
};

const isLessonPassed = (l) => lessonStatus(l) === 'passed';

export default function ChildView() {
  const { theme } = useTheme();
  const navigation = useNavigation();
  const route = useRoute();
  const { t } = useTranslation();
  const { studentId } = route.params;

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [className, setClassName] = useState(null);
  const [teacherName, setTeacherName] = useState(null);

  useEffect(() => {
    loadStudent();
  }, [studentId]);

  const loadStudent = async () => {
    try {
      setLoading(true);
      const [data] = await withBehaviorScores([await getStudentById(studentId)]);
      setStudent(data);

      if (data?.classId) {
        try {
          const classSnap = await getDoc(doc(db, 'classes', data.classId));
          if (classSnap.exists()) {
            const classData = classSnap.data();
            setClassName(classData.name);
            if (classData.teacherId) {
              const teacherSnap = await getDoc(doc(db, 'users', classData.teacherId));
              if (teacherSnap.exists()) {
                setTeacherName(teacherSnap.data().name || null);
              }
            }
          }
        } catch (err) {
          console.error('Error fetching class/teacher:', err);
        }
      }
    } catch (error) {
      console.error('Error loading student:', error);
    } finally {
      setLoading(false);
    }
  };

  const getBehaviorStatus = (score) => {
    if (score >= 90) return t('childView.excellent', 'Excellent');
    if (score >= 70) return t('childView.good', 'Good');
    if (score >= 50) return t('childView.fair', 'Fair');
    return t('childView.needsImprovement', 'Needs improvement');
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.navy} />
        </View>
      </SafeAreaView>
    );
  }

  if (!student) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.center}>
          <AlertCircle size={48} color={theme.red} />
          <Text style={[styles.errorText, { color: theme.ink }]}>
            {t('childView.childNotFound', 'Child not found')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const behaviorScore = currentScore(student);
  const studyType = student.studyType || 'Quran';
  const firstName = student.firstName || student.name?.split(' ')[0] || 'Student';
  const fullName = `${firstName} ${student.lastName || ''}`.trim();
  const lessons = student.lessons || [];
  const passedCount = lessons.filter(isLessonPassed).length;

  const latestLesson = lessons[0] || null;
  const surah = findSurah(latestLesson || student);
  const currentAyah = Number(latestLesson?.content?.toAyah || latestLesson?.toAyah || student.currentAyah || 0);
  const totalAyahs = Number(surah?.ayahCount || surah?.totalAyahs || surah?.ayahs || 0);
  const quranPct = totalAyahs > 0 ? Math.min(100, Math.round((currentAyah / totalAyahs) * 100)) : 0;

  const attendanceEntries = student.attendance ? Object.values(student.attendance) : [];
  const presentCount = attendanceEntries.filter((a) => a.status === 'present').length;
  const attendancePct =
    attendanceEntries.length > 0
      ? Math.round((presentCount / attendanceEntries.length) * 100)
      : null;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <AlrahmaHeader
          title="Student profile"
          subtitle={fullName}
          titleSize={24}
          logoSize={54}
          showBack
          onBack={() => navigation.goBack()}
        />

        {/* Identity card */}
        <View style={[styles.card, { backgroundColor: theme.card }]}>
          <View style={styles.identityRow}>
            <View style={[styles.avatar, { backgroundColor: theme.navySoft }]}>
              <Text style={[styles.avatarText, { color: theme.navy }]}>
                {firstName.charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.studentName, { color: theme.ink }]}>{fullName}</Text>
              <Text style={[styles.meta, { color: theme.muted }]}>
                {student.age ? `${student.age} years · ` : ''}
                {studyType} program
              </Text>
            </View>
          </View>
          {className || teacherName ? (
            <View style={styles.classMetaWrap}>
              {className ? (
                <Text style={[styles.meta, { color: theme.muted }]}>{className}</Text>
              ) : null}
              {teacherName ? (
                <Text style={[styles.meta, { color: theme.muted }]}>
                  Teacher: {teacherName}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* 3-stat row */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: theme.card }]}>
            <Text style={[styles.statValue, { color: theme.green }]}>{behaviorScore}</Text>
            <Text style={[styles.statLabel, { color: theme.muted }]}>Behavior</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: theme.card }]}>
            <Text style={[styles.statValue, { color: theme.green }]}>{lessons.length}</Text>
            <Text style={[styles.statLabel, { color: theme.muted }]}>Lessons</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: theme.card }]}>
            <Text style={[styles.statValue, { color: theme.green }]}>{passedCount}</Text>
            <Text style={[styles.statLabel, { color: theme.muted }]}>Passed</Text>
          </View>
        </View>

        {/* Quran progress card */}
        {studyType === 'Quran' && (surah || latestLesson?.surahName) ? (
          <>
            <Text style={[styles.sectionTitle, { color: theme.ink }]}>Quran progress</Text>
            <View style={[styles.card, { backgroundColor: theme.card }]}>
              <Text style={[styles.meta, { color: theme.muted }]}>
                Current surah{surah?.number ? ` · ${surah.number}` : ''}
              </Text>
              <View style={styles.surahRow}>
                <Text style={[styles.surahName, { color: theme.ink }]}>
                  {surah?.englishName || surah?.name || latestLesson?.surahName}
                </Text>
                {surah?.arabic ? (
                  <Text style={[styles.surahArabic, { color: theme.ink }]}>
                    {surah.arabic}
                  </Text>
                ) : null}
              </View>
              {totalAyahs > 0 ? (
                <>
                  <Text style={[styles.ayahText, { color: theme.ink }]}>
                    Ayah {currentAyah} of {totalAyahs}
                  </Text>
                  <View style={[styles.track, { backgroundColor: theme.track }]}>
                    <View
                      style={[
                        styles.trackFill,
                        { width: `${quranPct}%`, backgroundColor: theme.green },
                      ]}
                    />
                  </View>
                </>
              ) : null}
            </View>
          </>
        ) : null}

        {/* Lesson history */}
        <Text style={[styles.sectionTitle, { color: theme.ink }]}>Lesson history</Text>
        {lessons.length === 0 ? (
          <View style={[styles.card, { backgroundColor: theme.card }]}>
            <Text style={[styles.meta, { color: theme.muted }]}>
              No lessons recorded yet.
            </Text>
          </View>
        ) : (
          <>
            {lessons.slice(0, 5).map((lesson, idx) => {
              const passed = isLessonPassed(lesson);
              return (
                <View key={lesson.id || idx} style={[styles.listRow, { backgroundColor: theme.card }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: theme.ink }]}>
                      {lessonTitle(lesson)}
                    </Text>
                    <Text style={[styles.meta, { color: theme.muted }]}>
                      {studyType}
                      {formatDay(lesson.date) ? ` · ${formatDay(lesson.date)}` : ''}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.statusTag,
                      { color: passed ? theme.green : theme.amber },
                    ]}
                  >
                    {STATUS_LABELS[lessonStatus(lesson)] || ''}
                  </Text>
                </View>
              );
            })}
            {lessons.length > 0 ? (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => navigation.navigate('AllLessons', { studentId })}
                style={[styles.pillButton, { backgroundColor: theme.card }]}
              >
                <Text style={[styles.pillButtonText, { color: theme.navy }]}>
                  Show all {lessons.length} lessons
                </Text>
              </TouchableOpacity>
            ) : null}
          </>
        )}

        {/* Behavior */}
        <Text style={[styles.sectionTitle, { color: theme.ink }]}>Behavior</Text>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => navigation.navigate('BehaviorView', { studentId })}
          style={[styles.listRow, { backgroundColor: theme.card }]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: theme.ink }]}>
              {getBehaviorStatus(behaviorScore)} standing
            </Text>
            <Text style={[styles.meta, { color: theme.muted }]}>Behavior record</Text>
          </View>
          <Text style={[styles.statusTag, { color: theme.green }]}>{behaviorScore}</Text>
        </TouchableOpacity>

        {/* Attendance */}
        <Text style={[styles.sectionTitle, { color: theme.ink }]}>Attendance</Text>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => navigation.navigate('AttendanceView', { studentId })}
          style={[styles.listRow, { backgroundColor: theme.card }]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: theme.ink }]}>
              {attendancePct !== null ? `${attendancePct}% attendance rate` : 'Attendance history'}
            </Text>
            <Text style={[styles.meta, { color: theme.muted }]}>
              {attendanceEntries.length > 0
                ? `${attendanceEntries.length} days recorded`
                : 'No attendance records to show yet.'}
            </Text>
          </View>
          <Text style={[styles.statusTag, { color: theme.navy }]}>View ›</Text>
        </TouchableOpacity>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
  errorText: { fontFamily: fonts.bold, fontSize: 17 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 10,
  },
  card: {
    borderRadius: 20,
    padding: 16,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fonts.bold,
    fontSize: 22,
  },
  studentName: {
    fontFamily: fonts.bold,
    fontSize: 20,
  },
  meta: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  classMetaWrap: {
    marginTop: 12,
    gap: 2,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statCard: {
    flex: 1,
    borderRadius: 20,
    padding: 16,
    alignItems: 'center',
  },
  statValue: {
    fontFamily: fonts.bold,
    fontSize: 26,
  },
  statLabel: {
    fontFamily: fonts.regular,
    fontSize: 13,
    marginTop: 2,
  },
  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 17,
    marginTop: 8,
  },
  surahRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  surahName: {
    fontFamily: fonts.bold,
    fontSize: 24,
  },
  surahArabic: {
    fontFamily: fonts.bold,
    fontSize: 22,
  },
  ayahText: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    marginTop: 4,
  },
  track: {
    height: 7,
    borderRadius: 9,
    overflow: 'hidden',
    marginTop: 8,
  },
  trackFill: {
    height: 7,
    borderRadius: 9,
  },
  listRow: {
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowTitle: {
    fontFamily: fonts.bold,
    fontSize: 15,
  },
  statusTag: {
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  pillButton: {
    height: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillButtonText: {
    fontFamily: fonts.bold,
    fontSize: 14,
  },
});
