import React, { useState, useCallback, useContext, useRef } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Modal, Alert, Animated, Keyboard, TouchableWithoutFeedback } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useFocusEffect } from '@react-navigation/native';
import { getStudentById, deleteStudent, updateStudentAttendance, checkAndResetBehaviorScore, getBehaviorStatus } from '../firebase';
import FormInput from '../components/FormInput';
import BehaviorScoreBadge from '../components/BehaviorScoreBadge';
import SubmitButton from '../components/SubmitButton';

import {
  QURAN_SURAHS,
  processQuranProgress,
  formatAyahRange,
  getStatusColor,
  getStatusText,
  MEMORIZATION_STATUSES
} from '../utils/quranData';

import QuranProgressSection from '../components/QuranProgressSection';
import { UserContext } from '../context/UserContext';

const StudentDetail = ({ route, navigation }) => {
  const { student = {}, classId = null } = route?.params || {};
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { user } = useContext(UserContext);
  const canEdit = user?.type === 'teacher' || user?.type === 'admin';
  const [studentData, setStudentData] = useState(student);
  const [completedSurahsCount, setCompletedSurahsCount] = useState(0);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [loading, setLoading] = useState(false);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  
  // Animation refs for microinteractions
  const progressCardScale = useRef(new Animated.Value(1)).current;
  const attendanceCardScale = useRef(new Animated.Value(1)).current;
  const behaviorCardScale = useRef(new Animated.Value(1)).current;
  
  // Checkmark animation for attendance updates
  const [showCheckmark, setShowCheckmark] = useState(false);
  const checkmarkScale = useRef(new Animated.Value(0)).current;
  const checkmarkOpacity = useRef(new Animated.Value(0)).current;

  // Refresh student data when screen is focused
  useFocusEffect(
    useCallback(() => {
      const loadStudentData = async () => {
        try {
          if (student?.id) {
            // Check and reset behavior score if new month
            await checkAndResetBehaviorScore(student.id);
            const updatedStudent = await getStudentById(student.id);
            setStudentData(updatedStudent);
          }
        } catch (error) {
          console.warn('Failed to load student data:', error.message);
        }
      };
      loadStudentData();
    }, [student?.id])
  );

  const getProgressPercentage = (progress) => {
    if (!progress) return 0;

    const completed = Object.values(progress).filter(value => 
      value === 'complete' || value === true
    ).length;
    const total = Object.keys(progress).length;
    return (completed / total) * 100;
  };

  const getLessonStats = (lessons, type) => {
    const filtered = lessons?.filter(lesson => lesson.type === type) || [];
    const stats = {
      complete: filtered.filter(l => l.content.includes('complete') || l.content.includes('passed')).length,
      needsHelp: filtered.filter(l => l.content.includes('needs help')).length,
      inProgress: filtered.filter(l => !l.content.includes('complete') && !l.content.includes('needs help') && !l.content.includes('passed')).length
    };
    return stats;
  };

  // Arabic Progress Linear Steps - synced with Reading Milestones logic
  const getArabicProgressSteps = () => {
    const progress = studentData.arabicProgress || {};
    const lessons = studentData.lessons || [];
    const arabicLessons = lessons.filter(lesson => lesson.type === 'Arabic');
    
    // Helper to check if a step is complete based on lessons
    const checkLessonComplete = (keywords) => {
      return arabicLessons.some(lesson => 
        keywords.some(keyword => 
          lesson.content.toLowerCase().includes(keyword.toLowerCase()) && 
          lesson.content.includes('complete')
        )
      );
    };
    
    // Helper to check if a step is in progress based on lessons
    const checkLessonInProgress = (keywords) => {
      return arabicLessons.some(lesson => 
        keywords.some(keyword => 
          lesson.content.toLowerCase().includes(keyword.toLowerCase()) && 
          !lesson.content.includes('complete')
        )
      );
    };
    
    const steps = [
      { key: 'letters', label: t('letters'), keywords: ['letters'] },
      { key: 'harakat', label: t('harakat'), keywords: ['harakat'] },
      { key: 'joiningLetters', label: t('joining'), keywords: ['joining letters', 'joined letters', 'joining'] },
      { key: 'words', label: t('words'), keywords: ['words', 'simple words'] },
      { key: 'sentences', label: t('sentences'), keywords: ['sentence', 'sentences'] }
    ];

    return steps.map(step => {
      // Check if complete via arabicProgress object OR lessons
      const isComplete = progress[step.key] === 'complete' || checkLessonComplete(step.keywords);
      // Check if in progress via arabicProgress object OR lessons
      const isInProgress = progress[step.key] === 'inProgress' || 
        (!isComplete && checkLessonInProgress(step.keywords));
      
      let status = 'notStarted';
      if (isComplete) {
        status = 'complete';
      } else if (isInProgress) {
        status = 'inProgress';
      }
      
      return {
        key: step.key,
        label: step.label,
        status
      };
    });
  };

  // Arabic Reading Milestones
  const getArabicReadingMilestones = () => {
    const lessons = studentData.lessons || [];
    const arabicLessons = lessons.filter(lesson => lesson.type === 'Arabic');
    
    const checkMilestone = (keywords) => {
      return arabicLessons.some(lesson => 
        keywords.some(keyword => 
          lesson.content.toLowerCase().includes(keyword.toLowerCase()) && 
          lesson.content.includes('complete')
        )
      );
    };

    // Check for completed sentences in Arabic progress
    const checkSentencesComplete = () => {
      const arabicProgress = studentData.arabicProgress || {};
      // Count completed sentences from lessons
      const completedSentencesCount = arabicLessons.filter(lesson => 
        lesson.content.toLowerCase().includes('sentence') && 
        lesson.content.includes('complete')
      ).length;

      // Check if sentences are marked as complete in progress
      const isSentencesComplete = arabicProgress.sentences === 'complete';

      // Return true if either we have 2+ completed sentence lessons OR sentences are marked complete
      return completedSentencesCount >= 2 || isSentencesComplete;
    };

    return [
      {
        title: t('canReadLetters'),
        completed: checkMilestone(['letters']) || studentData.arabicProgress?.letters === 'complete'
      },
      {
        title: t('canReadHarakat'),
        completed: checkMilestone(['harakat']) || studentData.arabicProgress?.harakat === 'complete'
      },
      {
        title: t('canJoinLetters'),
        completed: checkMilestone(['joining letters', 'joined letters']) || studentData.arabicProgress?.joiningLetters === 'complete'
      },
      {
        title: t('canReadWords'),
        completed: checkMilestone(['words', 'simple words']) || studentData.arabicProgress?.words === 'complete'
      },
      {
        title: t('canReadFluently'),
        completed: checkSentencesComplete()
      }
    ];
  };

  // Quran Memorization Progress
  const getQuranMemorizationProgress = () => {
    const lessons = studentData.lessons || [];
    const quranLessons = lessons.filter(lesson => lesson.type === 'Quran');
    
    if (quranLessons.length === 0) return null;

    const surahProgress = {};
    
    quranLessons.forEach(lesson => {
      // Extract surah name from content (e.g., "Surah Al Baqrah, Ayah 10-7 (passed)")
      const surahMatch = lesson.content.match(/Surah\s+([^,]+)/i);
      if (surahMatch) {
        const surahName = surahMatch[1].trim();
        const status = lesson.content.includes('passed') ? 'memorized' : 
                      lesson.content.includes('needs help') ? 'needs practice' : 'in progress';
        
        if (!surahProgress[surahName] || status === 'memorized') {
          surahProgress[surahName] = status;
        }
      }
    });

    return Object.entries(surahProgress).map(([surah, status]) => ({
      surah,
      status
    }));
  };

  // Process Quran progress
  const quranProgress = React.useMemo(() => {
    if (!studentData?.lessons) return null;
    
    // Get all progress, including completed surahs
    const progress = processQuranProgress(studentData.lessons, [], true);
    if (!progress.length) return null;

    // First try to find a surah that's in progress
    const inProgressSurah = progress.find(surah => !surah.isCompleted);
    if (inProgressSurah) return inProgressSurah;

    // If no surah is in progress, return the most recently updated completed surah
    return progress[0]; // progress is already sorted by lastUpdated
  }, [studentData?.lessons]);

  // Group ayah ranges by status
  const groupedRanges = React.useMemo(() => {
    if (!quranProgress?.ayahRanges) return {};
    return quranProgress.ayahRanges.reduce((acc, range) => {
      if (!acc[range.status]) acc[range.status] = [];
      acc[range.status].push(range);
      return acc;
    }, {});
  }, [quranProgress]);

  // Format ranges for display
  const formatRanges = (ranges) => {
    if (!ranges || ranges.length === 0) return '';
    return ranges
      .map(range => formatAyahRange(range.start, range.end))
      .join(', ');
  };

  // Calculate last review date
  const getLastReviewDate = (ranges) => {
    if (!ranges || ranges.length === 0) return null;
    const lastReview = Math.max(...ranges.map(r => r.lastReviewed?.seconds || 0));
    if (!lastReview) return null;
    
    const days = Math.floor((Date.now() / 1000 - lastReview) / (24 * 60 * 60));
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    return `${days} days ago`;
  };

  // Attendance helpers
  const getSortedAttendanceEntries = () => {
    const entries = Object.entries(studentData.attendance || {});
    return entries.sort(([a], [b]) => b.localeCompare(a));
  };

  const getHumanDate = (isoDate) => {
    try {
      const todayIso = new Date().toISOString().split('T')[0];
      const yesterdayIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      if (isoDate === todayIso) return 'Today';
      if (isoDate === yesterdayIso) return 'Yesterday';
      return new Date(isoDate).toLocaleDateString();
    } catch {
      return isoDate;
    }
  };

  const getTodayAttendanceStatus = () => {
    const todayIso = new Date().toISOString().split('T')[0];
    const record = studentData.attendance?.[todayIso];
    return record?.status || null;
  };

  // Check lesson types and student study focus
  const hasQuranLessons = studentData.lessons?.some(lesson => lesson.type === 'Quran') || false;
  const hasArabicLessons = studentData.lessons?.some(lesson => lesson.type === 'Arabic') || false;
  const isQuranOnly = studentData.studyType === 'Quran' || (hasQuranLessons && !hasArabicLessons);
  const isNewStudent = !hasQuranLessons && !hasArabicLessons;

  // Check if all Arabic milestones are complete
  const checkAllArabicMilestonesComplete = () => {
    const milestones = getArabicReadingMilestones();
    return milestones.every(milestone => milestone.completed);
  };

  // Check if student has started Quran
  const hasStartedQuran = React.useMemo(() => {
    return studentData.lessons?.some(lesson => lesson.type === 'Quran') || false;
  }, [studentData.lessons]);

  const handleDeletePress = () => {
    setDeleteModalVisible(true);
  };

  const handleDeleteConfirm = async () => {
    if (deleteConfirmText !== 'DELETE') {
      return;
    }

    setLoading(true);
    try {
      await deleteStudent(studentData.id, classId);
      setDeleteModalVisible(false);
      navigation.goBack();
    } catch (error) {
      // Error deleting student
      Alert.alert(
        'Error',
        'Failed to delete student. Please check your connection and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Microinteraction helpers
  const animatePress = (animationRef, callback) => {
    Animated.sequence([
      Animated.timing(animationRef, {
        toValue: 0.96,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(animationRef, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      })
    ]).start();
    
    if (callback) {
      setTimeout(callback, 150);
    }
  };

  // Checkmark animation for successful attendance updates
  const showSuccessCheckmark = () => {
    setShowCheckmark(true);
    
    // Reset animations
    checkmarkScale.setValue(0);
    checkmarkOpacity.setValue(0);
    
    // Animate in
    Animated.parallel([
      Animated.spring(checkmarkScale, {
        toValue: 1,
        tension: 200,
        friction: 10,
        useNativeDriver: true,
      }),
      Animated.timing(checkmarkOpacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      })
    ]).start(() => {
      // After showing, fade out
      setTimeout(() => {
        Animated.parallel([
          Animated.timing(checkmarkScale, {
            toValue: 0.8,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(checkmarkOpacity, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          })
        ]).start(() => {
          setShowCheckmark(false);
        });
      }, 800); // Show for 800ms before fading
    });
  };

  const handleAttendanceUpdate = async (status) => {
    setAttendanceLoading(true);
    try {
      const date = new Date().toISOString().split('T')[0];
      await updateStudentAttendance(studentData.id, date, status);
      
      // Refresh student data after successful update
      const updatedStudent = await getStudentById(studentData.id);
      setStudentData(updatedStudent);
      showSuccessCheckmark();
    } catch (error) {
      // Error updating attendance
      Alert.alert('Error', error.message || 'Failed to update attendance');
    }
    setAttendanceLoading(false);
  };

  if (!studentData) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Student Not Found</Text>
        </View>
      </View>
    );
  }

  const arabicSteps = getArabicProgressSteps();
  const displayName = `${(studentData.firstName || '').trim()}${studentData.lastName ? ' ' : ''}${(studentData.lastName || '').trim()}` || (studentData.name || '');
  const readingMilestones = getArabicReadingMilestones();
  const quranProgressDisplay = getQuranMemorizationProgress();

  // All styles use theme.* references for dark/light mode support
  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
      paddingTop: 60,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      marginBottom: 20,
    },
    headerTitle: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginLeft: 15,
    },
    content: {
      paddingHorizontal: 20,
    },
    card: {
      backgroundColor: theme.card,
      padding: 16,
      marginBottom: 16,
      borderRadius: 8,
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 2,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 20,
      paddingBottom: 12,
    },
    cardTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginLeft: 12,
    },
    headerActionButton: {
      marginLeft: 'auto',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 14,
      backgroundColor: theme.background,
    },
    headerActionText: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    infoSection: {
      paddingVertical: 8,
    },
    lastSection: {
      borderBottomWidth: 0,
      paddingBottom: 0,
    },
    infoRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 8,
    },
    label: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      flex: 1,
    },
    value: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      flex: 2,
      textAlign: 'right',
    },
    cardTouchable: {
      marginBottom: 16,
    },
    plusIcon: {
      marginLeft: 'auto',
    },
    sectionTitle: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginTop: 12,
      marginBottom: 12,
    },
    
    // New Student Welcome Styles
    newStudentContainer: {
      alignItems: 'center',
      paddingVertical: 32,
      paddingHorizontal: 20,
    },
    newStudentIcon: {
      marginBottom: 16,
    },
    newStudentTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 8,
      textAlign: 'center',
    },
    newStudentText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      marginBottom: 20,
      lineHeight: 20,
    },
    newStudentActions: {
      alignSelf: 'stretch',
    },
    newStudentAction: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginBottom: 8,
      textAlign: 'center',
    },

    // Arabic Progress Steps Styles
    progressStepsContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.background,
      padding: 16,
      borderRadius: 8,
      marginBottom: 16,
      flexWrap: 'wrap',
    },
    stepContainer: {
      flex: 1,
      minWidth: 60,
      alignItems: 'center',
      position: 'relative',
      marginBottom: 8,
    },
    stepCircle: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.muted,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 8,
    },
    stepCompleted: {
      backgroundColor: theme.secondaryGreen,
    },
    stepInProgress: {
      backgroundColor: theme.primary,
    },
    stepNumber: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.white,
    },
    stepNumberActive: {
      color: theme.white,
    },
    stepLabel: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
    },
    stepLabelCompleted: {
      color: theme.secondaryGreen,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    stepLabelActive: {
      color: theme.primary,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    stepConnector: {
      position: 'absolute',
      top: 14,
      left: '50%',
      right: '-50%',
      height: 2,
      backgroundColor: theme.muted,
      zIndex: -1,
    },
    stepConnectorCompleted: {
      backgroundColor: theme.secondaryGreen,
    },

    // Arabic Reading Milestones Styles
    milestonesContainer: {
      backgroundColor: theme.background,
      padding: 16,
      borderRadius: 8,
      marginBottom: 16,
    },
    milestoneItem: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
      paddingRight: 8,
    },
    milestoneCheckbox: {
      width: 18,
      height: 18,
      borderRadius: 3,
      borderWidth: 2,
      borderColor: theme.muted,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    milestoneCompleted: {
      backgroundColor: theme.secondaryGreen,
      borderColor: theme.secondaryGreen,
    },
    milestoneText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      flex: 1,
    },
    milestoneTextCompleted: {
      color: theme.secondaryGreen,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },

    // Quran Progress Styles
    surahHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    surahTitleContainer: {
      flex: 1,
      marginRight: 8,
    },
    surahTitle: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    surahProgress: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    progressBarContainer: {
      height: 8,
      backgroundColor: theme.background,
      borderRadius: 4,
      marginBottom: 16,
      overflow: 'hidden',
    },
    progressBar: {
      height: '100%',
      backgroundColor: theme.secondaryGreen,
      borderRadius: 4,
    },
    rangesContainer: {
      backgroundColor: theme.background,
      borderRadius: 8,
      padding: 12,
      marginBottom: 12,
    },
    rangeRow: {
      flexDirection: 'row',
      marginBottom: 8,
      alignItems: 'center',
    },
    rangeLabel: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      marginRight: 8,
      minWidth: 100,
    },
    rangeValue: {
      flex: 1,
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
    },
    lastReview: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginBottom: 12,
    },
    completionStats: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.background,
      padding: 12,
      borderRadius: 8,
    },
    completionText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginLeft: 8,
    },
    completedBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.success + '10',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
      marginTop: 4,
    },
    completedText: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.success,
      marginLeft: 4,
    },
    completedProgressBar: {
      backgroundColor: theme.success,
    },
    commentsContainer: {
      maxHeight: 150,
    },
    commentItem: {
      marginBottom: 8,
    },
    commentDate: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    commentText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
    },
    empty: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      paddingVertical: 10,
    },
    cardContent: {
      // Remove maxHeight constraint for progress card
    },
    arabicSection: {
      marginBottom: 16,
    },
    progressCard: {
      minHeight: 200,
    },
    quranReadyStamp: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.success + '15',
      padding: 12,
      borderRadius: 8,
      marginTop: 16,
      borderWidth: 1,
      borderColor: theme.success,
    },
    quranReadyText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.success,
      marginLeft: 8,
    },
    deleteButton: {
      position: 'absolute',
      right: 20,
      top: 60,
      padding: 8,
      zIndex: 1,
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
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.error,
      marginBottom: 16,
    },
    modalText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginBottom: 24,
      lineHeight: 22,
    },
    deleteInput: {
      backgroundColor: theme.background,
      borderRadius: 8,
      padding: 12,
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginBottom: 24,
      borderWidth: 1,
      borderColor: theme.border,
    },
    buttonRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 12,
    },
    cancelButton: {
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 8,
      backgroundColor: theme.background,
    },
    cancelText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    confirmButton: {
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 8,
      backgroundColor: theme.error,
      opacity: deleteConfirmText === 'DELETE' ? 1 : 0.5,
    },
    confirmText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.white,
    },
    studentHighlight: {
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.error,
    },
    attendancePill: {
      alignSelf: 'flex-start',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 14,
      marginBottom: 8,
      backgroundColor: theme.background,
    },
    attendancePillText: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    attendanceEmptyAction: {
      marginTop: 8,
      alignSelf: 'center',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: theme.background,
    },
    attendanceEmptyActionText: {
      color: theme.primary,
      fontFamily: 'IBMPlexSans_600SemiBold',
      fontSize: 14,
    },
    fabContainer: {
      position: 'absolute',
      right: 20,
      bottom: 30,
      alignItems: 'flex-end',
    },
    fabButton: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: theme.card,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.15,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 3 },
      elevation: 3,
    },
    fabOption: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 16,
      backgroundColor: theme.card,
      marginBottom: 10,
    },
    fabOptionText: {
      marginLeft: 8,
      color: theme.primary,
      fontFamily: 'IBMPlexSans_600SemiBold',
      fontSize: 13,
    },

    // New Attendance Card Styles
    cardHeaderTouchable: {
      // Allow the header to be touchable for navigation
    },
    viewAllButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
      backgroundColor: theme.background,
      marginLeft: 'auto',
    },
    viewAllText: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.secondaryGreen,
      marginRight: 4,
    },
    todayStatusContainer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 4,
      marginBottom: 16,
    },
    todayLabel: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    statusBadge: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
      backgroundColor: theme.background,
    },
    presentBadge: {
      backgroundColor: theme.success + '15',
    },
    absentBadge: {
      backgroundColor: theme.error + '15',
    },
    excusedBadge: {
      backgroundColor: theme.warning + '15',
    },
    notMarkedBadge: {
      backgroundColor: theme.background,
    },
    statusText: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    attendanceButtonsContainer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 8,
      paddingTop: 4,
    },
    attendanceButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      paddingHorizontal: 8,
      borderRadius: 8,
      backgroundColor: theme.background,
      minHeight: 44,
    },
    presentButton: {
      backgroundColor: theme.success + '08',
    },
    absentButton: {
      backgroundColor: theme.error + '08',
    },
    excusedButton: {
      backgroundColor: theme.warning + '08',
    },
    attendanceButtonText: {
      marginLeft: 6,
      fontSize: 13,
      fontFamily: 'IBMPlexSans_600SemiBold',
      textAlign: 'center',
    },
    successCheckmark: {
      position: 'absolute',
      top: 12,
      right: 12,
      zIndex: 10,
      backgroundColor: theme.card,
      borderRadius: 12,
      padding: 2,
      shadowColor: theme.success,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 4,
    },
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('studentProfile')}</Text>
      </View>

      {/* Only show delete button for teachers */}
      {canEdit && (
        <TouchableOpacity 
          style={styles.deleteButton}
          onPress={handleDeletePress}
        >
          <MaterialCommunityIcons 
            name="delete-outline" 
            size={24} 
            color={theme.error} 
          />
        </TouchableOpacity>
      )}

      {/* Delete Confirmation Modal - only for teachers */}
      {canEdit && (
        <Modal
          visible={deleteModalVisible}
          transparent
          animationType="fade"
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.modalOverlay}>
              <TouchableWithoutFeedback>
                <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Delete Student</Text>
              <Text style={styles.modalText}>
                Are you sure you want to delete <Text style={styles.studentHighlight}>{displayName}</Text>? This action cannot be undone and will remove all their:
                {'\n\n'}• Progress records
                {'\n'}• Attendance records
                {'\n'}• Behavior records
                {'\n'}• Teacher comments
                {'\n\n'}Type <Text style={styles.studentHighlight}>DELETE</Text> to confirm.
              </Text>
              <FormInput
                label="Confirmation"
                value={deleteConfirmText}
                onChangeText={setDeleteConfirmText}
                hint="Type DELETE to confirm (case sensitive)"
                leftIcon="shield-alert"
                autoCapitalize="characters"
              />
              <View style={styles.buttonRow}>
                <SubmitButton
                  title="Cancel"
                  onPress={() => {
                    setDeleteModalVisible(false);
                    setDeleteConfirmText('');
                  }}
                  variant="outline"
                  size="medium"
                  style={{ flex: 1, marginRight: 8 }}
                />
                <SubmitButton
                  title="Delete Student"
                  onPress={handleDeleteConfirm}
                  loading={loading}
                  icon="delete"
                  variant="danger"
                  size="medium"
                  disabled={deleteConfirmText !== 'DELETE' || loading}
                  style={{ flex: 1, marginLeft: 8 }}
                />
              </View>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </Modal>
      )}

      <ScrollView 
        style={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Basic Info Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons 
              name="account-details" 
              size={24} 
              color={theme.primary} 
            />
            <Text style={styles.cardTitle}>{t('basicInformation')}</Text>
          </View>
          
          {/* Personal Info Section */}
          <View style={styles.infoSection}>
            <View style={styles.infoRow}>
              <Text style={styles.label}>{t('name')}</Text>
              <Text style={styles.value}>{displayName}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.label}>{t('age')}</Text>
              <Text style={styles.value}>{studentData.age}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.label}>{t('gender')}</Text>
              <Text style={styles.value}>{studentData.gender}</Text>
            </View>
          </View>

          {/* Contact Info Section */}
          <View style={styles.infoSection}>
            <View style={styles.infoRow}>
              <Text style={styles.label}>{t('familyCode')}</Text>
              <Text style={styles.value}>{studentData.familyCode}</Text>
            </View>
            {studentData.parentPhone && (
              <View style={styles.infoRow}>
                <Text style={styles.label}>{t('parentPhone')}</Text>
                <Text style={styles.value}>
                  {studentData.parentPhone.replace(/(\d{3})(\d{3})(\d{3})/, '$1-$2-$3')}
                </Text>
              </View>
            )}
          </View>

          {/* Schedule Section - Only show if exists */}
          {studentData.schedule && (
            <View style={[styles.infoSection, styles.lastSection]}>
              <View style={styles.infoRow}>
                <Text style={styles.label}>{t('schedule')}</Text>
                <Text style={styles.value}>{studentData.schedule}</Text>
              </View>
            </View>
          )}
        </View>

        {/* Progress Card */}
        <TouchableOpacity 
          style={styles.cardTouchable}
          activeOpacity={1}
          onPress={() => animatePress(progressCardScale, () => navigation.navigate('AllLessons', { student: studentData }))}
        >
          <Animated.View style={[styles.card, styles.progressCard, { transform: [{ scale: progressCardScale }] }]}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons 
                name="chart-line" 
                size={24} 
                color={theme.primary} 
              />
              <Text style={styles.cardTitle}>{t('progress')}</Text>
              {canEdit && (
                <TouchableOpacity
                  style={styles.headerActionButton}
                  onPress={() => navigation.navigate('AddLesson', { student: studentData })}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.headerActionText}>Add Lesson</Text>
                </TouchableOpacity>
              )}
              <MaterialCommunityIcons 
                name="arrow-right" 
                size={20} 
                color={theme.secondaryGreen}
                style={styles.plusIcon}
              />
            </View>
            <View style={styles.cardContent}>
              {/* Show different content based on student type */}
              {isNewStudent ? (
                // New Student - No lessons yet
                <View style={styles.newStudentContainer}>
                  <MaterialCommunityIcons 
                    name="account-plus-outline" 
                    size={48} 
                    color={theme.muted} 
                    style={styles.newStudentIcon}
                  />
                  <Text style={styles.newStudentTitle}>{t('welcomeNewStudent')}</Text>
                  <Text style={styles.newStudentText}>
                    {t('startTracking')}
                  </Text>
                  <View style={styles.newStudentActions}>
                    <Text style={styles.newStudentAction}>{t('addArabicLessons')}</Text>
                    <Text style={styles.newStudentAction}>{t('addQuranLessons')}</Text>
                  </View>
                </View>
              ) : (
                <>
                  {/* Only show Arabic Progress if not Quran-only and hasn't completed all milestones or hasn't started Quran */}
                  {!isQuranOnly && (!checkAllArabicMilestonesComplete() || !hasStartedQuran) && (
                    <View style={styles.arabicSection}>
                      <Text style={styles.sectionTitle}>{t('arabicLearningProgress')}</Text>
                      <View style={styles.progressStepsContainer}>
                        {arabicSteps.map((step, index) => (
                          <View key={step.key} style={styles.stepContainer}>
                            <View style={[
                              styles.stepCircle,
                              step.status === 'complete' && styles.stepCompleted,
                              step.status === 'inProgress' && styles.stepInProgress
                            ]}>
                              {step.status === 'complete' ? (
                                <MaterialCommunityIcons name="check" size={12} color="white" />
                              ) : (
                                <Text style={[
                                  styles.stepNumber,
                                  step.status === 'inProgress' && styles.stepNumberActive
                                ]}>
                                  {index + 1}
                                </Text>
                              )}
                            </View>
                            <Text style={[
                              styles.stepLabel,
                              step.status === 'complete' && styles.stepLabelCompleted,
                              step.status === 'inProgress' && styles.stepLabelActive
                            ]}>
                              {step.label}
                            </Text>
                            {index < arabicSteps.length - 1 && (
                              <View style={[
                                styles.stepConnector,
                                step.status === 'complete' && styles.stepConnectorCompleted
                              ]} />
                            )}
                          </View>
                        ))}
                      </View>

                      {/* Arabic Reading Milestones */}
                      <Text style={styles.sectionTitle}>{t('readingAchievements')}</Text>
                      <View style={styles.milestonesContainer}>
                        {readingMilestones.map((milestone, index) => (
                          <View key={index} style={styles.milestoneItem}>
                            <View style={[
                              styles.milestoneCheckbox,
                              milestone.completed && styles.milestoneCompleted
                            ]}>
                              {milestone.completed && (
                                <MaterialCommunityIcons name="check" size={12} color="white" />
                              )}
                            </View>
                            <Text style={[
                              styles.milestoneText,
                              milestone.completed && styles.milestoneTextCompleted
                            ]}>
                              {milestone.title}
                            </Text>
                          </View>
                        ))}
                      </View>

                      {/* Quran Readiness Stamp - Show only when all milestones complete */}
                      {checkAllArabicMilestonesComplete() && (
                        <View style={styles.quranReadyStamp}>
                          <MaterialCommunityIcons 
                            name="star-circle" 
                            size={24} 
                            color={theme.success} 
                          />
                          <Text style={styles.quranReadyText}>
                            {t('readyForQuran')}
                          </Text>
                        </View>
                      )}
                    </View>
                  )}

                  {/* Quran Progress Section - Show if student has Quran lessons or is Quran-only */}
                  {(hasQuranLessons || isQuranOnly) && quranProgress && (
                    <>
                      <Text style={[
                        styles.sectionTitle, 
                        !isQuranOnly && !checkAllArabicMilestonesComplete() && styles.sectionDivider
                      ]}>
                        {t('quranMemorization')}
                      </Text>
                      
                      {/* Surah Header */}
                      <View style={styles.surahHeader}>
                        <View style={styles.surahTitleContainer}>
                          <Text style={styles.surahTitle}>
                            📖 Surah {quranProgress.surahName} ({quranProgress.surahNumber})
                          </Text>
                          {quranProgress.isCompleted && (
                            <View style={styles.completedBadge}>
                              <MaterialCommunityIcons name="check-circle" size={14} color={theme.success} />
                              <Text style={styles.completedText}>{t('completed')}</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.surahProgress}>
                          {Math.round(quranProgress.progressPercentage)}% 
                          ({quranProgress.memorizedAyahs}/{quranProgress.totalAyahs})
                        </Text>
                      </View>

                      {/* Progress Bar */}
                      <View style={styles.progressBarContainer}>
                        <View 
                          style={[
                            styles.progressBar,
                            { width: `${quranProgress.progressPercentage}%` },
                            quranProgress.isCompleted && styles.completedProgressBar
                          ]} 
                        />
                      </View>

                      {/* Ayah Ranges */}
                      <View style={styles.rangesContainer}>
                        {Object.entries(MEMORIZATION_STATUSES).map(([key, status]) => {
                          const ranges = groupedRanges[status];
                          if (!ranges || ranges.length === 0) return null;

                          return (
                            <View key={status} style={styles.rangeRow}>
                              <Text style={[
                                styles.rangeLabel,
                                { color: getStatusColor(status, theme) }
                              ]}>
                                {getStatusText(status)}:
                              </Text>
                              <Text style={styles.rangeValue}>
                                Ayahs {formatRanges(ranges)}
                              </Text>
                            </View>
                          );
                        })}
                      </View>

                      {/* Last Review */}
                      {getLastReviewDate(quranProgress.ayahRanges) && (
                        <Text style={styles.lastReview}>
                          {t('lastReview')}: {getLastReviewDate(quranProgress.ayahRanges)}
                        </Text>
                      )}

                      {/* Completion Stats */}
                      <View style={styles.completionStats}>
                        <MaterialCommunityIcons 
                          name="star" 
                          size={16} 
                          color={theme.secondaryGreen} 
                        />
                        <Text style={styles.completionText}>
                          {t('surahsCompleted')}: {completedSurahsCount}
                        </Text>
                      </View>

                      {/* Hidden QuranProgressSection for accurate counting */}
                      <View style={{ height: 0, overflow: 'hidden' }}>
                        <QuranProgressSection 
                          lessons={studentData.lessons} 
                          onCompletedCount={setCompletedSurahsCount}
                        />
                      </View>
                    </>
                  )}
                </>
              )}
            </View>
          </Animated.View>
        </TouchableOpacity>

        {/* Attendance Card */}
        <Animated.View style={[styles.card, { transform: [{ scale: attendanceCardScale }] }]}>
          {/* Success Checkmark */}
          {showCheckmark && (
            <Animated.View style={[
              styles.successCheckmark,
              {
                opacity: checkmarkOpacity,
                transform: [{ scale: checkmarkScale }]
              }
            ]}>
              <MaterialCommunityIcons 
                name="check-circle" 
                size={24} 
                color={theme.success} 
              />
            </Animated.View>
          )}
          
          <TouchableOpacity
            style={styles.cardHeaderTouchable}
            activeOpacity={1}
            onPress={() => animatePress(attendanceCardScale, () => navigation.navigate('AttendanceDetail', { student: studentData }))}
          >
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons 
                name="calendar-check" 
                size={24} 
                color={theme.primary} 
              />
              <Text style={styles.cardTitle}>{t('attendance')}</Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('AttendanceDetail', { student: studentData })}
                style={styles.viewAllButton}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.viewAllText}>View All</Text>
                <MaterialCommunityIcons 
                  name="arrow-right" 
                  size={16} 
                  color={theme.secondaryGreen}
                />
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
          
          {/* Today's Status Display */}
          <View style={styles.todayStatusContainer}>
            <Text style={styles.todayLabel}>Today's Status:</Text>
            <View style={[
              styles.statusBadge,
              getTodayAttendanceStatus() === 'present' && styles.presentBadge,
              getTodayAttendanceStatus() === 'absent' && styles.absentBadge,
              getTodayAttendanceStatus() === 'excused' && styles.excusedBadge,
              !getTodayAttendanceStatus() && styles.notMarkedBadge
            ]}>
              <Text style={[
                styles.statusText,
                getTodayAttendanceStatus() === 'present' && { color: theme.success },
                getTodayAttendanceStatus() === 'absent' && { color: theme.error },
                getTodayAttendanceStatus() === 'excused' && { color: theme.warning },
                !getTodayAttendanceStatus() && { color: theme.muted }
              ]}>
                {getTodayAttendanceStatus() 
                  ? getTodayAttendanceStatus().charAt(0).toUpperCase() + getTodayAttendanceStatus().slice(1)
                  : 'Not marked yet'}
              </Text>
            </View>
          </View>

          {/* Attendance Buttons - Only show for teachers */}
          {canEdit && (
            <View style={styles.attendanceButtonsContainer}>
              <TouchableOpacity 
                style={[styles.attendanceButton, styles.presentButton]} 
                onPress={() => handleAttendanceUpdate('present')}
                disabled={attendanceLoading}
              >
                <MaterialCommunityIcons name="check-circle" size={20} color={theme.success} />
                <Text style={[styles.attendanceButtonText, { color: theme.success }]}>Present</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.attendanceButton, styles.absentButton]}
                onPress={() => handleAttendanceUpdate('absent')}
                disabled={attendanceLoading}
              >
                <MaterialCommunityIcons name="close-circle" size={20} color={theme.error} />
                <Text style={[styles.attendanceButtonText, { color: theme.error }]}>Absent</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.attendanceButton, styles.excusedButton]}
                onPress={() => handleAttendanceUpdate('excused')}
                disabled={attendanceLoading}
              >
                <MaterialCommunityIcons name="calendar-remove" size={20} color={theme.warning} />
                <Text style={[styles.attendanceButtonText, { color: theme.warning }]}>Excused</Text>
              </TouchableOpacity>
            </View>
          )}
        </Animated.View>

        {/* Behavior Card */}
        <TouchableOpacity
          style={styles.cardTouchable}
          activeOpacity={1}
          onPress={() => animatePress(behaviorCardScale, () => navigation.navigate('BehaviorDetail', { student: studentData, classId }))}
        >
          <Animated.View style={[styles.card, { transform: [{ scale: behaviorCardScale }] }]}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons 
                name="star-outline" 
                size={24} 
                color={theme.primary} 
              />
              <Text style={styles.cardTitle}>{t('behavior')}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <BehaviorScoreBadge 
                  score={studentData.behaviorScore ?? 100} 
                  size="small" 
                  showIcon={true}
                />
                <MaterialCommunityIcons 
                  name="arrow-right" 
                  size={20} 
                  color={theme.secondaryGreen}
                  style={{ marginLeft: 8 }}
                />
              </View>
            </View>
            <View style={styles.cardContent}>
              <View style={styles.infoRow}>
                <Text style={styles.label}>Current Score:</Text>
                <Text style={[styles.value, { 
                  color: (studentData.behaviorScore ?? 100) >= 85 ? theme.success || '#22C55E' :
                         (studentData.behaviorScore ?? 100) >= 70 ? '#EAB308' :
                         (studentData.behaviorScore ?? 100) >= 51 ? '#F97316' : theme.error,
                  fontFamily: 'IBMPlexSans_700Bold'
                }]}>
                  {studentData.behaviorScore ?? 100}/100
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.label}>Status:</Text>
                <Text style={[styles.value, { textTransform: 'capitalize' }]}>
                  {(getBehaviorStatus(studentData.behaviorScore ?? 100) || 'excellent').replace('_', ' ')}
                </Text>
              </View>
              {studentData.suspendedUntil && (
                <View style={[styles.infoRow, { backgroundColor: theme.error + '10', padding: 8, borderRadius: 8, marginTop: 8 }]}>
                  <MaterialCommunityIcons name="alert" size={16} color={theme.error} />
                  <Text style={[styles.value, { color: theme.error, marginLeft: 8, fontSize: 12 }]}>
                    Suspended until {new Date(studentData.suspendedUntil).toLocaleDateString()}
                  </Text>
                </View>
              )}
            </View>
          </Animated.View>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

export default StudentDetail;