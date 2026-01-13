import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { CustomPicker } from '../components/form/CustomPicker';
import { CustomInput } from '../components/form/CustomInput';
import { CustomSwitch } from '../components/form/CustomSwitch';
import { User, BookOpen, AlertCircle } from 'lucide-react-native';
import { getStudentById, updateStudentLessons } from '../services/firebase';
import {
  QURAN_SURAHS,
  getSurahByNumber,
  getNextAyah,
  validateAyahRange,
  formatSurahDisplay,
  normalizeLessonContent,
  formatLessonForDisplay,
} from '../utils/quranData';

const ARABIC_LEVELS = [
  { value: 'Stage 1', label: 'Stage 1' },
  { value: 'Stage 2', label: 'Stage 2' },
  { value: 'Stage 3', label: 'Stage 3' },
  { value: 'Stage 4', label: 'Stage 4' },
  { value: 'Stage 5', label: 'Stage 5' },
];

const ARABIC_STATUSES = [
  { value: 'complete', label: 'Complete' },
  { value: 'in progress', label: 'In Progress' },
  { value: 'needs help', label: 'Needs Help' },
  { value: 'homework', label: 'Homework' },
];

const QURAN_STATUSES = [
  { value: 'passed', label: 'Passed' },
  { value: 'not passed', label: 'Not Passed' },
  { value: 'needs help', label: 'Needs Help' },
  { value: 'homework', label: 'Homework' },
];

const HOMEWORK_TYPES = [
  { value: 'Reading', label: 'Reading' },
  { value: 'Memorization', label: 'Memorization' },
  { value: 'Writing', label: 'Writing' },
  { value: 'Practice', label: 'Practice' },
];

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

  // Arabic fields
  const [arabicLevel, setArabicLevel] = useState('');
  const [arabicStatus, setArabicStatus] = useState('');

  // Quran fields
  const [selectedSurah, setSelectedSurah] = useState(null);
  const [fromAyah, setFromAyah] = useState('');
  const [toAyah, setToAyah] = useState('');
  const [memorizationStatus, setMemorizationStatus] = useState('');

  // Shared fields
  const [teacherNotes, setTeacherNotes] = useState('');
  const [homeworkEnabled, setHomeworkEnabled] = useState(false);
  const [homeworkType, setHomeworkType] = useState('');
  const [homeworkDetails, setHomeworkDetails] = useState('');
  const [homeworkDueDate, setHomeworkDueDate] = useState('');

  // Validation and submission
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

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

  const loadStudent = async () => {
    try {
      setLoading(true);
      const studentData = await getStudentById(studentId);
      setStudent(studentData);

      // Set lesson type based on student's studyType
      const type = studentData.studyType || 'Quran';
      setLessonType(type);

      // Get previous lesson
      const lessons = studentData.lessons || [];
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

  const handleQuranAutoFill = () => {
    if (!previousLesson || !previousLesson.content) return;

    // Normalize content to handle both old string and new object format
    const content = normalizeLessonContent(previousLesson.content, previousLesson.type);
    const { surahNumber, toAyah, memorization } = content;

    // If previous lesson was passed, continue to next ayah
    if (memorization === 'passed' && surahNumber && toAyah) {
      const next = getNextAyah(surahNumber, toAyah);
      if (next) {
        setSelectedSurah(next.surah);
        setFromAyah(next.ayah.toString());
        // Default to 3 ayahs range
        const endAyah = Math.min(next.ayah + 2, getSurahByNumber(next.surah)?.ayahCount || next.ayah);
        setToAyah(endAyah.toString());
      }
    } else if (memorization === 'needs help' && surahNumber && toAyah) {
      // Repeat same range if needs help
      setSelectedSurah(surahNumber);
      setFromAyah((content.fromAyah || 1).toString());
      setToAyah(toAyah.toString());
      setMemorizationStatus('needs help');
    }
  };

  const handleArabicAutoFill = () => {
    if (!previousLesson || !previousLesson.content) return;

    // Normalize content to handle both old string and new object format
    const content = normalizeLessonContent(previousLesson.content, previousLesson.type);
    const { arabicProgressLevel } = content;

    if (previousLesson.status === 'complete' && arabicProgressLevel) {
      // Suggest next stage if complete
      const currentStage = parseInt(arabicProgressLevel.match(/\d+/)?.[0]);
      if (currentStage && currentStage < 5) {
        setArabicLevel(`Stage ${currentStage + 1}`);
      } else {
        setArabicLevel(arabicProgressLevel);
      }
    } else if (arabicProgressLevel) {
      // Keep same stage if in progress
      setArabicLevel(arabicProgressLevel);
      setArabicStatus('in progress');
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
      if (!arabicLevel) {
        newErrors.arabicLevel = 'Please select progress level';
      }
      if (!arabicStatus) {
        newErrors.arabicStatus = 'Please select lesson status';
      }
    }

    if (homeworkEnabled) {
      if (!homeworkType) {
        newErrors.homeworkType = 'Please select homework type';
      }
      if (!homeworkDetails) {
        newErrors.homeworkDetails = 'Please enter homework details';
      }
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
        date: new Date().toISOString().split('T')[0],
        type: lessonType,
        status: lessonType === 'Arabic' ? arabicStatus : memorizationStatus,
        content: {},
        note: teacherNotes,
      };

      // Add type-specific content
      if (lessonType === 'Arabic') {
        lessonData.content.arabicProgressLevel = arabicLevel;
      } else {
        const surah = getSurahByNumber(selectedSurah);
        lessonData.content.surah = surah.name;
        lessonData.content.surahNumber = surah.number;
        lessonData.content.fromAyah = parseInt(fromAyah);
        lessonData.content.toAyah = parseInt(toAyah);
        lessonData.content.memorization = memorizationStatus;
      }

      // Add homework if enabled
      if (homeworkEnabled) {
        lessonData.homework = {
          assigned: true,
          type: homeworkType,
          details: homeworkDetails,
          dueDate: homeworkDueDate,
        };
      }

      // Submit to Firebase
      await updateStudentLessons(studentId, lessonData);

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
  const surahOptions = QURAN_SURAHS.map(surah => ({
    value: surah.number,
    label: formatSurahDisplay(surah),
  }));

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  if (!student) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <Text style={[theme.typography.body, { color: theme.error }]}>Student not found</Text>
      </View>
    );
  }

  const studentName = `${student.firstName || ''} ${student.lastName || ''}`.trim();

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={styles.contentContainer}
    >
      {/* Student Profile Card */}
      <View style={[styles.card, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
        <View style={styles.profileHeader}>
          <View style={[styles.avatar, { backgroundColor: theme.secondaryGreen }]}>
            <User size={32} color={theme.white} />
          </View>
          <View style={styles.profileInfo}>
            <Text style={[theme.typography.h2, { color: theme.primary }]}>{studentName}</Text>
            <View style={[styles.badge, { backgroundColor: theme.accent + '20' }]}>
              <BookOpen size={14} color={theme.accent} />
              <Text style={[theme.typography.caption, { color: theme.accent, marginLeft: 4, fontWeight: '600' }]}>
                {student.studyType || 'Quran'}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Previous Lesson Card */}
      {previousLesson && (
        <View style={[styles.card, { backgroundColor: theme.info + '10', borderLeftWidth: 4, borderLeftColor: theme.info }]}>
          <View style={styles.previousLessonHeader}>
            <AlertCircle size={20} color={theme.info} />
            <Text style={[theme.typography.label, { color: theme.info, marginLeft: 8, fontWeight: '600' }]}>
              Previous Lesson
            </Text>
          </View>
          <Text style={[theme.typography.body, { color: theme.primary, marginTop: 8 }]}>
            {formatLessonForDisplay(previousLesson)}
          </Text>
          {previousLesson.note && (
            <Text style={[theme.typography.caption, { color: theme.muted, marginTop: 4 }]}>
              Note: {previousLesson.note}
            </Text>
          )}
        </View>
      )}

      {/* Lesson Form */}
      <View style={[styles.card, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
        <Text style={[theme.typography.h3, { color: theme.primary, marginBottom: 20 }]}>
          New Lesson
        </Text>

        {/* Arabic Section */}
        {lessonType === 'Arabic' && (
          <>
            <CustomPicker
              label="Arabic Progress Level *"
              value={arabicLevel}
              options={ARABIC_LEVELS}
              onValueChange={setArabicLevel}
              placeholder="Select progress level"
              error={errors.arabicLevel}
            />

            <CustomPicker
              label="Lesson Status *"
              value={arabicStatus}
              options={ARABIC_STATUSES}
              onValueChange={setArabicStatus}
              placeholder="Select lesson status"
              error={errors.arabicStatus}
            />
          </>
        )}

        {/* Quran Section */}
        {lessonType === 'Quran' && (
          <>
            <CustomPicker
              label="Surah *"
              value={selectedSurah}
              options={surahOptions}
              onValueChange={setSelectedSurah}
              placeholder="Select surah"
              error={errors.surah}
            />

            <View style={styles.row}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <CustomInput
                  label="From Ayah *"
                  value={fromAyah}
                  onChangeText={setFromAyah}
                  placeholder="1"
                  keyboardType="number-pad"
                  error={errors.fromAyah}
                />
              </View>
              <View style={{ flex: 1, marginLeft: 8 }}>
                <CustomInput
                  label="To Ayah *"
                  value={toAyah}
                  onChangeText={setToAyah}
                  placeholder="7"
                  keyboardType="number-pad"
                  error={errors.toAyah}
                />
              </View>
            </View>

            {errors.ayahRange && (
              <Text style={[theme.typography.caption, { color: theme.error, marginTop: -8, marginBottom: 8 }]}>
                {errors.ayahRange}
              </Text>
            )}

            <CustomPicker
              label="Memorization Status *"
              value={memorizationStatus}
              options={QURAN_STATUSES}
              onValueChange={setMemorizationStatus}
              placeholder="Select status"
              error={errors.memorizationStatus}
            />
          </>
        )}

        {/* Teacher Notes */}
        <CustomInput
          label="Teacher Notes"
          value={teacherNotes}
          onChangeText={setTeacherNotes}
          placeholder="Add any comments or observations..."
          multiline
        />
      </View>

      {/* Homework Section */}
      <View style={[styles.card, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
        <CustomSwitch
          label="Assign Homework"
          description="Toggle to assign homework for this lesson"
          value={homeworkEnabled}
          onValueChange={setHomeworkEnabled}
        />

        {homeworkEnabled && (
          <>
            <CustomPicker
              label="Homework Type *"
              value={homeworkType}
              options={HOMEWORK_TYPES}
              onValueChange={setHomeworkType}
              placeholder="Select homework type"
              error={errors.homeworkType}
            />

            <CustomInput
              label="Homework Details *"
              value={homeworkDetails}
              onChangeText={setHomeworkDetails}
              placeholder="Describe the homework assignment..."
              multiline
              error={errors.homeworkDetails}
            />

            <CustomInput
              label="Due Date *"
              value={homeworkDueDate}
              onChangeText={setHomeworkDueDate}
              placeholder="YYYY-MM-DD"
              error={errors.homeworkDueDate}
            />
          </>
        )}
      </View>

      {/* Submit Button */}
      <TouchableOpacity
        style={[styles.submitButton, { backgroundColor: theme.accent }]}
        onPress={handleSubmit}
        disabled={submitting}
        activeOpacity={0.7}
      >
        {submitting ? (
          <ActivityIndicator size="small" color={theme.white} />
        ) : (
          <Text style={[theme.typography.button, { color: theme.white }]}>
            Save Lesson
          </Text>
        )}
      </TouchableOpacity>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
  },
  card: {
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInfo: {
    marginLeft: 16,
    flex: 1,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginTop: 8,
  },
  previousLessonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  submitButton: {
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
});
