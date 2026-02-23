import React, { useContext, useEffect, useState, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Modal,
  Alert,
  Animated,
  TextInput,
  Keyboard,
  TouchableWithoutFeedback,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import {
  Settings,
  BookOpen,
  Users,
  Calendar,
  ClipboardList,
  Bell,
  Brain,
  UserPlus,
  PlusCircle,
  AlertCircle,
  CheckCircle,
  Edit2,
  Trash2,
  X,
} from 'lucide-react-native';
import {
  getTeacherClasses,
  getAllAnnouncements,
  getClassBehaviorSummary,
  getBehaviorStatus,
  getStudentById,
} from '../services/firebase.js';

const NOTES_STORAGE_KEY = '@teacher_notes';
const CLASSES_CACHE_KEY = '@teacher_classes_cache';
const BEHAVIOR_CACHE_KEY = '@teacher_behavior_cache';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export default function TeacherHome() {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const { t } = useTranslation();

  // State
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [announcements, setAnnouncements] = useState([]);
  const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);
  const [notes, setNotes] = useState([]);
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [editingNoteIndex, setEditingNoteIndex] = useState(-1);
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [aiInsightsModalVisible, setAiInsightsModalVisible] = useState(false);
  const [aiInsights, setAiInsights] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [behaviorStats, setBehaviorStats] = useState({
    totalStudents: 0,
    suspendedCount: 0,
    needsImprovementCount: 0,
    studentsAtRisk: [],
  });
  const [refreshing, setRefreshing] = useState(false);

  // Animation refs
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const aiButtonScale = useRef(new Animated.Value(1)).current;
  const addStudentButtonScale = useRef(new Animated.Value(1)).current;
  const createClassButtonScale = useRef(new Animated.Value(1)).current;
  const notesButtonScale = useRef(new Animated.Value(1)).current;

  // Page transition animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  // Section animations for stagger effect
  const dateCardAnim = useRef(new Animated.Value(0)).current;
  const statsAnim = useRef(new Animated.Value(0)).current;
  const behaviorAnim = useRef(new Animated.Value(0)).current;
  const actionsAnim = useRef(new Animated.Value(0)).current;
  const notesAnim = useRef(new Animated.Value(0)).current;

  // Modal animations
  const aiModalScale = useRef(new Animated.Value(0.9)).current;
  const aiModalOpacity = useRef(new Animated.Value(0)).current;
  const noteModalScale = useRef(new Animated.Value(0.9)).current;
  const noteModalOpacity = useRef(new Animated.Value(0)).current;
  const announcementModalScale = useRef(new Animated.Value(0.9)).current;
  const announcementModalOpacity = useRef(new Animated.Value(0)).current;

  // Cache helpers
  const readCache = async (key) => {
    try {
      const raw = await AsyncStorage.getItem(key);
      if (!raw) return null;
      const { data, timestamp } = JSON.parse(raw);
      if (Date.now() - timestamp > CACHE_TTL_MS) return null; // stale
      return data;
    } catch {
      return null;
    }
  };

  const writeCache = async (key, data) => {
    try {
      await AsyncStorage.setItem(key, JSON.stringify({ data, timestamp: Date.now() }));
    } catch { }
  };

  const clearCache = async (...keys) => {
    try { await AsyncStorage.multiRemove(keys); } catch { }
  };

  // Load data
  const loadClasses = useCallback(async ({ forceRefresh = false } = {}) => {
    if (!user?.uid) { setLoading(false); return; }

    // 1. Paint from cache immediately (unless force refresh)
    if (!forceRefresh) {
      const cached = await readCache(CLASSES_CACHE_KEY);
      if (cached) {
        setClasses(cached);
        setLoading(false);
        // Then fetch fresh in background (no loading spinner)
        try {
          const fresh = await getTeacherClasses(user.uid);
          setClasses(fresh);
          await writeCache(CLASSES_CACHE_KEY, fresh);
        } catch { }
        return;
      }
    }

    // 2. No cache (cold start) or force refresh — show spinner
    setLoading(true);
    try {
      const teacherClasses = await getTeacherClasses(user.uid);
      setClasses(teacherClasses);
      await writeCache(CLASSES_CACHE_KEY, teacherClasses);
    } catch (error) {
      // silent
    } finally {
      setLoading(false);
    }
  }, [user]);

  const loadAnnouncements = useCallback(async () => {
    try {
      const teacherAnnouncements = await getAllAnnouncements('teachers');
      setAnnouncements(teacherAnnouncements);
    } catch (error) {
      // console.warn('Failed to load announcements:', error.message);
    }
  }, []);

  const loadBehaviorStats = useCallback(async ({ forceRefresh = false } = {}) => {
    if (!classes || classes.length === 0) return;

    // 1. Paint from cache immediately
    if (!forceRefresh) {
      const cached = await readCache(BEHAVIOR_CACHE_KEY);
      if (cached) {
        setBehaviorStats(cached);
        // Background refresh
        // (falls through to fetch below, but we don't show any indicator)
      }
    }

    // 2. Fetch from Firebase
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

          summary.students
            .filter((s) => s.score < 70)
            .forEach((s) =>
              studentsAtRisk.push({
                ...s,
                className: classItem.name,
                classId: classItem.id,
              })
            );
        } catch (e) { }
      }

      const stats = {
        totalStudents,
        suspendedCount,
        needsImprovementCount,
        averageScore: totalStudents > 0 ? Math.round(totalScore / totalStudents) : 100,
        studentsAtRisk: studentsAtRisk.sort((a, b) => a.score - b.score).slice(0, 5),
      };

      setBehaviorStats(stats);
      await writeCache(BEHAVIOR_CACHE_KEY, stats);
    } catch (error) {
      // silent
    }
  }, [classes]);

  const loadNotes = async () => {
    try {
      const savedNotes = await AsyncStorage.getItem(NOTES_STORAGE_KEY);
      if (savedNotes !== null) {
        setNotes(JSON.parse(savedNotes));
      }
    } catch (error) {
      // console.warn('Failed to load notes:', error.message);
    }
  };

  const saveNotes = async (notesToSave) => {
    try {
      await AsyncStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notesToSave));
    } catch (error) {
      // console.warn('Failed to save notes:', error.message);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    // Clear caches so we always get fresh data on manual pull-to-refresh
    await clearCache(CLASSES_CACHE_KEY, BEHAVIOR_CACHE_KEY);
    await Promise.all([
      loadClasses({ forceRefresh: true }),
      loadAnnouncements(),
      loadNotes(),
    ]);
    setRefreshing(false);
  }, [loadClasses, loadAnnouncements]);

  // Islamic date helper
  const getIslamicDate = () => {
    const today = new Date();
    const gregorianDay = today.getDate();
    const gregorianMonth = today.toLocaleDateString('en-US', { month: 'long' });
    const gregorianYear = today.getFullYear();

    // Hijri calculation (simplified approximation)
    const islamicEpoch = new Date(622, 6, 16);
    const daysSinceEpoch = Math.floor((today - islamicEpoch) / (1000 * 60 * 60 * 24));
    const approximateHijriYear = Math.floor(daysSinceEpoch / 354.37) + 1;
    const daysInYear = daysSinceEpoch % 354.37;
    const monthIndex = Math.floor(daysInYear / 29.53) % 12;
    const hijriDay = Math.floor(daysInYear % 29.53) + 1;

    const hijriMonths = [
      'Muharram',
      'Safar',
      'Rabi al-Awwal',
      'Rabi al-Thani',
      'Jumada al-Awwal',
      'Jumada al-Thani',
      'Rajab',
      'Shaban',
      'Ramadan',
      'Shawwal',
      'Dhul Qadah',
      'Dhul Hijjah',
    ];

    return {
      gregorian: `${gregorianDay} ${gregorianMonth} ${gregorianYear}`,
      hijri: `${hijriDay} ${hijriMonths[monthIndex]} ${Math.floor(approximateHijriYear)} AH`,
      weekday: today.toLocaleDateString('en-US', { weekday: 'long' }),
    };
  };

  // Notes management
  const handleAddNote = async () => {
    if (newNote.trim()) {
      let updatedNotes;
      if (editingNoteIndex >= 0) {
        updatedNotes = [...notes];
        updatedNotes[editingNoteIndex] = newNote.trim();
        setEditingNoteIndex(-1);
      } else {
        updatedNotes = [...notes, newNote.trim()];
      }
      setNotes(updatedNotes);
      await saveNotes(updatedNotes);
      setNewNote('');
      setIsAddingNote(false);
      setNoteModalVisible(false);
    }
  };

  const handleEditNote = (index) => {
    setEditingNoteIndex(index);
    setNewNote(notes[index]);
    setIsAddingNote(false);
  };

  const handleDeleteNote = async (index) => {
    const updatedNotes = notes.filter((_, i) => i !== index);
    setNotes(updatedNotes);
    await saveNotes(updatedNotes);
  };

  // AI Insights functionality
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
                  className: classItem.name,
                });
              }
            } catch (error) {
              // Continue with other students
            }
          }
        }
      }

      return allStudentsData;
    } catch (error) {
      return [];
    }
  };

  const generateAIInsights = async (studentsData) => {
    const GEMINI_API_KEY = Constants.expoConfig?.extra?.geminiApiKey || '';

    if (!GEMINI_API_KEY) {
      throw new Error('AI insights are not configured. Please contact the administrator.');
    }

    const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${GEMINI_API_KEY}`;

    const prompt = `You are an AI assistant helping Islamic madrasah teachers analyze their students' progress. Analyze the following student data and provide insights.

STUDENT DATA:
${JSON.stringify(studentsData, null, 2)}

Please provide a structured analysis using this EXACT format with emojis and subheaders:

🌟 **STANDOUT STUDENTS**

📈 **Top Performers:**
• [Student name] - [brief reason]

⚠️ **Needs Attention:**
• [Student name] - [brief reason]

📚 **ACADEMIC PROGRESS**

💪 **Strengths:**
• [What's working well academically]

🎯 **Areas for Improvement:**
• [What needs work]

Keep each bullet point to 1-2 lines maximum. Use simple, clear language. Focus on the most important insights only. Be specific with student names when mentioning individuals.`;

    try {
      const response = await fetch(GEMINI_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt,
                },
              ],
            },
          ],
        }),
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

  // Animation helper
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
      }),
    ]).start();

    if (callback) {
      setTimeout(callback, 150);
    }
  }, []);

  // Effects
  useEffect(() => {
    loadNotes();

    // Mount animation - fade in and slide up
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();

    // Stagger animations for each section
    Animated.stagger(100, [
      Animated.timing(dateCardAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(statsAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(behaviorAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(actionsAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(notesAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  useEffect(() => {
    if (classes.length > 0) {
      loadBehaviorStats();
    }
  }, [classes, loadBehaviorStats]);

  // Modal animation effects
  useEffect(() => {
    if (aiInsightsModalVisible) {
      Animated.parallel([
        Animated.spring(aiModalScale, {
          toValue: 1,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.timing(aiModalOpacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      aiModalScale.setValue(0.9);
      aiModalOpacity.setValue(0);
    }
  }, [aiInsightsModalVisible]);

  useEffect(() => {
    if (noteModalVisible) {
      Animated.parallel([
        Animated.spring(noteModalScale, {
          toValue: 1,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.timing(noteModalOpacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      noteModalScale.setValue(0.9);
      noteModalOpacity.setValue(0);
    }
  }, [noteModalVisible]);

  useEffect(() => {
    if (announcementModalVisible) {
      Animated.parallel([
        Animated.spring(announcementModalScale, {
          toValue: 1,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.timing(announcementModalOpacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      announcementModalScale.setValue(0.9);
      announcementModalOpacity.setValue(0);
    }
  }, [announcementModalVisible]);

  useFocusEffect(
    useCallback(() => {
      loadClasses();
      loadAnnouncements();
    }, [loadClasses, loadAnnouncements])
  );

  const dateInfo = getIslamicDate();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <Animated.View
        style={{
          flex: 1,
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />
          }
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Image source={require('../../assets/icon.png')} style={styles.appIcon} resizeMode="contain" />
              <View>
                <Text style={[theme.typography.caption, { color: theme.muted }]}>{t('greetings.welcomeBack')}</Text>
                <Text style={[theme.typography.h1, { color: theme.primary }]}>{user?.name || 'Teacher'}</Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={() => navigation.navigate('Profile')}
              style={[styles.settingsButton, { backgroundColor: theme.card, ...theme.shadows.sm }]}
            >
              <Settings size={24} color={theme.primary} />
            </TouchableOpacity>
          </View>

          {/* Islamic Date Section */}
          <Animated.View style={{ opacity: dateCardAnim }}>
            <View style={[styles.dateSection, { backgroundColor: theme.card, borderLeftColor: theme.secondaryGreen }]}>
              <View style={styles.dateHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <Calendar size={20} color={theme.secondaryGreen} />
                  <Text style={[theme.typography.body, { color: theme.primary, marginLeft: 8, fontWeight: '600' }]}>
                    {t('teacherHome.todaysDate')}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.announcementButton}
                  onPress={() => setAnnouncementModalVisible(true)}
                  activeOpacity={0.7}
                >
                  <Bell size={20} color={theme.secondaryGreen} />
                  {announcements.length > 0 && (
                    <View style={[styles.announcementBadge, { backgroundColor: theme.error }]}>
                      <Text style={styles.announcementBadgeText}>
                        {announcements.length > 9 ? '9+' : announcements.length}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>
              <Text style={[theme.typography.h2, { color: theme.primary, marginTop: 8 }]}>{dateInfo.gregorian}</Text>
              <Text style={[theme.typography.caption, { color: theme.muted, marginTop: 4 }]}>{dateInfo.hijri}</Text>
              <Text style={[theme.typography.caption, { color: theme.secondaryGreen, marginTop: 2, fontWeight: '600' }]}>
                {dateInfo.weekday}
              </Text>
            </View>
          </Animated.View>

          {/* Quick Stats */}
          <Animated.View style={{ opacity: statsAnim }}>
            <View style={styles.statsRow}>
              <View style={[styles.statCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
                <Users size={24} color={theme.info} />
                <Text style={[theme.typography.h1, { color: theme.primary, marginTop: theme.spacing.sm }]}>
                  {behaviorStats.totalStudents}
                </Text>
                <Text style={[theme.typography.caption, { color: theme.muted }]}>{t('teacherHome.students')}</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
                <BookOpen size={24} color={theme.secondaryGreen} />
                <Text style={[theme.typography.h1, { color: theme.primary, marginTop: theme.spacing.sm }]}>
                  {classes.length}
                </Text>
                <Text style={[theme.typography.caption, { color: theme.muted }]}>{t('teacherHome.classes')}</Text>
              </View>
            </View>
          </Animated.View>

          {/* Behavior Overview */}
          <Animated.View style={{ opacity: behaviorAnim }}>
            {behaviorStats.totalStudents > 0 && (
              <View style={[styles.behaviorSection, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <View style={styles.behaviorHeader}>
                  <ClipboardList size={20} color={theme.primary} />
                  <Text style={[theme.typography.h3, { color: theme.primary, marginLeft: 8 }]}>{t('teacherHome.behaviorOverview')}</Text>
                </View>

                {/* Stats Row */}
                <View style={[styles.behaviorStatsRow, { backgroundColor: theme.background }]}>
                  <View style={styles.behaviorStatItem}>
                    <Text style={[styles.behaviorStatValue, { color: theme.success || '#22C55E' }]}>
                      {behaviorStats.averageScore}
                    </Text>
                    <Text style={[theme.typography.caption, { color: theme.muted }]}>{t('teacherHome.avgScore')}</Text>
                  </View>
                  <View style={styles.behaviorStatItem}>
                    <Text style={[styles.behaviorStatValue, { color: theme.error }]}>{behaviorStats.suspendedCount}</Text>
                    <Text style={[theme.typography.caption, { color: theme.muted }]}>{t('teacherHome.suspended')}</Text>
                  </View>
                  <View style={styles.behaviorStatItem}>
                    <Text style={[styles.behaviorStatValue, { color: '#F97316' }]}>
                      {behaviorStats.needsImprovementCount}
                    </Text>
                    <Text style={[theme.typography.caption, { color: theme.muted }]}>{t('teacherHome.atRisk')}</Text>
                  </View>
                </View>

                {/* Students At Risk */}
                {behaviorStats.studentsAtRisk.length > 0 ? (
                  <View style={styles.atRiskSection}>
                    <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 8, fontWeight: '600' }]}>
                      {t('teacherHome.studentsNeedAttention')}
                    </Text>
                    {behaviorStats.studentsAtRisk.slice(0, 3).map((student) => (
                      <TouchableOpacity
                        key={student.id}
                        style={[styles.atRiskStudent, { backgroundColor: theme.background, borderLeftColor: theme.error }]}
                        onPress={() => {
                          navigation.navigate('StudentView', { studentId: student.id });
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600' }]}>
                            {student.name}
                          </Text>
                          <Text style={[theme.typography.caption, { color: theme.muted, marginTop: 2 }]}>
                            {student.className}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.scoreBadge,
                            { backgroundColor: student.score < 51 ? theme.error + '20' : '#F97316' + '20' },
                          ]}
                        >
                          <Text
                            style={[
                              theme.typography.caption,
                              { color: student.score < 51 ? theme.error : '#F97316', fontWeight: '700' },
                            ]}
                          >
                            {student.score}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : (
                  <View style={[styles.allOkMessage, { backgroundColor: (theme.success || '#22C55E') + '10' }]}>
                    <CheckCircle size={20} color={theme.success || '#22C55E'} />
                    <Text style={[theme.typography.body, { color: theme.success || '#22C55E', marginLeft: 8 }]}>
                      {t('teacherHome.allDoingWell')}
                    </Text>
                  </View>
                )}
              </View>
            )}
          </Animated.View>

          {/* Quick Actions */}
          <Animated.View style={{ opacity: actionsAnim }}>
            <View style={styles.section}>
              <Text style={[theme.typography.h2, { color: theme.primary, marginBottom: 16 }]}>{t('teacherHome.quickActions')}</Text>
              <View style={styles.quickActionsRow}>
                <TouchableOpacity
                  style={[styles.quickActionCompact, { backgroundColor: theme.card }]}
                  activeOpacity={0.7}
                  onPress={() => animatePress(aiButtonScale, handleAIInsights)}
                >
                  <Animated.View style={{ transform: [{ scale: aiButtonScale }], alignItems: 'center' }}>
                    <Brain size={22} color={theme.secondaryGreen} strokeWidth={2} />
                    <Text style={[theme.typography.caption, { color: theme.primary, marginTop: 6, fontSize: 11, fontWeight: '600' }]}>
                      {t('teacherHome.aiInsights')}
                    </Text>
                  </Animated.View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickActionCompact, { backgroundColor: theme.card }]}
                  activeOpacity={0.7}
                  onPress={() => animatePress(addStudentButtonScale, () => navigation.navigate('StudentForm'))}
                >
                  <Animated.View style={{ transform: [{ scale: addStudentButtonScale }], alignItems: 'center' }}>
                    <UserPlus size={22} color={theme.secondaryGreen} strokeWidth={2} />
                    <Text style={[theme.typography.caption, { color: theme.primary, marginTop: 6, fontSize: 11, fontWeight: '600' }]}>
                      {t('teacherHome.addStudent')}
                    </Text>
                  </Animated.View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickActionCompact, { backgroundColor: theme.card }]}
                  activeOpacity={0.7}
                  onPress={() => animatePress(createClassButtonScale, () => navigation.navigate('ClassForm'))}
                >
                  <Animated.View style={{ transform: [{ scale: createClassButtonScale }], alignItems: 'center' }}>
                    <PlusCircle size={22} color={theme.secondaryGreen} strokeWidth={2} />
                    <Text style={[theme.typography.caption, { color: theme.primary, marginTop: 6, fontSize: 11, fontWeight: '600' }]}>
                      {t('teacherHome.newClass')}
                    </Text>
                  </Animated.View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickActionCompact, { backgroundColor: theme.card }]}
                  activeOpacity={0.7}
                  onPress={() => animatePress(notesButtonScale, () => setNoteModalVisible(true))}
                >
                  <Animated.View style={{ transform: [{ scale: notesButtonScale }], alignItems: 'center' }}>
                    <Edit2 size={22} color={theme.secondaryGreen} strokeWidth={2} />
                    <Text style={[theme.typography.caption, { color: theme.primary, marginTop: 6, fontSize: 11, fontWeight: '600' }]}>
                      {t('teacherHome.notes')}
                    </Text>
                  </Animated.View>
                </TouchableOpacity>
              </View>
            </View>
          </Animated.View>

        </ScrollView>
      </Animated.View>

      {/* Notes Bottom Sheet Modal */}
      <Modal
        visible={noteModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => {
          Keyboard.dismiss();
          setNoteModalVisible(false);
          setNewNote('');
          setEditingNoteIndex(-1);
          setIsAddingNote(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.notesModalOverlay}>
              <TouchableWithoutFeedback
                onPress={() => {
                  Keyboard.dismiss();
                  setNoteModalVisible(false);
                  setNewNote('');
                  setEditingNoteIndex(-1);
                  setIsAddingNote(false);
                }}
              >
                <View style={{ flex: 1 }} />
              </TouchableWithoutFeedback>

              <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                <View style={[styles.notesModalContent, { backgroundColor: theme.card }]}>
                  {/* Header */}
                  <View style={[styles.notesModalHeader, { borderBottomColor: theme.border }]}>
                    <Text style={[theme.typography.h2, { color: theme.primary, flex: 1 }]}>{t('teacherHome.myNotes')}</Text>
                    <TouchableOpacity
                      style={[styles.closeButton, { backgroundColor: theme.background }]}
                      onPress={() => {
                        Keyboard.dismiss();
                        setNoteModalVisible(false);
                        setNewNote('');
                        setEditingNoteIndex(-1);
                        setIsAddingNote(false);
                      }}
                    >
                      <X size={20} color={theme.primary} />
                    </TouchableOpacity>
                  </View>

                  {/* Add New Note Button */}
                  {!(isAddingNote || editingNoteIndex >= 0) && (
                    <TouchableOpacity
                      style={[styles.addNoteButton, { backgroundColor: theme.secondaryGreen + '20', borderColor: theme.secondaryGreen }]}
                      onPress={() => {
                        setNewNote('');
                        setEditingNoteIndex(-1);
                        setIsAddingNote(true);
                      }}
                    >
                      <PlusCircle size={20} color={theme.secondaryGreen} />
                      <Text style={[theme.typography.body, { color: theme.secondaryGreen, marginLeft: 8, fontWeight: '600' }]}>
                        {t('teacherHome.addNewNote')}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {/* Input Section (visible when adding/editing) */}
                  {(isAddingNote || editingNoteIndex >= 0) && (
                    <View style={[styles.noteInputSection, { backgroundColor: theme.background, borderColor: theme.border }]}>
                      <TextInput
                        style={[
                          styles.noteInput,
                          { backgroundColor: theme.card, borderColor: theme.border, color: theme.primary },
                        ]}
                        placeholder={t('teacherHome.enterNote')}
                        placeholderTextColor={theme.muted}
                        value={newNote}
                        onChangeText={setNewNote}
                        multiline
                        autoFocus
                        returnKeyType="done"
                        blurOnSubmit={true}
                      />
                      <View style={styles.noteInputActions}>
                        <TouchableOpacity
                          style={[styles.noteInputButton, { backgroundColor: theme.background }]}
                          onPress={() => {
                            Keyboard.dismiss();
                            setNewNote('');
                            setEditingNoteIndex(-1);
                            setIsAddingNote(false);
                          }}
                        >
                          <Text style={[theme.typography.body, { color: theme.primary }]}>{t('common.cancel')}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.noteInputButton, { backgroundColor: theme.secondaryGreen }]}
                          onPress={() => {
                            Keyboard.dismiss();
                            handleAddNote();
                          }}
                        >
                          <Text style={[theme.typography.body, { color: theme.white, fontWeight: '600' }]}>
                            {editingNoteIndex >= 0 ? t('common.update') : t('common.add')}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}

                  {/* Notes List */}
                  <ScrollView
                    style={styles.notesListSection}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                  >
                    {notes.length === 0 ? (
                      <View style={styles.emptyNotesState}>
                        <Edit2 size={48} color={theme.muted} />
                        <Text style={[theme.typography.h3, { color: theme.muted, marginTop: 12 }]}>{t('common.noNotes')}</Text>
                        <Text style={[theme.typography.caption, { color: theme.muted, marginTop: 4, textAlign: 'center' }]}>
                          {t('common.noNotesHint')}
                        </Text>
                      </View>
                    ) : (
                      <View style={{ gap: 12, paddingBottom: 20 }}>
                        {notes.map((note, index) => (
                          <View
                            key={`note-${index}`}
                            style={[styles.noteItem, { backgroundColor: theme.background, borderLeftColor: theme.secondaryGreen }]}
                          >
                            <Text style={[theme.typography.body, { color: theme.primary, flex: 1 }]}>{note}</Text>
                            <View style={styles.noteActions}>
                              <TouchableOpacity onPress={() => handleEditNote(index)} style={{ padding: 8 }}>
                                <Edit2 size={18} color={theme.primary} />
                              </TouchableOpacity>
                              <TouchableOpacity onPress={() => handleDeleteNote(index)} style={{ padding: 8, marginLeft: 4 }}>
                                <Trash2 size={18} color={theme.error} />
                              </TouchableOpacity>
                            </View>
                          </View>
                        ))}
                      </View>
                    )}
                  </ScrollView>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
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
          <View style={[styles.aiModalContent, { backgroundColor: theme.card }]}>
            <View style={[styles.aiModalHeader, { borderBottomColor: theme.border }]}>
              <Text style={[theme.typography.h2, { color: theme.primary, flex: 1 }]}>{t('teacherHome.aiClassInsights')}</Text>
              <TouchableOpacity
                style={[styles.closeButton, { backgroundColor: theme.background }]}
                onPress={() => {
                  setAiInsightsModalVisible(false);
                  pulseAnim.stopAnimation();
                  pulseAnim.setValue(1);
                }}
              >
                <X size={20} color={theme.primary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.aiModalBody} showsVerticalScrollIndicator={false}>
              {aiLoading ? (
                <View style={styles.aiLoadingContainer}>
                  <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                    <Brain size={48} color={theme.secondaryGreen} />
                  </Animated.View>
                  <Text style={[theme.typography.h3, { color: theme.primary, marginTop: 16 }]}>
                    {t('teacherHome.analyzingData')}
                  </Text>
                  <Text style={[theme.typography.caption, { color: theme.muted, marginTop: 4, textAlign: 'center' }]}>
                    {t('teacherHome.mayTakeMoment')}
                  </Text>
                </View>
              ) : (
                <Text style={[theme.typography.body, { color: theme.primary, lineHeight: 22 }]}>{aiInsights}</Text>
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
          <View style={[styles.announcementModalContent, { backgroundColor: theme.card }]}>
            <View style={[styles.announcementModalHeader, { borderBottomColor: theme.border }]}>
              <Text style={[theme.typography.h2, { color: theme.primary }]}>{t('teacherHome.announcements')}</Text>
              <TouchableOpacity
                style={[styles.closeButton, { backgroundColor: theme.background }]}
                onPress={() => setAnnouncementModalVisible(false)}
              >
                <X size={20} color={theme.primary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.announcementModalBody}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: 20, flexGrow: 1 }}
            >
              {announcements.length === 0 ? (
                <View style={styles.emptyAnnouncementsContainer}>
                  <Bell size={48} color={theme.muted} />
                  <Text style={[theme.typography.h3, { color: theme.muted, marginTop: 12 }]}>{t('teacherHome.noAnnouncements')}</Text>
                  <Text style={[theme.typography.caption, { color: theme.muted, marginTop: 4, textAlign: 'center' }]}>
                    {t('teacherHome.noAnnouncementsNow')}
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 12 }}>
                  {announcements.map((announcement) => (
                    <View
                      key={announcement.id}
                      style={[
                        styles.announcementItem,
                        {
                          backgroundColor: theme.background,
                          borderLeftColor:
                            announcement.priority === 'urgent'
                              ? theme.error
                              : announcement.priority === 'high'
                                ? '#FFA500'
                                : theme.secondaryGreen,
                        },
                      ]}
                    >
                      <View style={styles.announcementItemHeader}>
                        <AlertCircle
                          size={18}
                          color={
                            announcement.priority === 'urgent'
                              ? theme.error
                              : announcement.priority === 'high'
                                ? '#FFA500'
                                : theme.secondaryGreen
                          }
                        />
                        <Text style={[theme.typography.body, { color: theme.primary, flex: 1, marginLeft: 8, fontWeight: '600' }]}>
                          {announcement.title}
                        </Text>
                      </View>

                      <Text style={[theme.typography.caption, { color: theme.primary, marginTop: 8, opacity: 0.85, lineHeight: 19 }]}>
                        {announcement.message}
                      </Text>

                      <View style={styles.announcementItemFooter}>
                        <View
                          style={[
                            styles.audienceBadge,
                            {
                              backgroundColor:
                                announcement.audience === 'both' ? '#9C27B0' + '20' : theme.secondaryGreen + '20',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              theme.typography.caption,
                              {
                                color: announcement.audience === 'both' ? '#9C27B0' : theme.secondaryGreen,
                                fontWeight: '600',
                              },
                            ]}
                          >
                            {announcement.audience === 'both' ? t('common.everyone') : t('common.teachers')}
                          </Text>
                        </View>
                        <Text style={[theme.typography.caption, { color: theme.muted }]}>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 16,
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  appIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  settingsButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateSection: {
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
  },
  dateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  announcementButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  announcementBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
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
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 16,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  behaviorSection: {
    marginHorizontal: 20,
    marginBottom: 20,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
  },
  behaviorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  behaviorStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  behaviorStatItem: {
    alignItems: 'center',
  },
  behaviorStatValue: {
    fontSize: 24,
    fontWeight: '700',
  },
  atRiskSection: {
    marginTop: 8,
  },
  atRiskStudent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 6,
    borderLeftWidth: 3,
  },
  scoreBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  allOkMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  // Quick Actions - Compact Row
  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  quickActionCompact: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 8,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
  },
  noteActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  notesModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  notesModalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: -4 },
    shadowRadius: 12,
    elevation: 8,
  },
  notesModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  addNoteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginVertical: 16,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 2,
  },
  noteInputSection: {
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  noteInput: {
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
    borderWidth: 1,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  noteInputActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  noteInputButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  notesListSection: {
    paddingHorizontal: 20,
    maxHeight: 400,
  },
  emptyNotesState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  aiModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiModalContent: {
    borderRadius: 20,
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
  },
  closeButton: {
    padding: 8,
    borderRadius: 20,
  },
  aiModalBody: {
    padding: 20,
    maxHeight: 400,
  },
  aiLoadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  announcementModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  announcementModalContent: {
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
  },
  announcementModalBody: {
    maxHeight: 400,
  },
  emptyAnnouncementsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  announcementItem: {
    borderRadius: 12,
    padding: 14,
    borderLeftWidth: 4,
  },
  announcementItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  announcementItemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  audienceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
});
