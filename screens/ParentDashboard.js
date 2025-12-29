import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, BackHandler, Modal } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useFocusEffect } from '@react-navigation/native';
import { getStudentById, getAllAnnouncements } from '../firebase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';


const ParentDashboard = ({ navigation, route }) => {
  const { familyCode: paramsFamilyCode } = route?.params || {};
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [students, setStudents] = useState(route?.params?.students || []);
  const [familyCode, setFamilyCode] = useState(paramsFamilyCode || '');
  
  // Announcements state
  const [announcements, setAnnouncements] = useState([]);
  const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);

  // Load family code and students if not provided in route params
  useEffect(() => {
    const loadFamilyData = async () => {
      try {
        // If we have students from route params, store the family code
        if (paramsFamilyCode && students.length > 0) {
          await AsyncStorage.setItem('@family_code', paramsFamilyCode);
          return; // We already have data from params
        }
        
        // Only load if we don't have family code or students
        if (!familyCode || students.length === 0) {
          // Try to get family code from AsyncStorage
          const storedFamilyCode = await AsyncStorage.getItem('@family_code');
          if (storedFamilyCode && (!familyCode || familyCode !== storedFamilyCode)) {
            setFamilyCode(storedFamilyCode);
            
            // Query students with this family code
            const studentsRef = collection(db, 'students');
            const q = query(studentsRef, where('familyCode', '==', storedFamilyCode));
            const querySnapshot = await getDocs(q);
            
            const studentsData = querySnapshot.docs.map(doc => ({
              id: doc.id,
              ...doc.data()
            }));
            
            // Only set students if we got data and don't already have students
            if (studentsData.length > 0) {
              setStudents(studentsData);
            }
          }
        }
      } catch (error) {
        console.warn('Failed to load family data:', error.message);
      }
    };

    loadFamilyData();
  }, []); // Keep empty dependency to run only once on mount

  // Prevent back navigation
  useEffect(() => {
    const backAction = () => {
      // Return true to prevent default back action
      return true;
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);

    return () => backHandler.remove();
  }, []);

  // Load announcements for parents
  const loadAnnouncements = useCallback(async () => {
    try {
      // Fetch announcements for 'parents' audience (includes 'both')
      const parentAnnouncements = await getAllAnnouncements('parents');
      setAnnouncements(parentAnnouncements);
    } catch (error) {
      console.warn('Failed to load announcements:', error.message);
    }
  }, []);

  // Refresh students data and announcements when screen is focused
  useFocusEffect(
    useCallback(() => {
      const loadStudentsData = async () => {
        try {
          // Only refresh if we have students to refresh
          if (students.length > 0) {
            const results = await Promise.allSettled(
              students.map(student => getStudentById(student.id))
            );
            const updatedStudents = results
              .filter(result => result.status === 'fulfilled' && result.value)
              .map(result => result.value);

            // Log any failed fetches
            results.forEach((result, index) => {
              if (result.status === 'rejected') {
                console.warn(`Failed to refresh student ${students[index]?.id}:`, result.reason?.message);
              }
            });

            // Only update if we got valid data
            if (updatedStudents.length > 0) {
              setStudents(updatedStudents);
            }
          }
        } catch (error) {
          console.warn('Failed to refresh students data:', error.message);
        }
      };
      loadStudentsData();
      loadAnnouncements();
    }, [students, loadAnnouncements])
  );

  // Islamic date helper function (simplified Hijri conversion) - memoized to prevent recalculation
  const islamicDate = useMemo(() => {
    const today = new Date();
    const gregorianDay = today.getDate();
    const gregorianMonth = today.toLocaleDateString('en-US', { month: 'long' });
    const gregorianYear = today.getFullYear();

    // Simplified Hijri date approximation (deterministic calculation)
    const hijriMonths = [
      'Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani',
      'Jumada al-Awwal', 'Jumada al-Thani', 'Rajab', 'Shaban',
      'Ramadan', 'Shawwal', 'Dhul Qadah', 'Dhul Hijjah'
    ];

    // More accurate Hijri approximation based on Gregorian date
    const islamicEpoch = new Date(622, 6, 16); // July 16, 622 CE
    const daysSinceEpoch = Math.floor((today - islamicEpoch) / (1000 * 60 * 60 * 24));

    // Islamic year is approximately 354.37 days
    const approximateHijriYear = Math.floor(daysSinceEpoch / 354.37) + 1;

    // Deterministic month calculation based on current date
    const daysInYear = daysSinceEpoch % 354.37;
    const monthIndex = Math.floor(daysInYear / 29.53) % 12;
    const hijriDay = Math.floor(daysInYear % 29.53) + 1;

    return {
      gregorian: `${gregorianDay} ${gregorianMonth} ${gregorianYear}`,
      hijri: `${hijriDay} ${hijriMonths[monthIndex]} ${Math.floor(approximateHijriYear)} AH`,
      weekday: today.toLocaleDateString('en-US', { weekday: 'long' })
    };
  }, []);

  const getLatestProgress = (student) => {
    if (!student.lessons || student.lessons.length === 0) {
      return { type: t('noLessonsRecorded'), content: null, hasHomework: false };
    }

    // Sort lessons by date (most recent first)
    const sortedLessons = [...student.lessons].sort((a, b) => {
      const dateA = a.date instanceof Date ? a.date : new Date(a.date.seconds * 1000);
      const dateB = b.date instanceof Date ? b.date : new Date(b.date.seconds * 1000);
      return dateB - dateA;
    });

    // First, check for pending homework (not completed)
    const pendingHomework = sortedLessons.find(lesson => 
      lesson.homework && 
      lesson.homework.status && 
      lesson.homework.status !== 'completed'
    );

    if (pendingHomework) {
      // Show homework information
      const dueDate = pendingHomework.homework.dueDate;
      const dueDateString = dueDate ? 
        (dueDate.seconds ? 
          new Date(dueDate.seconds * 1000).toLocaleDateString() : 
          new Date(dueDate).toLocaleDateString()
        ) : null;

      const homeworkContent = formatHomeworkContent(pendingHomework);

      return {
        type: pendingHomework.type,
        content: homeworkContent,
        hasHomework: true,
        homeworkStatus: pendingHomework.homework.status || 'pending',
        dueDate: dueDateString,
        homeworkDetails: pendingHomework.homework.details,
        homeworkType: pendingHomework.homework.type
      };
    }

    // If no pending homework, show latest lesson (could be completed homework or regular lesson)
    const latestLesson = sortedLessons[0];
    
    // Enhanced content formatting for better readability
    let enhancedContent = latestLesson.content;
    
    if (latestLesson.type === 'Quran') {
      // Add Arabic names for Quran surahs
      const surahMatch = latestLesson.content.match(/Surah\s+([^,]+)/i);
      if (surahMatch) {
        const surahName = surahMatch[1].trim();
        const arabicName = getArabicSurahName(surahName);
        enhancedContent = latestLesson.content.replace(
          `Surah ${surahName}`, 
          arabicName
        );
      }
    } else if (latestLesson.type === 'Arabic') {
      // Simplify Arabic lesson content for parents
      enhancedContent = simplifyArabicContent(latestLesson.content);
    }

    return {
      type: latestLesson.type,
      content: enhancedContent,
      hasHomework: latestLesson.homework ? true : false,
      homeworkStatus: latestLesson.homework?.status || null,
      isCompletedHomework: latestLesson.homework?.status === 'completed'
    };
  };

  // Format homework content for parent display
  const formatHomeworkContent = (lesson) => {
    const homeworkTypeLabels = {
      'practice': t('practice'),
      'memorize': t('memorize'), 
      'review': t('review')
    };

    const typeLabel = homeworkTypeLabels[lesson.homework.type] || lesson.homework.type;
    
    if (lesson.type === 'Quran') {
      const surahMatch = lesson.content.match(/Surah\s+([^,]+)/i);
      if (surahMatch) {
        const surahName = surahMatch[1].trim();
        const arabicName = getArabicSurahName(surahName);
        return `${typeLabel}: ${arabicName}`;
      }
    } else if (lesson.type === 'Arabic') {
      return `${typeLabel}: ${simplifyArabicContent(lesson.content)}`;
    }

    return `${typeLabel}: ${lesson.homework.details}`;
  };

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

  // Simplify Arabic lesson content for better parent understanding
  const simplifyArabicContent = (content) => {
    // Convert technical terms to simple descriptions
    const simplifications = [
      { from: /letters/gi, to: t('letters') },
      { from: /harakat/gi, to: t('vowelMarks') },
      { from: /joining letters/gi, to: t('connectingLetters') },
      { from: /words/gi, to: t('words') },
      { from: /sentences/gi, to: t('sentences') },
      { from: /complete/gi, to: t('completed') },
      { from: /passed/gi, to: t('completed') },
      { from: /needs help/gi, to: t('needsPractice') },
      { from: /in progress/gi, to: t('learning') }
    ];

    let simplified = content;
    simplifications.forEach(({ from, to }) => {
      simplified = simplified.replace(from, to);
    });

    return simplified;
  };

  const getAttendanceStats = (attendance) => {
    if (!attendance) return { present: 0, total: 0, percentage: 0 };

    const records = Object.values(attendance);
    const total = records.length;
    const present = records.filter(record => record.status === 'present').length;
    const percentage = total > 0 ? (present / total) * 100 : 0;

    return { present, total, percentage };
  };

  // Check if homework is overdue
  const isHomeworkOverdue = (dueDate) => {
    if (!dueDate) return false;
    const today = new Date();
    const due = new Date(dueDate);
    today.setHours(0, 0, 0, 0);
    due.setHours(0, 0, 0, 0);
    return due < today;
  };

  const dateInfo = islamicDate;

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
    },
    scrollContainer: {
      paddingTop: 60,
      paddingBottom: 30,
      paddingHorizontal: 20,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 20,
    },
    welcomeText: {
      fontSize: 24,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      flex: 1,
    },
    
    // Islamic Date Section Styles
    dateSection: {
      backgroundColor: theme.card,
      marginBottom: 24,
      padding: 16,
      borderRadius: 16,
      borderLeftWidth: 4,
      borderLeftColor: theme.secondaryGreen,
    },
    dateHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },
    dateTitle: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
      marginLeft: 8,
      flex: 1,
    },
    announcementButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.background,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    announcementBadge: {
      position: 'absolute',
      top: -2,
      right: -2,
      backgroundColor: theme.error,
      borderRadius: 10,
      minWidth: 18,
      height: 18,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    announcementBadgeText: {
      color: '#fff',
      fontSize: 10,
      fontFamily: 'IBMPlexSans_700Bold',
    },
    gregorianDate: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 4,
    },
    hijriDate: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginBottom: 2,
    },
    weekday: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.secondaryGreen,
    },

    // Section Title
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },
    sectionTitle: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
      marginLeft: 8,
    },
    
    // Compact student card design
    card: {
      backgroundColor: theme.card,
      padding: 16,
      borderRadius: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: theme.border,
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    studentNameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    studentName: {
      fontSize: 17,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
    },
    studentAge: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginLeft: 8,
    },
    attendanceBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.background,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
    },
    attendanceText: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.secondaryGreen,
      marginLeft: 4,
    },
    
    // Compact progress section
    progressSection: {
      padding: 12,
      borderRadius: 10,
      backgroundColor: theme.background,
    },
    progressHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    progressLabel: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    homeworkBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
    },
    homeworkBadgeText: {
      fontSize: 10,
      fontFamily: 'IBMPlexSans_600SemiBold',
      textTransform: 'uppercase',
    },
    progressContent: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    progressText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_500Medium',
      color: theme.primary,
      flex: 1,
      marginLeft: 8,
    },
    dueDateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 8,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    dueDateText: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginLeft: 6,
    },
    overdueText: {
      color: theme.error,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },

    // Arrow indicator
    cardArrow: {
      position: 'absolute',
      right: 16,
      top: '50%',
      marginTop: -10,
    },

    // Empty state
    emptyState: {
      alignItems: 'center',
      paddingVertical: 60,
      paddingHorizontal: 20,
      backgroundColor: theme.card,
      borderRadius: 16,
    },
    emptyTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginTop: 16,
      marginBottom: 8,
      textAlign: 'center',
    },
    emptySubtitle: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      lineHeight: 22,
    },

    // Announcement Modal Styles
    announcementModalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    announcementModalContent: {
      backgroundColor: theme.card,
      borderRadius: 20,
      width: '92%',
      maxWidth: 450,
      maxHeight: '80%',
      shadowColor: '#000',
      shadowOpacity: 0.25,
      shadowOffset: { width: 0, height: 4 },
      shadowRadius: 12,
      elevation: 8,
    },
    announcementModalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    announcementModalTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
    },
    announcementModalCloseButton: {
      padding: 8,
      borderRadius: 20,
      backgroundColor: theme.background,
    },
    announcementModalBody: {
      maxHeight: 400,
    },
    emptyAnnouncementsContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 40,
    },
    emptyAnnouncementsTitle: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginTop: 12,
      marginBottom: 4,
    },
    emptyAnnouncementsText: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      paddingHorizontal: 20,
    },
    announcementItem: {
      backgroundColor: theme.background,
      borderRadius: 12,
      padding: 14,
      borderLeftWidth: 4,
    },
    announcementItemHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 8,
    },
    announcementItemTitle: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      flex: 1,
    },
    announcementItemMessage: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      lineHeight: 19,
      marginBottom: 10,
      opacity: 0.85,
    },
    announcementItemFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    audienceBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 10,
    },
    audienceBadgeText: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    announcementItemDate: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
  });

  return (
    <View style={styles.container}>
      <ScrollView 
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <Text style={styles.welcomeText}>{t('welcome')}</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Settings')}>
            <MaterialCommunityIcons name="cog-outline" size={24} color={theme.muted} />
          </TouchableOpacity>
        </View>

        {/* Islamic Date Section */}
        <View style={styles.dateSection}>
          <View style={styles.dateHeader}>
            <MaterialCommunityIcons name="calendar-today" size={18} color={theme.secondaryGreen} />
            <Text style={styles.dateTitle}>Today's Date</Text>
            <TouchableOpacity 
              style={styles.announcementButton}
              onPress={() => setAnnouncementModalVisible(true)}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="bell-outline" size={20} color={theme.secondaryGreen} />
              {announcements.length > 0 && (
                <View style={styles.announcementBadge}>
                  <Text style={styles.announcementBadgeText}>
                    {announcements.length > 9 ? '9+' : announcements.length}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
          <Text style={styles.gregorianDate}>{dateInfo.gregorian}</Text>
          <Text style={styles.hijriDate}>{dateInfo.hijri}</Text>
          <Text style={styles.weekday}>{dateInfo.weekday}</Text>
        </View>

        {/* Children Section */}
        <View style={styles.sectionHeader}>
          <MaterialCommunityIcons name="account-group-outline" size={20} color={theme.muted} />
          <Text style={styles.sectionTitle}>My Children</Text>
        </View>

        {students.map((student) => {
          const latestProgress = getLatestProgress(student);
          const attendanceStats = getAttendanceStats(student.attendance);
          const hasPendingHomework = latestProgress.hasHomework && latestProgress.homeworkStatus !== 'completed';
          
          return (
            <TouchableOpacity 
              key={student.id} 
              style={[
                styles.card,
                hasPendingHomework && {
                  borderLeftWidth: 4,
                  borderLeftColor: isHomeworkOverdue(latestProgress.dueDate) ? theme.error : theme.warning,
                  borderWidth: 0,
                }
              ]}
              onPress={() => navigation.navigate('ParentStudentDetail', { student })}
              activeOpacity={0.7}
            >
              {/* Card Header - Name and Attendance */}
              <View style={styles.cardHeader}>
                <View style={styles.studentNameRow}>
                  <Text style={styles.studentName}>{student.name}</Text>
                  <Text style={styles.studentAge}>{t('age')} {student.age}</Text>
                </View>
                <View style={styles.attendanceBadge}>
                  <MaterialCommunityIcons name="check-circle-outline" size={14} color={theme.secondaryGreen} />
                  <Text style={styles.attendanceText}>
                    {attendanceStats.percentage.toFixed(0)}%
                  </Text>
                </View>
              </View>

              {/* Progress Section */}
              <View style={styles.progressSection}>
                <View style={styles.progressHeader}>
                  <Text style={styles.progressLabel}>
                    {hasPendingHomework ? t('currentHomework') : t('currentLearning')}
                  </Text>
                  {latestProgress.hasHomework && (
                    <View style={[
                      styles.homeworkBadge,
                      { backgroundColor: latestProgress.isCompletedHomework 
                          ? theme.success + '20' 
                          : theme.warning + '20' 
                      }
                    ]}>
                      <Text style={[
                        styles.homeworkBadgeText,
                        { color: latestProgress.isCompletedHomework ? theme.success : theme.warning }
                      ]}>
                        {latestProgress.isCompletedHomework ? t('completed') : t('homework')}
                      </Text>
                    </View>
                  )}
                </View>

                {latestProgress.content ? (
                  <>
                    <View style={styles.progressContent}>
                      <MaterialCommunityIcons 
                        name={hasPendingHomework 
                          ? 'book-education' 
                          : latestProgress.type === 'Quran' 
                            ? 'book-open-variant' 
                            : 'alphabetical-variant'
                        }
                        size={18}
                        color={hasPendingHomework
                          ? (isHomeworkOverdue(latestProgress.dueDate) ? theme.error : theme.warning)
                          : theme.secondaryGreen
                        }
                      />
                      <Text style={styles.progressText} numberOfLines={2}>
                        {latestProgress.content}
                      </Text>
                    </View>
                    
                    {/* Due date for pending homework */}
                    {hasPendingHomework && latestProgress.dueDate && (
                      <View style={styles.dueDateRow}>
                        <MaterialCommunityIcons 
                          name="calendar-clock" 
                          size={14} 
                          color={isHomeworkOverdue(latestProgress.dueDate) ? theme.error : theme.muted} 
                        />
                        <Text style={[
                          styles.dueDateText,
                          isHomeworkOverdue(latestProgress.dueDate) && styles.overdueText
                        ]}>
                          {isHomeworkOverdue(latestProgress.dueDate) 
                            ? `${t('overdue')}: ${latestProgress.dueDate}`
                            : `${t('due')}: ${latestProgress.dueDate}`
                          }
                        </Text>
                      </View>
                    )}
                    
                    {/* Completed homework indicator */}
                    {latestProgress.isCompletedHomework && (
                      <View style={styles.dueDateRow}>
                        <MaterialCommunityIcons name="check-circle" size={14} color={theme.success} />
                        <Text style={[styles.dueDateText, { color: theme.success }]}>
                          {t('homeworkCompleted')}
                        </Text>
                      </View>
                    )}
                  </>
                ) : (
                  <View style={styles.progressContent}>
                    <MaterialCommunityIcons name="school-outline" size={18} color={theme.muted} />
                    <Text style={[styles.progressText, { color: theme.muted }]}>
                      {t('classesStartingSoon')}
                    </Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
        
        {students.length === 0 && (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons 
              name="account-group" 
              size={56} 
              color={theme.secondaryGreen} 
            />
            <Text style={styles.emptyTitle}>{t('welcomeFamilyDashboard')}</Text>
            <Text style={styles.emptySubtitle}>
              {t('childrenWillAppear')}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Announcements Modal */}
      <Modal
        visible={announcementModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAnnouncementModalVisible(false)}
      >
        <View style={styles.announcementModalOverlay}>
          <View style={styles.announcementModalContent}>
            <View style={styles.announcementModalHeader}>
              <Text style={styles.announcementModalTitle}>Announcements</Text>
              <TouchableOpacity 
                style={styles.announcementModalCloseButton}
                onPress={() => setAnnouncementModalVisible(false)}
              >
                <MaterialCommunityIcons name="close" size={20} color={theme.primary} />
              </TouchableOpacity>
            </View>
            
            <ScrollView 
              style={styles.announcementModalBody} 
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: 20, flexGrow: 1 }}
            >
              {announcements.length === 0 ? (
                <View style={styles.emptyAnnouncementsContainer}>
                  <MaterialCommunityIcons name="bell-off-outline" size={48} color={theme.muted} />
                  <Text style={styles.emptyAnnouncementsTitle}>No Announcements</Text>
                  <Text style={styles.emptyAnnouncementsText}>
                    There are no announcements at this time
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 12 }}>
                  {announcements.map((announcement) => (
                    <View 
                      key={announcement.id} 
                      style={[styles.announcementItem, { 
                        borderLeftColor: announcement.priority === 'urgent' ? theme.error : 
                                       announcement.priority === 'high' ? '#FFA500' : 
                                       theme.secondaryGreen
                      }]}
                    >
                      <View style={styles.announcementItemHeader}>
                        <MaterialCommunityIcons 
                          name={announcement.priority === 'urgent' ? 'alert-circle' : 
                                announcement.priority === 'high' ? 'alert' : 'information'} 
                          size={18} 
                          color={announcement.priority === 'urgent' ? theme.error : 
                                 announcement.priority === 'high' ? '#FFA500' : 
                                 theme.secondaryGreen} 
                        />
                        <Text style={styles.announcementItemTitle}>
                          {announcement.title}
                        </Text>
                      </View>
                      
                      <Text style={styles.announcementItemMessage}>
                        {announcement.message}
                      </Text>
                      
                      <View style={styles.announcementItemFooter}>
                        <View style={[styles.audienceBadge, { 
                          backgroundColor: announcement.audience === 'both' ? '#9C27B0' + '20' : theme.secondaryGreen + '20'
                        }]}>
                          <MaterialCommunityIcons 
                            name={announcement.audience === 'both' ? 'account-group' : 'account-child'} 
                            size={12} 
                            color={announcement.audience === 'both' ? '#9C27B0' : theme.secondaryGreen} 
                          />
                          <Text style={[styles.audienceBadgeText, { 
                            color: announcement.audience === 'both' ? '#9C27B0' : theme.secondaryGreen
                          }]}>
                            {announcement.audience === 'both' ? 'Everyone' : 'Parents'}
                          </Text>
                        </View>
                        <Text style={styles.announcementItemDate}>
                          {new Date(announcement.createdAt).toLocaleDateString()}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default ParentDashboard;
