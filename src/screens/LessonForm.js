import React, { useState, useEffect, useContext, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  TextInput,
  Animated,
  LayoutAnimation,
  UIManager,
  Modal,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { CustomPicker } from '../components/form/CustomPicker';
import { CustomInput } from '../components/form/CustomInput';
import { CustomSwitch } from '../components/form/CustomSwitch';
import { KeyboardDoneButton } from '../components/KeyboardDoneButton';
import { User, BookOpen, BookMarked, AlertCircle, CheckCircle, ChevronLeft, ChevronDown, Check, FileText, Calendar, ClipboardList, Award, TrendingUp, Edit2, Clock, XCircle } from 'lucide-react-native';
import { getStudentById, updateStudentLessons, updateStudentRecord, updateSpecificLesson, markAllPendingHomeworks } from '../services/firebase.js';
import { Timestamp } from 'firebase/firestore';
import {
  QURAN_SURAHS,
  getSurahByNumber,
  getNextAyah,
  validateAyahRange,
  formatSurahDisplay,
  normalizeLessonContent,
  formatLessonForDisplay,
  updateSurahCoverage,
} from '../utils/quranData';

import {
  ARABIC_CATEGORIES,
  PROGRESS_STATUSES,
  TAJWEED_RULES,
  getStatusLabel,
  getStatusColor,
  hasCompletedAllArabicCategories,
} from '../utils/arabicData';

const QURAN_STATUSES = [
  { value: 'passed', label: 'Passed' },
  { value: 'needs help', label: 'Needs Help' },
  { value: 'homework', label: 'Homework' },
];

// Smart weekend-aware due date:
// Weekday (Mon-Fri) → next Saturday
// Saturday          → next Sunday
// Sunday            → next Saturday
const getSmartDueDate = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const day = today.getDay(); // 0=Sun,1=Mon,...,6=Sat
  let daysUntilDue;
  if (day === 6) {
    // Saturday → Sunday
    daysUntilDue = 1;
  } else if (day === 0) {
    // Sunday → next Saturday
    daysUntilDue = 6;
  } else {
    // Mon-Fri → next Saturday
    daysUntilDue = 6 - day;
  }
  const due = new Date(today);
  due.setDate(today.getDate() + daysUntilDue);
  return due;
};

const formatFriendlyDate = (date) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((date - today) / (1000 * 60 * 60 * 24));
  const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
  const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  if (diffDays === 0) return `Today, ${dateStr}`;
  if (diffDays === 1) return `Tomorrow, ${dateStr}`;
  if (diffDays <= 6) return `This ${dayName}, ${dateStr}`;
  return `${dayName}, ${dateStr}`;
};

export default function LessonForm({ route, navigation }) {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const { studentId } = route.params;

  // Student data
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);

  // Previous lesson (for auto-fill)
  const [previousLesson, setPreviousLesson] = useState(null);

  // Form fields
  const [lessonType, setLessonType] = useState('');

  // Arabic fields - Detailed Progress
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [arabicStatus, setArabicStatus] = useState('');


  // Quran fields
  const [selectedSurah, setSelectedSurah] = useState(null);
  const [fromAyah, setFromAyah] = useState('');
  const [toAyah, setToAyah] = useState('');
  const [memorizationStatus, setMemorizationStatus] = useState('passed'); // Default to passed
  const [showAdvancedForm, setShowAdvancedForm] = useState(false); // Collapsible form

  // Shared fields
  const [teacherNotes, setTeacherNotes] = useState('');
  const [homeworkEnabled, setHomeworkEnabled] = useState(false);
  const [homeworkType, setHomeworkType] = useState('');
  const [homeworkDetails, setHomeworkDetails] = useState('');
  const [homeworkDueDate, setHomeworkDueDate] = useState('');

  // Validation and submission
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  // Date picker state
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());

  // Homework form expansion state
  const [showHomeworkForm, setShowHomeworkForm] = useState(false);
  const [hwFromAyah, setHwFromAyah] = useState('');
  const [hwToAyah, setHwToAyah] = useState('');

  // Pending homework reminder — tracks ALL unresolved homework lessons
  const [showHomeworkReminder, setShowHomeworkReminder] = useState(false);
  const [pendingHomeworks, setPendingHomeworks] = useState([]);
  const [markingHomework, setMarkingHomework] = useState(false);

  // Pulse animation for assign homework button
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Enable LayoutAnimation on Android
  if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  }

  // Load student data
  useEffect(() => {
    loadStudent();
  }, [studentId]);

  // Auto-fill based on previous lesson
  useEffect(() => {
    if (previousLesson && lessonType === 'Quran') {
      handleQuranAutoFill();
    } else if (previousLesson && lessonType === 'Arabic') {
      handleArabicAutoFill();
    }
  }, [previousLesson, lessonType]);

  // Handle status changes – reset homework form & set up animations
  useEffect(() => {
    // Reset homework form when status changes
    setShowHomeworkForm(false);
    setHomeworkEnabled(false);

    if (memorizationStatus === 'homework') {
      // Auto-enable homework (legacy behavior for 'homework' status)
      setHomeworkEnabled(true);
      setShowHomeworkForm(true);
      setHomeworkType('Memorization');

      const due = getSmartDueDate();
      setSelectedDate(due);
      setHomeworkDueDate(due.toISOString().split('T')[0]);
    }

    // Auto-fill homework ayah range for 'passed' status using current form's pace
    if (memorizationStatus === 'passed' && selectedSurah && toAyah) {
      const surah = getSurahByNumber(selectedSurah);
      const nextStart = parseInt(toAyah) + 1;
      const maxAyah = surah?.ayahCount || nextStart;
      const currentCount = (fromAyah && toAyah) ? (parseInt(toAyah) - parseInt(fromAyah)) : 2;
      if (nextStart <= maxAyah) {
        setHwFromAyah(nextStart.toString());
        setHwToAyah(Math.min(nextStart + currentCount, maxAyah).toString());
      }
    }
  }, [memorizationStatus]);

  // Pulse animation for needs-help
  useEffect(() => {
    if (memorizationStatus === 'needs help') {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.6,
            duration: 1200,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1200,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [memorizationStatus]);

  const loadStudent = async () => {
    try {
      setLoading(true);
      const studentData = await getStudentById(studentId);
      setStudent(studentData);

      // Set lesson type based on student's studyType
      const type = studentData.studyType || 'Quran';
      setLessonType(type);

      // Collect ALL lessons with unresolved homework
      const lessons = studentData.lessons || [];
      const allPending = lessons.filter(l =>
        l.homework?.assigned &&
        l.homework?.status !== 'completed' &&
        l.homework?.status !== 'needs_help'
      );
      if (allPending.length > 0) {
        setPendingHomeworks(allPending);
        setShowHomeworkReminder(true);
      }

      // Get previous lesson
      if (lessons.length > 0) {
        setPreviousLesson(lessons[0]);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to load student data');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  // Mark ALL pending homeworks from the reminder modal — single atomic read+write
  const handleMarkPendingHomework = async (status) => {
    if (!pendingHomeworks.length) return;
    try {
      setMarkingHomework(true);

      // Single read + single write — avoids Firestore stale-cache overwrite bug
      await markAllPendingHomeworks(studentId, pendingHomeworks, status);

      setShowHomeworkReminder(false);
      setPendingHomeworks([]);
      await loadStudent();
    } catch (error) {
      console.error('Error marking homework:', error);
      Alert.alert('Error', 'Failed to update homework. Please try again.');
    } finally {
      setMarkingHomework(false);
    }
  };

  const handleQuranAutoFill = () => {
    if (!previousLesson || !previousLesson.content) return;

    // Normalize content to handle both old string and new object format
    const content = normalizeLessonContent(previousLesson.content, previousLesson.type);
    let { surahNumber, toAyah, memorization } = content;
    const { fromAyah } = content;

    // ✨ NEW: Check if homework was completed - treat as passed for continuation
    if (memorization === 'homework' && previousLesson.homework?.status === 'completed') {
      memorization = 'passed';
    }

    // If previous lesson was passed (including completed homework), continue to next ayah
    if (memorization === 'passed' && surahNumber && toAyah) {
      const next = getNextAyah(surahNumber, toAyah);
      if (next) {
        // Smart range: match the previous lesson's ayah count
        const prevCount = (fromAyah && toAyah) ? (toAyah - (fromAyah || 1)) : 2;
        setSelectedSurah(next.surah);
        setFromAyah(next.ayah.toString());
        const endAyah = Math.min(next.ayah + prevCount, getSurahByNumber(next.surah)?.ayahCount || next.ayah);
        setToAyah(endAyah.toString());
      }
    } else if (memorization === 'needs help' && surahNumber && toAyah) {
      // Repeat same range if needs help
      setSelectedSurah(surahNumber);
      setFromAyah((fromAyah || 1).toString());
      setToAyah(toAyah.toString());
      setMemorizationStatus('needs help');
    } else if (memorization === 'homework' && surahNumber && toAyah) {
      // For pending homework, keep same range so teacher can easily assign same content
      setSelectedSurah(surahNumber);
      setFromAyah((fromAyah || 1).toString());
      setToAyah(toAyah.toString());
      setMemorizationStatus('homework');
    }
  };

  const handleArabicAutoFill = () => {
    // Basic defaults
    if (student?.arabicProgress) {
      // Find the first non-completed category to suggest, or default to first
      const firstIncomplete = ARABIC_CATEGORIES.find(cat =>
        student.arabicProgress[cat.id] !== 'completed' &&
        student.arabicProgress[cat.id] !== undefined
      );

      if (firstIncomplete) {
        setSelectedCategory(firstIncomplete.id);
        setArabicStatus(student.arabicProgress[firstIncomplete.id] || 'notStarted');
      } else {
        // All done or nothing started, default to first
        setSelectedCategory(ARABIC_CATEGORIES[0].id);
        setArabicStatus(student.arabicProgress[ARABIC_CATEGORIES[0].id] || 'notStarted');
      }
    } else {
      setSelectedCategory(ARABIC_CATEGORIES[0].id);
      setArabicStatus('notStarted');
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (lessonType === 'Quran') {
      if (!selectedSurah) {
        newErrors.surah = 'Please select a surah';
      }
      if (!fromAyah) {
        newErrors.fromAyah = 'Please enter starting ayah';
      }
      if (!toAyah) {
        newErrors.toAyah = 'Please enter ending ayah';
      }
      if (fromAyah && toAyah && selectedSurah) {
        const validation = validateAyahRange(
          selectedSurah,
          parseInt(fromAyah),
          parseInt(toAyah)
        );
        if (!validation.valid) {
          newErrors.ayahRange = validation.error;
        }
      }
      if (!memorizationStatus) {
        newErrors.memorizationStatus = 'Please select memorization status';
      }
    }

    if (lessonType === 'Arabic') {
      if (!selectedCategory) {
        newErrors.arabicCategory = 'Please select a category';
      }
      if (!arabicStatus) {
        newErrors.arabicStatus = 'Please select a status';
      }
    }

    if (homeworkEnabled) {
      if (!homeworkDueDate) {
        newErrors.homeworkDueDate = 'Please enter due date';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {

    if (!validateForm()) {
      Alert.alert('Validation Error', 'Please fill in all required fields');
      return;
    }

    try {
      setSubmitting(true);

      const lessonData = {
        date: Timestamp.now(), // Use Firebase Timestamp for proper display in AllLessons
        type: lessonType,
        content: {},
        note: teacherNotes,
      };

      // Add homework if enabled — but NOT for 'passed' status,
      // because passed + homework creates a separate homework lesson entry
      if (homeworkEnabled && memorizationStatus !== 'passed') {
        lessonData.homework = {
          assigned: true,
          type: 'Memorization',
          dueDate: homeworkDueDate,
        };
      }

      // Add type-specific content
      if (lessonType === 'Arabic') {
        // Construct the update object. We only update the *selected* category.
        // But we need to keep the other existing progress data!
        // NOTE: updateStudentLessons likely merges or overwrites "content".
        // The safest bet is to grab the CURRENT student progress and merge this one change.

        const currentProgress = student?.arabicProgress || {
          basicLetters: 'notStarted',
          mixedBasicLetters: 'notStarted',
          harakatLetters: 'notStarted',
          mixedHarakatLetters: 'notStarted',
          tanweenLesson: 'notStarted',
          sukoonLesson: 'notStarted',
          continuedSukoon: 'notStarted',
          fathahWawSukoon: 'notStarted',
          fathahYaSukoon: 'notStarted',
          longVowels: 'notStarted',
          shortLongComparison: 'notStarted',
          shamsQamar: 'notStarted'
        };

        const updatedProgress = {
          ...currentProgress,
          [selectedCategory]: arabicStatus
        };

        // Find category details for display
        const categoryInfo = ARABIC_CATEGORIES.find(c => c.id === selectedCategory);

        // Store complete lesson information
        lessonData.content.category = selectedCategory;
        lessonData.content.categoryLabel = categoryInfo?.label || selectedCategory;
        lessonData.content.arabicProgress = updatedProgress;
        lessonData.content.previousStatus = currentProgress[selectedCategory] || 'notStarted';
        lessonData.content.newStatus = arabicStatus;
        lessonData.status = arabicStatus;

        try {
          // IMPORTANT: Directly update the student record to reflect progress in the profile
          // This ensures the progress bar on StudentView updates immediately and persists
          // distinct from the lessons history.
          await updateStudentRecord(studentId, {
            arabicProgress: updatedProgress
            // updatedAt is handled automatically by updateStudentRecord
          });

          // Add lesson to history - if this fails, progress was still updated
          await updateStudentLessons(studentId, lessonData);

          // ✨ NEW: Check if student has completed ALL Arabic categories
          if (student.studyType === 'Arabic' && hasCompletedAllArabicCategories(updatedProgress)) {

            // Auto-convert to Quran student with initialized progress
            await updateStudentRecord(studentId, {
              studyType: 'Quran',
              hasCompletedArabic: true,
              quranProgress: {
                currentSurah: 1,           // Start with Al-Fatihah
                currentAyah: 1,
                completedSurahs: [],
                tajweedRules: []
              },
              updatedAt: new Date().toISOString()
            });

            // Show celebration alert
            Alert.alert(
              '🎉 Arabic Program Complete!',
              `${student.firstName || 'Student'} has completed all Arabic lessons!\n\nThey are now ready to begin their Quran journey starting with Surah Al-Fatihah.`,
              [
                {
                  text: 'Amazing!',
                  style: 'default',
                  onPress: () => navigation.goBack()
                }
              ]
            );
            return; // Exit early since we already navigated back
          }
        } catch (error) {
          console.error('Error saving Arabic lesson:', error);
          // Provide specific error message about the double-operation scenario
          throw new Error('Failed to complete lesson save. If progress was updated, please verify and try again.');
        }
      } else {
        // Quran lesson handling

        const surah = getSurahByNumber(selectedSurah);
        lessonData.content.surah = surah.name;
        lessonData.content.surahNumber = surah.number;
        lessonData.content.fromAyah = parseInt(fromAyah);
        lessonData.content.toAyah = parseInt(toAyah);
        lessonData.content.memorization = memorizationStatus;
        lessonData.status = memorizationStatus;

        // Get current progress or initialize with defaults
        const currentProgress = student?.quranProgress || {
          currentSurah: 1,
          currentAyah: 1,
          completedSurahs: [],
          surahCoverage: {}
        };

        // Use helper to update surah coverage and detect completion
        // This tracks per-ayah coverage and automatically marks surahs complete
        // when all ayahs have been passed (works for any memorization order)
        const progressWithCoverage = updateSurahCoverage(
          currentProgress,
          surah.number,
          parseInt(fromAyah),
          parseInt(toAyah),
          memorizationStatus
        );

        // Update current position
        const updatedProgress = {
          ...progressWithCoverage,
          currentSurah: surah.number,
          currentAyah: parseInt(toAyah)
        };

        try {

          // Update student's quranProgress
          await updateStudentRecord(studentId, {
            quranProgress: updatedProgress
          });


          // Add lesson to history
          await updateStudentLessons(studentId, lessonData);

          // If passed + homework with custom ayah range, save separate homework lesson
          if (memorizationStatus === 'passed' && homeworkEnabled && hwFromAyah && hwToAyah) {
            const hwLessonData = {
              date: Timestamp.now(),
              type: 'Quran',
              content: {
                surah: surah.name,
                surahNumber: surah.number,
                fromAyah: parseInt(hwFromAyah),
                toAyah: parseInt(hwToAyah),
                memorization: 'homework',
              },
              status: 'homework',
              note: teacherNotes ? `HW: ${teacherNotes}` : '',
              homework: {
                assigned: true,
                type: 'Memorization',
                dueDate: homeworkDueDate,
              },
            };
            await updateStudentLessons(studentId, hwLessonData);
          }

        } catch (error) {
          console.error('Error saving Quran lesson:', error);
          throw new Error('Failed to complete lesson save. Please try again.');
        }
      }

      Alert.alert('Success', 'Lesson recorded successfully!', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    } catch (error) {
      Alert.alert('Error', 'Failed to save lesson. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Generate surah options for picker
  // Order: Al-Fatihah (1), then An-Nas (114) backwards to Al-Baqarah (2)
  const surahOptions = [
    // First, Al-Fatihah (1)
    {
      value: QURAN_SURAHS[0].number,
      label: formatSurahDisplay(QURAN_SURAHS[0]),
    },
    // Then reverse order from An-Nas (114) to Al-Baqarah (2)
    ...QURAN_SURAHS.slice(1).reverse().map(surah => ({
      value: surah.number,
      label: formatSurahDisplay(surah),
    }))
  ];

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.accent} />
        </View>
      </SafeAreaView>
    );
  }

  if (!student) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.errorContainer}>
          <Text style={[theme.typography.h2, { color: theme.error }]}>Student not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const studentName = `${student.firstName || ''} ${student.lastName || ''}`.trim();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>

      {/* Pending Homework Reminder Modal */}
      <Modal
        visible={showHomeworkReminder}
        transparent
        animationType="fade"
        onRequestClose={() => setShowHomeworkReminder(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.reminderModal, { backgroundColor: theme.card, ...theme.shadows.lg }]}>
            {/* Header */}
            <View style={styles.reminderHeader}>
              <View style={[styles.reminderIconWrap, { backgroundColor: theme.warning + '15' }]}>
                <Clock size={22} color={theme.warning} strokeWidth={2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.reminderTitle, { color: theme.primary }]}>Pending Homework</Text>
                <Text style={[styles.reminderSubtitle, { color: theme.muted }]}>
                  {student?.firstName || 'Student'} has {pendingHomeworks.length} unresolved homework{pendingHomeworks.length > 1 ? 's' : ''}
                </Text>
              </View>
            </View>

            {/* Show the most recent pending homework */}
            {pendingHomeworks.length > 0 && (
              <View style={[styles.reminderCard, { backgroundColor: theme.background, borderColor: theme.border }]}>
                <View style={[styles.reminderBadge, { backgroundColor: theme.info + '15' }]}>
                  <BookMarked size={14} color={theme.info} strokeWidth={2} />
                  <Text style={[styles.reminderBadgeText, { color: theme.info }]}>
                    {pendingHomeworks[0].type || 'Quran'}
                  </Text>
                </View>

                <Text style={[styles.reminderContent, { color: theme.primary }]}>
                  {formatLessonForDisplay(pendingHomeworks[0])}
                </Text>

                {pendingHomeworks[0].homework?.dueDate && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 }}>
                    <Calendar size={13} color={theme.muted} />
                    <Text style={[styles.reminderDue, { color: theme.muted }]}>
                      Due: {pendingHomeworks[0].homework.dueDate}
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* Action Buttons */}
            <Text style={[styles.reminderActionLabel, { color: theme.muted }]}>
              Mark this homework as:
            </Text>
            <View style={styles.reminderActions}>
              <TouchableOpacity
                style={[styles.reminderBtn, { backgroundColor: theme.success + '15', borderColor: theme.success + '40' }]}
                onPress={() => handleMarkPendingHomework('completed')}
                disabled={markingHomework}
                activeOpacity={0.7}
              >
                {markingHomework ? (
                  <ActivityIndicator size="small" color={theme.success} />
                ) : (
                  <>
                    <CheckCircle size={18} color={theme.success} strokeWidth={2.5} />
                    <Text style={[styles.reminderBtnText, { color: theme.success }]}>Passed</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.reminderBtn, { backgroundColor: theme.error + '15', borderColor: theme.error + '40' }]}
                onPress={() => handleMarkPendingHomework('needs_help')}
                disabled={markingHomework}
                activeOpacity={0.7}
              >
                {markingHomework ? (
                  <ActivityIndicator size="small" color={theme.error} />
                ) : (
                  <>
                    <AlertCircle size={18} color={theme.error} strokeWidth={2.5} />
                    <Text style={[styles.reminderBtnText, { color: theme.error }]}>Needs Help</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.reminderSkip}
              onPress={() => setShowHomeworkReminder(false)}
              activeOpacity={0.6}
            >
              <Text style={[styles.reminderSkipText, { color: theme.muted }]}>
                Skip for now
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Minimal Floating Back Button */}
      <TouchableOpacity
        style={styles.floatingBackButton}
        onPress={() => navigation.goBack()}
        activeOpacity={0.7}
      >
        <ChevronLeft size={28} color={theme.primary} strokeWidth={2} />
      </TouchableOpacity>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >

        {/* Student Info Card */}
        <View
          style={[
            styles.studentCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              ...theme.shadows.md,
            }
          ]}
        >
          <View style={[styles.avatarLarge, { backgroundColor: theme.primary + '15', borderColor: theme.primary + '30' }]}>
            <User size={28} color={theme.primary} strokeWidth={2.5} />
          </View>
          <View style={styles.studentDetails}>
            <Text style={[styles.studentLabel, { color: theme.muted }]}>
              STUDENT
            </Text>
            <Text style={[styles.studentName, { color: theme.primary }]}>
              {student.firstName && student.lastName
                ? `${student.firstName} ${student.lastName}`
                : student.firstName || student.name || 'Unknown Student'
              }
            </Text>
            <View style={styles.studentMeta}>
              <View
                style={[
                  styles.typeBadge,
                  {
                    backgroundColor: lessonType === 'Arabic' ? theme.info + '15' : theme.secondaryGreen + '15',
                    borderColor: lessonType === 'Arabic' ? theme.info + '30' : theme.secondaryGreen + '30',
                  }
                ]}
              >
                <Award size={12} color={lessonType === 'Arabic' ? theme.info : theme.secondaryGreen} strokeWidth={2} />
                <Text
                  style={[
                    styles.typeBadgeText,
                    { color: lessonType === 'Arabic' ? theme.info : theme.secondaryGreen }
                  ]}
                >
                  {student.studyType || 'Quran'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Previous Lesson Card */}
        {previousLesson && (
          <View style={[styles.previousCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
            <View style={[styles.previousIconContainer, { backgroundColor: theme.info + '15' }]}>
              <TrendingUp size={16} color={theme.info} strokeWidth={2} />
            </View>
            <View style={styles.previousContent}>
              <Text style={[styles.previousLabel, { color: theme.muted }]}>LAST LESSON</Text>
              <Text style={[styles.previousValue, { color: theme.primary }]} numberOfLines={1}>
                {formatLessonForDisplay(previousLesson)}
              </Text>
            </View>
          </View>
        )}

        {/* Main Form Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            {lessonType === 'Arabic' ? 'ARABIC PROGRESS' : 'QURAN MEMORIZATION'}
          </Text>
          <View style={[styles.formCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconContainer, { backgroundColor: theme.secondaryGreen + '15' }]}>
                <ClipboardList size={18} color={theme.secondaryGreen} strokeWidth={2} />
              </View>
              <Text style={[styles.sectionTitle, { color: theme.primary }]}>
                Lesson Details
              </Text>
            </View>

            {/* Arabic Section */}
            {lessonType === 'Arabic' && (
              <View style={styles.fieldGroup}>
                <CustomPicker
                  label="Category"
                  value={selectedCategory}
                  options={ARABIC_CATEGORIES.map(c => ({ value: c.id, label: c.label }))}
                  onValueChange={(val) => {
                    setSelectedCategory(val);
                    if (student?.arabicProgress) {
                      setArabicStatus(student.arabicProgress[val] || 'notStarted');
                    }
                  }}
                  placeholder="Select Category"
                  error={errors.arabicCategory}
                />

                {selectedCategory && (
                  <View style={[styles.exampleCard, { backgroundColor: theme.secondaryGreen + '10', borderColor: theme.secondaryGreen + '30' }]}>
                    {(() => {
                      const cat = ARABIC_CATEGORIES.find(c => c.id === selectedCategory);
                      if (!cat) return null;
                      return (
                        <>
                          <Text style={[styles.arabicPreview, { color: theme.secondaryGreen }]}>
                            {cat.examples[0].arabic}
                          </Text>
                          <Text style={[styles.transliteration, { color: theme.muted }]}>
                            {cat.examples[0].transliteration}
                          </Text>
                        </>
                      );
                    })()}
                  </View>
                )}

                <CustomPicker
                  label="Progress Status"
                  value={arabicStatus}
                  options={PROGRESS_STATUSES}
                  onValueChange={setArabicStatus}
                  placeholder="Select Status"
                  error={errors.arabicStatus}
                />
              </View>
            )}

            {/* Quran Section */}
            {lessonType === 'Quran' && (
              <View style={styles.fieldGroup}>
                {/* Summary Card - Collapsed View with inline To Ayah */}
                {!showAdvancedForm ? (
                  <View style={[styles.lessonSummaryCard, { backgroundColor: theme.secondaryGreen + '10', borderColor: theme.secondaryGreen + '30' }]}>
                    <View style={styles.summaryRow}>
                      <View style={styles.summaryContent}>
                        <Text style={[styles.summaryLabel, { color: theme.muted }]}>SURAH & START</Text>
                        <Text style={[styles.summaryValue, { color: theme.primary }]}>
                          {selectedSurah ? `${getSurahByNumber(selectedSurah)?.name || 'Unknown'}, Ayah ${fromAyah || '1'}` : 'Select surah'}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={[styles.editButton, { backgroundColor: theme.primary + '10' }]}
                        onPress={() => setShowAdvancedForm(true)}
                      >
                        <Edit2 size={14} color={theme.primary} strokeWidth={2} />
                      </TouchableOpacity>
                    </View>
                    <View style={[styles.toAyahInline, { borderTopColor: theme.border }]}>
                      <Text style={[styles.toAyahLabel, { color: theme.muted }]}>TO AYAH</Text>
                      <TextInput
                        style={[styles.toAyahInput, {
                          backgroundColor: theme.card,
                          color: theme.primary,
                          borderColor: errors.toAyah ? theme.error : theme.border
                        }]}
                        value={toAyah}
                        onChangeText={setToAyah}
                        placeholder="?"
                        placeholderTextColor={theme.muted}
                        keyboardType="number-pad"
                        maxLength={3}
                      />
                    </View>
                  </View>
                ) : (
                  /* Expanded Form */
                  <>
                    <CustomPicker
                      label="Surah"
                      value={selectedSurah}
                      options={surahOptions}
                      onValueChange={setSelectedSurah}
                      placeholder="Select surah"
                      error={errors.surah}
                    />

                    <View style={styles.ayahRow}>
                      <View style={styles.ayahField}>
                        <CustomInput
                          label="From Ayah"
                          value={fromAyah}
                          onChangeText={setFromAyah}
                          placeholder="1"
                          keyboardType="number-pad"
                          error={errors.fromAyah}
                          inputAccessoryViewID="done_accessory"
                        />
                      </View>
                      <View style={styles.ayahDivider}>
                        <View style={[styles.ayahConnector, { backgroundColor: theme.border }]} />
                      </View>
                      <View style={styles.ayahField}>
                        <CustomInput
                          label="To Ayah"
                          value={toAyah}
                          onChangeText={setToAyah}
                          placeholder="7"
                          keyboardType="number-pad"
                          error={errors.toAyah}
                          inputAccessoryViewID="done_accessory"
                        />
                      </View>
                    </View>

                    {errors.ayahRange && (
                      <View style={[styles.errorContainer, { backgroundColor: theme.error + '10', borderLeftColor: theme.error }]}>
                        <AlertCircle size={14} color={theme.error} />
                        <Text style={[styles.errorText, { color: theme.error }]}>
                          {errors.ayahRange}
                        </Text>
                      </View>
                    )}

                    {/* Collapse button */}
                    <TouchableOpacity
                      style={[styles.collapseButton, { borderColor: theme.border }]}
                      onPress={() => setShowAdvancedForm(false)}
                    >
                      <ChevronDown size={16} color={theme.muted} style={{ transform: [{ rotate: '180deg' }] }} />
                      <Text style={[styles.collapseButtonText, { color: theme.muted }]}>Hide Details</Text>
                    </TouchableOpacity>
                  </>
                )}

                {/* Memorization Status — inline card selector */}
                <View style={{ marginTop: 4 }}>
                  <Text style={[styles.statusLabel, { color: theme.primary }]}>Memorization Status</Text>
                  <View style={styles.statusCardRow}>
                    {[
                      { value: 'passed', label: 'Passed', icon: CheckCircle, color: theme.success || '#22c55e' },
                      { value: 'needs help', label: 'Needs Help', icon: AlertCircle, color: theme.warning || '#f59e0b' },
                      { value: 'homework', label: 'Homework', icon: BookOpen, color: theme.info || '#3b82f6' },
                    ].map(({ value, label, icon: Icon, color }) => {
                      const selected = memorizationStatus === value;
                      return (
                        <TouchableOpacity
                          key={value}
                          style={[
                            styles.statusCard,
                            {
                              backgroundColor: selected ? color + '20' : theme.card,
                              borderColor: selected ? color : theme.border,
                              borderWidth: selected ? 2 : 1,
                            }
                          ]}
                          onPress={() => setMemorizationStatus(value)}
                          activeOpacity={0.75}
                        >
                          <Icon size={22} color={selected ? color : theme.muted} strokeWidth={2.5} />
                          <Text style={[styles.statusCardLabel, { color: selected ? color : theme.muted, fontWeight: selected ? '700' : '500' }]}>
                            {label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  {errors.memorizationStatus && (
                    <Text style={[{ color: theme.error, fontSize: 12, marginTop: 4 }]}>{errors.memorizationStatus}</Text>
                  )}
                </View>
              </View>
            )}
          </View>
        </View>



        {/* Expanded Homework Form */}
        {showHomeworkForm && (
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: theme.muted }]}>HOMEWORK ASSIGNMENT</Text>
            <View style={[styles.formCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
              <View style={styles.sectionHeader}>
                <View style={[styles.sectionIconContainer, { backgroundColor: theme.info + '15' }]}>
                  <Calendar size={18} color={theme.info} strokeWidth={2} />
                </View>
                <Text style={[styles.sectionTitle, { color: theme.primary }]}>Homework</Text>
                {memorizationStatus !== 'homework' && (
                  <TouchableOpacity
                    style={{ marginLeft: 'auto', padding: 4 }}
                    onPress={() => {
                      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                      setShowHomeworkForm(false);
                      setHomeworkEnabled(false);
                    }}
                  >
                    <Text style={{ color: theme.muted, fontSize: 13, fontWeight: '600' }}>Cancel</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Ayah inputs — ONLY for passed status */}
              {memorizationStatus === 'passed' && (
                <View style={{ marginBottom: 12 }}>
                  <View style={[styles.homeworkActiveIndicator, { backgroundColor: theme.secondaryGreen + '10', borderLeftColor: theme.secondaryGreen }]}>
                    <CheckCircle size={14} color={theme.secondaryGreen} />
                    <Text style={[styles.homeworkActiveText, { color: theme.secondaryGreen }]}>
                      Assign next ayahs as homework
                    </Text>
                  </View>
                  <View style={styles.ayahRow}>
                    <View style={styles.ayahField}>
                      <CustomInput
                        label="From Ayah"
                        value={hwFromAyah}
                        onChangeText={setHwFromAyah}
                        placeholder="1"
                        keyboardType="number-pad"
                        inputAccessoryViewID="done_accessory"
                      />
                    </View>
                    <View style={styles.ayahDivider}>
                      <View style={[styles.ayahConnector, { backgroundColor: theme.border }]} />
                    </View>
                    <View style={styles.ayahField}>
                      <CustomInput
                        label="To Ayah"
                        value={hwToAyah}
                        onChangeText={setHwToAyah}
                        placeholder="7"
                        keyboardType="number-pad"
                        inputAccessoryViewID="done_accessory"
                      />
                    </View>
                  </View>
                </View>
              )}

              {/* Status hint for needs-help */}
              {memorizationStatus === 'needs help' && (
                <View style={[styles.homeworkActiveIndicator, { backgroundColor: theme.warning + '10', borderLeftColor: theme.warning, marginBottom: 12 }]}>
                  <AlertCircle size={14} color={theme.warning} />
                  <Text style={[styles.homeworkActiveText, { color: theme.warning }]}>
                    Current lesson range will be assigned as homework
                  </Text>
                </View>
              )}

              {/* Date Picker Field */}
              <View style={styles.datePickerContainer}>
                <Text style={[styles.label, { color: theme.primary }]}>Due Date *</Text>
                <TouchableOpacity
                  style={[styles.datePickerButton, {
                    backgroundColor: theme.card,
                    borderColor: errors.homeworkDueDate ? theme.error : theme.border,
                  }]}
                  onPress={() => setShowDatePicker(true)}
                >
                  <Calendar size={20} color={theme.primary} />
                  <Text style={[styles.datePickerText, { color: homeworkDueDate ? theme.primary : theme.muted }]}>
                    {homeworkDueDate
                      ? formatFriendlyDate(new Date(homeworkDueDate + 'T00:00:00'))
                      : 'Select due date'}
                  </Text>
                </TouchableOpacity>
                {errors.homeworkDueDate && (
                  <Text style={[styles.errorText, { color: theme.error }]}>
                    {errors.homeworkDueDate}
                  </Text>
                )}
              </View>

              {/* Date Picker - iOS with Done Button */}
              {showDatePicker && Platform.OS === 'ios' && (
                <View style={[styles.datePickerWrapper, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <View style={[styles.datePickerHeader, { borderBottomColor: theme.border }]}>
                    <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                      <Text style={[styles.datePickerDoneText, { color: theme.primary }]}>Done</Text>
                    </TouchableOpacity>
                  </View>
                  <DateTimePicker
                    value={selectedDate}
                    mode="date"
                    display="spinner"
                    themeVariant={theme.isDark ? 'dark' : 'light'}
                    onChange={(event, date) => {
                      if (date) {
                        setSelectedDate(date);
                        setHomeworkDueDate(date.toISOString().split('T')[0]);
                      }
                    }}
                    minimumDate={(() => {
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      return today;
                    })()}
                  />
                </View>
              )}

              {/* Date Picker - Android */}
              {showDatePicker && Platform.OS === 'android' && (
                <DateTimePicker
                  value={selectedDate}
                  mode="date"
                  display="default"
                  onChange={(event, date) => {
                    setShowDatePicker(false);
                    if (date) {
                      setSelectedDate(date);
                      setHomeworkDueDate(date.toISOString().split('T')[0]);
                    }
                  }}
                  minimumDate={(() => {
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    return today;
                  })()}
                />
              )}
            </View>
          </View>
        )}
      </ScrollView>

      {/* ── Sticky Bottom Action Bar ── */}
      <View style={[styles.stickyFooter, { backgroundColor: theme.background, borderTopColor: theme.border }]}>
        {/* Homework toggle pill — only when not already open and status isn't 'homework' */}
        {!showHomeworkForm && memorizationStatus !== 'homework' && (
          <Animated.View style={{ opacity: pulseAnim }}>
            <TouchableOpacity
              style={[
                styles.homeworkPill,
                {
                  backgroundColor: memorizationStatus === 'needs help'
                    ? theme.warning + '12'
                    : theme.info + '12',
                  borderColor: memorizationStatus === 'needs help'
                    ? theme.warning + '35'
                    : theme.info + '35',
                }
              ]}
              onPress={() => {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                setShowHomeworkForm(true);
                setHomeworkEnabled(true);
                setHomeworkType('Memorization');

                // Auto-fill homework ayahs for 'passed' status using current form's pace
                if (memorizationStatus === 'passed' && selectedSurah && toAyah) {
                  const surah = getSurahByNumber(selectedSurah);
                  const nextStart = parseInt(toAyah) + 1;
                  const maxAyah = surah?.ayahCount || nextStart;
                  const currentCount = (fromAyah && toAyah) ? (parseInt(toAyah) - parseInt(fromAyah)) : 2;
                  if (nextStart <= maxAyah) {
                    setHwFromAyah(nextStart.toString());
                    setHwToAyah(Math.min(nextStart + currentCount, maxAyah).toString());
                  }
                }

                // Auto-fill due date if not set
                if (!homeworkDueDate) {
                  const due = getSmartDueDate();
                  setSelectedDate(due);
                  setHomeworkDueDate(due.toISOString().split('T')[0]);
                }
              }}
              activeOpacity={0.7}
            >
              <Calendar size={16} color={
                memorizationStatus === 'needs help'
                  ? theme.warning : theme.info
              } strokeWidth={2} />
              <Text style={[styles.homeworkPillText, {
                color: memorizationStatus === 'needs help'
                  ? theme.warning : theme.info
              }]}>
                {memorizationStatus === 'passed'
                  ? '+ Assign Next as Homework'
                  : '+ Assign as Homework'}
              </Text>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* Primary submit button */}
        <TouchableOpacity
          style={[
            styles.primarySubmitButton,
            { backgroundColor: theme.secondaryGreen },
            submitting && styles.buttonDisabled
          ]}
          onPress={() => {
            Alert.alert(
              showHomeworkForm ? 'Submit Lesson' : 'Complete Lesson',
              showHomeworkForm
                ? 'Submit this lesson with the homework assignment?'
                : 'Are you sure you want to submit this lesson?',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Submit', onPress: handleSubmit },
              ]
            );
          }}
          disabled={submitting}
          activeOpacity={0.8}
        >
          {submitting ? (
            <ActivityIndicator size="small" color={theme.white} />
          ) : (
            <>
              <CheckCircle size={20} color={theme.white} strokeWidth={2.5} />
              <Text style={[styles.primarySubmitText, { color: theme.white }]}>
                {showHomeworkForm ? 'Complete & Assign Homework' : 'Complete Lesson'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardDoneButton />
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
  // Minimal Floating Back Button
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
  contentContainer: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 160,
  },
  // Section Label
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  section: {
    marginBottom: 24,
  },
  // Student Card
  studentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 20,
  },
  avatarLarge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  studentDetails: {
    flex: 1,
  },
  studentLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 6,
  },
  studentName: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  studentMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    gap: 5,
  },
  typeBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  // Previous Lesson Card
  previousCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
    gap: 10,
  },
  previousIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previousContent: {
    flex: 1,
  },
  previousLabel: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  previousValue: {
    fontSize: 14,
    fontWeight: '500',
  },
  // Form Card
  formCard: {
    padding: 16,
    borderRadius: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 10,
  },
  sectionIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.2,
    flex: 1,
  },
  fieldGroup: {
    gap: 14,
  },
  // Example Card
  exampleCard: {
    alignItems: 'center',
    padding: 18,
    borderRadius: 12,
    borderWidth: 1.5,
    marginVertical: 6,
  },
  arabicPreview: {
    fontSize: 32,
    fontWeight: '700',
    marginBottom: 6,
    fontFamily: Platform.OS === 'ios' ? 'Geeza Pro' : 'serif',
  },
  transliteration: {
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: 0.3,
  },
  // Ayah Row
  ayahRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ayahField: {
    flex: 1,
  },
  ayahDivider: {
    paddingTop: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ayahConnector: {
    width: 28,
    height: 2,
    borderRadius: 1,
  },
  // Error Container
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderLeftWidth: 4,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  // Homework
  homeworkFields: {
    marginTop: 12,
    gap: 14,
  },
  homeworkActiveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderLeftWidth: 4,
  },
  homeworkActiveText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  // Date Picker
  datePickerContainer: {
    marginBottom: 16,
  },
  datePickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
    marginTop: 8,
  },
  datePickerText: {
    fontSize: 15,
    fontWeight: '500',
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  // Date Picker iOS Wrapper
  datePickerWrapper: {
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 8,
    overflow: 'hidden',
  },
  datePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  datePickerDoneText: {
    fontSize: 16,
    fontWeight: '600',
  },
  // Collapsible Summary Card
  lessonSummaryCard: {
    flexDirection: 'column',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryContent: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  editButton: {
    padding: 10,
    borderRadius: 8,
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  toAyahInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  toAyahLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  toAyahInput: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
    width: 70,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  collapseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    marginTop: 12,
    gap: 6,
  },
  collapseButtonText: {
    fontSize: 13,
    fontWeight: '500',
  },
  // Complete Button
  completeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    borderRadius: 16,
    marginTop: 20,
    marginBottom: 12,
    gap: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  completeButtonText: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  assignHomeworkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 14,
    marginTop: 0,
    marginBottom: 16,
    gap: 8,
    borderWidth: 1.5,
  },
  assignHomeworkButtonText: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  // Pending Homework Reminder Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  reminderModal: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 20,
    padding: 24,
  },
  reminderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 20,
  },
  reminderIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  reminderSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  reminderCard: {
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    marginBottom: 18,
  },
  reminderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 5,
    marginBottom: 10,
  },
  reminderBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  reminderContent: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
    marginBottom: 4,
  },
  reminderDetails: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  reminderDue: {
    fontSize: 12,
    fontWeight: '500',
  },
  reminderActionLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  reminderActions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  reminderBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1.5,
  },
  reminderBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  reminderSkip: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  reminderSkipText: {
    fontSize: 14,
    fontWeight: '500',
  },
  // Memorization status card selector
  statusLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 10,
  },
  statusCardRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statusCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 6,
    borderRadius: 14,
    gap: 6,
  },
  statusCardLabel: {
    fontSize: 12,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  // Sticky bottom action bar
  stickyFooter: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 8 : 16,
    borderTopWidth: 1,
    gap: 8,
  },
  homeworkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 6,
    borderWidth: 1.5,
  },
  homeworkPillText: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  primarySubmitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 14,
    gap: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  primarySubmitText: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
