import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Award,
  Calendar,
  User,
  TrendingUp,
  Clock,
  CheckCircle,
  AlertCircle,
  Users,
} from 'lucide-react-native';
import { getStudentById, db } from '../services/firebase.js';
import { doc, getDoc } from 'firebase/firestore';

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
      const data = await getStudentById(studentId);
      setStudent(data);

      // Fetch Class and Teacher Info
      if (data.classId) {
        try {
          const classRef = doc(db, 'classes', data.classId);
          const classSnap = await getDoc(classRef);

          if (classSnap.exists()) {
            const classData = classSnap.data();
            setClassName(classData.name);

            // Fetch Teacher
            if (classData.teacherId) {
              const teacherRef = doc(db, 'users', classData.teacherId);
              const teacherSnap = await getDoc(teacherRef);
              if (teacherSnap.exists()) {
                setTeacherName(teacherSnap.data().name || 'Unknown Teacher');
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

  // Get behavior score color
  const getScoreColor = (score) => {
    if (score >= 85) return theme.success;
    if (score >= 70) return theme.warning;
    return theme.error;
  };

  // Get behavior status text
  const getBehaviorStatus = (score) => {
    if (score >= 85) return t('childView.excellent');
    if (score >= 70) return t('childView.good');
    if (score >= 50) return t('childView.fair');
    return t('childView.needsImprovement');
  };

  // Count lessons
  const getLessonStats = () => {
    const lessons = student?.lessons || [];
    const total = lessons.length;
    const passed = lessons.filter(l =>
      l.status === 'passed' || l.content?.memorization === 'passed'
    ).length;
    return { total, passed };
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!student) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.loadingContainer}>
          <AlertCircle size={48} color={theme.error} />
          <Text style={[styles.errorText, { color: theme.primary }]}>
            {t('childView.childNotFound')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const behaviorScore = student.behaviorScore || 100;
  const studyType = student.studyType || 'Quran';
  const firstName = student.firstName || student.name?.split(' ')[0] || 'Student';
  const lastName = student.lastName || '';
  const age = student.age || '';
  const lessonStats = getLessonStats();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Floating Back Button */}
      <TouchableOpacity
        style={styles.floatingBackButton}
        onPress={() => navigation.goBack()}
        activeOpacity={0.7}
      >
        <ChevronLeft size={28} color={theme.primary} strokeWidth={2} />
      </TouchableOpacity>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <View style={[styles.profileCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
          <View style={[styles.avatar, { backgroundColor: theme.primary + '15' }]}>
            <Text style={[styles.avatarText, { color: theme.primary }]}>
              {firstName.charAt(0).toUpperCase()}
            </Text>
          </View>
          <Text style={[styles.studentName, { color: theme.primary }]}>
            {firstName} {lastName}
          </Text>
          {age && (
            <Text style={[styles.studentAge, { color: theme.muted }]}>
              {age} {t('common.yearsOld')}
            </Text>
          )}

          {/* New Info Row: Class & Teacher */}
          {(className || teacherName) && (
            <View style={{
              flexDirection: 'column',
              gap: 8,
              marginVertical: 12,
              width: '100%',
              alignItems: 'center'
            }}>
              {className && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '90%' }}>
                  <Users size={16} color={theme.muted} />
                  <Text
                    style={[theme.typography.body, { color: theme.primary, fontWeight: '500' }]}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {className}
                  </Text>
                </View>
              )}
              {teacherName && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '90%' }}>
                  <User size={16} color={theme.muted} />
                  <Text
                    style={[theme.typography.body, { color: theme.primary, fontWeight: '500' }]}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {teacherName}
                  </Text>
                </View>
              )}
            </View>
          )}

          <View style={[styles.typeBadge, { backgroundColor: studyType === 'Arabic' ? theme.info + '15' : theme.secondaryGreen + '15' }]}>
            <BookOpen size={14} color={studyType === 'Arabic' ? theme.info : theme.secondaryGreen} />
            <Text style={[styles.typeBadgeText, { color: studyType === 'Arabic' ? theme.info : theme.secondaryGreen }]}>
              {studyType} {t('common.program')}
            </Text>
          </View>
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          {/* Behavior Score */}
          <View style={[styles.statCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
            <View style={[styles.statIcon, { backgroundColor: getScoreColor(behaviorScore) + '15' }]}>
              <Award size={24} color={getScoreColor(behaviorScore)} />
            </View>
            <Text style={[styles.statValue, { color: getScoreColor(behaviorScore) }]}>
              {behaviorScore}
            </Text>
            <Text style={[styles.statLabel, { color: theme.muted }]}>{t('childView.behavior')}</Text>
          </View>

          {/* Lessons Count */}
          <View style={[styles.statCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
            <View style={[styles.statIcon, { backgroundColor: theme.secondaryGreen + '15' }]}>
              <BookOpen size={24} color={theme.secondaryGreen} />
            </View>
            <Text style={[styles.statValue, { color: theme.secondaryGreen }]}>
              {lessonStats.total}
            </Text>
            <Text style={[styles.statLabel, { color: theme.muted }]}>{t('childView.lessons')}</Text>
          </View>

          {/* Passed */}
          <View style={[styles.statCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
            <View style={[styles.statIcon, { backgroundColor: theme.success + '15' }]}>
              <CheckCircle size={24} color={theme.success} />
            </View>
            <Text style={[styles.statValue, { color: theme.success }]}>
              {lessonStats.passed}
            </Text>
            <Text style={[styles.statLabel, { color: theme.muted }]}>{t('childView.passed')}</Text>
          </View>
        </View>

        {/* Menu Items */}
        <View style={styles.menuSection}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            {t('common.details')}
          </Text>

          {/* View All Lessons */}
          <TouchableOpacity
            style={[styles.menuCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}
            onPress={() => navigation.navigate('AllLessons', { studentId })}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIcon, { backgroundColor: theme.secondaryGreen + '15' }]}>
              <BookOpen size={22} color={theme.secondaryGreen} />
            </View>
            <View style={styles.menuContent}>
              <Text style={[styles.menuTitle, { color: theme.primary }]}>{t('childView.lessonHistory')}</Text>
              <Text style={[styles.menuSubtitle, { color: theme.muted }]}>
                {t('childView.viewAllLessons', { count: lessonStats.total })}
              </Text>
            </View>
            <ChevronRight size={22} color={theme.muted} />
          </TouchableOpacity>

          {/* Behavior Details */}
          <TouchableOpacity
            style={[styles.menuCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}
            onPress={() => navigation.navigate('BehaviorView', { studentId })}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIcon, { backgroundColor: getScoreColor(behaviorScore) + '15' }]}>
              <Award size={22} color={getScoreColor(behaviorScore)} />
            </View>
            <View style={styles.menuContent}>
              <Text style={[styles.menuTitle, { color: theme.primary }]}>{t('childView.behaviorRecord')}</Text>
              <Text style={[styles.menuSubtitle, { color: theme.muted }]}>
                {getBehaviorStatus(behaviorScore)} {t('common.standing')}
              </Text>
            </View>
            <ChevronRight size={22} color={theme.muted} />
          </TouchableOpacity>

          {/* Attendance */}
          <TouchableOpacity
            style={[styles.menuCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}
            onPress={() => navigation.navigate('AttendanceView', { studentId })}
            activeOpacity={0.7}
          >
            <View style={[styles.menuIcon, { backgroundColor: theme.info + '15' }]}>
              <Calendar size={22} color={theme.info} />
            </View>
            <View style={styles.menuContent}>
              <Text style={[styles.menuTitle, { color: theme.primary }]}>{t('childView.attendance')}</Text>
              <Text style={[styles.menuSubtitle, { color: theme.muted }]}>
                {t('childView.viewAttendanceHistory')}
              </Text>
            </View>
            <ChevronRight size={22} color={theme.muted} />
          </TouchableOpacity>
        </View>

        {/* Bottom spacing */}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  floatingBackButton: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 20,
    left: 20,
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 60,
  },
  // Profile Card
  profileCard: {
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    marginBottom: 20,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  avatarText: {
    fontSize: 36,
    fontWeight: '700',
  },
  studentName: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  studentAge: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 12,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 6,
  },
  typeBadgeText: {
    fontSize: 14,
    fontWeight: '600',
  },
  // Stats Row
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 28,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  // Menu Section
  menuSection: {
    gap: 12,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 4,
    marginLeft: 4,
  },
  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    borderRadius: 16,
    gap: 14,
  },
  menuIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuContent: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 2,
  },
  menuSubtitle: {
    fontSize: 13,
    fontWeight: '500',
  },
});
