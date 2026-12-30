import React, { useState, useEffect, useContext, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import AlrahmaHeader from '../components/AlrahmaHeader';
import {
  getAllClasses,
  getStudentsByClassId,
  updateStudentAttendance,
} from '../services/firebase';
import { fonts } from '../theme';
import { Check } from 'lucide-react-native';

const getTodayKey = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function ClassAttendance() {
  const { theme, isDark } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const route = useRoute();

  const initialClassId = route.params?.classId || null;
  const dateStr = route.params?.dateStr || getTodayKey();

  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState(initialClassId);
  const [students, setStudents] = useState([]);
  const [statuses, setStatuses] = useState({});
  const [originalStatuses, setOriginalStatuses] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const isAdmin = user?.type === 'admin';

  // Load classes (teachers see their own; admins see all)
  useEffect(() => {
    const loadClasses = async () => {
      try {
        const all = await getAllClasses();
        const visible = isAdmin
          ? all
          : all.filter(
              (c) =>
                c.teacherId === user?.uid ||
                (Array.isArray(c.teacherIds) && c.teacherIds.includes(user?.uid)) ||
                c.id === initialClassId
            );
        setClasses(visible);
        if (!selectedClassId && visible.length > 0) {
          setSelectedClassId(visible[0].id);
        } else if (visible.length === 0) {
          setLoading(false);
        }
      } catch (err) {
        console.error('Error loading classes for attendance:', err);
        setLoading(false);
      }
    };
    loadClasses();
  }, [user?.uid, isAdmin]);

  // Load students for selected class
  useEffect(() => {
    if (!selectedClassId) return;
    const loadRoster = async () => {
      try {
        setLoading(true);
        const roster = await getStudentsByClassId(selectedClassId);
        const sorted = [...roster].sort((a, b) => {
          const nameA = `${a.firstName || a.name || ''} ${a.lastName || ''}`.toLowerCase();
          const nameB = `${b.firstName || b.name || ''} ${b.lastName || ''}`.toLowerCase();
          return nameA.localeCompare(nameB);
        });
        setStudents(sorted);

        const map = {};
        sorted.forEach((s) => {
          const rec = s.attendance?.[dateStr];
          if (rec?.status) {
            map[s.id] = rec.status;
          }
        });
        setStatuses(map);
        setOriginalStatuses(map);
      } catch (err) {
        console.error('Error loading roster:', err);
      } finally {
        setLoading(false);
      }
    };
    loadRoster();
  }, [selectedClassId, dateStr]);

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId),
    [classes, selectedClassId]
  );

  const markedCount = useMemo(
    () => students.filter((s) => Boolean(statuses[s.id])).length,
    [students, statuses]
  );

  const progressPct = students.length > 0 ? Math.round((markedCount / students.length) * 100) : 0;

  const toggleStatus = (studentId, nextStatus) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setStatuses((prev) => ({
      ...prev,
      [studentId]: prev[studentId] === nextStatus ? undefined : nextStatus,
    }));
  };

  const markRestPresent = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setStatuses((prev) => {
      const next = { ...prev };
      students.forEach((s) => {
        if (!next[s.id]) {
          next[s.id] = 'present';
        }
      });
      return next;
    });
  };

  const handleSave = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const updates = students.filter(
      (s) => statuses[s.id] && statuses[s.id] !== originalStatuses[s.id]
    );
    if (updates.length === 0) {
      Alert.alert('Saved', 'All marked attendance records are up to date.');
      return;
    }

    try {
      setSaving(true);
      await Promise.all(
        updates.map((s) => updateStudentAttendance(s.id, dateStr, statuses[s.id], ''))
      );
      setOriginalStatuses({ ...statuses });
      Alert.alert('Attendance saved', `Updated ${updates.length} student${updates.length === 1 ? '' : 's'}.`, [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      console.error('Error saving attendance:', err);
      Alert.alert('Error', 'Could not save attendance. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const subtitleText = selectedClass
    ? `${selectedClass.name} · ${markedCount} of ${students.length} marked`
    : `${markedCount} of ${students.length} marked`;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <AlrahmaHeader
          title="Attendance"
          subtitle={subtitleText}
          titleSize={30}
          showBack
          onBack={() => navigation.goBack()}
        />

        {/* Class switcher (especially helpful for admins & multi-class teachers) */}
        {classes.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.classChips}
          >
            {classes.map((cls) => {
              const active = cls.id === selectedClassId;
              return (
                <TouchableOpacity
                  key={cls.id}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSelectedClassId(cls.id);
                  }}
                  activeOpacity={0.8}
                  style={[
                    styles.classChip,
                    {
                      backgroundColor: active ? theme.navy : theme.card,
                      borderColor: active ? theme.navy : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.classChipText,
                      { color: active ? '#FFFFFF' : theme.ink },
                    ]}
                    numberOfLines={1}
                  >
                    {cls.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : null}

        {/* Progress track */}
        <View style={[styles.progressTrack, { backgroundColor: theme.track }]}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${progressPct}%`,
                backgroundColor: theme.green,
              },
            ]}
          />
        </View>

        {/* Mark the rest present pill */}
        {students.length > 0 && markedCount < students.length ? (
          <TouchableOpacity
            onPress={markRestPresent}
            activeOpacity={0.8}
            style={[styles.secondaryPill, { backgroundColor: theme.card }]}
          >
            <Check size={16} color={theme.green} strokeWidth={2.4} />
            <Text style={[styles.secondaryPillText, { color: theme.ink }]}>
              Mark the rest present
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* Student roll-call rows */}
        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={theme.navy} />
          </View>
        ) : students.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card }]}>
            <Text style={[styles.emptyTitle, { color: theme.ink }]}>
              No students in this class
            </Text>
            <Text style={[styles.emptySubtitle, { color: theme.muted }]}>
              Add students to this class to take daily attendance.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {students.map((student) => {
              const name =
                `${student.firstName || student.name || ''} ${student.lastName || ''}`.trim() ||
                'Student';
              const status = statuses[student.id];

              const options = [
                { key: 'present', label: 'P', activeBg: theme.green },
                { key: 'late', label: 'L', activeBg: theme.amber },
                { key: 'absent', label: 'A', activeBg: theme.red },
              ];

              return (
                <View
                  key={student.id}
                  style={[styles.studentRow, { backgroundColor: theme.card }]}
                >
                  <TouchableOpacity
                    style={styles.nameArea}
                    activeOpacity={0.7}
                    onPress={() =>
                      navigation.navigate('StudentView', { studentId: student.id })
                    }
                  >
                    <Text style={[styles.studentName, { color: theme.ink }]} numberOfLines={1}>
                      {name}
                    </Text>
                  </TouchableOpacity>

                  <View style={styles.statusButtons}>
                    {options.map((opt) => {
                      const active = status === opt.key;
                      return (
                        <TouchableOpacity
                          key={opt.key}
                          accessibilityRole="button"
                          accessibilityLabel={`${name} ${opt.key}`}
                          accessibilityState={{ selected: active }}
                          onPress={() => toggleStatus(student.id, opt.key)}
                          activeOpacity={0.8}
                          style={[
                            styles.statusCircle,
                            {
                              backgroundColor: active
                                ? opt.activeBg
                                : isDark
                                ? theme.background
                                : '#F5F6FA',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusCircleText,
                              {
                                color: active ? '#FFFFFF' : theme.muted,
                              },
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Save attendance button */}
        {students.length > 0 ? (
          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
            style={[
              styles.saveButton,
              {
                backgroundColor: saving ? theme.muted : theme.navy,
              },
            ]}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveButtonText}>Save attendance</Text>
            )}
          </TouchableOpacity>
        ) : null}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 12,
  },
  classChips: {
    gap: 8,
    paddingVertical: 2,
  },
  classChip: {
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  classChipText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  progressTrack: {
    height: 8,
    borderRadius: 9,
    overflow: 'hidden',
    marginTop: 4,
  },
  progressFill: {
    height: 8,
    borderRadius: 9,
  },
  secondaryPill: {
    minHeight: 48,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  secondaryPillText: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  centerState: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyCard: {
    borderRadius: 22,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontFamily: fonts.bold,
    fontSize: 17,
  },
  emptySubtitle: {
    fontFamily: fonts.regular,
    fontSize: 13,
    textAlign: 'center',
  },
  list: {
    gap: 10,
  },
  studentRow: {
    borderRadius: 22,
    paddingVertical: 10,
    paddingLeft: 16,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  nameArea: {
    flex: 1,
    paddingVertical: 8,
  },
  studentName: {
    fontFamily: fonts.bold,
    fontSize: 15,
  },
  statusButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  statusCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusCircleText: {
    fontFamily: fonts.bold,
    fontSize: 14,
  },
  saveButton: {
    minHeight: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  saveButtonText: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
});
