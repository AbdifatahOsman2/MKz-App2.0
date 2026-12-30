import React, { useContext, useEffect, useState, useCallback } from 'react';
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
  TouchableWithoutFeedback,
  Platform,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import {
  Search,
  Bell,
  UserPlus,
  Plus,
  Sparkles,
  X,
  AlertCircle,
} from 'lucide-react-native';
import InsightsModal from '../components/InsightsModal';
import { buildSnapshot } from '../utils/snapshot';
import { withBehaviorScores } from '../services/behaviorScores';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import {
  getTeacherClasses,
  getAllAnnouncements,
  getClassBehaviorSummary,
  getStudentsByClassId,
} from '../services/firebase.js';
import { fonts, gradients } from '../theme';
import { readCacheSync, readCacheStale, writeCache, clearCache } from '../utils/cacheUtils';
import { getWeekDays } from '../utils/attendanceTrend';
import { AttendanceWeekCard, StudentBehaviorCard } from '../components/DashboardCharts';

const ALRAHMA_LOGO = require('../../assets/alrahma-logo.png');
const CLASSES_CACHE_KEY = '@teacher_classes_cache';
const BEHAVIOR_CACHE_KEY = '@teacher_behavior_cache_v3';
const ANNOUNCEMENTS_CACHE_KEY = '@teacher_announcements_cache';
const ATTENDANCE_TODAY_CACHE_KEY = '@teacher_attendance_today_cache_v3';
const CACHE_TTL_MS = 5 * 60 * 1000;

const getTodayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

const getIslamicShort = () => {
  const today = new Date();
  const islamicEpoch = new Date(622, 6, 16);
  const daysSinceEpoch = Math.floor((today - islamicEpoch) / (1000 * 60 * 60 * 24));
  const daysInYear = daysSinceEpoch % 354.37;
  const monthIndex = Math.floor(daysInYear / 29.53) % 12;
  const hijriDay = Math.floor(daysInYear % 29.53) + 1;
  const hijriMonths = [
    'Muharram', 'Safar', 'Rabi I', 'Rabi II', 'Jumada I', 'Jumada II',
    'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhul Qadah', 'Dhul Hijjah',
  ];
  return `${hijriDay} ${hijriMonths[monthIndex]}`;
};

export default function TeacherHome() {
  const { theme, isDark } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const { t } = useTranslation();

  const [classes, setClasses] = useState(() => readCacheSync(CLASSES_CACHE_KEY)?.data || []);
  const [announcements, setAnnouncements] = useState(() => readCacheSync(ANNOUNCEMENTS_CACHE_KEY)?.data || []);
  const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);
  const [aiInsightsModalVisible, setAiInsightsModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [attendanceToday, setAttendanceToday] = useState(
    () => readCacheSync(ATTENDANCE_TODAY_CACHE_KEY)?.data || { marked: 0, total: 0 }
  );
  const [behaviorStats, setBehaviorStats] = useState(
    () =>
      readCacheSync(BEHAVIOR_CACHE_KEY)?.data || {
        totalStudents: 0,
        averageScore: 100,
        suspendedCount: 0,
        needsImprovementCount: 0,
        studentsAtRisk: [],
      }
  );

  const loadClasses = useCallback(async ({ forceRefresh = false } = {}) => {
    if (!user?.uid) return;
    if (!forceRefresh) {
      const cached = await readCacheStale(CLASSES_CACHE_KEY);
      if (cached) {
        setClasses(cached.data);
        if (!cached.isStale) return cached.data;
      }
    }
    try {
      const startedAt = Date.now();
      const teacherClasses = await getTeacherClasses(user.uid);
      setClasses(teacherClasses);
      await writeCache(CLASSES_CACHE_KEY, teacherClasses, startedAt);
      return teacherClasses;
    } catch {}
  }, [user]);

  const loadAnnouncements = useCallback(async (forceRefresh = false) => {
    try {
      if (!forceRefresh) {
        const cached = await readCacheStale(ANNOUNCEMENTS_CACHE_KEY);
        if (cached) {
          setAnnouncements(cached.data);
          if (!cached.isStale) return;
        }
      }
      const data = await getAllAnnouncements('teachers');
      setAnnouncements(data || []);
      await writeCache(ANNOUNCEMENTS_CACHE_KEY, data || []);
    } catch {}
  }, []);

  const loadTodayAttendance = useCallback(async (list, forceRefresh = false) => {
    const primary = list?.[0];
    if (!primary) return;
    try {
      if (!forceRefresh) {
        const cached = await readCacheStale(ATTENDANCE_TODAY_CACHE_KEY);
        if (cached) {
          setAttendanceToday(cached.data);
          if (!cached.isStale) return;
        }
      }
      const startedAt = Date.now();
      const roster = await getStudentsByClassId(primary.id);
      const todayKey = getTodayKey();
      const marked = roster.filter((s) => Boolean(s.attendance?.[todayKey]?.status)).length;
      const summary = { marked, total: roster.length, week: getWeekDays(roster) };
      setAttendanceToday(summary);
      await writeCache(ATTENDANCE_TODAY_CACHE_KEY, summary, startedAt);
    } catch (error) {
      console.error('Error loading attendance:', error);
    }
  }, []);

  const loadBehaviorStats = useCallback(async (list, forceRefresh = false) => {
    if (!list || list.length === 0) return;
    if (!forceRefresh) {
      const cached = await readCacheStale(BEHAVIOR_CACHE_KEY);
      if (cached) {
        setBehaviorStats(cached.data);
        if (!cached.isStale) return;
      }
    }
    try {
      // Parallel fetch across all classes instead of sequential waterfall
      const startedAt = Date.now();
      const results = await Promise.all(
        list.map(async (classItem) => {
          try {
            const summary = await getClassBehaviorSummary(classItem.id);
            return { classItem, summary };
          } catch {
            return null;
          }
        })
      );

      let totalStudents = 0;
      let totalScore = 0;
      let suspendedCount = 0;
      let needsImprovementCount = 0;
      const studentsAtRisk = [];
      const scores = new Map();

      results.forEach((r) => {
        if (!r?.summary) return;
        totalStudents += r.summary.totalStudents;
        totalScore += r.summary.averageScore * r.summary.totalStudents;
        suspendedCount += r.summary.suspendedCount;
        needsImprovementCount += r.summary.needsImprovementCount;
        r.summary.students.forEach((s) => scores.set(s.id, { name: s.name, score: s.score, className: r.classItem.name }));
        r.summary.students
          .filter((s) => s.score < 70)
          .forEach((s) =>
            studentsAtRisk.push({ ...s, className: r.classItem.name, classId: r.classItem.id })
          );
      });

      const stats = {
        totalStudents,
        suspendedCount,
        needsImprovementCount,
        averageScore: totalStudents > 0 ? Math.round(totalScore / totalStudents) : 100,
        studentsAtRisk: studentsAtRisk.sort((a, b) => a.score - b.score).slice(0, 3),
        scores: [...scores.values()].sort((a, b) => a.score - b.score),
      };
      setBehaviorStats(stats);
      await writeCache(BEHAVIOR_CACHE_KEY, stats, startedAt);
    } catch {}
  }, []);

  // Runs each time Home is shown. Each loader only fetches if its saved copy is old or something changed.
  useFocusEffect(
    useCallback(() => {
      loadAnnouncements();
      (async () => {
        const list = await loadClasses();
        await Promise.all([loadTodayAttendance(list), loadBehaviorStats(list)]);
      })();
    }, [loadClasses, loadAnnouncements, loadTodayAttendance, loadBehaviorStats])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await clearCache(
      CLASSES_CACHE_KEY,
      BEHAVIOR_CACHE_KEY,
      ANNOUNCEMENTS_CACHE_KEY,
      ATTENDANCE_TODAY_CACHE_KEY
    );
    const [list] = await Promise.all([loadClasses({ forceRefresh: true }), loadAnnouncements(true)]);
    await Promise.all([loadBehaviorStats(list, true), loadTodayAttendance(list, true)]);
    setRefreshing(false);
  }, [loadClasses, loadAnnouncements, loadBehaviorStats, loadTodayAttendance]);

  const handleCopyCode = async (code) => {
    if (!code) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Clipboard.setStringAsync(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleAIInsights = () => {
    if (classes.length === 0) {
      Alert.alert('No data', 'Create a class and add students first to generate insights.');
      return;
    }
    setAiInsightsModalVisible(true);
  };

  // Totals for this teacher's classes only
  const loadInsightFigures = async () => {
    const rosters = await Promise.all(classes.map((c) => getStudentsByClassId(c.id)));
    const students = [...new Map(rosters.flat().map((s) => [s.id, s])).values()];
    return buildSnapshot(await withBehaviorScores(students), classes);
  };

  const firstName = (user?.name || 'Teacher').split(' ')[0];
  const dateLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const primaryClass = classes[0] || null;
  const totalRoster = attendanceToday.total || behaviorStats.totalStudents || 0;
  const markedPct = totalRoster > 0 ? Math.max(4, Math.round((attendanceToday.marked / totalRoster) * 100)) : 4;
  const scheduleLine = primaryClass
    ? `${primaryClass.name}${primaryClass.schedule ? ` · ${primaryClass.schedule}` : ''}`
    : 'No class assigned';
  const cardBg = isDark ? theme.card : '#FCFDFC';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.homeBg }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.navy} />
        }
      >
        {/* Top Greeting Header (board 8) */}
        <View style={styles.header}>
          <Image source={ALRAHMA_LOGO} style={styles.logo} resizeMode="contain" />
          <View style={styles.headerText}>
            <Text style={[styles.dateText, { color: theme.muted }]}>{dateLabel}</Text>
            <Text style={[styles.greeting, { color: theme.ink }]} numberOfLines={2}>
              {'Salaam,\n'}
              {firstName}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              accessibilityLabel="Search students"
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.navigate('Students');
              }}
              style={[styles.iconCircle, { backgroundColor: cardBg }]}
              activeOpacity={0.75}
            >
              <Search size={21} color={theme.ink} strokeWidth={1.9} />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityLabel="Notifications"
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setAnnouncementModalVisible(true);
              }}
              style={[styles.iconCircle, { backgroundColor: cardBg }]}
              activeOpacity={0.75}
            >
              <Bell size={21} color={theme.ink} strokeWidth={1.9} />
              {announcements.length > 0 ? (
                <View style={[styles.badge, { backgroundColor: theme.red }]}>
                  <Text style={styles.badgeText}>
                    {announcements.length > 9 ? '9+' : announcements.length}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          </View>
        </View>

        {/* Attendance Hero Card */}
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <View style={styles.between}>
            <Text style={[styles.mutedMeta, { color: theme.muted }]} numberOfLines={1}>
              {scheduleLine}
            </Text>
            <Text style={[styles.mutedMeta, { color: theme.muted }]}>{getIslamicShort()}</Text>
          </View>
          <Text style={[styles.heroStat, { color: theme.ink }]}>
            {attendanceToday.marked} of {totalRoster} marked
          </Text>
          <View style={[styles.progressTrack, { backgroundColor: theme.track }]}>
            <LinearGradient
              colors={gradients.attendanceRamp}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={[styles.progressFill, { width: `${markedPct}%` }]}
            />
          </View>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              navigation.navigate('ClassAttendance', { classId: primaryClass?.id });
            }}
            style={[styles.charcoalPill, { backgroundColor: theme.charcoal }]}
          >
            <Text style={styles.charcoalPillText}>Take attendance</Text>
          </TouchableOpacity>
        </View>

        <AttendanceWeekCard week={attendanceToday.week} cardBg={cardBg} />

        <StudentBehaviorCard
          title={t('teacherHome.behaviorOverview', 'Behavior')}
          scores={behaviorStats.scores}
          average={behaviorStats.averageScore}
          suspended={behaviorStats.suspendedCount}
          atRisk={behaviorStats.needsImprovementCount}
          cardBg={cardBg}
        />

        {/* Join code copy card */}
        {primaryClass?.joinCode ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => handleCopyCode(primaryClass.joinCode)}
            style={[styles.todayCard, { backgroundColor: cardBg }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: theme.ink }]}>{primaryClass.name}</Text>
              <Text style={[styles.mutedMeta, { color: theme.muted }]}>
                Join code {primaryClass.joinCode}
              </Text>
            </View>
            <Text style={[styles.copyLabel, { color: copiedCode ? theme.green : theme.ink }]}>
              {copiedCode ? 'Copied' : 'Copy'}
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* Quick actions (2x2 exact colors from board 8) */}
        <Text style={[styles.sectionTitle, { color: theme.ink }]}>
          {t('teacherHome.quickActions', 'Quick actions')}
        </Text>
        <View style={styles.quickGrid}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              navigation.navigate('StudentForm');
            }}
            style={[
              styles.quickTile,
              styles.quickTilePrimary,
              { backgroundColor: theme.navy, borderColor: theme.navy },
            ]}
          >
            <View style={styles.quickIconHero}>
              <UserPlus size={20} color="#FFFFFF" strokeWidth={1.9} />
            </View>
            <Text style={styles.quickLabelHero}>Add student</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              navigation.navigate('ClassForm');
            }}
            style={[
              styles.quickTile,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <View style={[styles.quickIcon, { backgroundColor: theme.navySoft }]}>
              <Plus size={20} color={theme.navy} strokeWidth={2} />
            </View>
            <Text style={[styles.quickLabel, { color: theme.ink }]}>New class</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              handleAIInsights();
            }}
            style={[
              styles.quickTile,
              styles.quickTileWide,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <View style={[styles.quickIcon, { backgroundColor: theme.greenSoft }]}>
              <Sparkles size={19} color={theme.green} strokeWidth={1.9} />
            </View>
            <Text style={[styles.quickLabel, { color: theme.ink }]}>AI insights</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 112 }} />
      </ScrollView>

      <InsightsModal
        visible={aiInsightsModalVisible}
        onClose={() => setAiInsightsModalVisible(false)}
        load={loadInsightFigures}
        scope={`teacher_${user?.uid}`}
        audience="teacher"
      />

      {/* Announcements Centered Pop-up Modal */}
      <Modal
        visible={announcementModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAnnouncementModalVisible(false)}
      >
        <View style={styles.centerOverlay}>
          <TouchableWithoutFeedback onPress={() => setAnnouncementModalVisible(false)}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={[styles.dialogCard, { backgroundColor: theme.card, maxHeight: '78%' }]}>
            <View style={styles.between}>
              <Text style={[styles.sheetTitle, { color: theme.ink }]}>Announcements</Text>
              <TouchableOpacity
                onPress={() => setAnnouncementModalVisible(false)}
                style={[styles.closeCircle, { backgroundColor: theme.background }]}
              >
                <X size={20} color={theme.ink} />
              </TouchableOpacity>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 10, paddingTop: 14, paddingBottom: 4 }}
            >
              {announcements.length === 0 ? (
                <View style={{ alignItems: 'center', paddingVertical: 28, gap: 8 }}>
                  <Bell size={38} color={theme.muted} strokeWidth={1.6} />
                  <Text style={[styles.emptyNote, { color: theme.muted, paddingVertical: 0 }]}>
                    No announcements yet.
                  </Text>
                </View>
              ) : (
                announcements.map((a) => (
                  <View
                    key={a.id}
                    style={{
                      backgroundColor: theme.background,
                      borderRadius: 18,
                      padding: 14,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <AlertCircle size={16} color={theme.navy} />
                      <Text style={[styles.rowTitle, { color: theme.ink, flex: 1 }]}>{a.title}</Text>
                    </View>
                    <Text style={[styles.aiText, { color: theme.muted, marginTop: 6 }]}>
                      {a.message}
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logo: {
    width: 52,
    height: 52,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  dateText: {
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  greeting: {
    fontFamily: fonts.bold,
    fontSize: 26,
    letterSpacing: -0.9,
    lineHeight: 28,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 6,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 7,
    right: 7,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    fontFamily: fonts.bold,
    fontSize: 9,
    color: '#FFFFFF',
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
  mutedMeta: {
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  heroStat: {
    fontFamily: fonts.bold,
    fontSize: 34,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  progressTrack: {
    height: 12,
    borderRadius: 9,
    marginTop: 10,
    marginBottom: 14,
    overflow: 'hidden',
  },
  progressFill: {
    height: 12,
    borderRadius: 9,
  },
  charcoalPill: {
    minHeight: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  charcoalPillText: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 17,
    marginTop: 6,
  },
  todayCard: {
    borderRadius: 22,
    paddingVertical: 13,
    paddingLeft: 16,
    paddingRight: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowTitle: {
    fontFamily: fonts.bold,
    fontSize: 15,
  },
  cardTitle: {
    fontFamily: fonts.bold,
    fontSize: 17,
  },
  copyLabel: {
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickTile: {
    width: '48.8%',
    minHeight: 64,
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  quickTileWide: {
    width: '100%',
    flexBasis: '100%',
  },
  quickTilePrimary: {
    shadowColor: '#1F3A6E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 4,
  },
  quickIconHero: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabelHero: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: '#FFFFFF',
    flexShrink: 1,
  },
  quickLabel: {
    fontFamily: fonts.bold,
    fontSize: 14,
    flexShrink: 1,
  },
  sheetTitle: {
    fontFamily: fonts.bold,
    fontSize: 22,
    letterSpacing: -0.5,
  },
  closeCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPill: {
    minHeight: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPillText: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  emptyNote: {
    fontFamily: fonts.regular,
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 18,
  },
  centerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10,14,24,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  dialogCard: { borderRadius: 28, padding: 22 },
  aiText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 22 },
  modalFull: { flex: 1 },
  modalFullHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 18,
  },
});
