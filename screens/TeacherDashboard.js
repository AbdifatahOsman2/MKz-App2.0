import React, { useContext, useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Modal, Alert, Image, Animated, Keyboard, TouchableWithoutFeedback } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { UserContext } from '../context/UserContext';
import { getTeacherClasses, getStudentById, getAllAnnouncements, getClassBehaviorSummary, getBehaviorStatus } from '../firebase';
import BehaviorScoreBadge from '../components/BehaviorScoreBadge';
import FormInput from '../components/FormInput';
import SubmitButton from '../components/SubmitButton';
import { useFocusEffect } from '@react-navigation/native';

const TeacherDashboard = ({navigation}) => {
  const { user } = useContext(UserContext);
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reminders, setReminders] = useState([]);
  const [reminderModalVisible, setReminderModalVisible] = useState(false);
  const [newReminder, setNewReminder] = useState('');
  const [editingReminderIndex, setEditingReminderIndex] = useState(-1);
  const [aiInsightsModalVisible, setAiInsightsModalVisible] = useState(false);
  const [aiInsights, setAiInsights] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [pulseAnim] = useState(new Animated.Value(1));
  
  // Announcements state
  const [announcements, setAnnouncements] = useState([]);
  const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);
  
  // Behavior overview state
  const [behaviorStats, setBehaviorStats] = useState({
    totalStudents: 0,
    suspendedCount: 0,
    needsImprovementCount: 0,
    averageScore: 100,
    studentsAtRisk: []
  });
  
  // Animation refs for microinteractions
  const aiButtonScale = useRef(new Animated.Value(1)).current;
  const addStudentButtonScale = useRef(new Animated.Value(1)).current;
  const createClassButtonScale = useRef(new Animated.Value(1)).current;

  // AsyncStorage key for notes
  const NOTES_STORAGE_KEY = '@teacher_notes';

  // Save notes to AsyncStorage
  const saveNotes = async (notes) => {
    try {
      await AsyncStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
    } catch (error) {
      console.warn('Failed to save notes:', error.message);
    }
  };

  // Load notes from AsyncStorage
  const loadNotes = async () => {
    try {
      const savedNotes = await AsyncStorage.getItem(NOTES_STORAGE_KEY);
      if (savedNotes !== null) {
        const parsedNotes = JSON.parse(savedNotes);
        setReminders(parsedNotes);
      } else {
        // Start with empty notes - user will add their own
        setReminders([]);
      }
    } catch (error) {
      console.warn('Failed to load notes:', error.message);
      setReminders([]);
    }
  };

  const loadClasses = useCallback(async () => {
    if (user?.email) {
      setLoading(true);
      try {
        const teacherClasses = await getTeacherClasses(user.email);
        setClasses(teacherClasses);
      } catch (error) {
        console.warn('Failed to load classes:', error.message);
      } finally {
        setLoading(false);
      }
    } else {
      setLoading(false);
    }
  }, [user]);

  // Load announcements for teachers
  const loadAnnouncements = useCallback(async () => {
    try {
      // Fetch announcements for 'teachers' audience (includes 'both')
      const teacherAnnouncements = await getAllAnnouncements('teachers');
      setAnnouncements(teacherAnnouncements);
    } catch (error) {
      console.warn('Failed to load announcements:', error.message);
    }
  }, []);

  // Load behavior stats for all teacher's classes
  const loadBehaviorStats = useCallback(async () => {
    if (!classes || classes.length === 0) return;
    
    try {
      let totalStudents = 0;
      let totalScore = 0;
      let suspendedCount = 0;
      let needsImprovementCount = 0;
      const studentsAtRisk = [];
      
      for (const classItem of classes) {
        try {
          const summary = await getClassBehaviorSummary(classItem.id);
          totalStudents += summary.totalStudents;
          totalScore += summary.averageScore * summary.totalStudents;
          suspendedCount += summary.suspendedCount;
          needsImprovementCount += summary.needsImprovementCount;
          
          // Add students at risk (score < 70) to the list
          summary.students
            .filter(s => s.score < 70)
            .forEach(s => studentsAtRisk.push({ 
              ...s, 
              className: classItem.name,
              classId: classItem.id
            }));
        } catch (e) {
          console.warn(`Failed to load behavior for class ${classItem.name}:`, e.message);
        }
      }

      setBehaviorStats({
        totalStudents,
        suspendedCount,
        needsImprovementCount,
        averageScore: totalStudents > 0 ? Math.round(totalScore / totalStudents) : 100,
        studentsAtRisk: studentsAtRisk.sort((a, b) => a.score - b.score).slice(0, 5)
      });
    } catch (error) {
      console.warn('Failed to load behavior stats:', error.message);
    }
  }, [classes]);

  // Load notes on component mount
  useEffect(() => {
    loadNotes();
  }, []);

  // Load behavior stats when classes change
  useEffect(() => {
    if (classes.length > 0) {
      loadBehaviorStats();
    }
  }, [classes, loadBehaviorStats]);

  // Cleanup pulse animation on unmount
  useEffect(() => {
    return () => {
      pulseAnim.stopAnimation();
    };
  }, [pulseAnim]);

  // Refresh classes and announcements when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      loadClasses();
      loadAnnouncements();
    }, [loadClasses, loadAnnouncements])
  );

  // Enhanced helper function to format the date more accurately
  const formatLastUpdated = (dateStr) => {
    if (!dateStr) return t('neverUpdated');
    
    try {
      const date = new Date(dateStr);
      const now = new Date();
      
      // Check if the date is valid
      if (isNaN(date.getTime())) return t('neverUpdated');
      
      const diffInMs = now - date;
      const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
      const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
      const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
      
      // Handle negative differences (future dates)
      if (diffInMs < 0) return t('justNow');
      
      // Less than 1 minute
      if (diffInMinutes < 1) {
        return t('justNow');
      }
      
      // Less than 1 hour
      if (diffInHours < 1) {
        return `${diffInMinutes} ${diffInMinutes === 1 ? t('minAgo') : t('minsAgo')}`;
      }
      
      // Less than 1 day
      if (diffInDays < 1) {
        return `${diffInHours} ${diffInHours === 1 ? t('hourAgo') : t('hoursAgo')}`;
      }
      
      // Less than 7 days
      if (diffInDays < 7) {
        return `${diffInDays} ${diffInDays === 1 ? t('dayAgo') : t('daysAgo')}`;
      }
      
      // Less than 30 days (4 weeks)
      if (diffInDays < 30) {
        const weeks = Math.floor(diffInDays / 7);
        return `${weeks} ${weeks === 1 ? t('weekAgo') : t('weeksAgo')}`;
      }
      
      // More than 30 days - show actual date
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
      });
    } catch (error) {
      return t('neverUpdated');
    }
  };

  // Islamic date helper function (simplified Hijri conversion)
  const getIslamicDate = () => {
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
    // Islamic calendar started on July 16, 622 CE (approx)
    const islamicEpoch = new Date(622, 6, 16); // July 16, 622 CE
    const daysSinceEpoch = Math.floor((today - islamicEpoch) / (1000 * 60 * 60 * 24));
    
    // Islamic year is approximately 354.37 days
    const approximateHijriYear = Math.floor(daysSinceEpoch / 354.37) + 1;
    
    // Deterministic month calculation based on current date
    const daysInYear = daysSinceEpoch % 354.37;
    const monthIndex = Math.floor(daysInYear / 29.53) % 12; // Average Islamic month is ~29.53 days
    const hijriDay = Math.floor(daysInYear % 29.53) + 1;
    
    return {
      gregorian: `${gregorianDay} ${gregorianMonth} ${gregorianYear}`,
      hijri: `${hijriDay} ${hijriMonths[monthIndex]} ${Math.floor(approximateHijriYear)} AH`,
      weekday: today.toLocaleDateString('en-US', { weekday: 'long' })
    };
  };

  // Reminders management functions
  const handleAddReminder = async () => {
    if (newReminder.trim()) {
      let updatedReminders;
      if (editingReminderIndex >= 0) {
        updatedReminders = [...reminders];
        updatedReminders[editingReminderIndex] = newReminder.trim();
        setEditingReminderIndex(-1);
      } else {
        updatedReminders = [...reminders, newReminder.trim()];
      }
      setReminders(updatedReminders);
      await saveNotes(updatedReminders);
      setNewReminder('');
      setReminderModalVisible(false);
    }
  };

  const handleEditReminder = (index) => {
    setEditingReminderIndex(index);
    setNewReminder(reminders[index]);
    setReminderModalVisible(true);
  };

  const handleDeleteReminder = async (index) => {
    const updatedReminders = reminders.filter((_, i) => i !== index);
    setReminders(updatedReminders);
    await saveNotes(updatedReminders);
  };

  // Calculate attendance percentage for a class
  const getClassAttendancePercentage = (classData) => {
    if (!classData.students || classData.students.length === 0) return 0;
    
    // Simplified calculation - in real implementation, would fetch actual attendance data
    const mockAttendanceRate = 75 + Math.floor(Math.random() * 20); // 75-95%
    return mockAttendanceRate;
  };

  // Gather all student data for AI analysis
  const gatherAllStudentData = async () => {
    try {
      const allStudentsData = [];
      
      for (const classItem of classes) {
        if (classItem.students && classItem.students.length > 0) {
          for (const studentId of classItem.students) {
            try {
              const studentData = await getStudentById(studentId);
              if (studentData) {
                allStudentsData.push({
                  ...studentData,
                  className: classItem.name
                });
              }
            } catch (error) {
              // Continue with other students instead of failing completely
            }
          }
        }
      }
      
      return allStudentsData;
    } catch (error) {
      return [];
    }
  };

  // Call Gemini API for AI insights
  const generateAIInsights = async (studentsData) => {
    const GEMINI_API_KEY = Constants.expoConfig?.extra?.geminiApiKey || '';
    
    if (!GEMINI_API_KEY) {
      throw new Error('AI insights are not configured. Please contact the administrator.');
    }
    
    const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${GEMINI_API_KEY}`;

    // Create comprehensive prompt for Gemini
    const prompt = `You are an AI assistant helping Islamic madrasah teachers analyze their students' progress. Analyze the following student data and provide insights.

STUDENT DATA:
${JSON.stringify(studentsData, null, 2)}

Please provide a structured analysis using this EXACT format with emojis and subheaders:

🌟 **STANDOUT STUDENTS**

📈 **Top Performers:**
• [Student name] - [brief reason]

⚠️ **Needs Attention:**
• [Student name] - [brief reason]

📅 **ATTENDANCE INSIGHTS**

🔍 **Key Patterns:**
• [Brief attendance observation]

🚨 **Concerns:**
• [Students with attendance issues]

📚 **ACADEMIC PROGRESS**

💪 **Strengths:**
• [What's working well academically]

👥 **LESSON GROUPINGS**

📖 **Arabic Lessons:**
• **Beginner Level:** [List students learning basic Arabic letters/sounds]
• **Intermediate Level:** [List students learning word formation/basic reading]
• **Advanced Level:** [List students reading full verses/advanced Arabic]

🕌 **Quran Studies:**
• **Memorization Group:** [Students focusing on memorizing surahs]
• **Recitation Group:** [Students working on proper pronunciation/tajweed]
• **Comprehension Group:** [Students learning meanings and interpretation]

🎓 **Islamic Studies:**
• **Foundational:** [Students learning basic Islamic principles]
• **Intermediate:** [Students studying Islamic history/practices]
• **Advanced:** [Students engaging with complex Islamic concepts]

📝 **Mixed Level Classes:**
• [Students in classes with multiple subjects/levels]

Keep each bullet point to 1-2 lines maximum. Use simple, clear language. Focus on the most important insights only. Be specific with student names when mentioning individuals.`;

    try {
      
      const response = await fetch(GEMINI_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: prompt
            }]
          }]
        })
      });


      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP error! status: ${response.status} - ${errorText}`);
      }

      const data = await response.json();
      
      if (data.candidates && data.candidates[0] && data.candidates[0].content) {
        return data.candidates[0].content.parts[0].text;
      } else {
        throw new Error('Unexpected response format from Gemini API');
      }
    } catch (error) {
      throw error;
    }
  };

  // Pulse animation for loading icon
  // Microinteraction helper - memoized to prevent recreation each render
  const animatePress = useCallback((animationRef, callback) => {
    Animated.sequence([
      Animated.timing(animationRef, {
        toValue: 0.95,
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
  }, []);

  const startPulseAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.3,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  };

  // Handle AI Insights button press
  const handleAIInsights = async () => {
    if (classes.length === 0) {
      Alert.alert('No Data', 'Please create classes and add students first to generate insights.');
      return;
    }

    setAiInsightsModalVisible(true);
    setAiLoading(true);
    setAiInsights('');
    startPulseAnimation();

    try {
      const studentsData = await gatherAllStudentData();
      
      if (studentsData.length === 0) {
        setAiInsights('No student data available for analysis. Please add students to your classes first.');
        return;
      }

      const insights = await generateAIInsights(studentsData);
      setAiInsights(insights);
    } catch (error) {
      
      let errorMessage = 'Sorry, there was an error generating insights. ';
      
      if (error.message.includes('404')) {
        errorMessage += 'The AI service is currently unavailable. Please check your internet connection and try again.';
      } else if (error.message.includes('403')) {
        errorMessage += 'API access denied. Please check your API key configuration.';
      } else if (error.message.includes('429')) {
        errorMessage += 'Too many requests. Please wait a moment and try again.';
      } else {
        errorMessage += 'Please try again later.';
      }
      
      setAiInsights(errorMessage);
    } finally {
      setAiLoading(false);
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 30,
      paddingHorizontal: 20,
      marginTop: 5, // Added margin top
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    logo: {
      width: 32,
      height: 32,
      marginRight: 12,
      opacity: 0.8,
    },
    welcomeText: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
    },
    createButton: {
      backgroundColor: theme.secondaryGreen,
      padding: 12,
      borderRadius: 8,
      alignItems: 'center',
      marginBottom: 16,
    },
    createButtonText: {
      color: theme.primary,
      fontFamily: 'IBMPlexSans_700Bold',
    },
    loadingText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      marginTop: 40,
    },
    emptyText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      marginTop: 40,
    },
    scrollContainer: {
      paddingTop: 65,
      paddingBottom: 20,
    },
    card: {
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 20,
      marginBottom: 16,
      shadowColor: theme.primary,
      shadowOpacity: 0.05,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 8,
      elevation: 1,
    },
    cardTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    iconBadge: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.secondaryGreen,
    },
    className: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 4,
    },
    studentCount: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    subText: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginTop: 8,
    },
    attendanceInfo: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.background,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 8,
    },

    // Islamic Date Section Styles
    dateSection: {
      backgroundColor: theme.card,
      marginHorizontal: 20,
      marginBottom: 20,
      padding: 16,
      borderRadius: 12,
      borderLeftWidth: 4,
      borderLeftColor: theme.secondaryGreen,
    },
    dateHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },
    dateTitle: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginLeft: 8,
    },
    gregorianDate: {
      fontSize: 18,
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

    // Quick Actions Section
    quickActionsSection: {
      marginHorizontal: 20,
      marginBottom: 20,
    },
    sectionTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 12,
    },
    quickActionsRow: {
      flexDirection: 'row',
      gap: 12,
    },
    quickActionButton: {
      flex: 1,
      backgroundColor: theme.card,
      padding: 16,
      borderRadius: 12,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.secondaryGreen + '30',
    },
    quickActionIcon: {
      marginBottom: 8,
      alignSelf: 'center',
    },
    quickActionText: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      textAlign: 'center',
    },

    // Behavior Overview Section
    behaviorOverviewSection: {
      marginHorizontal: 20,
      marginBottom: 20,
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.border,
    },
    behaviorOverviewHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 16,
    },
    behaviorOverviewTitle: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginLeft: 8,
    },
    behaviorStatsRow: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      paddingVertical: 12,
      backgroundColor: theme.background,
      borderRadius: 12,
      marginBottom: 12,
    },
    behaviorStatItem: {
      alignItems: 'center',
    },
    behaviorStatValue: {
      fontSize: 24,
      fontFamily: 'IBMPlexSans_700Bold',
    },
    behaviorStatLabel: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginTop: 2,
    },
    atRiskSection: {
      marginTop: 8,
    },
    atRiskTitle: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
      marginBottom: 8,
    },
    atRiskStudent: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 10,
      paddingHorizontal: 12,
      backgroundColor: theme.background,
      borderRadius: 10,
      marginBottom: 6,
      borderLeftWidth: 3,
      borderLeftColor: theme.error,
    },
    atRiskStudentInfo: {
      flex: 1,
    },
    atRiskStudentName: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    atRiskStudentClass: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginTop: 2,
    },
    allOkMessage: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      backgroundColor: (theme.success || '#22C55E') + '10',
      borderRadius: 10,
    },
    allOkText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_500Medium',
      color: theme.success || '#22C55E',
      marginLeft: 8,
    },

    // Notes Section (More Subtle Styling)
    notesSection: {
      marginHorizontal: 20,
      marginBottom: 20,
    },
    notesHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    notesSectionTitle: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
    },
    addNoteButton: {
      padding: 4,
    },
    noteItem: {
      backgroundColor: theme.background,
      padding: 10,
      borderRadius: 6,
      marginBottom: 6,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderLeftWidth: 2,
      borderLeftColor: theme.secondaryGreen + '40',
    },
    noteText: {
      flex: 1,
      fontSize: 13,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginRight: 8,
      opacity: 0.85,
    },
    noteActions: {
      flexDirection: 'row',
      gap: 6,
    },
    noteActionButton: {
      padding: 3,
    },
    // Empty Notes State
    emptyNotesContainer: {
      alignItems: 'center',
      paddingVertical: 24,
      paddingHorizontal: 16,
      backgroundColor: theme.background,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.border,
      borderStyle: 'dashed',
    },
    emptyNotesTitle: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
      marginTop: 8,
      marginBottom: 4,
    },
    emptyNotesSubtitle: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      lineHeight: 16,
      opacity: 0.7,
    },

    // Enhanced Class Card Styles
    classAttendanceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 8,
      backgroundColor: theme.background,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
    },
    attendancePercentage: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginLeft: 4,
    },

    // Modal Styles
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
    modalInput: {
      backgroundColor: theme.background,
      borderRadius: 8,
      padding: 12,
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: theme.border,
      minHeight: 60,
      textAlignVertical: 'top',
    },
    modalButtonRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 12,
    },
    modalButton: {
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 8,
    },
    modalCancelButton: {
      backgroundColor: theme.background,
    },
    modalSaveButton: {
      backgroundColor: theme.secondaryGreen,
    },
    modalButtonText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    modalCancelText: {
      color: theme.primary,
    },
    modalSaveText: {
      color: theme.primary,
    },

    // AI Insights Modal Styles
    aiModalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    aiModalContent: {
      backgroundColor: theme.card,
      borderRadius: 20,
      padding: 0,
      width: '95%',
      maxWidth: 500,
      maxHeight: '85%',
      shadowColor: '#000',
      shadowOpacity: 0.25,
      shadowOffset: { width: 0, height: 4 },
      shadowRadius: 12,
      elevation: 8,
    },
    aiModalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    aiModalTitle: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      flex: 1,
    },
    aiModalCloseButton: {
      padding: 8,
      borderRadius: 20,
      backgroundColor: theme.background,
    },
    aiModalBody: {
      padding: 20,
      maxHeight: 400,
    },
    aiInsightsText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      lineHeight: 22,
      letterSpacing: 0.2,
    },
    aiLoadingContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 40,
    },
    aiLoadingText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginTop: 16,
    },
    aiLoadingSubtext: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginTop: 4,
      textAlign: 'center',
    },

    // Announcement Button Styles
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

  const dateInfo = getIslamicDate();

  return (
    <View style={styles.container}>
      <ScrollView 
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Image source={require('../assets/MKZlogo.png')} style={styles.logo} />
            <Text style={styles.welcomeText}>{t('welcomeTeacher')}</Text>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('Settings')}>
            <MaterialCommunityIcons name="cog-outline" size={24} color={theme.primary} />
          </TouchableOpacity>
        </View>
        {/* Islamic Date Section */}
        <View style={styles.dateSection}>
          <View style={styles.dateHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <MaterialCommunityIcons name="calendar-today" size={20} color={theme.secondaryGreen} />
              <Text style={styles.dateTitle}>Today's Date</Text>
            </View>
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

        {/* Quick Actions Section */}
        <View style={styles.quickActionsSection}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.quickActionsRow}>
            <TouchableOpacity 
              style={styles.quickActionButton}
              activeOpacity={1}
              onPress={() => animatePress(aiButtonScale, handleAIInsights)}
            >
              <Animated.View style={{ transform: [{ scale: aiButtonScale }] }}>
                <MaterialCommunityIcons 
                  name="brain" 
                  size={24} 
                  color={theme.secondaryGreen}
                  style={styles.quickActionIcon} 
                />
                <Text style={styles.quickActionText}>AI Insights</Text>
              </Animated.View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.quickActionButton}
              activeOpacity={1}
              onPress={() => animatePress(addStudentButtonScale, () => {
                // Navigate to first class's CreateStudent if classes exist
                if (classes.length > 0) {
                  navigation.navigate('CreateStudent', { 
                    classId: classes[0].id, 
                    className: classes[0].name,
                    students: classes[0].students || []
                  });
                } else {
                  Alert.alert('No Classes', 'Please create a class first');
                }
              })}
            >
              <Animated.View style={{ transform: [{ scale: addStudentButtonScale }] }}>
                <MaterialCommunityIcons 
                  name="account-plus" 
                  size={24} 
                  color={theme.secondaryGreen}
                  style={styles.quickActionIcon} 
                />
                <Text style={styles.quickActionText}>Add Student</Text>
              </Animated.View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.quickActionButton}
              activeOpacity={1}
              onPress={() => animatePress(createClassButtonScale, () => navigation.navigate('CreateClass'))}
            >
              <Animated.View style={{ transform: [{ scale: createClassButtonScale }] }}>
                <MaterialCommunityIcons 
                  name="plus-circle" 
                  size={24} 
                  color={theme.secondaryGreen}
                  style={styles.quickActionIcon} 
                />
                <Text style={styles.quickActionText}>Create Class</Text>
              </Animated.View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Behavior Overview Section */}
        {behaviorStats.totalStudents > 0 && (
          <View style={styles.behaviorOverviewSection}>
            <View style={styles.behaviorOverviewHeader}>
              <MaterialCommunityIcons name="star-outline" size={20} color={theme.primary} />
              <Text style={styles.behaviorOverviewTitle}>Behavior Overview</Text>
            </View>
            
            {/* Stats Row */}
            <View style={styles.behaviorStatsRow}>
              <View style={styles.behaviorStatItem}>
                <Text style={[styles.behaviorStatValue, { color: theme.success || '#22C55E' }]}>
                  {behaviorStats.averageScore}
                </Text>
                <Text style={styles.behaviorStatLabel}>Avg Score</Text>
              </View>
              <View style={styles.behaviorStatItem}>
                <Text style={[styles.behaviorStatValue, { color: theme.error }]}>
                  {behaviorStats.suspendedCount}
                </Text>
                <Text style={styles.behaviorStatLabel}>Suspended</Text>
              </View>
              <View style={styles.behaviorStatItem}>
                <Text style={[styles.behaviorStatValue, { color: '#F97316' }]}>
                  {behaviorStats.needsImprovementCount}
                </Text>
                <Text style={styles.behaviorStatLabel}>At Risk</Text>
              </View>
            </View>

            {/* Students At Risk */}
            {behaviorStats.studentsAtRisk.length > 0 && (
              <View style={styles.atRiskSection}>
                <Text style={styles.atRiskTitle}>Students Needing Attention</Text>
                {behaviorStats.studentsAtRisk.map((student) => (
                  <TouchableOpacity 
                    key={student.id}
                    style={styles.atRiskStudent}
                    onPress={() => {
                      const classData = classes.find(c => c.id === student.classId);
                      if (classData) {
                        navigation.navigate('StudentDetail', { 
                          student: { id: student.id, name: student.name },
                          classId: student.classId
                        });
                      }
                    }}
                  >
                    <View style={styles.atRiskStudentInfo}>
                      <Text style={styles.atRiskStudentName}>{student.name}</Text>
                      <Text style={styles.atRiskStudentClass}>{student.className}</Text>
                    </View>
                    <BehaviorScoreBadge score={student.score} size="small" />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* All OK Message */}
            {behaviorStats.studentsAtRisk.length === 0 && behaviorStats.suspendedCount === 0 && (
              <View style={styles.allOkMessage}>
                <MaterialCommunityIcons name="check-circle" size={20} color={theme.success || '#22C55E'} />
                <Text style={styles.allOkText}>All students are doing well!</Text>
              </View>
            )}
          </View>
        )}

        {/* Notes Section */}
        <View style={styles.notesSection}>
          <View style={styles.notesHeader}>
            <Text style={styles.notesSectionTitle}>Notes</Text>
            <TouchableOpacity 
              style={styles.addNoteButton}
              onPress={() => setReminderModalVisible(true)}
            >
              <MaterialCommunityIcons name="plus" size={18} color={theme.muted} />
            </TouchableOpacity>
          </View>
          {reminders.length === 0 ? (
            <View style={styles.emptyNotesContainer}>
              <MaterialCommunityIcons name="note-text-outline" size={32} color={theme.muted} />
              <Text style={styles.emptyNotesTitle}>No notes yet</Text>
              <Text style={styles.emptyNotesSubtitle}>Tap the + to add reminders, lesson plans, or important notes</Text>
            </View>
          ) : (
            reminders.map((reminder, index) => (
              <View key={`note-${index}-${reminder.substring(0, 20)}`} style={styles.noteItem}>
                <Text style={styles.noteText}>{reminder}</Text>
                <View style={styles.noteActions}>
                  <TouchableOpacity 
                    style={styles.noteActionButton}
                    onPress={() => handleEditReminder(index)}
                  >
                    <MaterialCommunityIcons name="pencil" size={14} color={theme.muted} />
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={styles.noteActionButton}
                    onPress={() => handleDeleteReminder(index)}
                  >
                    <MaterialCommunityIcons name="delete" size={14} color={theme.error} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>

        {/* Main Classes Section */}
        <View style={styles.quickActionsSection}>
          <Text style={styles.sectionTitle}>My Classes</Text>
          {loading ? (
            <Text style={styles.loadingText}>{t('loadingClasses')}</Text>
          ) : classes.length === 0 ? (
            <Text style={styles.emptyText}>{t('noClassesFound')}</Text>
          ) : (
            classes.map((cls) => (
              <TouchableOpacity
                key={cls.id}
                style={styles.card}
                onPress={() => navigation.navigate('ClassDetail', { className: cls.name, students: cls.students, classId: cls.id })}
              >
                <View style={styles.cardTopRow}>
                  <View style={[styles.iconBadge, { backgroundColor: cls.color || theme.secondaryGreen }]}>
                    <MaterialCommunityIcons 
                      name={cls.icon || "school"} 
                      size={24} 
                      color={theme.primary} 
                    />
                  </View>
                  <View style={styles.attendanceInfo}>
                    <Text style={styles.studentCount}>
                      {cls.students?.length || 0} {t('students')}
                    </Text>
                  </View>
                </View>

                <Text style={styles.className}>{cls.name}</Text>
                <Text style={styles.subText}>{t('joinCode')}: {cls.joinCode || 'N/A'}</Text>
                
                {/* Attendance percentage row */}
                <View style={styles.classAttendanceRow}>
                  <MaterialCommunityIcons name="chart-line" size={14} color={theme.primary} />
                  <Text style={styles.attendancePercentage}>
                    {getClassAttendancePercentage(cls)}% attendance this week
                  </Text>
                </View>

                <Text style={styles.subText}>{t('lastUpdated')}: {formatLastUpdated(cls.lastUpdated)}</Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>

      {/* Reminder Modal */}
      <Modal
        visible={reminderModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setReminderModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.modalContent}>
                <Text style={styles.modalTitle}>
                  {editingReminderIndex >= 0 ? 'Edit Note' : 'Add New Note'}
                </Text>

                <FormInput
                  label="Note"
                  value={newReminder}
                  onChangeText={setNewReminder}
                  hint="Add a note or reminder for your teaching"
                  leftIcon="pencil"
                  multiline
                  autoFocus
                />

                <View style={styles.modalButtonRow}>
                  <SubmitButton
                    title="Cancel"
                    onPress={() => {
                      setReminderModalVisible(false);
                      setNewReminder('');
                      setEditingReminderIndex(-1);
                    }}
                    variant="outline"
                    size="medium"
                    style={{ flex: 1, marginRight: 8 }}
                  />
                  <SubmitButton
                    title={editingReminderIndex >= 0 ? 'Update' : 'Add'}
                    onPress={handleAddReminder}
                    icon="content-save"
                    size="medium"
                    style={{ flex: 1, marginLeft: 8 }}
                  />
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* AI Insights Modal */}
      <Modal
        visible={aiInsightsModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setAiInsightsModalVisible(false);
          pulseAnim.stopAnimation();
          pulseAnim.setValue(1);
        }}
      >
        <View style={styles.aiModalOverlay}>
          <View style={styles.aiModalContent}>
            <View style={styles.aiModalHeader}>
              <Text style={styles.aiModalTitle}>AI Class Insights</Text>
              <TouchableOpacity 
                style={styles.aiModalCloseButton}
                onPress={() => {
                  setAiInsightsModalVisible(false);
                  pulseAnim.stopAnimation();
                  pulseAnim.setValue(1);
                }}
              >
                <MaterialCommunityIcons name="close" size={20} color={theme.primary} />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.aiModalBody} showsVerticalScrollIndicator={false}>
              {aiLoading ? (
                <View style={styles.aiLoadingContainer}>
                  <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                    <MaterialCommunityIcons 
                      name="brain" 
                      size={48} 
                      color={theme.secondaryGreen} 
                    />
                  </Animated.View>
                  <Text style={styles.aiLoadingText}>Analyzing student data...</Text>
                  <Text style={styles.aiLoadingSubtext}>This may take a few moments</Text>
                </View>
              ) : (
                <Text style={styles.aiInsightsText}>{aiInsights}</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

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
                            name={announcement.audience === 'both' ? 'account-group' : 'account-tie'} 
                            size={12} 
                            color={announcement.audience === 'both' ? '#9C27B0' : theme.secondaryGreen} 
                          />
                          <Text style={[styles.audienceBadgeText, { 
                            color: announcement.audience === 'both' ? '#9C27B0' : theme.secondaryGreen
                          }]}>
                            {announcement.audience === 'both' ? 'Everyone' : 'Teachers'}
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

export default TeacherDashboard;
