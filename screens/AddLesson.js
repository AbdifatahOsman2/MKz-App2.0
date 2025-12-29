import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Keyboard
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { Timestamp } from 'firebase/firestore';
import { updateStudentDetails, updateStudentLessons } from '../firebase';
import {
  QURAN_SURAHS,
  getNextAyahRange,
  processQuranProgress,
  getSurahByName,
  getSurahByNumber
} from '../utils/quranData';
import FormInput from '../components/FormInput';
import FormSection from '../components/FormSection';
import FormDropdown from '../components/FormDropdown';
import SubmitButton from '../components/SubmitButton';

const ARABIC_STEPS = ['letters ( ب )', 'harakat(  ُ  َ  )', 'joining Letters ( شجد )', 'words ( أَعْلَمُو )', 'sentences( مركز النجاح )'];
const ARABIC_STATUSES = ['complete', 'in progress', 'needs help', 'homework'];
const QURAN_STATUSES = ['passed', 'not passed', 'needs help', 'homework'];
const HOMEWORK_TYPES = [
  { label: 'Practice', value: 'practice', icon: 'pencil' },
  { label: 'Memorize', value: 'memorize', icon: 'brain' },
  { label: 'Review', value: 'review', icon: 'refresh' }
];

const AddLesson = ({ route, navigation }) => {
  const { student = {} } = route?.params || {};
  const { theme } = useTheme();
  // Initialize studyType based on the most recent lesson
  const getInitialStudyType = () => {
    const lessons = student.lessons || [];
    
    if (lessons.length > 0) {
      // Sort lessons by date to get the most recent
      const sortedLessons = [...lessons].sort((a, b) => b.date.seconds - a.date.seconds);
      // Return the most recent lesson type
      return sortedLessons[0].type;
    }
    
    // Default for new students
    return 'Arabic';
  };
  
  const [studyType, setStudyType] = useState(getInitialStudyType());
  const [arabicProgress, setArabicProgress] = useState('');
  const [arabicStatus, setArabicStatus] = useState('');
  const [selectedSurah, setSelectedSurah] = useState(null);
  const [startAyah, setStartAyah] = useState('');
  const [endAyah, setEndAyah] = useState('');
  const [quranStatus, setQuranStatus] = useState('');
  const [teacherNote, setTeacherNote] = useState('');
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errors, setErrors] = useState({});
  const [hasHomework, setHasHomework] = useState(false);
  const [homeworkDetails, setHomeworkDetails] = useState('');
  const [homeworkDueDate, setHomeworkDueDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [homeworkType, setHomeworkType] = useState('practice'); // practice, memorize, review
  const [showStatusChangeConfirm, setShowStatusChangeConfirm] = useState(false);
  const [pendingStatusChange, setPendingStatusChange] = useState(null);

  // Form refs for keyboard navigation
  const startAyahRef = useRef(null);
  const endAyahRef = useRef(null);
  const notesRef = useRef(null);

  // Format options for dropdowns
  const lessonTypeOptions = [
    { label: 'Quran Memorization', value: 'Quran' },
    { label: 'Arabic Learning', value: 'Arabic' }
  ];

  const arabicProgressOptions = ARABIC_STEPS.map(step => ({
    label: step,
    value: step
  }));

  const arabicStatusOptions = ARABIC_STATUSES.map(status => ({
    label: status.charAt(0).toUpperCase() + status.slice(1),
    value: status
  }));

  const quranStatusOptions = QURAN_STATUSES.map(status => ({
    label: status.charAt(0).toUpperCase() + status.slice(1),
    value: status
  }));

  const surahOptions = QURAN_SURAHS.map(surah => ({
    label: `${surah.number}. ${surah.name} - ${surah.arabic} (${surah.ayahCount} ayahs)`,
    value: surah.number
  }));

  useEffect(() => {
    const lastLesson = [...(student.lessons || [])]
      .sort((a, b) => b.date.seconds - a.date.seconds)
      .slice(0, 1);
    setHistory(lastLesson);

    // Auto-fill based on study type and student progress
    if (studyType === 'Quran') {
      // If there are previous Quran lessons, use the same Surah from the most recent lesson
      const quranLessons = student.lessons?.filter(l => l.type === 'Quran') || [];
      if (quranLessons.length > 0) {
        // Sort to get the most recent Quran lesson
        const sortedQuranLessons = [...quranLessons].sort((a, b) => b.date.seconds - a.date.seconds);
        const lastQuranLesson = sortedQuranLessons[0];
        
        // Extract Surah name from content (format: "Surah [Name], Ayah X-Y")
        const surahMatch = lastQuranLesson.content?.match(/Surah\s+([^,]+)/i);
        if (surahMatch) {
          const surahName = surahMatch[1].trim();
          // Find the Surah by name
          const surah = getSurahByName(surahName);
          if (surah) {
            setSelectedSurah(surah.number);
            // Also suggest next ayah range based on progress
            const progress = processQuranProgress(quranLessons);
            if (progress.length > 0) {
              const currentProgress = progress.find(p => p.surahNumber === surah.number);
              if (currentProgress) {
                const nextRange = getNextAyahRange(surah.number, currentProgress.ayahRanges);
                setStartAyah(String(nextRange.start));
                setEndAyah(String(nextRange.end));
              } else {
                // No progress for this surah yet, start from beginning
                setStartAyah('1');
                setEndAyah('5');
              }
            } else {
              setStartAyah('1');
              setEndAyah('5');
            }
          }
        }
      }
    } else if (studyType === 'Arabic') {
      // Auto-suggest next Arabic progress level based on student's current progress
      const arabicProgress = student.arabicProgress || {};
      const arabicLessons = student.lessons?.filter(l => l.type === 'Arabic') || [];
      
      // Find the next incomplete step
      const steps = ['letters ( ب )', 'harakat(  ُ  َ  )', 'joining Letters ( شجد )', 'words ( أَعْلَمُو )', 'sentences( مركز النجاح )'];
      const progressKeys = ['letters', 'harakat', 'joiningLetters', 'words', 'sentences'];
      
      // Find first incomplete step
      let suggestedStep = steps[0]; // Default to first step
      for (let i = 0; i < progressKeys.length; i++) {
        if (arabicProgress[progressKeys[i]] !== 'complete') {
          suggestedStep = steps[i];
          break;
        }
      }
      
      // If we have recent Arabic lessons, suggest based on most recent
      if (arabicLessons.length > 0) {
        const recentLesson = arabicLessons[0];
        const recentContent = recentLesson.content;
        // Extract the step from recent lesson content
        const stepMatch = steps.find(step => recentContent.includes(step.split(' (')[0]));
        if (stepMatch) {
          suggestedStep = stepMatch;
        }
      }
      
      setArabicProgress(suggestedStep);
    }
  }, [student, studyType]);

  // Handle surah selection
  const handleSurahSelect = (surahNumber) => {
    setSelectedSurah(surahNumber);
    const surah = getSurahByNumber(surahNumber);
    if (surah) {
      setStartAyah('1');
      setEndAyah('5');
    }
  };

  // Validate ayah range
  const validateAyahRange = () => {
    if (!selectedSurah) return false;
    
    const surah = getSurahByNumber(selectedSurah);
    const start = parseInt(startAyah);
    const end = parseInt(endAyah);
    
    if (isNaN(start) || isNaN(end)) return false;
    if (start < 1 || end < 1) return false;
    if (start > surah.ayahCount || end > surah.ayahCount) return false;
    if (start > end) return false;
    
    return true;
  };

  // Validation function
  const validateForm = () => {
    const newErrors = {};

    if (studyType === 'Arabic') {
      if (!arabicProgress) {
        newErrors.arabicProgress = 'Please select Arabic progress level';
      }
      if (!arabicStatus) {
        newErrors.arabicStatus = 'Please select Arabic status';
      }
    } else {
      if (!selectedSurah) {
        newErrors.surah = 'Please select a Surah';
      }
      if (!validateAyahRange()) {
        newErrors.ayahRange = 'Please enter a valid ayah range';
      }
      if (!quranStatus) {
        newErrors.quranStatus = 'Please select Quran status';
      }
    }

    // Validate homework if it's enabled
    if (hasHomework) {
      if (!homeworkDetails.trim()) {
        newErrors.homeworkDetails = 'Please provide homework instructions';
      }
      if (!homeworkType) {
        newErrors.homeworkType = 'Please select homework type';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Helper function to map Arabic steps to progress keys
  const getProgressKeyFromStep = (step) => {
    const stepMappings = {
      'letters ( ب )': 'letters',
      'harakat(  ُ  َ  )': 'harakat',
      'joining Letters ( شجد )': 'joiningLetters',
      'words ( أَعْلَمُو )': 'words',
      'sentences( مركز النجاح )': 'sentences'
    };
    return stepMappings[step] || null;
  };

  const handleSave = async () => {
    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setErrors({});

    let newLesson = { 
      date: Timestamp.now(), 
      type: studyType, 
      note: teacherNote.trim(),
      createdAt: new Date().toISOString(),
      homework: hasHomework ? {
        type: homeworkType,
        details: homeworkDetails.trim(),
        dueDate: Timestamp.fromDate(homeworkDueDate),
        status: 'pending' // pending, completed, overdue
      } : null
    };

    // Build lesson content based on type
    if (studyType === 'Arabic') {
      newLesson.content = `Reviewed: ${arabicProgress} (${arabicStatus})`;
      // Add status to the lesson for tracking
      newLesson.status = arabicStatus;
    } else {
      const surah = getSurahByNumber(selectedSurah);
      newLesson.content = `Surah ${surah.name}, Ayah ${startAyah}-${endAyah} (${quranStatus})`;
      // Add status to the lesson for tracking
      newLesson.status = quranStatus;
    }

    try {
      await updateStudentLessons(student.id, newLesson);

      // Update student progress if lesson is marked as complete/passed
      if ((studyType === 'Arabic' && arabicStatus === 'complete') || 
          (studyType === 'Quran' && quranStatus === 'passed')) {
        
        const progressUpdates = {};
        
        if (studyType === 'Arabic' && arabicStatus === 'complete') {
          // Update Arabic progress based on the step completed
          const progressKey = getProgressKeyFromStep(arabicProgress);
          if (progressKey) {
            progressUpdates[`arabicProgress.${progressKey}`] = 'complete';
          }
        }
        
        // Apply progress updates if any
        if (Object.keys(progressUpdates).length > 0) {
          await updateStudentDetails(student.id, progressUpdates);
        }
      }

      setSuccess(true);
      
      // Navigate back after success animation
      setTimeout(() => {
        navigation.goBack();
      }, 1500);

    } catch (e) {
      Alert.alert('Error', 'Failed to save lesson. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const styles = StyleSheet.create({
    container: { 
      flex: 1, 
      backgroundColor: theme.background
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingTop: 65,
      paddingBottom: 20,
    },
    backButton: {
      padding: 8,
      borderRadius: 8,
      marginRight: 12,
    },
    title: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      paddingBottom: 100,
    },
    form: {
      paddingHorizontal: 20,
      paddingTop: 8,
    },
    ayahRangeContainer: {
      marginTop: 12,
    },
    rangeInputsRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 16,
    },
    rangeInputWrapper: {
      flex: 1,
    },
    rangeArrow: {
      marginBottom: 40,
    },
    ayahInfo: {
      backgroundColor: theme.card,
      padding: 12,
      borderRadius: 12,
      marginTop: 0,
      flexDirection: 'row',
      alignItems: 'center',
    },
    ayahInfoText: {
      fontSize: 13,
      color: theme.muted,
      fontFamily: 'IBMPlexSans_400Regular',
      marginLeft: 8,
    },
    buttonContainer: {
      paddingHorizontal: 20,
      paddingBottom: 20,
      marginTop: 20,
    },
    historyItem: {
      backgroundColor: theme.card,
      padding: 18,
      marginBottom: 16,
      borderRadius: 12,
      borderLeftWidth: 3,
      borderLeftColor: theme.secondaryGreen + '60',
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 2,
    },
    historyDate: {
      fontSize: 12,
      color: theme.muted,
      marginBottom: 6,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    historyText: {
      fontSize: 15,
      color: theme.primary,
      fontFamily: 'IBMPlexSans_400Regular',
      marginBottom: 4,
    },
    historyNote: {
      fontSize: 13,
      color: theme.muted,
      fontStyle: 'italic',
      marginTop: 6,
      fontFamily: 'IBMPlexSans_400Regular',
      backgroundColor: theme.background,
      padding: 8,
      borderRadius: 8,
    },
    emptyHistory: {
      textAlign: 'center',
      color: theme.muted,
      fontFamily: 'IBMPlexSans_400Regular',
      fontStyle: 'italic',
      marginTop: 20,
    },
    compactHistoryItem: {
      backgroundColor: theme.background,
      padding: 12,
      borderRadius: 8,
      borderLeftWidth: 2,
      borderLeftColor: theme.secondaryGreen + '60',
    },
    historyHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 6,
      gap: 8,
    },
    compactHistoryDate: {
      fontSize: 11,
      color: theme.muted,
      fontFamily: 'IBMPlexSans_600SemiBold',
      textTransform: 'uppercase',
    },
    compactHistoryText: {
      fontSize: 14,
      color: theme.primary,
      fontFamily: 'IBMPlexSans_400Regular',
      marginBottom: 4,
    },
    compactHistoryNote: {
      fontSize: 12,
      color: theme.muted,
      fontStyle: 'italic',
      fontFamily: 'IBMPlexSans_400Regular',
      marginTop: 4,
    },
    statusSeparator: {
      marginBottom: 20,
    },
    sectionSpacer: {
      marginTop: 8,
    },
    homeworkToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.card,
      padding: 16,
      borderRadius: 12,
      marginBottom: 16,
    },
    homeworkLabel: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    toggleButton: {
      backgroundColor: theme.background,
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.border,
    },
    toggleButtonActive: {
      backgroundColor: theme.secondaryGreen,
      borderColor: theme.secondaryGreen,
    },
    datePickerButton: {
      backgroundColor: theme.card,
      borderRadius: 12,
      padding: 16,
      marginTop: 8,
      borderWidth: 1,
      borderColor: theme.border,
    },
    datePickerContent: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    datePickerText: {
      marginLeft: 12,
      fontSize: 15,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalContent: {
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 24,
      width: '85%',
      maxWidth: 400,
    },
    modalTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 16,
      textAlign: 'center',
    },
    modalText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginBottom: 24,
      lineHeight: 22,
      textAlign: 'center',
    },
    modalButtonRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 12,
    },
  });

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.title}>Add Lesson - {student.name}</Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScrollBeginDrag={Keyboard.dismiss}
      >
        <View style={styles.form}>
          {/* Lesson Type Section */}
          <FormSection 
            title="Lesson Details" 
            subtitle={`Auto-selected based on ${student.name}'s current progress`}
            icon="book-open-variant"
          >
            <FormDropdown
              label="Lesson Type"
              value={lessonTypeOptions.find(opt => opt.value === studyType)}
              onSelect={(option) => setStudyType(option.value)}
              options={lessonTypeOptions}
              leftIcon="school"
              hint={`Suggested: ${studyType === 'Quran' ? 'Quran Memorization' : 'Arabic Learning'} - Change if needed`}
              required
            />
          </FormSection>

          {/* Arabic Learning Section */}
          {studyType === 'Arabic' && (
            <FormSection 
              title="Arabic Progress" 
              subtitle="Record the student's Arabic learning progress"
              icon="alphabetical"
            >
              <FormDropdown
                label="Arabic Progress Level"
                value={arabicProgressOptions.find(opt => opt.value === arabicProgress)}
                onSelect={(option) => setArabicProgress(option.value)}
                options={arabicProgressOptions}
                error={errors.arabicProgress}
                hint={
                  arabicProgress 
                    ? "Auto-suggested based on progress. Adjust if needed." 
                    : "What Arabic skill was covered in this lesson?"
                }
                leftIcon="book-alphabet"
                required
              />

                <FormDropdown
                  label="Status"
                  value={arabicStatusOptions.find(opt => opt.value === arabicStatus)}
                  onSelect={(option) => {
                    // Check if changing from 'complete' to something else
                    if (arabicStatus === 'complete' && option.value !== 'complete') {
                      setPendingStatusChange({
                        type: 'arabic',
                        value: option.value,
                        currentValue: arabicStatus
                      });
                      setShowStatusChangeConfirm(true);
                      return;
                    }

                    setArabicStatus(option.value);
                    if (option.value === 'homework') {
                      setHasHomework(true);
                      setHomeworkType('practice');
                      // Set default homework details based on current progress
                      setHomeworkDetails(`Practice ${arabicProgress}`);
                    }
                  }}
                  options={arabicStatusOptions}
                  error={errors.arabicStatus}
                  hint="How well did the student perform?"
                  leftIcon="chart-line"
                  required
                />
            </FormSection>
          )}

          {/* Quran Memorization Section */}
          {studyType === 'Quran' && (
            <FormSection 
              title="Quran Memorization" 
              subtitle="Record the Quran verses covered in this lesson"
              icon="book"
            >
              <FormDropdown
                label="Select Surah"
                value={surahOptions.find(opt => opt.value === selectedSurah)}
                onSelect={(option) => handleSurahSelect(option.value)}
                options={surahOptions}
                error={errors.surah}
                hint={
                  selectedSurah 
                    ? "Auto-suggested based on recent progress. Adjust if needed." 
                    : "Choose the Surah that was practiced"
                }
                leftIcon="book-open"
                required
              />

              {selectedSurah && (
                <View style={styles.ayahRangeContainer}>
                  <View style={styles.rangeInputsRow}>
                    <View style={styles.rangeInputWrapper}>
                      <FormInput
                        ref={startAyahRef}
                        label="From Ayah"
                        value={startAyah}
                        onChangeText={setStartAyah}
                        keyboardType="numeric"
                        maxLength={3}
                        returnKeyType="next"
                        onSubmitEditing={() => endAyahRef.current?.focus()}
                      />
                    </View>
                    
                    <MaterialCommunityIcons 
                      name="arrow-right" 
                      size={20} 
                      color={theme.muted}
                      style={styles.rangeArrow}
                    />
                    
                    <View style={styles.rangeInputWrapper}>
                      <FormInput
                        ref={endAyahRef}
                        label="To Ayah"
                        value={endAyah}
                        onChangeText={setEndAyah}
                        keyboardType="numeric"
                        maxLength={3}
                        returnKeyType="next"
                        onSubmitEditing={() => notesRef.current?.focus()}
                      />
                    </View>
                  </View>
                  
                  {errors.ayahRange && (
                    <Text style={{ 
                      color: theme.error, 
                      fontSize: 12, 
                      marginTop: 8,
                      marginLeft: 4,
                      fontFamily: 'IBMPlexSans_400Regular'
                    }}>
                      {errors.ayahRange}
                    </Text>
                  )}
                  
                  <View style={styles.ayahInfo}>
                    <MaterialCommunityIcons name="information" size={16} color={theme.muted} />
                    <Text style={styles.ayahInfoText}>
                      Max ayahs in this Surah: {getSurahByNumber(selectedSurah)?.ayahCount}
                    </Text>
                  </View>
                </View>
              )}

              <View style={styles.statusSeparator} />

              <FormDropdown
                label="Memorization Status"
                value={quranStatusOptions.find(opt => opt.value === quranStatus)}
                onSelect={(option) => {
                  // Check if changing from 'passed' to something else
                  if (quranStatus === 'passed' && option.value !== 'passed') {
                    setPendingStatusChange({
                      type: 'quran',
                      value: option.value,
                      currentValue: quranStatus
                    });
                    setShowStatusChangeConfirm(true);
                    return;
                  }

                  setQuranStatus(option.value);
                  if (option.value === 'homework') {
                    setHasHomework(true);
                    setHomeworkType('memorize');
                    const surah = getSurahByNumber(selectedSurah);
                    // Set default homework details based on current Quran selection
                    setHomeworkDetails(`Memorize Surah ${surah.name}, Ayah ${startAyah}-${endAyah}`);
                  }
                }}
                options={quranStatusOptions}
                error={errors.quranStatus}
                hint="How well did the student memorize these verses?"
                leftIcon="check-circle"
                required
              />
            </FormSection>
          )}

          {/* Homework Section */}
          <FormSection
            title="Homework Assignment"
            subtitle="Add homework details for the student"
            icon="home-edit"
          >
            <View style={styles.homeworkToggle}>
              <Text style={styles.homeworkLabel}>Assign Homework</Text>
              <TouchableOpacity 
                style={[
                  styles.toggleButton,
                  hasHomework && styles.toggleButtonActive
                ]}
                onPress={() => setHasHomework(!hasHomework)}
              >
                <MaterialCommunityIcons 
                  name={hasHomework ? "check" : "plus"} 
                  size={20} 
                  color={hasHomework ? theme.background : theme.primary} 
                />
              </TouchableOpacity>
            </View>

            {hasHomework && (
              <>
                <FormDropdown
                  label="Homework Type"
                  value={HOMEWORK_TYPES.find(opt => opt.value === homeworkType)}
                  onSelect={(option) => setHomeworkType(option.value)}
                  options={HOMEWORK_TYPES}
                  leftIcon={HOMEWORK_TYPES.find(opt => opt.value === homeworkType)?.icon || 'pencil'}
                  required
                />

                <FormInput
                  label="Homework Instructions"
                  value={homeworkDetails}
                  onChangeText={setHomeworkDetails}
                  hint={studyType === 'Quran' 
                    ? "e.g., Memorize verses 1-5, practice pronunciation" 
                    : "e.g., Practice writing these letters, complete worksheet"}
                  leftIcon="notebook-edit"
                  multiline
                  required={hasHomework}
                  error={hasHomework && !homeworkDetails ? "Please provide homework instructions" : ""}
                />

                <TouchableOpacity 
                  style={styles.datePickerButton}
                  onPress={() => setShowDatePicker(true)}
                >
                  <View style={styles.datePickerContent}>
                    <MaterialCommunityIcons name="calendar" size={20} color={theme.primary} />
                    <Text style={styles.datePickerText}>
                      Due Date: {homeworkDueDate.toLocaleDateString()}
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* Date Picker Modal */}
                {showDatePicker && (
                  <DateTimePicker
                    value={homeworkDueDate}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    minimumDate={new Date()}
                    onChange={(event, selectedDate) => {
                      setShowDatePicker(false);
                      if (selectedDate) {
                        setHomeworkDueDate(selectedDate);
                      }
                    }}
                  />
                )}
              </>
            )}
          </FormSection>

          {/* Notes Section */}
          <FormSection 
            title="Teacher Notes" 
            subtitle="Add any additional observations or feedback"
            icon="note-text"
          >
            <FormInput
              ref={notesRef}
              label="Additional Notes"
              value={teacherNote}
              onChangeText={setTeacherNote}
              hint="Optional notes about the student's performance, behavior, or next steps"
              leftIcon="pencil"
              multiline
              returnKeyType="done"
            />
          </FormSection>

          {/* Previous Lesson */}
          {history.length > 0 && (
            <FormSection 
              title="Previous Lesson" 
              subtitle="For reference"
              icon="history"
            >
              <View style={styles.compactHistoryItem}>
                <View style={styles.historyHeader}>
                  <MaterialCommunityIcons 
                    name={history[0].type === 'Quran' ? 'book-open-variant' : 'alphabetical-variant'} 
                    size={16} 
                    color={theme.secondaryGreen} 
                  />
                  <Text style={styles.compactHistoryDate}>
                    {new Date(history[0].date.seconds * 1000).toLocaleDateString('en-US', {
                      month: 'short', 
                      day: 'numeric'
                    })}
                  </Text>
                </View>
                <Text style={styles.compactHistoryText}>{history[0].content}</Text>
                {!!history[0].note && (
                  <Text style={styles.compactHistoryNote}>"{history[0].note}"</Text>
                )}
              </View>
            </FormSection>
          )}
        </View>
      </ScrollView>

      {/* Status Change Confirmation Modal */}
      <Modal
        visible={showStatusChangeConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => setShowStatusChangeConfirm(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Change Status?</Text>
            <Text style={styles.modalText}>
              You are about to change the status from "{pendingStatusChange?.currentValue}" to "{pendingStatusChange?.value}". 
              {'\n\n'}This will affect the student's progress tracking. Are you sure you want to make this change?
            </Text>
            
            <View style={styles.modalButtonRow}>
              <SubmitButton
                title="Cancel"
                onPress={() => {
                  setShowStatusChangeConfirm(false);
                  setPendingStatusChange(null);
                }}
                variant="outline"
                size="medium"
                style={{ flex: 1, marginRight: 8 }}
              />
              <SubmitButton
                title="Yes, Change"
                onPress={() => {
                  // Apply the pending status change
                  if (pendingStatusChange?.type === 'arabic') {
                    setArabicStatus(pendingStatusChange.value);
                    if (pendingStatusChange.value === 'homework') {
                      setHasHomework(true);
                      setHomeworkType('practice');
                      setHomeworkDetails(`Practice ${arabicProgress}`);
                    }
                  } else if (pendingStatusChange?.type === 'quran') {
                    setQuranStatus(pendingStatusChange.value);
                    if (pendingStatusChange.value === 'homework') {
                      setHasHomework(true);
                      setHomeworkType('memorize');
                      const surah = getSurahByNumber(selectedSurah);
                      setHomeworkDetails(`Memorize Surah ${surah.name}, Ayah ${startAyah}-${endAyah}`);
                    }
                  }
                  
                  setShowStatusChangeConfirm(false);
                  setPendingStatusChange(null);
                }}
                icon="check"
                size="medium"
                style={{ flex: 1, marginLeft: 8 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Submit Button */}
      <View style={styles.buttonContainer}>
        <SubmitButton
          title="Save Lesson"
          onPress={handleSave}
          loading={loading}
          success={success}
          icon="content-save"
          size="large"
        />
      </View>
    </KeyboardAvoidingView>
  );
};

export default AddLesson;
