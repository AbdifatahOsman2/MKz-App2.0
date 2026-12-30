import React, { useContext, useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  RefreshControl,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useFocusEffect, useRoute } from '@react-navigation/native';
import { formatDay } from '../../utils/lessonText';
import { changedSince } from '../../utils/dataChanges';
import { Plus } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { UserContext } from '../../context/UserContext';
import {
  getAllStudents,
  getTeacherClasses,
  getStudentsByClassId,
  getAllClasses,
} from '../../services/firebase.js';
import { getSurahByNumber } from '../../utils/quranData';
import { ARABIC_CATEGORIES } from '../../utils/arabicData';
import AlrahmaHeader from '../../components/AlrahmaHeader';
import { fonts } from '../../theme';

const getCacheKey = (userId) => `@students_cache_${userId}`;
const getCacheTimestampKey = (userId) => `@students_cache_timestamp_${userId}`;
const CACHE_DURATION = 5 * 60 * 1000;

const getInitials = (student) => {
  const first = (student.firstName || student.name?.split(' ')[0] || '').trim();
  const last = (student.lastName || student.name?.split(' ').slice(1).join(' ') || '').trim();
  const a = first.charAt(0).toUpperCase();
  const b = last ? last.charAt(0).toUpperCase() : first.charAt(1).toUpperCase();
  return (a + b) || 'S';
};

const getLatestLesson = (student) => {
  const lessons = student?.lessons || [];
  if (lessons.length === 0) return null;
  const sorted = [...lessons].sort((a, b) => {
    const tA = a?.date?.seconds || (a?.date ? new Date(a.date).getTime() / 1000 : 0);
    const tB = b?.date?.seconds || (b?.date ? new Date(b.date).getTime() / 1000 : 0);
    return tB - tA;
  });
  return sorted[0];
};

const getLessonSubtitle = (student, latest) => {
  if (!latest) return 'No lesson yet';
  if (latest.surahName) {
    const from = latest.fromAyah ?? latest.content?.fromAyah;
    const to = latest.toAyah ?? latest.content?.toAyah;
    if (from && to) return `${latest.surahName} ${from}–${to}`;
    return latest.surahName;
  }
  const surahNum = latest.content?.surah || latest.surahNumber;
  if (surahNum) {
    const surah = getSurahByNumber(surahNum);
    const from = latest.content?.fromAyah ?? latest.fromAyah;
    const to = latest.content?.toAyah ?? latest.toAyah;
    if (surah && from && to) return `${surah.name} ${from}–${to}`;
    if (surah) return surah.name;
  }
  if (latest.title) return latest.title;
  return latest.type || student?.studyType || 'Lesson';
};

const getStatusInfo = (latest, theme) => {
  if (!latest) return { label: 'New', color: theme.muted };
  const status = String(
    latest.status || latest.content?.memorization || ''
  ).toLowerCase();
  if (status === 'needs_help' || status === 'needs help' || status === 'failed') {
    return { label: 'Needs help', color: theme.amber };
  }
  if (status === 'passed' || status === 'completed') {
    return { label: 'Passed', color: theme.green };
  }
  return { label: 'Passed', color: theme.green };
};

const getHomeworkText = (student) => {
  const lessons = student?.lessons || [];
  const pending = lessons.find(
    (l) =>
      l.homework &&
      l.homework.status !== 'completed' &&
      l.homework.status !== 'needs_help'
  );
  if (!pending) return 'No homework';
  const due = pending.homework?.dueDate;
  if (!due) return 'Homework assigned';
  // formatDay reads YYYY-MM-DD as a local day; new Date() would show it a day early
  const day = formatDay(due);
  return day ? `Homework due ${day.split(',')[0]}` : `Homework due ${String(due)}`;
};

const getProgressInfo = (student, latest) => {
  const studyType =
    typeof student.studyType === 'string'
      ? student.studyType
      : student.studyType?.value || 'Quran';

  if (studyType === 'Arabic') {
    const total = ARABIC_CATEGORIES.length || 12;
    const done = student.arabicProgress
      ? ARABIC_CATEGORIES.filter((c) => student.arabicProgress[c.id] === 'completed').length
      : 0;
    if (done === 0 && !latest) return { pct: 0, label: 'Not started' };
    return {
      pct: Math.min(100, Math.round((done / total) * 100)),
      label: `${done} of ${total} skills`,
    };
  }

  // Quran progress
  const surahNum =
    student.quranProgress?.currentSurah || latest?.content?.surah || latest?.surahNumber;
  const surah = surahNum ? getSurahByNumber(surahNum) : null;
  const ayah = Number(
    student.quranProgress?.currentAyah ??
      latest?.content?.toAyah ??
      latest?.toAyah ??
      0
  );
  const totalAyahs = Number(surah?.ayahCount || 0);

  if (!latest && ayah === 0) return { pct: 0, label: 'Not started' };
  if (totalAyahs > 0 && ayah > 0) {
    return {
      pct: Math.min(100, Math.round((ayah / totalAyahs) * 100)),
      label: `Ayah ${ayah} of ${totalAyahs}`,
    };
  }
  return { pct: 0, label: 'Not started' };
};

export default function StudentsTab() {
  const { theme, isDark } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const route = useRoute();

  const [students, setStudents] = useState([]);
  const [classesList, setClassesList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClassId, setFilterClassId] = useState(route.params?.filterClassId || null);

  useEffect(() => {
    if (route.params?.filterClassId !== undefined) {
      setFilterClassId(route.params.filterClassId);
    }
  }, [route.params?.filterClassId]);

  useFocusEffect(
    React.useCallback(() => {
      loadStudents();
    }, [user])
  );

  useEffect(() => {
    if (user?.type === 'admin' || user?.type === 'teacher') {
      (async () => {
        try {
          const list =
            user.type === 'admin'
              ? await getAllClasses()
              : await getTeacherClasses(user.uid);
          setClassesList(list || []);
        } catch {}
      })();
    }
  }, [user]);

  const loadStudents = async (forceRefresh = false) => {
    try {
      const STUDENTS_CACHE_KEY = getCacheKey(user?.uid);
      const CACHE_TIMESTAMP_KEY = getCacheTimestampKey(user?.uid);

      if (!forceRefresh && user?.uid) {
        const cachedData = await AsyncStorage.getItem(STUDENTS_CACHE_KEY);
        if (cachedData) {
          setStudents(JSON.parse(cachedData));
          setLoading(false);
        }
      }

      const timestamp = await AsyncStorage.getItem(CACHE_TIMESTAMP_KEY);
      const now = Date.now();
      const cacheAge = timestamp ? now - parseInt(timestamp, 10) : CACHE_DURATION + 1;

      if (forceRefresh || cacheAge > CACHE_DURATION || changedSince(Number(timestamp))) {
        let studentsData = [];
        if (user?.type === 'admin') {
          studentsData = await getAllStudents();
        } else if (user?.type === 'teacher') {
          const classes = await getTeacherClasses(user.uid);
          const arrays = await Promise.all(classes.map((c) => getStudentsByClassId(c.id)));
          const flat = arrays.flat();
          const seen = new Set();
          studentsData = flat.filter((s) => {
            if (seen.has(s.id)) return false;
            seen.add(s.id);
            return true;
          });
        } else if (user?.type === 'parent') {
          const all = await getAllStudents();
          studentsData = all.filter((s) => s.familyCode === user.familyCode);
        }

        setStudents(studentsData);
        if (user?.uid) {
          await AsyncStorage.setItem(STUDENTS_CACHE_KEY, JSON.stringify(studentsData));
          await AsyncStorage.setItem(CACHE_TIMESTAMP_KEY, String(now));
        }
      }
    } catch (e) {
      // silent
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadStudents(true);
    setRefreshing(false);
  };

  // Single flat alphabetical list — no category splits!
  const displayedStudents = useMemo(() => {
    let list = students;
    if (filterClassId) {
      list = list.filter((s) => s.classId === filterClassId);
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((s) => {
        const full = `${s.firstName || ''} ${s.lastName || ''} ${s.name || ''}`.toLowerCase();
        return full.includes(q);
      });
    }
    return [...list].sort((a, b) => {
      const nameA = (a.name || `${a.firstName || ''} ${a.lastName || ''}`).trim().toLowerCase();
      const nameB = (b.name || `${b.firstName || ''} ${b.lastName || ''}`).trim().toLowerCase();
      return nameA.localeCompare(nameB);
    });
  }, [students, filterClassId, searchQuery]);

  const activeClassName = useMemo(() => {
    if (filterClassId) {
      return classesList.find((c) => c.id === filterClassId)?.name || null;
    }
    if (classesList.length === 1) return classesList[0].name;
    return null;
  }, [filterClassId, classesList]);

  const subtitle = activeClassName
    ? `${activeClassName} · ${displayedStudents.length} student${displayedStudents.length === 1 ? '' : 's'}`
    : `${displayedStudents.length} student${displayedStudents.length === 1 ? '' : 's'}`;

  const canAddStudent = user?.type === 'teacher' || user?.type === 'admin';

  const renderStudentCard = ({ item }) => {
    const fullName =
      `${item.firstName || ''} ${item.lastName || ''}`.trim() || item.name || 'Student';
    const latest = getLatestLesson(item);
    const status = getStatusInfo(latest, theme);
    const lessonText = getLessonSubtitle(item, latest);
    const homeworkText = getHomeworkText(item);
    const progress = getProgressInfo(item, latest);

    return (
      <TouchableOpacity
        activeOpacity={0.78}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          navigation.navigate(
            user?.type === 'parent' ? 'ChildView' : 'StudentView',
            { studentId: item.id }
          );
        }}
        style={[styles.card, { backgroundColor: theme.card }]}
      >
        <View style={[styles.avatar, { backgroundColor: theme.navySoft }]}>
          <Text style={[styles.avatarText, { color: isDark ? '#C9D3EA' : theme.navy }]}>
            {getInitials(item)}
          </Text>
        </View>

        <View style={styles.cardBody}>
          {/* Row 1: Name | Status */}
          <View style={styles.rowBetween}>
            <Text style={[styles.studentName, { color: theme.ink }]} numberOfLines={1}>
              {fullName}
            </Text>
            <Text style={[styles.statusText, { color: status.color }]}>
              {status.label}
            </Text>
          </View>

          {/* Row 2: Lesson | Homework */}
          <View style={styles.rowBetween}>
            <Text style={[styles.lessonText, { color: theme.ink }]} numberOfLines={1}>
              {lessonText}
            </Text>
            <Text style={[styles.hwText, { color: theme.muted }]} numberOfLines={1}>
              {homeworkText}
            </Text>
          </View>

          {/* Thin green progress bar */}
          <View style={[styles.track, { backgroundColor: theme.track }]}>
            <View
              style={[
                styles.trackFill,
                {
                  width: `${progress.pct}%`,
                  backgroundColor: theme.green,
                },
              ]}
            />
          </View>

          {/* Bottom progress caption */}
          <Text style={[styles.progressLabel, { color: theme.muted }]}>
            {progress.label}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.headerBlock}>
        <AlrahmaHeader
          title="Students"
          subtitle={subtitle}
          titleSize={30}
          logoSize={54}
          rightContent={
            canAddStudent ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Add student"
                activeOpacity={0.85}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  navigation.navigate('StudentForm');
                }}
                style={[styles.addBtn, { backgroundColor: theme.navy }]}
              >
                <Plus size={22} color="#FFFFFF" strokeWidth={2.2} />
              </TouchableOpacity>
            ) : null
          }
        />

        {/* Search by name input matching Students_list.pdf */}
        <TextInput
          style={[
            styles.searchInput,
            {
              backgroundColor: theme.card,
              borderColor: isDark ? theme.border : '#E5E8EE',
              color: theme.ink,
            },
          ]}
          placeholder="Search by name"
          placeholderTextColor={theme.muted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
      </View>

      {loading && students.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.navy} />
        </View>
      ) : displayedStudents.length === 0 ? (
        <View style={styles.center}>
          <Text style={[styles.emptyTitle, { color: theme.ink }]}>No students found</Text>
          <Text style={[styles.emptySub, { color: theme.muted }]}>
            {searchQuery
              ? 'Try searching for a different name.'
              : 'Tap + to add your first student.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={displayedStudents}
          renderItem={renderStudentCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.navy}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBlock: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 12,
  },
  addBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInput: {
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  listContent: {
    paddingHorizontal: 18,
    paddingBottom: 112,
    gap: 10,
  },
  card: {
    borderRadius: 22,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  studentName: {
    flex: 1,
    fontFamily: fonts.bold,
    fontSize: 16,
    letterSpacing: -0.2,
  },
  statusText: {
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  lessonText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  hwText: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
  },
  track: {
    height: 6,
    borderRadius: 6,
    marginTop: 5,
    overflow: 'hidden',
  },
  trackFill: {
    height: 6,
    borderRadius: 6,
  },
  progressLabel: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    marginTop: 2,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    gap: 6,
  },
  emptyTitle: {
    fontFamily: fonts.bold,
    fontSize: 17,
  },
  emptySub: {
    fontFamily: fonts.regular,
    fontSize: 13,
    textAlign: 'center',
  },
});
