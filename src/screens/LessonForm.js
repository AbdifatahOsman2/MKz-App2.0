import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  FlatList,
  TextInput,
  TouchableWithoutFeedback,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Clock, X, Search } from 'lucide-react-native';
import { Timestamp } from 'firebase/firestore';
import { useTheme } from '../context/ThemeContext';
import AlrahmaHeader from '../components/AlrahmaHeader';
import { KeyboardDoneButton } from '../components/KeyboardDoneButton';
import { FormCard, FormSelect, FormField } from '../components/form/FormPrimitives';
import {
  getStudentById,
  updateStudentLessons,
  updateStudentRecord,
  markAllPendingHomeworks,
} from '../services/firebase.js';
import { readCacheSync, writeCache } from '../utils/cacheUtils';
import {
  QURAN_SURAHS,
  getSurahByNumber,
  getNextAyah,
  validateAyahRange,
  normalizeLessonContent,
  formatLessonForDisplay,
  updateSurahCoverage,
} from '../utils/quranData';
import {
  ARABIC_CATEGORIES,
  PROGRESS_STATUSES,
  hasCompletedAllArabicCategories,
} from '../utils/arabicData';
import { fonts } from '../theme';

// Smart weekend-aware due date (Mon–Fri -> Saturday, Sat -> Sunday, Sun -> next Saturday)
const getSmartDueDate = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const day = today.getDay();
  const daysUntilDue = day === 6 ? 1 : day === 0 ? 6 : 6 - day;
  const due = new Date(today);
  due.setDate(today.getDate() + daysUntilDue);
  return due;
};

const formatDueLabel = (date) => {
  if (!date) return '';
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
};

const formatDueOptionLabel = (date) => {
  if (!date) return 'This Saturday';
  const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
  const short = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `This ${dayName}, ${short}`;
};

// Ayah number that can be typed. Saves as you type, so tapping Save never loses the value.
function AyahInput({ label, value, max, onChange, onDone, style }) {
  const [draft, setDraft] = useState(null);
  return (
    <TextInput
      accessibilityLabel={label}
      style={style}
      value={draft ?? String(value)}
      keyboardType="number-pad"
      inputAccessoryViewID="done_accessory"
      maxLength={3}
      selectTextOnFocus
      onFocus={() => setDraft(String(value))}
      onChangeText={(text) => {
        const digits = text.replace(/\D/g, '');
        const number = Math.min(parseInt(digits, 10) || 0, max);
        setDraft(number ? String(number) : '');
        if (number) onChange(number);
      }}
      onBlur={() => {
        setDraft(null);
        onDone();
      }}
    />
  );
}

export default function LessonForm({ route, navigation }) {
  const { theme, isDark } = useTheme();
  const { studentId } = route.params;

  const studentCacheKey = `@student_detail_${studentId}`;
  const cachedStudent = readCacheSync(studentCacheKey)?.data || null;

  const [student, setStudent] = useState(cachedStudent);
  const [loading, setLoading] = useState(!cachedStudent);
  const [previousLesson, setPreviousLesson] = useState(null);
  const [lessonType, setLessonType] = useState(cachedStudent?.studyType || 'Quran');

  // Quran fields (Boards 18 & 19)
  const [selectedSurah, setSelectedSurah] = useState(1);
  const [fromAyah, setFromAyah] = useState(1);
  const [toAyah, setToAyah] = useState(3);
  const [memorizationStatus, setMemorizationStatus] = useState('passed'); // 'passed' | 'needs help' | 'homework'

  // Homework fields (auto-suggested + editable via Board 17 Assign Homework sheet!)
  const [homeworkIncluded, setHomeworkIncluded] = useState(true);
  const [hwSurah, setHwSurah] = useState(1);
  const [hwFromAyah, setHwFromAyah] = useState(1);
  const [hwToAyah, setHwToAyah] = useState(3);
  const [selectedDate, setSelectedDate] = useState(() => getSmartDueDate());
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Arabic fields
  const [selectedCategory, setSelectedCategory] = useState(ARABIC_CATEGORIES[0].id);
  const [arabicStatus, setArabicStatus] = useState('inProgress');
  const [teacherNotes, setTeacherNotes] = useState('');

  // Modals
  const [surahPickerOpen, setSurahPickerOpen] = useState(false);
  const [surahPickerTarget, setSurahPickerTarget] = useState('lesson'); // 'lesson' | 'hw'
  const [surahSearch, setSurahSearch] = useState('');
  const [hwSheetOpen, setHwSheetOpen] = useState(false);
  const [showHomeworkReminder, setShowHomeworkReminder] = useState(false);
  const [pendingHomeworks, setPendingHomeworks] = useState([]);
  const [markingHomework, setMarkingHomework] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadStudent();
  }, [studentId]);

  const loadStudent = async () => {
    try {
      if (!student) setLoading(true);
      const data = await getStudentById(studentId);
      setStudent(data);
      writeCache(studentCacheKey, data);

      const type =
        typeof data.studyType === 'string'
          ? data.studyType
          : data.studyType?.value || 'Quran';
      setLessonType(type);

      const lessons = data.lessons || [];
      const allPending = lessons.filter(
        (l) =>
          l.homework?.assigned &&
          l.homework?.status !== 'completed' &&
          l.homework?.status !== 'needs_help'
      );
      if (allPending.length > 0) {
        setPendingHomeworks(allPending);
        setShowHomeworkReminder(true);
      }

      if (lessons.length > 0) {
        const prev = lessons[0];
        setPreviousLesson(prev);
        if (type === 'Quran') {
          prefillQuranFromLesson(prev, data);
        } else {
          prefillArabic(data);
        }
      } else if (type === 'Quran') {
        const curSurah = Number(data.quranProgress?.currentSurah || 1);
        const curAyah = Number(data.quranProgress?.currentAyah || 1);
        const sObj = getSurahByNumber(curSurah);
        setSelectedSurah(curSurah);
        setFromAyah(curAyah);
        setToAyah(Math.min(curAyah + 2, sObj?.ayahCount || curAyah));
        setHwSurah(curSurah);
        setHwFromAyah(curAyah);
        setHwToAyah(Math.min(curAyah + 2, sObj?.ayahCount || curAyah));
      } else {
        prefillArabic(data);
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to load student data');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const prefillQuranFromLesson = (prev, studentData) => {
    const content = normalizeLessonContent(prev.content, prev.type);
    let { surahNumber, fromAyah: fA, toAyah: tA, memorization } = content;
    if (!surahNumber) {
      surahNumber = Number(studentData?.quranProgress?.currentSurah || 1);
    }
    if (memorization === 'homework' && prev.homework?.status === 'completed') {
      memorization = 'passed';
    }
    const prevCount = fA && tA ? Math.max(0, tA - fA) : 2;
    if (memorization === 'passed' && surahNumber && tA) {
      const next = getNextAyah(surahNumber, tA);
      if (next) {
        const max = getSurahByNumber(next.surah)?.ayahCount || next.ayah;
        setSelectedSurah(next.surah);
        setFromAyah(next.ayah);
        setToAyah(Math.min(next.ayah + prevCount, max));
        setMemorizationStatus('passed');
        return;
      }
    }
    const max = getSurahByNumber(surahNumber)?.ayahCount || 7;
    const start = Math.max(1, Number(fA || studentData?.quranProgress?.currentAyah || 1));
    const end = Math.min(max, Number(tA || start + prevCount));
    setSelectedSurah(surahNumber);
    setFromAyah(start);
    setToAyah(end);
    setMemorizationStatus(
      memorization === 'needs help' ? 'needs help' : memorization === 'homework' ? 'homework' : 'passed'
    );
  };

  const prefillArabic = (data) => {
    if (data?.arabicProgress) {
      const nextCat =
        ARABIC_CATEGORIES.find((c) => data.arabicProgress[c.id] !== 'completed') ||
        ARABIC_CATEGORIES[0];
      setSelectedCategory(nextCat.id);
      setArabicStatus(data.arabicProgress[nextCat.id] || 'inProgress');
    } else {
      setSelectedCategory(ARABIC_CATEGORIES[0].id);
      setArabicStatus('inProgress');
    }
  };

  // Auto-sync homework suggestion whenever lesson surah, ayah range, or status changes
  useEffect(() => {
    const surahObj = getSurahByNumber(selectedSurah);
    const max = surahObj?.ayahCount || 7;
    const span = Math.max(0, toAyah - fromAyah);
    setHwSurah(selectedSurah);
    if (memorizationStatus === 'passed') {
      const nextStart = toAyah + 1;
      if (nextStart <= max) {
        setHwFromAyah(nextStart);
        setHwToAyah(Math.min(nextStart + span, max));
      } else {
        setHwFromAyah(fromAyah);
        setHwToAyah(toAyah);
      }
    } else {
      setHwFromAyah(fromAyah);
      setHwToAyah(toAyah);
    }
  }, [selectedSurah, fromAyah, toAyah, memorizationStatus]);

  const activeSurah = getSurahByNumber(selectedSurah) || QURAN_SURAHS[0];
  const hwSurahObj = getSurahByNumber(hwSurah) || activeSurah;

  const adjustAyah = (which, delta) => {
    Keyboard.dismiss();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const max = activeSurah.ayahCount;
    if (which === 'from') {
      const next = Math.min(max, Math.max(1, fromAyah + delta));
      setFromAyah(next);
      if (next > toAyah) setToAyah(next);
    } else {
      const next = Math.min(max, Math.max(fromAyah, toAyah + delta));
      setToAyah(next);
    }
  };

  const handleMarkPendingHomework = async (status) => {
    if (!pendingHomeworks.length) return;
    try {
      setMarkingHomework(true);
      await markAllPendingHomeworks(studentId, pendingHomeworks, status);
      setShowHomeworkReminder(false);
      setPendingHomeworks([]);
      await loadStudent();
    } catch {
      Alert.alert('Error', 'Failed to update homework.');
    } finally {
      setMarkingHomework(false);
    }
  };

  const handleSave = async ({ forceHomework = false } = {}) => {
    const includeHw = forceHomework || homeworkIncluded;
    try {
      setSubmitting(true);
      const dueStr = selectedDate.toISOString().split('T')[0];

      const lessonData = {
        date: Timestamp.now(),
        type: lessonType,
        content: {},
        note: teacherNotes.trim(),
      };

      if (lessonType === 'Arabic') {
        const currentProgress = student?.arabicProgress || {};
        const updatedProgress = { ...currentProgress, [selectedCategory]: arabicStatus };
        const catInfo = ARABIC_CATEGORIES.find((c) => c.id === selectedCategory);
        lessonData.content = {
          category: selectedCategory,
          categoryLabel: catInfo?.label || selectedCategory,
          arabicProgress: updatedProgress,
          previousStatus: currentProgress[selectedCategory] || 'notStarted',
          newStatus: arabicStatus,
        };
        lessonData.status = arabicStatus;

        await updateStudentRecord(studentId, { arabicProgress: updatedProgress });
        await updateStudentLessons(studentId, lessonData);

        if (student?.studyType === 'Arabic' && hasCompletedAllArabicCategories(updatedProgress)) {
          await updateStudentRecord(studentId, {
            studyType: 'Quran',
            hasCompletedArabic: true,
            quranProgress: {
              currentSurah: 1,
              currentAyah: 1,
              completedSurahs: [],
              tajweedRules: [],
            },
            updatedAt: new Date().toISOString(),
          });
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          Alert.alert(
            'Arabic program complete!',
            `${student.firstName || 'Student'} has completed all Arabic lessons and is now ready for Quran!`,
            [{ text: 'Amazing!', onPress: () => navigation.goBack() }]
          );
          return;
        }
      } else {
        const validation = validateAyahRange(activeSurah.number, fromAyah, toAyah);
        if (!validation.valid) {
          Alert.alert('Check ayah range', validation.error);
          setSubmitting(false);
          return;
        }

        if (includeHw && memorizationStatus !== 'passed') {
          lessonData.homework = {
            assigned: true,
            type: 'Memorization',
            dueDate: dueStr,
          };
        }

        lessonData.content = {
          surah: activeSurah.name,
          surahNumber: activeSurah.number,
          fromAyah,
          toAyah,
          memorization: memorizationStatus,
        };
        lessonData.status = memorizationStatus;

        const currentProgress = student?.quranProgress || {
          currentSurah: 1,
          currentAyah: 1,
          completedSurahs: [],
          surahCoverage: {},
        };
        const progressWithCoverage = updateSurahCoverage(
          currentProgress,
          activeSurah.number,
          fromAyah,
          toAyah,
          memorizationStatus
        );
        const updatedProgress = {
          ...progressWithCoverage,
          currentSurah: activeSurah.number,
          currentAyah: toAyah,
        };

        await updateStudentRecord(studentId, { quranProgress: updatedProgress });
        await updateStudentLessons(studentId, lessonData);

        if (includeHw && memorizationStatus === 'passed') {
          await updateStudentLessons(studentId, {
            date: Timestamp.now(),
            type: 'Quran',
            content: {
              surah: hwSurahObj.name,
              surahNumber: hwSurahObj.number,
              fromAyah: hwFromAyah,
              toAyah: hwToAyah,
              memorization: 'homework',
            },
            status: 'homework',
            note: teacherNotes.trim() ? `HW: ${teacherNotes.trim()}` : '',
            homework: {
              assigned: true,
              type: 'Memorization',
              dueDate: dueStr,
            },
          });
        }
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setHwSheetOpen(false);
      navigation.goBack();
    } catch (e) {
      console.error('Error saving lesson:', e);
      Alert.alert('Error', 'Could not save lesson. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Searchable Surah list (Al-Fatihah first, then reverse An-Nas -> Al-Baqarah)
  const orderedSurahs = useMemo(
    () => [QURAN_SURAHS[0], ...QURAN_SURAHS.slice(1).reverse()],
    []
  );
  const filteredSurahs = useMemo(() => {
    const q = surahSearch.trim().toLowerCase();
    if (!q) return orderedSurahs;
    return orderedSurahs.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        String(s.number).includes(q) ||
        s.arabic.includes(q)
    );
  }, [orderedSurahs, surahSearch]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.navy} />
        </View>
      </SafeAreaView>
    );
  }

  const studentName =
    `${student?.firstName || ''} ${student?.lastName || ''}`.trim() ||
    student?.name ||
    'Student';
  const prevSummary = previousLesson
    ? `Last: ${formatLessonForDisplay(previousLesson)}${
        previousLesson.status
          ? ` · ${previousLesson.status === 'passed' ? 'Passed' : previousLesson.status === 'needs help' ? 'Needs help' : 'Homework'}`
          : ''
      }`
    : `${lessonType} student`;

  const hwBorderColor =
    memorizationStatus === 'passed'
      ? theme.green
      : memorizationStatus === 'needs help'
      ? theme.amber
      : theme.navyDark;
  const hwEyebrow =
    memorizationStatus === 'passed'
      ? 'Next homework'
      : memorizationStatus === 'needs help'
      ? 'Practise again at home'
      : 'Assigned homework';

  const statusButtons = [
    { key: 'passed', label: 'Passed', activeBg: theme.green },
    { key: 'needs help', label: 'Needs help', activeBg: theme.amber },
    { key: 'homework', label: 'Homework', activeBg: isDark ? theme.navy : '#14264A' },
  ];

  const inputBg = isDark ? theme.background : '#F5F6FA';
  const fillScreen = lessonType === 'Quran' && homeworkIncluded;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, fillScreen && styles.scrollFill]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <AlrahmaHeader
          title={studentName}
          subtitle={prevSummary}
          titleSize={22}
          logoSize={54}
          showBack
          onBack={() => navigation.goBack()}
        />

        {lessonType === 'Quran' ? (
          <>
            {/* Surah Selector Card (Boards 18 & 19) */}
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setSurahPickerTarget('lesson');
                setSurahSearch('');
                setSurahPickerOpen(true);
              }}
              style={[styles.card, { backgroundColor: theme.card }]}
            >
              <View style={styles.between}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.meta, { color: theme.muted }]}>
                    Surah {activeSurah.number} · {activeSurah.ayahCount} ayahs
                  </Text>
                  <Text style={[styles.surahTitle, { color: theme.ink }]}>
                    {activeSurah.name}  {activeSurah.arabic}
                  </Text>
                </View>
                <Text style={[styles.changeLink, { color: theme.muted }]}>Change</Text>
              </View>
            </TouchableOpacity>

            {/* From / To Ayah Stepper Cards (Boards 18 & 19) */}
            <View style={styles.stepperGrid}>
              <View style={[styles.stepperCard, { backgroundColor: theme.card }]}>
                <Text style={[styles.meta, { color: theme.muted }]}>From ayah</Text>
                <View style={styles.stepperTopRow}>
                  <TouchableOpacity
                    accessibilityLabel="From ayah minus"
                    onPress={() => adjustAyah('from', -1)}
                    style={[styles.minusBtn, { backgroundColor: inputBg }]}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.stepSymbol, { color: theme.ink }]}>−</Text>
                  </TouchableOpacity>
                  <AyahInput
                    label="From ayah number"
                    value={fromAyah}
                    max={activeSurah.ayahCount}
                    onChange={setFromAyah}
                    onDone={() => {
                      if (fromAyah > toAyah) setToAyah(fromAyah);
                    }}
                    style={[styles.ayahNumber, styles.ayahInput, { color: theme.ink, borderColor: theme.track }]}
                  />
                </View>
                <TouchableOpacity
                  accessibilityLabel="From ayah plus"
                  onPress={() => adjustAyah('from', 1)}
                  style={[styles.plusBtn, { backgroundColor: inputBg }]}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.stepSymbol, { color: theme.ink }]}>+</Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.stepperCard, { backgroundColor: theme.card }]}>
                <Text style={[styles.meta, { color: theme.muted }]}>To ayah</Text>
                <View style={styles.stepperTopRow}>
                  <TouchableOpacity
                    accessibilityLabel="To ayah minus"
                    onPress={() => adjustAyah('to', -1)}
                    style={[styles.minusBtn, { backgroundColor: inputBg }]}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.stepSymbol, { color: theme.ink }]}>−</Text>
                  </TouchableOpacity>
                  <AyahInput
                    label="To ayah number"
                    value={toAyah}
                    max={activeSurah.ayahCount}
                    onChange={setToAyah}
                    onDone={() => {
                      if (toAyah < fromAyah) setToAyah(fromAyah);
                    }}
                    style={[styles.ayahNumber, styles.ayahInput, { color: theme.ink, borderColor: theme.track }]}
                  />
                </View>
                <TouchableOpacity
                  accessibilityLabel="To ayah plus"
                  onPress={() => adjustAyah('to', 1)}
                  style={[styles.plusBtn, { backgroundColor: inputBg }]}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.stepSymbol, { color: theme.ink }]}>+</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* How did it go? (Boards 18 & 19) */}
            <Text style={[styles.sectionTitle, { color: theme.ink }]}>How did it go?</Text>
            <View style={styles.statusRow}>
              {statusButtons.map((btn) => {
                const active = memorizationStatus === btn.key;
                return (
                  <TouchableOpacity
                    key={btn.key}
                    activeOpacity={0.8}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setMemorizationStatus(btn.key);
                      setHomeworkIncluded(true);
                    }}
                    style={[
                      styles.statusBtn,
                      { backgroundColor: active ? btn.activeBg : theme.card },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBtnText,
                        { color: active ? '#FFFFFF' : theme.ink },
                      ]}
                    >
                      {btn.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Homework Preview Card with colored 2px border (Boards 18 & 19) */}
            {homeworkIncluded ? (
              <View
                style={[
                  styles.card,
                  styles.hwCard,
                  { backgroundColor: theme.card, borderColor: hwBorderColor },
                ]}
              >
                <View>
                  <Text style={[styles.meta, { color: theme.muted }]}>{hwEyebrow}</Text>
                  <Text style={[styles.hwRange, { color: theme.ink }]}>
                    {hwSurahObj.name} {hwFromAyah}–{hwToAyah}
                  </Text>
                </View>

                <View style={styles.hwDetails}>
                  {[
                    ['Surah', `${hwSurahObj.number}. ${hwSurahObj.name} ${hwSurahObj.arabic}`],
                    ['Ayahs', `${hwFromAyah} to ${hwToAyah} (${Math.max(0, hwToAyah - hwFromAyah + 1)} total)`],
                    ['Due', formatDueLabel(selectedDate)],
                  ].map(([name, value]) => (
                    <View key={name} style={[styles.hwRow, { borderTopColor: theme.track }]}>
                      <Text style={[styles.meta, { color: theme.muted }]}>{name}</Text>
                      <Text style={[styles.hwValue, { color: theme.ink }]}>{value}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.statusRow}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    activeOpacity={0.85}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setHwSheetOpen(true);
                    }}
                    style={[styles.hwButton, { backgroundColor: theme.navy, borderColor: theme.navy }]}
                  >
                    <Text style={[styles.statusBtnText, { color: '#FFFFFF' }]}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityRole="button"
                    activeOpacity={0.85}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setHomeworkIncluded(false);
                    }}
                    style={[styles.hwButton, { borderColor: theme.red }]}
                  >
                    <Text style={[styles.statusBtnText, { color: theme.red }]}>Remove</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  setHomeworkIncluded(true);
                  setHwSheetOpen(true);
                }}
                style={[styles.addHwPill, { backgroundColor: theme.card }]}
              >
                <Text style={[styles.metaAction, { color: theme.navy }]}>+ Add homework</Text>
              </TouchableOpacity>
            )}
          </>
        ) : (
          /* Arabic Lesson Form styled in the exact same Alrahma cards */
          <FormCard title="Arabic lesson">
            <FormSelect
              label="Lesson topic"
              value={selectedCategory}
              options={ARABIC_CATEGORIES.map((c) => ({ value: c.id, label: c.label }))}
              onValueChange={(val) => {
                setSelectedCategory(val);
                setArabicStatus(student?.arabicProgress?.[val] || 'inProgress');
              }}
            />
            <Text style={[styles.meta, { color: theme.muted, marginTop: 4 }]}>Status</Text>
            <View style={styles.statusRow}>
              {PROGRESS_STATUSES.map((s) => {
                const active = arabicStatus === s.value;
                const bg =
                  s.value === 'completed'
                    ? theme.green
                    : s.value === 'inProgress'
                    ? theme.amber
                    : theme.navy;
                return (
                  <TouchableOpacity
                    key={s.value}
                    activeOpacity={0.8}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setArabicStatus(s.value);
                    }}
                    style={[
                      styles.statusBtn,
                      { backgroundColor: active ? bg : inputBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBtnText,
                        { color: active ? '#FFFFFF' : theme.ink, fontSize: 13 },
                      ]}
                      numberOfLines={1}
                    >
                      {s.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <FormField
              label="Teacher note (optional)"
              value={teacherNotes}
              onChangeText={setTeacherNotes}
              placeholder="Any feedback for the family"
              multiline
              height={88}
            />
          </FormCard>
        )}

        {fillScreen ? null : <View style={{ height: 100 }} />}
      </ScrollView>

      {/* Sticky Bottom Save Button (Boards 18 & 19) */}
      <View style={[styles.stickyFooter, { backgroundColor: theme.background }]}>
        <TouchableOpacity
          activeOpacity={0.85}
          disabled={submitting}
          onPress={() => handleSave()}
          style={[styles.saveBtn, { backgroundColor: theme.navy, opacity: submitting ? 0.7 : 1 }]}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveBtnText}>
              {lessonType === 'Quran' && homeworkIncluded
                ? 'Save and assign homework'
                : 'Save lesson'}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Assign Homework Bottom Sheet Pop-up (Board 17) */}
      <Modal
        visible={hwSheetOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setHwSheetOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.sheetOverlay}
        >
          <TouchableWithoutFeedback onPress={() => setHwSheetOpen(false)}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={[styles.sheet, { backgroundColor: theme.card }]}>
            <ScrollView
              contentContainerStyle={styles.sheetBody}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
            <View style={styles.between}>
              <View>
                <Text style={[styles.sheetTitle, { color: theme.ink }]}>Assign homework</Text>
                <Text style={[styles.meta, { color: theme.muted }]}>{studentName}</Text>
              </View>
              <TouchableOpacity
                accessibilityLabel="Close"
                onPress={() => setHwSheetOpen(false)}
                style={[styles.closeCircle, { backgroundColor: inputBg }]}
              >
                <X size={20} color={theme.ink} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.meta, { color: theme.muted }]}>{prevSummary}</Text>

            <View style={{ gap: 4 }}>
              <Text style={[styles.meta, { color: theme.muted }]}>Surah</Text>
              <TouchableOpacity
                onPress={() => {
                  setSurahPickerTarget('hw');
                  setSurahSearch('');
                  setSurahPickerOpen(true);
                }}
                style={[styles.sheetInput, { backgroundColor: inputBg, borderColor: theme.track }]}
              >
                <Text style={[styles.sheetInputText, { color: theme.ink }]}>
                  {hwSurahObj.number}. {hwSurahObj.name} {hwSurahObj.arabic}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.meta, { color: theme.muted }]}>From ayah</Text>
                <TextInput
                  style={[styles.sheetInput, styles.sheetInputText, { backgroundColor: inputBg, borderColor: theme.track, color: theme.ink }]}
                  keyboardType="number-pad"
                  value={String(hwFromAyah)}
                  onChangeText={(t) => setHwFromAyah(Math.max(1, parseInt(t, 10) || 1))}
                />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.meta, { color: theme.muted }]}>To ayah</Text>
                <TextInput
                  style={[styles.sheetInput, styles.sheetInputText, { backgroundColor: inputBg, borderColor: theme.track, color: theme.ink }]}
                  keyboardType="number-pad"
                  value={String(hwToAyah)}
                  onChangeText={(t) => setHwToAyah(Math.max(1, parseInt(t, 10) || 1))}
                />
              </View>
            </View>

            <View style={styles.statusRow}>
              {statusButtons.map((btn) => {
                const active = memorizationStatus === btn.key;
                return (
                  <TouchableOpacity
                    key={btn.key}
                    onPress={() => setMemorizationStatus(btn.key)}
                    style={[
                      styles.sheetStatusBtn,
                      {
                        backgroundColor: active
                          ? btn.key === 'homework'
                            ? '#14264A'
                            : btn.activeBg
                          : inputBg,
                      },
                    ]}
                  >
                    <Text style={[styles.statusBtnText, { color: active ? '#FFFFFF' : theme.ink, fontSize: 13.5 }]}>
                      {btn.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ gap: 4 }}>
              <Text style={[styles.meta, { color: theme.muted }]}>Due date</Text>
              <TouchableOpacity
                onPress={() => setShowDatePicker(true)}
                style={[styles.sheetInput, { backgroundColor: inputBg, borderColor: theme.track }]}
              >
                <Text style={[styles.sheetInputText, { color: theme.ink }]}>
                  {formatDueOptionLabel(selectedDate)}
                </Text>
              </TouchableOpacity>
            </View>

            {showDatePicker ? (
              <DateTimePicker
                value={selectedDate}
                mode="date"
                minimumDate={new Date()}
                onChange={(_, date) => {
                  if (Platform.OS !== 'ios') setShowDatePicker(false);
                  if (date) setSelectedDate(date);
                }}
              />
            ) : null}

            <TouchableOpacity
              onPress={() => handleSave({ forceHomework: true })}
              disabled={submitting}
              activeOpacity={0.85}
              style={[styles.saveBtn, { backgroundColor: '#14264A', marginTop: 4 }]}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Assign homework and save</Text>
              )}
            </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Searchable Surah Picker Modal */}
      <Modal
        visible={surahPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSurahPickerOpen(false)}
      >
        <View style={styles.centerOverlay}>
          <TouchableWithoutFeedback onPress={() => setSurahPickerOpen(false)}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={[styles.pickerDialog, { backgroundColor: theme.card }]}>
            <View style={styles.between}>
              <Text style={[styles.sheetTitle, { color: theme.ink }]}>Select surah</Text>
              <TouchableOpacity
                onPress={() => setSurahPickerOpen(false)}
                style={[styles.closeCircle, { backgroundColor: inputBg }]}
              >
                <X size={20} color={theme.ink} />
              </TouchableOpacity>
            </View>
            <View style={[styles.searchBox, { backgroundColor: inputBg }]}>
              <Search size={18} color={theme.muted} />
              <TextInput
                style={[styles.searchInput, { color: theme.ink }]}
                placeholder="Search by name or number"
                placeholderTextColor={theme.muted}
                value={surahSearch}
                onChangeText={setSurahSearch}
                autoCorrect={false}
              />
            </View>
            <FlatList
              data={filteredSurahs}
              keyExtractor={(s) => String(s.number)}
              style={{ maxHeight: 380 }}
              initialNumToRender={16}
              renderItem={({ item }) => {
                const active =
                  (surahPickerTarget === 'hw' ? hwSurah : selectedSurah) === item.number;
                return (
                  <TouchableOpacity
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      if (surahPickerTarget === 'hw') {
                        setHwSurah(item.number);
                        setHwFromAyah(1);
                        setHwToAyah(Math.min(5, item.ayahCount));
                      } else {
                        setSelectedSurah(item.number);
                        setFromAyah(1);
                        setToAyah(Math.min(3, item.ayahCount));
                      }
                      setSurahPickerOpen(false);
                    }}
                    style={[
                      styles.surahRow,
                      { backgroundColor: active ? theme.navySoft : 'transparent' },
                    ]}
                  >
                    <Text style={[styles.surahRowText, { color: active ? theme.navy : theme.ink }]}>
                      {item.number}. {item.name}
                    </Text>
                    <Text style={[styles.surahRowArabic, { color: theme.muted }]}>
                      {item.arabic}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>

      {/* Pending Homework Reminder Pop-up */}
      <Modal
        visible={showHomeworkReminder}
        transparent
        animationType="fade"
        onRequestClose={() => setShowHomeworkReminder(false)}
      >
        <View style={styles.centerOverlay}>
          <View style={[styles.pickerDialog, { backgroundColor: theme.card, gap: 12 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={[styles.remIcon, { backgroundColor: theme.amberSoft }]}>
                <Clock size={20} color={theme.amber} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sheetTitle, { color: theme.ink, fontSize: 19 }]}>
                  Pending homework
                </Text>
                <Text style={[styles.meta, { color: theme.muted }]}>
                  {pendingHomeworks.length} assigned earlier
                </Text>
              </View>
            </View>
            {pendingHomeworks[0] ? (
              <View style={{ backgroundColor: inputBg, borderRadius: 16, padding: 14 }}>
                <Text style={[styles.sheetInputText, { color: theme.ink }]}>
                  {formatLessonForDisplay(pendingHomeworks[0])}
                </Text>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                disabled={markingHomework}
                onPress={() => handleMarkPendingHomework('needs_help')}
                style={[styles.statusBtn, { backgroundColor: theme.amberSoft, minHeight: 48, borderRadius: 999 }]}
              >
                <Text style={[styles.statusBtnText, { color: theme.amber }]}>Needs help</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={markingHomework}
                onPress={() => handleMarkPendingHomework('completed')}
                style={[styles.statusBtn, { backgroundColor: theme.green, minHeight: 48, borderRadius: 999 }]}
              >
                <Text style={[styles.statusBtnText, { color: '#FFFFFF' }]}>Completed</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={() => setShowHomeworkReminder(false)}>
              <Text style={[styles.meta, { color: theme.muted, textAlign: 'center' }]}>
                Skip for now
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <KeyboardDoneButton />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 12,
  },
  scrollFill: {
    flexGrow: 1,
  },
  hwCard: {
    flexGrow: 1,
    borderWidth: 2,
    justifyContent: 'space-between',
    gap: 12,
  },
  hwDetails: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  hwRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  hwValue: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    flexShrink: 1,
    textAlign: 'right',
  },
  hwButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ayahInput: {
    minWidth: 64,
    height: 44,
    padding: 0,
    marginRight: 0,
    borderWidth: 1,
    borderRadius: 14,
    textAlign: 'center',
  },
  card: {
    borderRadius: 22,
    padding: 16,
  },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  meta: {
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  surahTitle: {
    fontFamily: fonts.bold,
    fontSize: 22,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  changeLink: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  stepperGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  stepperCard: {
    flex: 1,
    borderRadius: 22,
    padding: 12,
    gap: 8,
  },
  stepperTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  minusBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusBtn: {
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepSymbol: {
    fontFamily: fonts.semiBold,
    fontSize: 20,
  },
  ayahNumber: {
    fontFamily: fonts.bold,
    fontSize: 26,
    letterSpacing: -0.5,
    marginRight: 6,
  },
  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 17,
    marginTop: 6,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statusBtn: {
    flex: 1,
    minHeight: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  statusBtnText: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  hwRange: {
    fontFamily: fonts.bold,
    fontSize: 22,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  metaAction: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  addHwPill: {
    minHeight: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickyFooter: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 22,
  },
  saveBtn: {
    minHeight: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(10,14,24,0.6)',
  },
  sheet: {
    borderRadius: 28,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  sheetBody: {
    padding: 20,
    gap: 12,
  },
  sheetTitle: {
    fontFamily: fonts.bold,
    fontSize: 22,
    letterSpacing: -0.5,
  },
  closeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetInput: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  sheetInputText: {
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  sheetStatusBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  centerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10,14,24,0.6)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  pickerDialog: {
    borderRadius: 26,
    padding: 18,
    gap: 10,
  },
  searchBox: {
    height: 46,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  surahRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  surahRowText: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  surahRowArabic: {
    fontFamily: fonts.bold,
    fontSize: 17,
  },
  remIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
