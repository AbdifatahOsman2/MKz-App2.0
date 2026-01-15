import React, { useState, useEffect } from 'react';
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
  BookMarked,
  Languages,
  CheckCircle,
  AlertCircle,
  Clock,
  TrendingUp,
} from 'lucide-react-native';
import { getStudentById } from '../services/firebase';
import { formatLessonForDisplay } from '../utils/quranData';

export default function AllLessons() {
  const { theme } = useTheme();
  const navigation = useNavigation();
  const route = useRoute();
  const { studentId } = route.params;

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [groupedLessons, setGroupedLessons] = useState({});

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

    let lessons = [...student.lessons];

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

  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed':
        return <CheckCircle size={18} color={theme.success} />;
      case 'inProgress':
      case 'in_progress':
        return <Clock size={18} color={theme.warning} />;
      case 'needsHelp':
      case 'needs_help':
        return <AlertCircle size={18} color={theme.error} />;
      default:
        return <TrendingUp size={18} color={theme.info} />;
    }
  };

  const getStatusColorForLesson = (status) => {
    if (!status) return theme.muted;

    switch (status) {
      case 'completed':
        return theme.success;
      case 'inProgress':
      case 'in_progress':
        return theme.warning;
      case 'needsHelp':
      case 'needs_help':
        return theme.error;
      case 'notStarted':
      case 'not_started':
        return theme.muted;
      default:
        return theme.info;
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
              {getStatusIcon(lesson.status)}
              <Text
                style={[
                  styles.statusText,
                  { color: getStatusColorForLesson(lesson.status) },
                ]}
              >
                {formatStatusLabel(lesson.status)}
              </Text>
            </View>
          )}
        </View>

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
            Student not found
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
        <View style={styles.titleContainer}>
          <Text style={[styles.studentName, { color: theme.primary }]}>
            {student.firstName || student.name}'s Lessons
          </Text>
          <Text style={[styles.totalCount, { color: theme.muted }]}>
            {totalLessons} {totalLessons === 1 ? 'lesson' : 'lessons'} recorded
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
              No lessons yet
            </Text>
            <Text
              style={[
                styles.emptySubtitle,
                { color: theme.muted },
              ]}
            >
              Lessons will appear here once recorded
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
                {lessons.map((lesson, index) => (
                  <LessonCard key={index} lesson={lesson} index={index} />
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
    marginBottom: 32,
  },
  studentName: {
    fontSize: 32,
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
});
