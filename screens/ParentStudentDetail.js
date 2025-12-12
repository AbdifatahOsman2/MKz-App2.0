import React, { useState, useCallback, useContext } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Modal } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useFocusEffect } from '@react-navigation/native';
import { getStudentById, checkAndResetBehaviorScore, getStudentBehaviorSummary, getBehaviorStatus } from '../firebase';
import BehaviorScoreBadge, { BehaviorStatusIndicator } from '../components/BehaviorScoreBadge';
import {
  QURAN_SURAHS,
  processQuranProgress,
  formatAyahRange,
  getStatusColor,
  getStatusText,
  getDetailedProgress,
  MEMORIZATION_STATUSES
} from '../utils/quranData';
import QuranProgressSection from '../components/QuranProgressSection';
import { UserContext } from '../context/UserContext';

const ParentStudentDetail = ({ route, navigation }) => {
  const { student } = route.params;
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { user } = useContext(UserContext);
  const [studentData, setStudentData] = useState(student);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [behaviorSummary, setBehaviorSummary] = useState(null);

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
            
            // Load behavior summary
            const summary = await getStudentBehaviorSummary(student.id);
            setBehaviorSummary(summary);
          }
        } catch (error) {
          // Error loading student data
        }
      };
      loadStudentData();
    }, [student?.id])
  );

  // Calculate Quran progress percentage using enhanced logic with implied completion
  const calculateQuranProgress = () => {
    if (!studentData?.lessons) return 0;
    
    // Use the enhanced progress calculation from quranData.js
    const progressData = processQuranProgress(studentData.lessons, [], true);
    
    if (progressData.length === 0) return 0;
    
    // Find the most active surah (most recent or in-progress)
    const activeSurah = progressData.find(surah => !surah.isCompleted) || progressData[0];
    
    return Math.round(activeSurah?.progressPercentage || 0);
  };

  // Get detailed Arabic progress for parents
  const getDetailedArabicProgress = () => {
    const lessons = studentData.lessons || [];
    const arabicLessons = lessons.filter(lesson => lesson.type === 'Arabic');
    const savedArabicProgress = studentData.arabicProgress || {};
    
    // Return null only if there's no Arabic lessons AND no saved progress
    if (arabicLessons.length === 0 && Object.keys(savedArabicProgress).length === 0) return null;
    
    const stepGroups = {
      letters: [
        { key: 'basic_letters', levelKey: 'letters', label: 'Basic Arabic Letters (ب)', parentLabel: 'Arabic Letters', status: 'notStarted' },
        { key: 'mixed_letters', levelKey: 'letters', label: 'Mixed Basic Arabic Letters (ل ب س)', parentLabel: 'Letter Combinations', status: 'notStarted' }
      ],
      harakat: [
        { key: 'harakaat_letters', levelKey: 'harakat', label: 'Harakaat Letters (أَ إِ أُ)', parentLabel: 'Vowel Marks', status: 'notStarted' },
        { key: 'mixed_harakaat', levelKey: 'harakat', label: 'Mixed Harakaat Letters (not joining) (بَ بِ بُ)', parentLabel: 'Vowel Practice', status: 'notStarted' }
      ],
      joiningLetters: [
        { key: 'sukoon', levelKey: 'joiningLetters', label: 'Sukoon Lesson (أَبْ إِبْ أُبْ)', parentLabel: 'Letter Joining', status: 'notStarted' },
        { key: 'continued_sukoon', levelKey: 'joiningLetters', label: 'Continued Sukoon Lesson (اَلْ اِلْ اُلْ)', parentLabel: 'Advanced Joining', status: 'notStarted' },
        { key: 'fathah_waw', levelKey: 'joiningLetters', label: 'Fathah Wāw Sukoon (Aw) Lesson (أَوْ إَوْ أُوْ)', parentLabel: 'Vowel Combinations', status: 'notStarted' },
        { key: 'fathah_ya', levelKey: 'joiningLetters', label: 'Fathah Yā\' Sukoon (Ay) Lesson (أَي إِي إُي)', parentLabel: 'Advanced Vowels', status: 'notStarted' },
        { key: 'long_vowels', levelKey: 'joiningLetters', label: 'Lesson on Long Vowels (أَا إِي أُو)', parentLabel: 'Long Vowels', status: 'notStarted' },
        { key: 'short_long_vowels', levelKey: 'joiningLetters', label: 'Lesson on Short and Long Vowels (أَ إِ أُ – أَا إِي أُو)', parentLabel: 'All Vowel Types', status: 'notStarted' }
      ],
      words: [
        { key: 'simple_words', levelKey: 'words', label: 'words ( أَعْلَمُو )', parentLabel: 'Simple Words', status: 'notStarted' }
      ],
      sentences: [
        { key: 'shamsiya_qamariya', levelKey: 'sentences', label: 'Lesson on شَمْسِيَّة and قَمَرِيَّة (understand Shadd)', parentLabel: 'Grammar Rules', status: 'notStarted' },
        { key: 'full_sentences', levelKey: 'sentences', label: 'sentences( مركز النجاح )', parentLabel: 'Full Sentences', status: 'notStarted' }
      ]
    };

    // Create a flat list of all lessons in order
    const allLessonsInOrder = [
      ...stepGroups.letters,
      ...stepGroups.harakat,
      ...stepGroups.joiningLetters,
      ...stepGroups.words,
      ...stepGroups.sentences
    ];

    // FIRST: Apply progress from saved arabicProgress object (this is the source of truth)
    // This marks entire levels as complete based on the student's arabicProgress field
    Object.keys(stepGroups).forEach(levelKey => {
      if (savedArabicProgress[levelKey] === 'complete') {
        // Mark all substeps in this level as complete
        stepGroups[levelKey].forEach(substep => {
          substep.status = 'complete';
        });
      }
    });

    // SECOND: Update status based on individual completed lessons (for more granular tracking)
    Object.keys(stepGroups).forEach(levelKey => {
      stepGroups[levelKey].forEach(substep => {
        // Skip if already marked complete from arabicProgress
        if (substep.status === 'complete') return;
        
        // Try multiple matching strategies for better detection
        const hasCompletedLesson = arabicLessons.some(lesson => {
          const content = lesson.content || '';
          const contentLower = content.toLowerCase();
          
          // Extract the step name from "Reviewed: {step} ({status})" format
          const reviewedMatch = content.match(/Reviewed:\s*(.+?)\s*\(/i);
          const extractedStep = reviewedMatch ? reviewedMatch[1].trim() : '';
          
          // Strategy 1: Match extracted step name exactly
          if (extractedStep && substep.label.includes(extractedStep) && lesson.status === 'complete') {
            return true;
          }
          
          // Strategy 2: Match the label directly in content (handles various formats)
          if (contentLower.includes(substep.label.toLowerCase()) && lesson.status === 'complete') {
            return true;
          }
          
          // Strategy 3: Match first part before parentheses (English part only)
          const labelFirstPart = substep.label.split(' (')[0].toLowerCase().trim();
          if (labelFirstPart && contentLower.includes(labelFirstPart) && lesson.status === 'complete') {
            return true;
          }
          
          // Strategy 4: Match key identifiers for specific lessons
          const keyMatchers = {
            'basic_letters': ['basic arabic letters', 'basic letters'],
            'mixed_letters': ['mixed basic arabic letters', 'mixed letters'],
            'harakaat_letters': ['harakaat letters', 'harakat letters'],
            'mixed_harakaat': ['mixed harakaat', 'mixed harakat'],
            'sukoon': ['sukoon lesson', 'sukoon'],
            'continued_sukoon': ['continued sukoon'],
            'fathah_waw': ['fathah waw', 'fathah wāw'],
            'fathah_ya': ['fathah ya', 'fathah yā'],
            'long_vowels': ['long vowels'],
            'short_long_vowels': ['short and long vowels'],
            'simple_words': ['words'],
            'shamsiya_qamariya': ['shamsiya', 'qamariya', 'شَمْسِيَّة', 'قَمَرِيَّة'],
            'full_sentences': ['sentences']
          };
          
          const matchers = keyMatchers[substep.key] || [];
          if (matchers.some(m => contentLower.includes(m.toLowerCase())) && lesson.status === 'complete') {
            return true;
          }
          
          return false;
        });
        
        if (hasCompletedLesson) {
          substep.status = 'complete';
        } else {
          // Check for in-progress lessons
          const hasInProgressLesson = arabicLessons.some(lesson => {
            const content = lesson.content || '';
            const contentLower = content.toLowerCase();
            const labelFirstPart = substep.label.split(' (')[0].toLowerCase().trim();
            
            const isMatch = contentLower.includes(substep.label.toLowerCase()) || 
                           (labelFirstPart && contentLower.includes(labelFirstPart));
            
            return isMatch && ['in progress', 'needs help'].includes(lesson.status);
          });
          
          if (hasInProgressLesson) {
            substep.status = 'inProgress';
          }
        }
      });
    });

    // THIRD: Auto-complete previous lessons if a later one is complete (implied completion)
    allLessonsInOrder.forEach((currentLesson, index) => {
      if (currentLesson.status === 'complete') {
        for (let i = 0; i < index; i++) {
          const previousLesson = allLessonsInOrder[i];
          if (previousLesson.status === 'notStarted') {
            previousLesson.status = 'complete';
          }
        }
      }
    });

    // Get current lesson (first in progress or not started)
    const currentLesson = allLessonsInOrder.find(lesson => 
      lesson.status === 'inProgress' || lesson.status === 'notStarted'
    ) || allLessonsInOrder[allLessonsInOrder.length - 1];

    // Get progress summary
    const completedCount = allLessonsInOrder.filter(lesson => lesson.status === 'complete').length;
    const totalCount = allLessonsInOrder.length;
    const progressPercentage = Math.round((completedCount / totalCount) * 100);

    // Determine current level
    let currentLevel = 'Letters';
    if (currentLesson) {
      if (stepGroups.letters.some(l => l.key === currentLesson.key)) currentLevel = 'Letters';
      else if (stepGroups.harakat.some(l => l.key === currentLesson.key)) currentLevel = 'Vowel Marks';
      else if (stepGroups.joiningLetters.some(l => l.key === currentLesson.key)) currentLevel = 'Letter Joining';
      else if (stepGroups.words.some(l => l.key === currentLesson.key)) currentLevel = 'Words';
      else if (stepGroups.sentences.some(l => l.key === currentLesson.key)) currentLevel = 'Sentences';
    }

    return {
      currentLesson,
      currentLevel,
      progressPercentage,
      completedCount,
      totalCount,
      stepGroups,
      allComplete: completedCount === totalCount
    };
  };

  // Get current homework status
  const getCurrentHomework = () => {
    if (!studentData?.lessons) return null;
    
    // Sort lessons by date (most recent first)
    const sortedLessons = [...studentData.lessons].sort((a, b) => {
      const dateA = a.date instanceof Date ? a.date : new Date(a.date.seconds * 1000);
      const dateB = b.date instanceof Date ? b.date : new Date(b.date.seconds * 1000);
      return dateB - dateA;
    });

    // Find pending homework (not completed)
    const pendingHomework = sortedLessons.find(lesson => 
      lesson.homework && 
      lesson.homework.status && 
      lesson.homework.status !== 'completed'
    );

    if (pendingHomework) {
      const dueDate = pendingHomework.homework.dueDate;
      const dueDateString = dueDate ? 
        (dueDate.seconds ? 
          new Date(dueDate.seconds * 1000).toLocaleDateString() : 
          new Date(dueDate).toLocaleDateString()
        ) : null;

      // Check if overdue
      const isOverdue = dueDateString && new Date(dueDateString) < new Date();

      return {
        lesson: pendingHomework,
        status: pendingHomework.homework.status,
        type: pendingHomework.homework.type,
        details: pendingHomework.homework.details,
        dueDate: dueDateString,
        isOverdue: isOverdue
      };
    }

    return null;
  };

  // Get current Quran progress from latest lesson
  const getCurrentQuranProgress = () => {
    if (!studentData?.lessons) return null;
    
    // Find the most recent Quran lesson
    const quranLessons = studentData.lessons
      .filter(lesson => lesson.type === 'Quran')
      .sort((a, b) => {
        const dateA = a.date instanceof Date ? a.date : new Date(a.date.seconds * 1000);
        const dateB = b.date instanceof Date ? b.date : new Date(b.date.seconds * 1000);
        return dateB - dateA;
      });

    if (quranLessons.length === 0) return null;

    const latestLesson = quranLessons[0];
    
    // Extract Surah name and Ayah range from lesson content
    // Example content: "Surah Al Baqrah, Ayah 10-7 (passed)"
    const surahMatch = latestLesson.content.match(/Surah\s+([^,]+)/i);
    const ayahMatch = latestLesson.content.match(/Ayah\s+(\d+(?:-\d+)?)/i);
    
    // Get Arabic name for the surah
    const getArabicSurahName = (surahName) => {
      const surahMap = {
        'Al Fatiha': 'الفاتحة',
        'Al Baqarah': 'البقرة',
        'Al Imran': 'آل عمران',
        'An Nisa': 'النساء',
        'Al Maidah': 'المائدة',
        'Al Anam': 'الأنعام',
        'Al Araf': 'الأعراف',
        'Al Anfal': 'الأنفال',
        'At Tawbah': 'التوبة',
        'Yunus': 'يونس',
        'Hud': 'هود',
        'Yusuf': 'يوسف',
        'Ar Rad': 'الرعد',
        'Ibrahim': 'إبراهيم',
        'Al Hijr': 'الحجر',
        'An Nahl': 'النحل',
        'Al Isra': 'الإسراء',
        'Al Kahf': 'الكهف',
        'Maryam': 'مريم',
        'Ta Ha': 'طه',
        'Al Anbiya': 'الأنبياء',
        'Al Hajj': 'الحج',
        'Al Muminun': 'المؤمنون',
        'An Nur': 'النور',
        'Al Furqan': 'الفرقان',
        'Ash Shuara': 'الشعراء',
        'An Naml': 'النمل',
        'Al Qasas': 'القصص',
        'Al Ankabut': 'العنكبوت',
        'Ar Rum': 'الروم',
        'Luqman': 'لقمان',
        'As Sajdah': 'السجدة',
        'Al Ahzab': 'الأحزاب',
        'Saba': 'سبأ',
        'Fatir': 'فاطر',
        'Ya Sin': 'يس',
        'As Saffat': 'الصافات',
        'Sad': 'ص',
        'Az Zumar': 'الزمر',
        'Ghafir': 'غافر',
        'Fussilat': 'فصلت',
        'Ash Shura': 'الشورى',
        'Az Zukhruf': 'الزخرف',
        'Ad Dukhan': 'الدخان',
        'Al Jathiyah': 'الجاثية',
        'Al Ahqaf': 'الأحقاف',
        'Muhammad': 'محمد',
        'Al Fath': 'الفتح',
        'Al Hujurat': 'الحجرات',
        'Qaf': 'ق',
        'Adh Dhariyat': 'الذاريات',
        'At Tur': 'الطور',
        'An Najm': 'النجم',
        'Al Qamar': 'القمر',
        'Ar Rahman': 'الرحمن',
        'Al Waqiah': 'الواقعة',
        'Al Hadid': 'الحديد',
        'Al Mujadila': 'المجادلة',
        'Al Hashr': 'الحشر',
        'Al Mumtahanah': 'الممتحنة',
        'As Saff': 'الصف',
        'Al Jumuah': 'الجمعة',
        'Al Munafiqun': 'المنافقون',
        'At Taghabun': 'التغابن',
        'At Talaq': 'الطلاق',
        'At Tahrim': 'التحريم',
        'Al Mulk': 'الملك',
        'Al Qalam': 'القلم',
        'Al Haqqah': 'الحاقة',
        'Al Maarij': 'المعارج',
        'Nuh': 'نوح',
        'Al Jinn': 'الجن',
        'Al Muzzammil': 'المزمل',
        'Al Muddaththir': 'المدثر',
        'Al Qiyamah': 'القيامة',
        'Al Insan': 'الإنسان',
        'Al Mursalat': 'المرسلات',
        'An Naba': 'النبأ',
        'An Naziat': 'النازعات',
        'Abasa': 'عبس',
        'At Takwir': 'التكوير',
        'Al Infitar': 'الإنفطار',
        'Al Mutaffifin': 'المطففين',
        'Al Inshiqaq': 'الإنشقاق',
        'Al Buruj': 'البروج',
        'At Tariq': 'الطارق',
        'Al Ala': 'الأعلى',
        'Al Ghashiyah': 'الغاشية',
        'Al Fajr': 'الفجر',
        'Al Balad': 'البلد',
        'Ash Shams': 'الشمس',
        'Al Layl': 'الليل',
        'Ad Duha': 'الضحى',
        'Ash Sharh': 'الشرح',
        'At Tin': 'التين',
        'Al Alaq': 'العلق',
        'Al Qadr': 'القدر',
        'Al Bayyinah': 'البينة',
        'Az Zalzalah': 'الزلزلة',
        'Al Adiyat': 'العاديات',
        'Al Qariah': 'القارعة',
        'At Takathur': 'التكاثر',
        'Al Asr': 'العصر',
        'Al Humazah': 'الهمزة',
        'Al Fil': 'الفيل',
        'Quraysh': 'قريش',
        'Al Maun': 'الماعون',
        'Al Kawthar': 'الكوثر',
        'Al Kafirun': 'الكافرون',
        'An Nasr': 'النصر',
        'Al Masad': 'المسد',
        'Al Ikhlas': 'الإخلاص',
        'Al Falaq': 'الفلق',
        'An Nas': 'الناس'
      };
      
      const arabicName = surahMap[surahName?.trim()];
      return arabicName ? `${surahName} (${arabicName})` : surahName;
    };
    
    const surahName = surahMatch ? surahMatch[1].trim() : 'Unknown Surah';
    const ayahRange = ayahMatch ? ayahMatch[1] : null;
    
    return {
      surahName: getArabicSurahName(surahName),
      ayahRange: ayahRange,
      status: latestLesson.content.includes('passed') ? t('completed') : t('learning'),
      ayahDisplay: ayahRange ? `${t('passedAyahs')}: ${ayahRange}` : t('noAyahsRecorded')
    };
  };

  if (!studentData) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <MaterialCommunityIcons name="arrow-left" size={28} color={theme.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Student Not Found</Text>
        </View>
      </View>
    );
  }

  const currentQuranProgress = getCurrentQuranProgress();
  const currentHomework = getCurrentHomework();
  const detailedArabicProgress = getDetailedArabicProgress();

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
      fontSize: 26,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginLeft: 12,
      flex: 1,
    },
    content: {
      paddingHorizontal: 20,
    },
    
    // New improved card designs
    card: {
      backgroundColor: theme.card,
      padding: 20,
      marginBottom: 16,
      borderRadius: 16,
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
    },
    
    // Student summary card - new addition
    summaryCard: {
      backgroundColor: theme.card,
      padding: 24,
      marginBottom: 20,
      borderRadius: 16,
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 3,
      borderTopWidth: 2,
      borderTopColor: theme.secondaryGreen + '60',
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 20,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.background,
    },
    titleContainer: {
      flex: 1,
      marginLeft: 10,
      marginRight: 16,
    },
    cardTitle: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 4,
    },
    
    // New student summary styles
    summaryHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 16,
    },
    summaryIcon: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: theme.secondaryGreen + '20',
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 16,
    },
    summaryInfo: {
      flex: 1,
    },
    summaryName: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 4,
    },
    summaryClass: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    
    infoRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 10,
    },
    label: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      flex: 1,
    },
    value: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      flex: 2,
      textAlign: 'right',
      flexWrap: 'wrap',
    },
    cardTouchable: {
      marginBottom: 16,
    },
    actionIcon: {
      marginLeft: 'auto',
    },
    
    // Progress Card Styles - improved
    progressCard: {
      backgroundColor: theme.card,
      padding: 20,
      marginBottom: 16,
      borderRadius: 16,
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
      borderTopWidth: 2,
      borderTopColor: theme.secondaryGreen + '60',
    },
    progressContent: {
      paddingVertical: 16,
    },
    currentSurah: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 6,
    },
    currentAyahRange: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginBottom: 8,
    },
    progressStatus: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.secondaryGreen,
      paddingHorizontal: 12,
      paddingVertical: 4,
      backgroundColor: theme.secondaryGreen + '15',
      borderRadius: 12,
      alignSelf: 'flex-start',
    },
    noProgressText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      paddingVertical: 24,
      lineHeight: 24,
    },

    // Bismillah Banner
    bismillahBanner: {
      alignItems: 'center',
      paddingVertical: 20,
      marginBottom: 16,
    },
    bismillahText: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_400Regular', // Will be replaced with Arabic font if available
      color: theme.secondaryGreen,
      textAlign: 'center',
      lineHeight: 32,
    },
    
    // Simplified cards - improved
    simpleCard: {
      backgroundColor: theme.card,
      padding: 20,
      marginBottom: 16,
      borderRadius: 16,
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
      borderTopWidth: 2,
      borderTopColor: theme.primary + '60',
    },
    simpleCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    simpleCardTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
    },
    simpleCardText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      lineHeight: 22,
    },
    emptyText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      fontStyle: 'italic',
      lineHeight: 20,
    },
    lessonSection: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: 16,
      paddingVertical: 12,
      paddingHorizontal: 16,
      backgroundColor: theme.background,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.secondaryGreen + '30',
    },
    lessonIcon: {
      marginRight: 12,
      marginTop: 2,
    },
    lessonContent: {
      flex: 1,
    },
    lessonType: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.secondaryGreen,
      marginBottom: 4,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    arabicProgress: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      lineHeight: 22,
    },
    
    // Quran Progress Bar styles
    quranProgressContainer: {
      marginTop: 12,
    },
    progressBarContainer: {
      width: '100%',
      height: 8,
      backgroundColor: theme.background,
      borderRadius: 4,
      marginTop: 8,
      marginBottom: 8,
    },
    progressBarFill: {
      height: '100%',
      backgroundColor: theme.secondaryGreen,
      borderRadius: 4,
    },
    progressPercentage: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.secondaryGreen,
      alignSelf: 'flex-end',
    },
    
    // Integrated homework styles
    compactHomeworkStatus: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      borderWidth: 1,
      alignSelf: 'flex-start',
    },
    compactHomeworkStatusText: {
      fontSize: 9,
      fontFamily: 'IBMPlexSans_600SemiBold',
      textTransform: 'uppercase',
      letterSpacing: 0.3,
    },
    homeworkSection: {
      marginBottom: 16,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.border + '20',
    },
    homeworkTypeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8,
      gap: 12,
    },
    homeworkTypeLabel: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.warning,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    homeworkSubjectLabel: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    integratedHomeworkDetails: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      fontStyle: 'italic',
      lineHeight: 22,
      marginBottom: 8,
    },
    compactDueDate: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    compactDueDateText: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    compactDueDateTextOverdue: {
      color: theme.error,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    
    // Original homework styles (keeping for potential future use)
    homeworkCard: {
      backgroundColor: theme.card,
      padding: 20,
      marginBottom: 16,
      borderRadius: 16,
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
      borderLeftWidth: 4,
    },
    homeworkCardPending: {
      borderLeftColor: theme.warning,
      backgroundColor: theme.warning + '05',
    },
    homeworkCardOverdue: {
      borderLeftColor: theme.error,
      backgroundColor: theme.error + '05',
    },
    homeworkCardNeedsHelp: {
      borderLeftColor: theme.error,
      backgroundColor: theme.error + '08',
    },
    homeworkHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    homeworkTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      flex: 1,
    },
    homeworkStatus: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      borderWidth: 1,
    },
    homeworkStatusPending: {
      backgroundColor: theme.warning + '20',
      borderColor: theme.warning + '40',
    },
    homeworkStatusOverdue: {
      backgroundColor: theme.error + '20',
      borderColor: theme.error + '40',
    },
    homeworkStatusNeedsHelp: {
      backgroundColor: theme.error + '25',
      borderColor: theme.error + '50',
    },
    homeworkStatusText: {
      fontSize: 10,
      fontFamily: 'IBMPlexSans_600SemiBold',
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    homeworkStatusTextPending: {
      color: theme.warning,
    },
    homeworkStatusTextOverdue: {
      color: theme.error,
    },
    homeworkStatusTextNeedsHelp: {
      color: theme.error,
    },
    homeworkContent: {
      marginBottom: 12,
    },
    homeworkSubject: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginBottom: 4,
    },
    homeworkType: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginBottom: 8,
    },
    homeworkDetails: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      fontStyle: 'italic',
      lineHeight: 22,
      marginBottom: 12,
    },
    homeworkDueDate: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: theme.border + '30',
    },
    homeworkDueDateText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginLeft: 6,
    },
    homeworkDueDateTextOverdue: {
      color: theme.error,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },

    // Modal styles
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 20,
    },
    modalContainer: {
      backgroundColor: theme.card,
      borderRadius: 16,
      maxWidth: 400,
      width: '100%',
      maxHeight: '70%',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 8,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingTop: 20,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.border + '20',
    },
    modalTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      flex: 1,
    },
    modalCloseButton: {
      padding: 4,
      borderRadius: 12,
      backgroundColor: theme.background,
    },
    modalContent: {
      maxHeight: 400,
      paddingHorizontal: 20,
      paddingBottom: 20,
    },
    tipContainer: {
      marginBottom: 16,
    },
    tipText: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      lineHeight: 22,
    },
    tipBold: {
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },

    // Minimal Arabic Progress Styles
    arabicProgressRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 8,
    },
    arabicLevelText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.secondaryGreen,
      flex: 1,
    },
    progressDots: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    progressDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: theme.muted + '40',
    },
    progressDotComplete: {
      backgroundColor: theme.secondaryGreen,
    },
    progressDotCurrent: {
      backgroundColor: theme.primary,
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    arabicExampleText: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginTop: 4,
    },
    arabicCurrentLesson: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_500Medium',
      color: theme.primary,
      marginTop: 2,
    },
    progressSummary: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      alignSelf: 'flex-end',
    },
    parentImpliedText: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.secondaryGreen,
      fontStyle: 'italic',
      marginTop: 4,
      textAlign: 'center',
    },

    // Behavior Card Styles
    behaviorCard: {
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 20,
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
    },
    behaviorScoreSection: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 16,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    behaviorScoreCircle: {
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: theme.background,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 20,
    },
    behaviorScoreValue: {
      fontSize: 32,
      fontFamily: 'IBMPlexSans_700Bold',
    },
    behaviorScoreMax: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    behaviorStatusSection: {
      flex: 1,
    },
    behaviorStatusText: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      textTransform: 'capitalize',
    },
    behaviorMonthLabel: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginTop: 4,
    },
    suspensionWarning: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.error + '10',
      padding: 12,
      borderRadius: 12,
      marginTop: 16,
      borderWidth: 1,
      borderColor: theme.error + '30',
    },
    suspensionWarningText: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_500Medium',
      color: theme.error,
      marginLeft: 10,
      flex: 1,
    },
    incidentsSummary: {
      marginTop: 16,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    incidentsSummaryTitle: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginBottom: 12,
    },
    incidentRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 6,
    },
    incidentCategory: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
    },
    incidentPoints: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_700Bold',
    },
    viewMoreText: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_500Medium',
      color: theme.secondaryGreen,
      marginTop: 8,
      textAlign: 'right',
    },
    perfectBehavior: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: (theme.success || '#22C55E') + '10',
      padding: 16,
      borderRadius: 12,
      marginTop: 16,
    },
    perfectBehaviorText: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.success || '#22C55E',
      marginLeft: 10,
    },

  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{studentData.name}</Text>
      </View>

      <ScrollView style={styles.content}>
        {/* Bismillah Banner */}
        <View style={styles.bismillahBanner}>
          <Text style={styles.bismillahText}>بِسْمِ ٱللَّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</Text>
        </View>

        {/* Student Summary Card - New */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <View style={styles.summaryIcon}>
              <MaterialCommunityIcons 
                name="account-circle" 
                size={24} 
                color={theme.secondaryGreen} 
              />
            </View>
            <View style={styles.summaryInfo}>
              <Text style={styles.summaryName}>{studentData.name}</Text>
              {studentData.className && (
                <Text style={styles.summaryClass}>{studentData.className}</Text>
              )}
            </View>
          </View>
          
          {/* Quick Stats */}
          <View style={styles.infoRow}>
            <Text style={styles.label}>{t('familyCode')}</Text>
            <Text style={styles.value}>{studentData.familyCode}</Text>
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.label}>{t('totalLessons')}</Text>
            <Text style={styles.value}>
              {studentData.lessons ? studentData.lessons.length : 0}
            </Text>
          </View>
          
          
        </View>


        {/* Current Learning - Most Important */}
        <TouchableOpacity 
          style={styles.cardTouchable}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('AllLessons', { student: studentData })}
        >
          <View style={[
            styles.progressCard,
            currentHomework && {
              borderTopColor: currentHomework.isOverdue ? theme.error + '60' : theme.warning + '60'
            }
          ]}>
            <View style={styles.cardHeader}>
              <MaterialCommunityIcons 
                name={currentHomework ? "book-education" : "book-open-variant"} 
                size={28} 
                color={currentHomework ? (currentHomework.isOverdue ? theme.error : theme.warning) : theme.secondaryGreen} 
              />
              <View style={styles.titleContainer}>
                <Text style={styles.cardTitle}>
                  {currentHomework 
                    ? (currentHomework.isOverdue ? t('overdueHomework') : t('currentHomework'))
                    : t('whatLearning').replace('{name}', studentData.name)
                  }
                </Text>
                {currentHomework && (
                  <TouchableOpacity
                    style={[
                      styles.compactHomeworkStatus,
                      currentHomework.status === 'pending' && !currentHomework.isOverdue && styles.homeworkStatusPending,
                      currentHomework.isOverdue && styles.homeworkStatusOverdue,
                      currentHomework.status === 'needs help' && styles.homeworkStatusNeedsHelp,
                    ]}
                    onPress={currentHomework.status === 'needs help' ? () => setShowHelpModal(true) : undefined}
                    activeOpacity={currentHomework.status === 'needs help' ? 0.7 : 1}
                  >
                    <Text style={[
                      styles.compactHomeworkStatusText,
                      currentHomework.status === 'pending' && !currentHomework.isOverdue && styles.homeworkStatusTextPending,
                      currentHomework.isOverdue && styles.homeworkStatusTextOverdue,
                      currentHomework.status === 'needs help' && styles.homeworkStatusTextNeedsHelp,
                    ]}>
                      {currentHomework.isOverdue ? t('overdue') : 
                       currentHomework.status === 'needs help' ? t('Needs Help') : 
                       t('pending')}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
              <MaterialCommunityIcons 
                name="arrow-right" 
                size={20} 
                color={currentHomework ? (currentHomework.isOverdue ? theme.error : theme.warning) : theme.secondaryGreen}
                style={styles.actionIcon}
              />
            </View>
            
            <View style={styles.progressContent}>
              {/* Show homework details if there's pending homework */}
              {currentHomework && (
                <View style={styles.homeworkSection}>
                  <View style={styles.homeworkTypeRow}>
                    <Text style={styles.homeworkTypeLabel}>
                      {currentHomework.type === 'practice' ? t('practice') :
                       currentHomework.type === 'memorize' ? t('memorize') :
                       currentHomework.type === 'review' ? t('review') : currentHomework.type}
                    </Text>
                    <Text style={styles.homeworkSubjectLabel}>
                      {currentHomework.lesson.type === 'Quran' ? t('quranMemorization') : t('arabicReading')}
                    </Text>
                  </View>
                  
                  {currentHomework.details && (
                    <Text style={styles.integratedHomeworkDetails}>
                      "{currentHomework.details}"
                    </Text>
                  )}
                  
                  {currentHomework.dueDate && (
                    <View style={styles.compactDueDate}>
                      <MaterialCommunityIcons 
                        name="calendar-clock" 
                        size={14} 
                        color={currentHomework.isOverdue ? theme.error : theme.muted}
                      />
                      <Text style={[
                        styles.compactDueDateText,
                        currentHomework.isOverdue && styles.compactDueDateTextOverdue
                      ]}>
                        {currentHomework.isOverdue ? 
                          `${t('wasdue')}: ${currentHomework.dueDate}` : 
                          `${t('due')}: ${currentHomework.dueDate}`
                        }
                      </Text>
                    </View>
                  )}
                </View>
              )}
              
              {/* Simplified progress display */}
              {studentData.lessons && studentData.lessons.length > 0 ? (
                <>
                  {/* Show Quran Progress if available */}
                  {currentQuranProgress && (
                    <View style={styles.lessonSection}>
                      <MaterialCommunityIcons 
                        name="book-open-variant" 
                        size={20} 
                        color={theme.secondaryGreen}
                        style={styles.lessonIcon}
                      />
                      <View style={styles.lessonContent}>
                        <Text style={styles.lessonType}>{t('quranMemorization')}</Text>
                        <Text style={styles.currentSurah}>
                          {currentQuranProgress.surahName}
                        </Text>
                        {currentQuranProgress.ayahRange && (
                          <Text style={styles.currentAyahRange}>
                            {t('verse')} {currentQuranProgress.ayahRange}
                          </Text>
                        )}
                        
                        {/* Quran Progress Bar */}
                        <View style={styles.quranProgressContainer}>
                          <View style={styles.progressBarContainer}>
                            <View 
                              style={[
                                styles.progressBarFill, 
                                { width: `${calculateQuranProgress()}%` }
                              ]} 
                            />
                          </View>
                          <Text style={styles.progressPercentage}>
                            {calculateQuranProgress()}% {t('completed')}
                          </Text>
                        </View>
                      </View>
                    </View>
                  )}

                  {/* Show Arabic Progress only if no Quran progress */}
                  {!currentQuranProgress && studentData.lessons.some(lesson => lesson.type === 'Arabic') && (() => {
                    const arabicProgress = getDetailedArabicProgress();
                    if (!arabicProgress) return null;
                    
                    return (
                    <View style={styles.lessonSection}>
                      <MaterialCommunityIcons 
                        name="alphabetical-variant" 
                        size={20} 
                        color={theme.secondaryGreen}
                        style={styles.lessonIcon}
                      />
                      <View style={styles.lessonContent}>
                        <Text style={styles.lessonType}>{t('arabicReading')}</Text>
                          
                          {/* Current Level and Lesson */}
                          <Text style={styles.arabicCurrentLesson}>
                            {arabicProgress.currentLevel}: {arabicProgress.currentLesson?.parentLabel || arabicProgress.currentLesson?.label}
                          </Text>
                          
                          {/* Arabic Example */}
                          {arabicProgress.currentLesson?.label && (
                            <Text style={styles.arabicExampleText}>
                              {arabicProgress.currentLesson.label.match(/\((.*?)\)/)?.[1] || ''}
                              </Text>
                          )}
                          
                          {/* Mini Progress Indicators */}
                          <View style={styles.arabicProgressRow}>
                            <Text style={styles.arabicLevelText}>
                              {arabicProgress.allComplete ? '✅ Ready for Quran' : `Learning ${arabicProgress.currentLevel}`}
                            </Text>
                            
                            <View style={styles.progressDots}>
                              {/* Show 5 dots for 5 main levels */}
                              {['letters', 'harakat', 'joiningLetters', 'words', 'sentences'].map((level, index) => {
                                const levelSubsteps = arabicProgress.stepGroups[level] || [];
                                const completedInLevel = levelSubsteps.filter(step => step.status === 'complete').length;
                                const totalInLevel = levelSubsteps.length;
                                const isLevelComplete = completedInLevel === totalInLevel && totalInLevel > 0;
                                const hasProgress = completedInLevel > 0;
                                
                                return (
                                  <View 
                                    key={level}
                                    style={[
                                      styles.progressDot,
                                      isLevelComplete && styles.progressDotComplete,
                                      hasProgress && !isLevelComplete && styles.progressDotCurrent
                                    ]} 
                                  />
                                );
                              })}
                              <Text style={styles.progressSummary}>
                                {arabicProgress.progressPercentage}%
                              </Text>
                      </View>
                    </View>
                        </View>
                      </View>
                    );
                  })()}

                  {/* If no Quran or Arabic lessons */}
                  {!currentQuranProgress && !studentData.lessons.some(lesson => lesson.type === 'Arabic') && (
                    <Text style={styles.noProgressText}>
                      {t('classesStartingSoon')}
                    </Text>
                  )}
                </>
              ) : (
                <Text style={styles.noProgressText}>
                  {t('classesStartingSoon')}
                </Text>
              )}
            </View>
          </View>
        </TouchableOpacity>

        {/* How They're Doing - Attendance */}
        <TouchableOpacity
          style={styles.cardTouchable}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('AttendanceDetail', { student: studentData })}
        >
          <View style={styles.simpleCard}>
            <View style={styles.simpleCardHeader}>
              <View style={{flexDirection: 'row', alignItems: 'center'}}>
                <MaterialCommunityIcons 
                  name="calendar-check" 
                  size={24} 
                  color={theme.primary}
                  style={{marginRight: 8}}
                />
                <Text style={styles.simpleCardTitle}>{t('attendanceRecord').replace('{name}', studentData.name)}</Text>
              </View>
              <MaterialCommunityIcons 
                name="arrow-right" 
                size={20} 
                color={theme.primary}
              />
            </View>
            <Text style={styles.simpleCardText}>
              {Object.entries(studentData.attendance || {}).length > 0 
                ? `${t('mostRecent')}: ${Object.entries(studentData.attendance)[0][1].status}` 
                : t('attendanceTrackingStarts')}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Behavior Score Card */}
        <TouchableOpacity
          style={styles.cardTouchable}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('BehaviorHistory', { student: studentData })}
        >
          <View style={styles.behaviorCard}>
            <View style={styles.simpleCardHeader}>
              <View style={{flexDirection: 'row', alignItems: 'center'}}>
                <MaterialCommunityIcons 
                  name="star-outline" 
                  size={24} 
                  color={theme.primary}
                  style={{marginRight: 8}}
                />
                <Text style={styles.simpleCardTitle}>Behavior Report</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <BehaviorScoreBadge 
                  score={studentData.behaviorScore ?? 100} 
                  size="small" 
                  showIcon={true}
                />
                <MaterialCommunityIcons 
                  name="arrow-right" 
                  size={20} 
                  color={theme.primary}
                  style={{ marginLeft: 8 }}
                />
              </View>
            </View>
            
            {/* Score Display */}
            <View style={styles.behaviorScoreSection}>
              <View style={styles.behaviorScoreCircle}>
                <Text style={[styles.behaviorScoreValue, { 
                  color: (studentData.behaviorScore ?? 100) >= 85 ? theme.success || '#22C55E' :
                         (studentData.behaviorScore ?? 100) >= 70 ? '#EAB308' :
                         (studentData.behaviorScore ?? 100) >= 51 ? '#F97316' : theme.error
                }]}>
                  {studentData.behaviorScore ?? 100}
                </Text>
                <Text style={styles.behaviorScoreMax}>/ 100</Text>
              </View>
              <View style={styles.behaviorStatusSection}>
                <Text style={[styles.behaviorStatusText, {
                  color: (studentData.behaviorScore ?? 100) >= 85 ? theme.success || '#22C55E' :
                         (studentData.behaviorScore ?? 100) >= 70 ? '#EAB308' :
                         (studentData.behaviorScore ?? 100) >= 51 ? '#F97316' : theme.error
                }]}>
                  {(getBehaviorStatus(studentData.behaviorScore ?? 100) || 'excellent').replace('_', ' ').toUpperCase()}
                </Text>
                <Text style={styles.behaviorMonthLabel}>This Month</Text>
              </View>
            </View>

            {/* Suspension Warning */}
            {(studentData.behaviorScore ?? 100) <= 50 && (
              <View style={styles.suspensionWarning}>
                <MaterialCommunityIcons name="alert-octagon" size={20} color={theme.error} />
                <Text style={styles.suspensionWarningText}>
                  {studentData.suspendedUntil 
                    ? `Suspended until ${new Date(studentData.suspendedUntil).toLocaleDateString()}`
                    : 'Student is currently suspended. Please contact the school.'}
                </Text>
              </View>
            )}

            {/* Incidents Summary */}
            {behaviorSummary && behaviorSummary.totalIncidents > 0 && (
              <View style={styles.incidentsSummary}>
                <Text style={styles.incidentsSummaryTitle}>
                  {behaviorSummary.totalIncidents} incident{behaviorSummary.totalIncidents !== 1 ? 's' : ''} this month
                </Text>
                {Object.entries(behaviorSummary.breakdown || {}).slice(0, 3).map(([cat, data]) => (
                  <View key={cat} style={styles.incidentRow}>
                    <Text style={styles.incidentCategory}>{data.label}</Text>
                    <Text style={[styles.incidentPoints, { color: theme.error }]}>-{data.totalPoints}</Text>
                  </View>
                ))}
                {Object.keys(behaviorSummary.breakdown || {}).length > 3 && (
                  <Text style={styles.viewMoreText}>Tap to view all incidents →</Text>
                )}
              </View>
            )}

            {/* Perfect Behavior Message */}
            {(!behaviorSummary || behaviorSummary.totalIncidents === 0) && (
              <View style={styles.perfectBehavior}>
                <MaterialCommunityIcons name="trophy" size={24} color={theme.success || '#22C55E'} />
                <Text style={styles.perfectBehaviorText}>
                  Perfect behavior this month! 🌟
                </Text>
              </View>
            )}
          </View>
        </TouchableOpacity>

      </ScrollView>

      {/* Help Modal */}
      <Modal
        visible={showHelpModal}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowHelpModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>📚 How to Help at Home</Text>
              <TouchableOpacity 
                onPress={() => setShowHelpModal(false)}
                style={styles.modalCloseButton}
              >
                <MaterialCommunityIcons name="close" size={20} color={theme.muted} />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
              <View style={styles.tipContainer}>
                <Text style={styles.tipText}>
                  📖 <Text style={styles.tipBold}>Read together daily</Text> - Even 10-15 minutes makes a big difference!
                </Text>
              </View>

              <View style={styles.tipContainer}>
                <Text style={styles.tipText}>
                  🎯 <Text style={styles.tipBold}>Practice little and often</Text> - Short, frequent sessions work better than long ones
                </Text>
              </View>

              <View style={styles.tipContainer}>
                <Text style={styles.tipText}>
                  🌟 <Text style={styles.tipBold}>Celebrate small wins</Text> - Praise effort and progress, not just perfection
                </Text>
              </View>

              <View style={styles.tipContainer}>
                <Text style={styles.tipText}>
                  🤲 <Text style={styles.tipBold}>Be patient and encouraging</Text> - Learning takes time, and every child progresses differently
                </Text>
              </View>

              <View style={styles.tipContainer}>
                <Text style={styles.tipText}>
                  📱 <Text style={styles.tipBold}>Stay in touch with the teacher</Text> - Ask about specific areas to focus on at home
                </Text>
              </View>

              <View style={styles.tipContainer}>
                <Text style={styles.tipText}>
                  🕰️ <Text style={styles.tipBold}>Create a routine</Text> - Same time, same place helps build good study habits
                </Text>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default ParentStudentDetail; 