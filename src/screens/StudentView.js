import React, { useState, useEffect, useContext } from 'react';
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
import { UserContext } from '../context/UserContext';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  ChevronLeft,
  User,
  BookOpen,
  Calendar,
  TrendingUp,
  MessageSquare,
  Phone,
  Mail,
  Award,
  Clock,
  Shield,
  Info,
  AlertCircle,
  Users,
  CheckCircle,
  Sunrise,
  Sunset,
} from 'lucide-react-native';
import { getStudentById } from '../services/firebase';
import { formatLessonForDisplay, getSurahByNumber } from '../utils/quranData';
import {
  ARABIC_CATEGORIES,
  getStatusColor,
  getStatusLabel,
} from '../utils/arabicData';

export default function StudentView() {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const route = useRoute();
  const { studentId } = route.params;

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStudent();
  }, [studentId]);

  const loadStudent = async () => {
    try {
      setLoading(true);
      const studentData = await getStudentById(studentId);
      setStudent(studentData);

      // Get recent lessons (last 5)
      if (studentData.lessons && studentData.lessons.length > 0) {
        const sortedLessons = [...studentData.lessons].sort((a, b) => {
          const dateA = a.date?.seconds || 0;
          const dateB = b.date?.seconds || 0;
          return dateB - dateA;
        });
        setRecentLessons(sortedLessons.slice(0, 5));
      } else {
        setRecentLessons([]);
      }
    } catch (error) {
      // Handle error
    } finally {
      setLoading(false);
    }
  };

  // Helper to safely get string from potential {value, label} objects
  const getDisplayValue = (field, defaultValue = '') => {
    if (!field) return defaultValue;
    if (typeof field === 'string') return field;
    return field.value || field.label || defaultValue;
  };

  const isTeacher = user?.type === 'teacher' || user?.type === 'admin';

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
        <View style={styles.errorContainer}>
          <Text style={[theme.typography.h2, { color: theme.muted }]}>Student not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const studentName = student.name || `${student.firstName || ''} ${student.lastName || ''}`.trim();

  // Calculate attendance stats
  const attendanceEntries = student.attendance ? Object.values(student.attendance) : [];
  const totalDays = attendanceEntries.length;
  const presentDays = attendanceEntries.filter(a => a.status === 'present').length;
  const absentDays = attendanceEntries.filter(a => a.status === 'absent').length;
  const lateDays = attendanceEntries.filter(a => a.status === 'late').length;
  const attendanceRate = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

  // Get recent lessons
  const recentLessons = (student.lessons || []).slice(-5).reverse();

  // Get recent teacher comments
  const teacherComments = student.teacherComments ? Object.entries(student.teacherComments)
    .map(([date, data]) => ({ date, ...data }))
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 3) : [];

  // Format dates
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return 'N/A';
    }
  };

  // Behavior status color
  const getBehaviorColor = () => {
    const status = student.behaviorStatus || 'excellent';
    switch (status) {
      case 'excellent':
        return theme.success;
      case 'good':
        return theme.info;
      case 'needs_improvement':
        return theme.warning;
      case 'suspended':
        return theme.error;
      default:
        return theme.muted;
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <ChevronLeft size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={[theme.typography.h2, { color: theme.primary, flex: 1 }]}>
          Student Profile
        </Text>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <View style={[styles.profileCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
          <View style={styles.profileHeader}>
            <View style={[styles.avatar, { backgroundColor: theme.secondaryGreen }]}>
              <User size={40} color={theme.white} />
            </View>
            <View style={styles.profileInfo}>
              <Text style={[theme.typography.h1, { color: theme.primary }]}>
                {studentName}
              </Text>
              <View style={styles.profileMeta}>
                <View style={[styles.badge, { backgroundColor: getDisplayValue(student.status, 'active') === 'active' ? theme.success + '20' : theme.error + '20' }]}>
                  <Text style={[theme.typography.caption, {
                    color: getDisplayValue(student.status, 'active') === 'active' ? theme.success : theme.error,
                    fontWeight: '600',
                    textTransform: 'capitalize'
                  }]}>
                    {getDisplayValue(student.status, 'Active')}
                  </Text>
                </View>
                <View style={[styles.badge, { backgroundColor: theme.secondaryGreen + '20' }]}>
                  <Text style={[theme.typography.caption, { color: theme.secondaryGreen, fontWeight: '600' }]}>
                    {getDisplayValue(student.studyType, 'Quran')}
                  </Text>
                </View>
                {student.className && (
                  <View style={[styles.badge, { backgroundColor: theme.primary + '10' }]}>
                    <Text style={[theme.typography.caption, { color: theme.primary, fontWeight: '600' }]}>
                      {getDisplayValue(student.className)}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          {/* Student Details */}
          <View style={[styles.detailsSection, { borderTopColor: theme.border }]}>
            <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
              STUDENT INFORMATION
            </Text>
            <View style={styles.detailsGrid}>
              {student.firstName && (
                <View style={styles.detailItem}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>First Name</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginTop: 4 }]}>
                    {student.firstName}
                  </Text>
                </View>
              )}
              {student.lastName && (
                <View style={styles.detailItem}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Last Name</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginTop: 4 }]}>
                    {student.lastName}
                  </Text>
                </View>
              )}
              {student.age && (
                <View style={styles.detailItem}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Age</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginTop: 4 }]}>
                    {student.age} years
                  </Text>
                </View>
              )}
              {student.gender && (
                <View style={styles.detailItem}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Gender</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginTop: 4 }]}>
                    {student.gender}
                  </Text>
                </View>
              )}
              {student.familyCode && (
                <View style={styles.detailItem}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Family Code</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginTop: 4 }]}>
                    {student.familyCode}
                  </Text>
                </View>
              )}
              {student.schedule && (
                <View style={styles.detailItem}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Schedule</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                    {getDisplayValue(student.schedule, 'morning').toLowerCase() === 'afternoon' ? (
                      <Sunset size={16} color={theme.warning} />
                    ) : (
                      <Sunrise size={16} color={theme.info} />
                    )}
                    <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginLeft: 6, textTransform: 'capitalize' }]}>
                      {getDisplayValue(student.schedule, 'Morning')}
                    </Text>
                  </View>
                </View>
              )}
            </View>

            {/* Achievements Section */}
            {student.hasCompletedArabic && (
              <View style={[styles.achievementSection, { marginTop: 16 }]}>
                <View style={[styles.achievementBadge, { backgroundColor: theme.success + '15', borderColor: theme.success }]}>
                  <CheckCircle size={18} color={theme.success} />
                  <Text style={[theme.typography.body, { color: theme.success, marginLeft: 8, fontWeight: '600' }]}>
                    Completed Arabic Program
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Parent Contact */}
          {(student.parentName || student.parentPhone) && (
            <View style={[styles.contactSection, { borderTopColor: theme.border }]}>
              <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
                PARENT / GUARDIAN INFORMATION
              </Text>
              {student.parentName && (
                <View style={styles.contactInfoRow}>
                  <View style={[styles.contactIcon, { backgroundColor: theme.primary + '10' }]}>
                    <Users size={18} color={theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[theme.typography.caption, { color: theme.muted }]}>Parent Name</Text>
                    <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginTop: 2 }]}>
                      {student.parentName}
                    </Text>
                  </View>
                </View>
              )}
              {student.parentPhone && (
                <View style={[styles.contactInfoRow, { marginTop: 12 }]}>
                  <View style={[styles.contactIcon, { backgroundColor: theme.success + '10' }]}>
                    <Phone size={18} color={theme.success} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[theme.typography.caption, { color: theme.muted }]}>Contact Number</Text>
                    <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginTop: 2 }]}>
                      {student.parentPhone}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Suspension Warning */}
          {student.suspendedUntil && new Date(student.suspendedUntil) > new Date() && (
            <View style={[styles.warningSection, { backgroundColor: theme.error + '10', borderLeftColor: theme.error }]}>
              <AlertCircle size={20} color={theme.error} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[theme.typography.body, { color: theme.error, fontWeight: '600' }]}>
                  Student Suspended
                </Text>
                <Text style={[theme.typography.caption, { color: theme.error, marginTop: 2 }]}>
                  Until: {formatDate(student.suspendedUntil)}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Progress Section */}
        <View style={styles.section}>
          <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
            PROGRESS
          </Text>

          {/* Quran Progress */}
          {getDisplayValue(student.studyType) === 'Quran' && student.quranProgress && (() => {
            const currentSurah = getSurahByNumber(student.quranProgress.currentSurah || 1);
            const completedCount = student.quranProgress.completedSurahs?.length || 0;
            const totalSurahs = 114;
            const progressPercent = Math.round((completedCount / totalSurahs) * 100);

            return (
              <View style={[
                styles.progressCard,
                {
                  backgroundColor: theme.secondaryGreen + '10',
                  borderLeftWidth: 4,
                  borderLeftColor: theme.secondaryGreen,
                  padding: 16,
                  ...theme.shadows.md
                }
              ]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                  <BookOpen size={20} color={theme.secondaryGreen} strokeWidth={2.5} />
                  <Text style={[theme.typography.h3, { color: theme.primary, marginLeft: 8 }]}>
                    Quran Progress
                  </Text>
                </View>

                <View style={[styles.progressRow, { marginBottom: 12 }]}>
                  <Text style={[theme.typography.body, { color: theme.muted }]}>Current Surah</Text>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[theme.typography.h3, { color: theme.secondaryGreen, fontWeight: '700' }]}>
                      {currentSurah?.name || 'Al-Fatihah'}
                    </Text>
                    <Text style={[theme.typography.caption, { color: theme.muted, marginTop: 2 }]}>
                      Surah {student.quranProgress.currentSurah || 1}
                    </Text>
                  </View>
                </View>

                <View style={[styles.progressRow, { marginBottom: 12 }]}>
                  <Text style={[theme.typography.body, { color: theme.muted }]}>Current Ayah</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600' }]}>
                    {student.quranProgress.currentAyah || 1} / {currentSurah?.ayahCount || 7}
                  </Text>
                </View>

                <View style={{ marginTop: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                    <Text style={[theme.typography.body, { color: theme.muted }]}>
                      Surahs Completed
                    </Text>
                    <Text style={[theme.typography.body, { color: theme.success, fontWeight: '700' }]}>
                      {completedCount} / {totalSurahs}
                    </Text>
                  </View>

                  <View style={{ height: 8, backgroundColor: theme.border, borderRadius: 4, overflow: 'hidden' }}>
                    <View
                      style={{
                        height: '100%',
                        width: `${progressPercent}%`,
                        backgroundColor: theme.success,
                        borderRadius: 4
                      }}
                    />
                  </View>

                  <Text style={[theme.typography.caption, { color: theme.muted, marginTop: 4, textAlign: 'right' }]}>
                    {progressPercent}% Complete
                  </Text>
                </View>
              </View>
            );
          })()}

          {/* Arabic Progress */}
          {getDisplayValue(student.studyType) !== 'Quran' && student.arabicProgress && (() => {
            const completedCount = ARABIC_CATEGORIES.filter(cat =>
              student.arabicProgress[cat.id] === 'completed'
            ).length;
            const totalCount = ARABIC_CATEGORIES.length;
            const progressPercent = Math.round((completedCount / totalCount) * 100);

            return (
              <View style={[styles.progressCard, { backgroundColor: theme.card, ...theme.shadows.sm, padding: 16 }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                  <Text style={[theme.typography.h3, { color: theme.primary }]}>
                    {progressPercent}% Complete
                  </Text>
                  <Text style={[theme.typography.body, { color: theme.muted }]}>
                    {completedCount}/{totalCount} Skills
                  </Text>
                </View>
                <View style={{ height: 10, backgroundColor: theme.border, borderRadius: 5, overflow: 'hidden' }}>
                  <View
                    style={{
                      height: '100%',
                      width: `${progressPercent}%`,
                      backgroundColor: theme.success,
                      borderRadius: 5
                    }}
                  />
                </View>
              </View>
            );
          })()}
        </View>

        {/* Quick Actions - Only for Teachers/Admin */}
        {isTeacher && (
          <View style={styles.section}>
            <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
              QUICK ACTIONS
            </Text>
            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[styles.actionButton, { backgroundColor: theme.secondaryGreen }]}
                onPress={() => navigation.navigate('LessonForm', { studentId: student.id })}
                activeOpacity={0.7}
              >
                <BookOpen size={20} color={theme.white} />
                <Text style={[theme.typography.body, { color: theme.white, marginLeft: 8, fontWeight: '600' }]}>
                  Add Lesson
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionButton, { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }]}
                onPress={() => navigation.navigate('AttendanceView', { studentId: student.id })}
                activeOpacity={0.7}
              >
                <Calendar size={20} color={theme.primary} />
                <Text style={[theme.typography.body, { color: theme.primary, marginLeft: 8, fontWeight: '600' }]}>
                  Attendance
                </Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={[styles.actionButtonFull, { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, marginTop: 12 }]}
              onPress={() => navigation.navigate('BehaviorView', { studentId: student.id })}
              activeOpacity={0.7}
            >
              <TrendingUp size={20} color={theme.primary} />
              <Text style={[theme.typography.body, { color: theme.primary, marginLeft: 8, fontWeight: '600' }]}>
                View Behavior
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Recent Lessons */}
        {recentLessons.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[theme.typography.caption, { color: theme.muted }]}>
                RECENT LESSONS
              </Text>
              {(student.lessons || []).length > 5 && (
                <TouchableOpacity onPress={() => navigation.navigate('AllLessons', { studentId: student.id })}>
                  <Text style={[theme.typography.caption, { color: theme.secondaryGreen, fontWeight: '600' }]}>
                    View All
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            {recentLessons.map((lesson, index) => (
              <View
                key={index}
                style={[
                  styles.lessonCard,
                  { backgroundColor: theme.card, ...theme.shadows.sm, borderLeftColor: lesson.type === 'Quran' ? theme.secondaryGreen : theme.info },
                ]}
              >
                <View style={styles.lessonHeader}>
                  <View style={[styles.lessonBadge, { backgroundColor: lesson.type === 'Quran' ? theme.secondaryGreen + '20' : theme.info + '20' }]}>
                    <Text style={[theme.typography.caption, { color: lesson.type === 'Quran' ? theme.secondaryGreen : theme.info, fontWeight: '600' }]}>
                      {lesson.type}
                    </Text>
                  </View>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>
                    {lesson.date ? new Date(lesson.date.seconds * 1000).toLocaleDateString() : 'N/A'}
                  </Text>
                </View>
                <Text style={[theme.typography.body, { color: theme.primary, marginTop: 6 }]}>
                  {formatLessonForDisplay(lesson)}
                </Text>
                {lesson.status && (
                  <View style={{ marginTop: 8 }}>
                    <Text style={[theme.typography.caption, {
                      color: lesson.status === 'completed' ? theme.success : lesson.status === 'needs_help' ? theme.error : theme.warning,
                      textTransform: 'capitalize'
                    }]}>
                      {lesson.status.replace('_', ' ')}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}



        {/* Quran Memorization */}
        {student.quranMemorization && student.quranMemorization.length > 0 && (
          <View style={styles.section}>
            <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
              QURAN MEMORIZATION
            </Text>
            <View style={[styles.progressCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
              <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600' }]}>
                Memorized Portions
              </Text>
              <Text style={[theme.typography.body, { color: theme.success, marginTop: 8, fontSize: 16 }]}>
                {student.quranMemorization.length} {student.quranMemorization.length === 1 ? 'portion' : 'portions'} memorized
              </Text>
            </View>
          </View>
        )}



        {/* Teacher Comments */}
        {teacherComments.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[theme.typography.caption, { color: theme.muted }]}>
                TEACHER COMMENTS
              </Text>
            </View>
            {teacherComments.map((comment, index) => (
              <View
                key={index}
                style={[styles.commentCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}
              >
                <View style={styles.commentHeader}>
                  <MessageSquare size={16} color={theme.primary} />
                  <Text style={[theme.typography.caption, { color: theme.muted, marginLeft: 6 }]}>
                    {formatDate(comment.date)}
                  </Text>
                </View>
                <Text style={[theme.typography.body, { color: theme.primary, marginTop: 8 }]}>
                  {comment.comment}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Account Information */}
        <View style={styles.section}>
          <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
            ACCOUNT INFORMATION
          </Text>
          <View style={[styles.infoCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
            <View style={styles.infoRow}>
              <Info size={16} color={theme.muted} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={[theme.typography.caption, { color: theme.muted }]}>Enrolled Since</Text>
                <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2 }]}>
                  {formatDate(student.createdAt)}
                </Text>
              </View>
            </View>
            <View style={[styles.infoRow, { marginTop: 12 }]}>
              <Clock size={16} color={theme.muted} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={[theme.typography.caption, { color: theme.muted }]}>Last Updated</Text>
                <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2 }]}>
                  {formatDate(student.updatedAt)}
                </Text>
              </View>
            </View>
            {student.classId && (
              <View style={[styles.infoRow, { marginTop: 12 }]}>
                <BookOpen size={16} color={theme.muted} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Class ID</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2, fontSize: 12 }]}>
                    {student.classId}
                  </Text>
                </View>
              </View>
            )}
            {student.teacherId && (
              <View style={[styles.infoRow, { marginTop: 12 }]}>
                <User size={16} color={theme.muted} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Assigned Teacher</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2, fontSize: 12 }]}>
                    {student.teacherId}
                  </Text>
                </View>
              </View>
            )}
            {student.behaviorMonth && (
              <View style={[styles.infoRow, { marginTop: 12 }]}>
                <Shield size={16} color={theme.muted} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Behavior Period</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2 }]}>
                    {student.behaviorMonth}
                  </Text>
                </View>
              </View>
            )}
            {student.lastBehaviorReset && (
              <View style={[styles.infoRow, { marginTop: 12 }]}>
                <Calendar size={16} color={theme.muted} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Last Behavior Reset</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2 }]}>
                    {formatDate(student.lastBehaviorReset)}
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>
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
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  profileCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  profileInfo: {
    flex: 1,
  },
  profileMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    flexWrap: 'wrap',
    gap: 8,
  },
  metaItem: {
    marginRight: 12,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  detailsSection: {
    borderTopWidth: 1,
    marginTop: 20,
    paddingTop: 20,
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  detailItem: {
    flex: 1,
    minWidth: '45%',
  },
  contactSection: {
    borderTopWidth: 1,
    marginTop: 20,
    paddingTop: 20,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  warningSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    padding: 12,
    borderRadius: 12,
    borderLeftWidth: 4,
  },
  achievementSection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  achievementBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  contactInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  contactIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  skillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  tajweedContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tajweedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  actionButtonFull: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  lessonCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
  },
  lessonHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lessonBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  progressCard: {
    borderRadius: 12,
    padding: 16,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  attendanceBreakdown: {
    marginTop: 12,
    padding: 16,
    borderRadius: 12,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  breakdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  breakdownDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  commentCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoCard: {
    borderRadius: 12,
    padding: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
});
