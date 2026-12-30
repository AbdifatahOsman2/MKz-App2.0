import React, { useState, useEffect, useRef, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Animated,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  ChevronLeft,
  BookMarked,
  Languages,
  CheckCircle,
  AlertCircle,
  Clock,
  TrendingUp,
  Check,
  X,
  XCircle,
  BookOpen,
} from 'lucide-react-native';
import { getStudentById, updateSpecificLesson, deleteStudentLesson } from '../services/firebase.js';
import { Timestamp } from 'firebase/firestore';
import { formatLessonForDisplay } from '../utils/quranData';
import { formatDay } from '../utils/lessonText';

export default function AllLessons() {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const isParent = user?.type === 'parent';
  const navigation = useNavigation();
  const route = useRoute();
  const { t } = useTranslation();
  const { studentId } = route.params;

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [groupedLessons, setGroupedLessons] = useState({});
  // Track which lessons are being updated (by index) with their new status
  const [updatingLessons, setUpdatingLessons] = useState({});


  useEffect(() => {
    loadStudent();
  }, [studentId]);

  useEffect(() => {
    if (student) {
      groupLessonsByMonth();
    }
  }, [student]);

  const loadStudent = async () => {
    try {
      setLoading(true);
      const studentData = await getStudentById(studentId);
      setStudent(studentData);
    } catch (error) {
      console.error('Error loading student:', error);
    } finally {
      setLoading(false);
    }
  };

  const groupLessonsByMonth = () => {
    if (!student?.lessons) {
      setGroupedLessons({});
      return;
    }

    // Attach original index so we can reference student.lessons correctly later
    let lessons = student.lessons.map((lesson, idx) => ({
      ...lesson,
      _originalIndex: idx,
    }));

    // Sort by date (most recent first)
    lessons.sort((a, b) => {
      const dateA = a.date?.seconds || 0;
      const dateB = b.date?.seconds || 0;
      return dateB - dateA;
    });

    // Group by month
    const grouped = {};
    lessons.forEach(lesson => {
      if (!lesson.date?.seconds) return;

      const date = new Date(lesson.date.seconds * 1000);
      const monthYear = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

      if (!grouped[monthYear]) {
        grouped[monthYear] = [];
      }
      grouped[monthYear].push(lesson);
    });

    setGroupedLessons(grouped);
  };

  const getStatusIcon = (lesson) => {
    // Check homework status first
    if (lesson.homework) {
      if (lesson.homework.status === 'completed') {
        return <CheckCircle size={18} color={theme.success} strokeWidth={2.5} />;
      }
      // Pending homework
      return <Clock size={18} color={theme.info} strokeWidth={2.5} />;
    }

    // Then check lesson memorization status (Quran lessons)
    const status = lesson.content?.memorization || lesson.status || 'unknown';
    switch (status) {
      case 'passed':
        return <CheckCircle size={18} color={theme.success} strokeWidth={2.5} />;
      case 'not passed':
        return <XCircle size={18} color={theme.error} strokeWidth={2.5} />;
      case 'needs help':
        return <AlertCircle size={18} color={theme.warning} strokeWidth={2.5} />;
      case 'homework':
        return <Clock size={18} color={theme.info} strokeWidth={2.5} />;
      default:
        return <BookOpen size={18} color={theme.muted} strokeWidth={2} />;
    }
  };

  const getStatusColorForLesson = (lesson) => {
    // Check homework status first (matches getStatusIcon logic)
    if (lesson.homework) {
      if (lesson.homework.status === 'completed') {
        return theme.success; // Green for completed
      }
      return theme.info; // Blue for pending homework
    }

    // Then check lesson memorization status
    const status = lesson.content?.memorization || lesson.status || 'unknown';
    switch (status) {
      case 'passed':
        return theme.success; // Green
      case 'not passed':
        return theme.error; // Red
      case 'needs help':
        return theme.warning; // Orange
      case 'homework':
        return theme.info; // Blue
      default:
        return theme.muted; // Gray
    }
  };

  const formatStatusLabel = (status) => {
    if (!status) return 'N/A';
    return status.replace(/_/g, ' ').replace(/([A-Z])/g, ' $1').trim();
  };

  const formatDate = (dateSeconds) => {
    if (!dateSeconds) return 'N/A';
    const date = new Date(dateSeconds * 1000);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  };

  const updateHomeworkStatus = async (lessonIndex, status) => {
    try {

      const lessonToUpdate = student.lessons[lessonIndex];

      if (!lessonToUpdate || !lessonToUpdate.homework) {
        return;
      }

      // Mark this lesson as updating (triggers animation) - store boolean, not string
      setUpdatingLessons(prev => ({ ...prev, [lessonIndex]: true }));

      // Optimistically update local state immediately
      const updatedLessons = student.lessons.map((lesson, idx) => {
        if (idx === lessonIndex) {
          const updatedLesson = {
            ...lesson,
            homework: {
              ...lesson.homework,
              status: status,
              ...(status === 'completed' && { completedAt: new Date().toISOString() })
            }
          };

          // ✨ NEW: Also update content.memorization when homework is completed
          if (status === 'completed' && lesson.type === 'Quran' && lesson.content) {
            updatedLesson.content = {
              ...lesson.content,
              memorization: 'passed' // Mark as passed when homework completed
            };
          }

          return updatedLesson;
        }
        return lesson;
      });

      // Update local student state immediately (no page reload!)
      setStudent(prev => ({
        ...prev,
        lessons: updatedLessons
      }));

      // Create homework update object for Firebase
      const homeworkUpdate = {
        status: status,
        ...(status === 'completed' && { completedAt: Timestamp.now() })
      };

      const updates = {
        homework: {
          ...lessonToUpdate.homework,
          ...homeworkUpdate
        }
      };

      // ✨ NEW: Also update lesson content when homework is completed
      if (status === 'completed' && lessonToUpdate.type === 'Quran' && lessonToUpdate.content) {
        updates.content = {
          ...lessonToUpdate.content,
          memorization: 'passed' // This makes the lesson card show "passed" after homework completion
        };
      }

      // Save to Firebase in background
      await updateSpecificLesson(studentId, lessonToUpdate, updates);

      // Clear updating state after short delay (animation complete)
      setTimeout(() => {
        setUpdatingLessons(prev => {
          const newState = { ...prev };
          delete newState[lessonIndex];
          return newState;
        });
      }, 500);

    } catch (error) {
      console.error('Error updating homework status:', error);
      // Revert on error
      await loadStudent();
      setUpdatingLessons({});
    }
  };

  // Handle lesson deletion with confirmation
  const handleDeleteLesson = async (lesson) => {
    Alert.alert(
      'Delete Lesson',
      'Are you sure you want to delete this lesson? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteStudentLesson(studentId, lesson);
              // Reload student data to reflect deletion
              await loadStudent();
            } catch (error) {
              console.error('Error deleting lesson:', error);
              Alert.alert('Error', 'Failed to delete lesson. Please try again.');
            }
          }
        }
      ]
    );
  };

  // Animated homework section component with fade effect
  const AnimatedHomeworkSection = ({ lesson, index }) => {
    const fadeAnim = useRef(new Animated.Value(1)).current;
    const [isCollapsing, setIsCollapsing] = useState(false);
    const isUpdating = updatingLessons[index];

    useEffect(() => {
      if (isUpdating && !isCollapsing) {
        setIsCollapsing(true);
        // Animate fade out only
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }).start();
      }
    }, [isUpdating, isCollapsing]);

    // Don't show actions if homework is already completed
    if (lesson.homework?.status === 'completed') {
      return (
        <Animated.View
          style={[
            styles.homeworkContainer,
            {
              backgroundColor: theme.success + '10',
              borderColor: theme.success,
              opacity: fadeAnim,
            },
          ]}
        >
          <View style={styles.homeworkHeader}>
            <CheckCircle size={16} color={theme.success} />
            <Text style={[styles.homeworkTitle, { color: theme.success }]}>
              {t('allLessons.completed')}
            </Text>
          </View>
          {lesson.homework.details && (
            <Text style={[styles.homeworkDetails, { color: theme.primary }]}>
              {lesson.homework.details}
            </Text>
          )}
        </Animated.View>
      );
    }

    // Show needs_help status
    if (lesson.homework?.status === 'needs_help') {
      return (
        <View
          style={[
            styles.homeworkContainer,
            {
              backgroundColor: theme.error + '10',
              borderColor: theme.error,
            },
          ]}
        >
          <View style={styles.homeworkHeader}>
            <AlertCircle size={16} color={theme.error} />
            <Text style={[styles.homeworkTitle, { color: theme.error }]}>
              Needs Help
            </Text>
          </View>
          {lesson.homework.details && (
            <Text style={[styles.homeworkDetails, { color: theme.primary }]}>
              {lesson.homework.details}
            </Text>
          )}
        </View>
      );
    }

    // Show action buttons (with fade animation when updating)
    return (
      <Animated.View
        style={[
          styles.homeworkContainer,
          {
            backgroundColor: theme.info + '10',
            borderColor: theme.info,
            opacity: fadeAnim,
          },
        ]}
      >
        <View style={styles.homeworkHeader}>
          <BookOpen size={16} color={theme.info} />
          <Text style={[styles.homeworkTitle, { color: theme.info }]}>
            {t('allLessons.assigned')}
          </Text>
        </View>

        {lesson.homework?.details && (
          <Text style={[styles.homeworkDetails, { color: theme.primary }]}>
            {lesson.homework.details}
          </Text>
        )}

        {lesson.homework?.dueDate && (
          <Text style={[styles.homeworkDue, { color: theme.muted }]}>
            Due: {formatDay(lesson.homework.dueDate) || String(lesson.homework.dueDate)}
          </Text>
        )}

        {/* Only show action buttons for teachers/admins, not parents */}
        {!isParent && (
          <View style={styles.homeworkActions}>
            <Text style={[styles.homeworkActionsLabel, { color: theme.muted }]}>
              Mark as:
            </Text>
            <View style={styles.homeworkButtons}>
              <TouchableOpacity
                style={[styles.homeworkButton, { backgroundColor: theme.success + '20', borderColor: theme.success }]}
                onPress={() => updateHomeworkStatus(index, 'completed')}
                activeOpacity={0.7}
                disabled={isUpdating}
              >
                <CheckCircle size={14} color={theme.success} strokeWidth={2.5} />
                <Text style={[styles.homeworkButtonText, { color: theme.success }]}>
                  {t('childView.passed')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.homeworkButton, { backgroundColor: theme.error + '20', borderColor: theme.error }]}
                onPress={() => updateHomeworkStatus(index, 'needs_help')}
                activeOpacity={0.7}
                disabled={isUpdating}
              >
                <AlertCircle size={14} color={theme.error} strokeWidth={2.5} />
                <Text style={[styles.homeworkButtonText, { color: theme.error }]}>
                  Needs Help
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </Animated.View>
    );
  };

  const LessonCard = ({ lesson, index }) => {
    const lessonColor = lesson.type === 'Quran' ? theme.secondaryGreen : theme.info;
    const date = lesson.date?.seconds;

    return (
      <View
        key={index}
        style={[
          styles.lessonCard,
          {
            backgroundColor: theme.card,
            ...theme.shadows.sm,
          },
        ]}
      >
        {/* Delete Button - Top Right (teachers/admins only) */}
        {!isParent && (
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => handleDeleteLesson(lesson)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <X size={16} color={theme.error} strokeWidth={2} />
          </TouchableOpacity>
        )}
        {/* Type Badge */}
        <View style={[styles.typeBadge, { backgroundColor: lessonColor + '15' }]}>
          {lesson.type === 'Quran' ? (
            <BookMarked size={16} color={lessonColor} strokeWidth={2} />
          ) : (
            <Languages size={16} color={lessonColor} strokeWidth={2} />
          )}
          <Text
            style={[
              styles.typeText,
              { color: lessonColor },
            ]}
          >
            {lesson.type}
          </Text>
        </View>

        {/* Lesson Content */}
        <Text
          style={[
            styles.lessonContent,
            { color: theme.primary },
          ]}
        >
          {formatLessonForDisplay(lesson)}
        </Text>

        {/* Bottom Row: Date and Status */}
        <View style={styles.bottomRow}>
          <Text style={[styles.dateText, { color: theme.muted }]}>
            {formatDate(date)}
          </Text>

          {lesson.status && (
            <View style={styles.statusBadge}>
              {getStatusIcon(lesson)}
              <Text
                style={[
                  styles.statusText,
                  { color: getStatusColorForLesson(lesson) },
                ]}
              >
                {lesson.homework?.status === 'completed'
                  ? 'Passed'
                  : formatStatusLabel(lesson.status)}
              </Text>
            </View>
          )}
        </View>

        {/* Homework Section - Now using animated component */}
        {lesson.homework?.assigned && (
          <AnimatedHomeworkSection lesson={lesson} index={index} />
        )}

        {/* Notes if present */}
        {lesson.notes && (
          <View
            style={[
              styles.notesContainer,
              { backgroundColor: theme.background, borderColor: theme.border },
            ]}
          >
            <Text
              style={[
                styles.notesText,
                { color: theme.muted },
              ]}
            >
              "{lesson.notes}"
            </Text>
          </View>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.background }]}
      >
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!student) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.background }]}
      >
        <View style={styles.loadingContainer}>
          <AlertCircle size={48} color={theme.error} />
          <Text
            style={[
              theme.typography.body,
              { color: theme.primary, marginTop: 16 },
            ]}
          >
            {t('common.studentNotFound')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const totalLessons = student.lessons?.length || 0;

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      {/* Minimal Floating Back Button */}
      <TouchableOpacity
        style={styles.floatingBackButton}
        onPress={() => navigation.goBack()}
        activeOpacity={0.7}
      >
        <ChevronLeft size={28} color={theme.primary} strokeWidth={2} />
      </TouchableOpacity>

      {/* Lessons List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Student Name Header */}
        <View
          style={[
            styles.titleContainer,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              ...theme.shadows.sm,
            }
          ]}
        >
          <Text style={[styles.studentNameLabel, { color: theme.muted }]}>
            {t('teacherHome.students').slice(0, -1)}
          </Text>
          <Text style={[styles.studentName, { color: theme.primary }]}>
            {student.firstName && student.lastName
              ? `${student.firstName} ${student.lastName}`
              : student.firstName || student.name || 'Unknown Student'
            }
          </Text>
          <Text style={[styles.totalCount, { color: theme.muted }]}>
            {totalLessons} {t('allLessons.lessons')}
          </Text>
        </View>

        {Object.keys(groupedLessons).length === 0 ? (
          <View style={styles.emptyContainer}>
            <BookMarked size={64} color={theme.muted} strokeWidth={1.5} />
            <Text
              style={[
                styles.emptyTitle,
                { color: theme.primary },
              ]}
            >
              {t('allLessons.noLessons')}
            </Text>
            <Text
              style={[
                styles.emptySubtitle,
                { color: theme.muted },
              ]}
            >
              {t('allLessons.willAppear')}
            </Text>
          </View>
        ) : (
          Object.entries(groupedLessons).map(([monthYear, lessons]) => (
            <View key={monthYear} style={styles.monthSection}>
              {/* Month Header */}
              <Text style={[styles.monthTitle, { color: theme.primary }]}>
                {monthYear}
              </Text>

              {/* Lessons for this month */}
              <View style={styles.lessonsContainer}>
                {lessons.map((lesson, idx) => (
                  <LessonCard key={idx} lesson={lesson} index={lesson._originalIndex} />
                ))}
              </View>
            </View>
          ))
        )}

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
  titleContainer: {
    marginBottom: 24,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
  },
  studentNameLabel: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  studentName: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 6,
    letterSpacing: -0.5,
  },
  totalCount: {
    fontSize: 15,
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 100,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  monthSection: {
    marginBottom: 40,
  },
  monthTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
    letterSpacing: -0.3,
  },
  lessonsContainer: {
    gap: 16,
  },
  lessonCard: {
    borderRadius: 16,
    padding: 20,
    position: 'relative',
  },
  deleteButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 59, 48, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 14,
    gap: 6,
  },
  typeText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  lessonContent: {
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 24,
    marginBottom: 16,
    letterSpacing: -0.2,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 14,
    fontWeight: '500',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  notesContainer: {
    marginTop: 16,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  notesText: {
    fontSize: 14,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  homeworkContainer: {
    marginTop: 16,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    borderLeftWidth: 4,
  },
  homeworkHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  homeworkTitle: {
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  homeworkDetails: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 6,
  },
  homeworkDue: {
    fontSize: 13,
    marginBottom: 12,
  },
  homeworkActions: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  homeworkActionsLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  homeworkButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  homeworkButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  homeworkButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
