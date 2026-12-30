import React, { useContext, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TouchableWithoutFeedback,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { BookOpen, X } from 'lucide-react-native';
import { withRosters } from '../../utils/attendanceTrend';
import { useTheme } from '../../context/ThemeContext';
import { UserContext } from '../../context/UserContext';
import { getTeacherClasses, getAllClasses, getAllStudents } from '../../services/firebase.js';
import { readCacheSync, readCacheStale, writeCache } from '../../utils/cacheUtils';
import AlrahmaHeader from '../../components/AlrahmaHeader';
import { fonts } from '../../theme';

const CLASSES_CACHE_KEY = '@classes_tab_cache';

export default function ClassesTab() {
  const { theme, isDark } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const cacheKey = `${CLASSES_CACHE_KEY}_${user?.uid || 'anon'}`;
  const initialClasses = readCacheSync(cacheKey)?.data;
  const [classes, setClasses] = useState(initialClasses || []);
  const [loading, setLoading] = useState(!initialClasses);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedClass, setSelectedClass] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  useFocusEffect(
    React.useCallback(() => {
      loadClasses();
    }, [user])
  );

  const loadClasses = async (forceRefresh = false) => {
    try {
      const cacheKey = `${CLASSES_CACHE_KEY}_${user?.uid || 'anon'}`;
      if (!forceRefresh) {
        const cached = await readCacheStale(cacheKey);
        if (cached) {
          setClasses(cached.data);
          setLoading(false);
          if (!cached.isStale) return;
        }
      }
      const startedAt = Date.now();
      const [found, students] = await Promise.all([
        user?.type === 'admin' ? getAllClasses() : getTeacherClasses(user.uid),
        getAllStudents().catch(() => null),
      ]);
      // Without the student records, fall back to each class's own list
      const classesData = students ? withRosters(found || [], students) : found || [];
      setClasses(classesData);
      await writeCache(cacheKey, classesData, startedAt);
    } catch (error) {
      // silent
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await loadClasses(true);
    setRefreshing(false);
  }, [user]);

  const handleCopy = async (code, id) => {
    if (!code) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Clipboard.setStringAsync(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const renderClassItem = ({ item }) => {
    const enrolled = item.students?.length || 0;
    const cap = item.expectedStudents || item.capacity || 20;
    const over = enrolled > cap;
    const pct = cap > 0 ? Math.min(100, Math.round((enrolled / cap) * 100)) : 0;

    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setSelectedClass(item);
        }}
        style={[styles.card, { backgroundColor: theme.card }]}
      >
        <View style={styles.cardTop}>
          <View style={[styles.iconBox, { backgroundColor: theme.greenSoft }]}>
            <BookOpen size={20} color={theme.green} strokeWidth={1.8} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.className, { color: theme.ink }]} numberOfLines={2}>
              {item.name}
            </Text>
            <Text style={[styles.meta, { color: theme.muted }]} numberOfLines={1}>
              {item.schedule ? `${item.schedule} · ` : ''}
              {enrolled} of {cap} students
            </Text>
          </View>
        </View>
        <View style={[styles.track, { backgroundColor: theme.track }]}>
          <View
            style={[
              styles.trackFill,
              {
                width: `${pct}%`,
                backgroundColor: over ? theme.amber : theme.green,
              },
            ]}
          />
        </View>
      </TouchableOpacity>
    );
  };

  const modalEnrolled = selectedClass?.students?.length || 0;
  const modalCap = selectedClass?.expectedStudents || selectedClass?.capacity || 20;
  const modalOver = modalEnrolled - modalCap;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.headerWrap}>
        <AlrahmaHeader title="Classes" titleSize={28} logoSize={54} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.navy} />
        </View>
      ) : classes.length > 0 ? (
        <FlatList
          data={classes}
          renderItem={renderClassItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.navy}
            />
          }
        />
      ) : (
        <View style={styles.center}>
          <BookOpen size={48} color={theme.muted} strokeWidth={1.6} />
          <Text style={[styles.emptyTitle, { color: theme.ink }]}>No classes yet</Text>
          <Text style={[styles.meta, { color: theme.muted, textAlign: 'center' }]}>
            {user?.type === 'admin'
              ? 'Create your first class to get started.'
              : 'You are not assigned to any classes yet.'}
          </Text>
        </View>
      )}

      {/* Class Details Pop-up Bottom Sheet (Board 24) */}
      <Modal
        visible={Boolean(selectedClass)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedClass(null)}
      >
        <View style={styles.sheetOverlay}>
          <TouchableWithoutFeedback onPress={() => setSelectedClass(null)}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>

          {selectedClass ? (
            <View style={[styles.sheet, { backgroundColor: theme.card }]}>
              <ScrollView contentContainerStyle={styles.sheetBody} showsVerticalScrollIndicator={false}>
              <View style={styles.sheetHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sheetTitle, { color: theme.ink }]}>
                    {selectedClass.name}
                  </Text>
                  {selectedClass.description ? (
                    <Text style={[styles.meta, { color: theme.muted, marginTop: 2 }]}>
                      {selectedClass.description}
                    </Text>
                  ) : null}
                </View>
                <TouchableOpacity
                  accessibilityLabel="Close"
                  onPress={() => setSelectedClass(null)}
                  style={[styles.closeBtn, { backgroundColor: theme.background }]}
                >
                  <X size={20} color={theme.ink} />
                </TouchableOpacity>
              </View>

              <View>
                <View style={[styles.detailRow, { borderBottomColor: theme.track }]}>
                  <Text style={[styles.detailLabel, { color: theme.muted }]}>Status</Text>
                  <Text style={[styles.detailValue, { color: theme.green }]}>
                    {selectedClass.status === 'inactive' ? 'Inactive' : 'Active'}
                  </Text>
                </View>
                <View style={[styles.detailRow, { borderBottomColor: theme.track }]}>
                  <Text style={[styles.detailLabel, { color: theme.muted }]}>Schedule</Text>
                  <Text style={[styles.detailValue, { color: theme.ink }]}>
                    {selectedClass.schedule || 'Not set'}
                  </Text>
                </View>
                <View style={[styles.detailRow, { borderBottomColor: theme.track }]}>
                  <Text style={[styles.detailLabel, { color: theme.muted }]}>Students</Text>
                  <Text style={[styles.detailValue, { color: theme.ink }]}>
                    {modalEnrolled} of {modalCap}
                    {modalOver > 0 ? (
                      <Text style={{ color: theme.amber }}> · {modalOver} over</Text>
                    ) : null}
                  </Text>
                </View>
              </View>

              {selectedClass.joinCode ? (
                <View style={[styles.joinBox, { backgroundColor: theme.background }]}>
                  <View>
                    <Text style={[styles.meta, { color: theme.muted }]}>Join code</Text>
                    <Text style={[styles.joinCode, { color: theme.ink }]}>
                      {selectedClass.joinCode}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleCopy(selectedClass.joinCode, selectedClass.id)}
                    style={[styles.copyPill, { backgroundColor: theme.card }]}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.copyPillText,
                        { color: copiedId === selectedClass.id ? theme.green : theme.ink },
                      ]}
                    >
                      {copiedId === selectedClass.id ? 'Copied' : 'Copy'}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              {/* Take attendance quick button inside class sheet */}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  const id = selectedClass.id;
                  setSelectedClass(null);
                  navigation.navigate('ClassAttendance', { classId: id });
                }}
                style={[styles.attendanceBtn, { backgroundColor: theme.navy }]}
              >
                <Text style={styles.attendanceBtnText}>Take attendance</Text>
              </TouchableOpacity>

              <View style={styles.sheetActions}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    const cls = selectedClass;
                    setSelectedClass(null);
                    navigation.navigate('ClassForm', { classData: cls });
                  }}
                  style={[styles.actionBtn, { backgroundColor: theme.background }]}
                >
                  <Text style={[styles.actionBtnText, { color: theme.ink }]}>Edit class</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => {
                    const id = selectedClass.id;
                    setSelectedClass(null);
                    navigation.navigate('ClassView', { classId: id });
                  }}
                  style={[
                    styles.actionBtn,
                    { backgroundColor: isDark ? theme.navy : '#14264A' },
                  ]}
                >
                  <Text style={[styles.actionBtnText, { color: '#FFFFFF' }]}>
                    View students
                  </Text>
                </TouchableOpacity>
              </View>
              </ScrollView>
            </View>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerWrap: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 12,
  },
  listContent: {
    paddingHorizontal: 18,
    paddingBottom: 112,
    gap: 12,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    gap: 8,
  },
  emptyTitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
    marginTop: 6,
  },
  card: {
    borderRadius: 22,
    padding: 16,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  className: {
    fontFamily: fonts.bold,
    fontSize: 15,
  },
  meta: {
    fontFamily: fonts.regular,
    fontSize: 13,
    marginTop: 2,
  },
  track: {
    height: 8,
    borderRadius: 9,
    marginTop: 12,
    overflow: 'hidden',
  },
  trackFill: {
    height: 8,
    borderRadius: 9,
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(10,14,24,0.6)',
  },
  sheet: {
    borderRadius: 28,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  sheetBody: {
    padding: 20,
    gap: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  sheetTitle: {
    fontFamily: fonts.bold,
    fontSize: 22,
    letterSpacing: -0.5,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  detailLabel: {
    fontFamily: fonts.regular,
    fontSize: 14,
  },
  detailValue: {
    fontFamily: fonts.bold,
    fontSize: 14,
  },
  joinBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 14,
    paddingVertical: 8,
    paddingLeft: 14,
    paddingRight: 8,
  },
  joinCode: {
    fontFamily: fonts.bold,
    fontSize: 22,
    letterSpacing: 3,
  },
  copyPill: {
    minHeight: 44,
    borderRadius: 999,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyPillText: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  attendanceBtn: {
    minHeight: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attendanceBtnText: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
});
