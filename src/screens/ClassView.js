import React, { useState, useContext, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Alert,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import { changedSince } from '../utils/dataChanges';
import {
  ChevronLeft,
  Calendar,
  Info,
  Share2,
  Copy,
  User,
  Clock,
  AlertCircle,
  Edit2,
  Trash2,
  LogOut,
  RefreshCw,
  ChevronRight,
} from 'lucide-react-native';
import { doc, getDoc, collection, query, where, getDocs, deleteField } from 'firebase/firestore';
import { deleteDoc, updateDoc, writeBatch } from '../services/firestoreWrites';
import { db, leaveSharedClass, getStudentsByClassId } from '../services/firebase.js';
import { AttendanceWeekCard, StudentBehaviorCard } from '../components/DashboardCharts';
import { withBehaviorScores } from '../services/behaviorScores';
import { currentScore } from '../utils/behavior';
import { getWeekDays } from '../utils/attendanceTrend';
import { fonts } from '../theme';
import * as Clipboard from 'expo-clipboard';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function ClassView() {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const route = useRoute();
  const { classId } = route.params;

  const [classData, setClassData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);
  const [scored, setScored] = useState([]); // the same students with their behavior scores
  const [teacherName, setTeacherName] = useState('');

  // Reloads when you come back, but only if something was saved or 5 minutes passed
  const loaded = useRef({ classId: null, at: 0 });
  useFocusEffect(
    useCallback(() => {
      const last = loaded.current;
      const sameClass = last.classId === classId;
      if (sameClass && Date.now() - last.at < 5 * 60 * 1000 && !changedSince(last.at)) return;
      loaded.current = { classId, at: Date.now() };
      loadClassData(!sameClass);
      // For the attendance and behavior charts
      loadRoster();
    }, [classId])
  );

  // Attendance shows as soon as the students arrive; it does not wait on behavior records
  const loadRoster = async () => {
    try {
      const roster = await getStudentsByClassId(classId);
      setStudents(roster);
      setScored(await withBehaviorScores(roster));
    } catch (error) {
      console.error('Error loading class students:', error);
    }
  };

  const loadClassData = async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);

      // Get class document
      const classRef = doc(db, 'classes', classId);
      const classSnap = await getDoc(classRef);

      if (classSnap.exists()) {
        const data = { id: classSnap.id, ...classSnap.data() };
        setClassData(data);
        // Show the teacher by name; the saved id means nothing to a person
        const owner = data.teacherId ? await getDoc(doc(db, 'users', data.teacherId)).catch(() => null) : null;
        setTeacherName(owner?.exists() ? owner.data().name || owner.data().email || '' : '');
      }
    } catch (error) {
      console.error('Error loading class:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyJoinCode = async () => {
    if (classData?.joinCode) {
      await Clipboard.setStringAsync(classData.joinCode);
      Alert.alert('Copied!', 'Join code copied to clipboard');
    }
  };

  const handleShareJoinCode = async () => {
    if (classData?.joinCode) {
      try {
        await Share.share({
          message: `Join my class "${classData.name}"!\n\nJoin Code: ${classData.joinCode}\n\nUse this code to join the class.`,
        });
      } catch (error) {
        console.error('Error sharing:', error);
      }
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return 'N/A';
    }
  };

  const handleEdit = () => navigation.navigate('ClassForm', { classData });

  const handleDeleteClass = () => {
    Alert.alert(
      'Delete Class?',
      `Are you sure you want to delete "${classData.name}"?\n\nThis will:\n• Remove all student enrollments\n• Delete all class data\n• This action cannot be undone`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Clear classId from all students who belong to this class
              const studentsQuery = query(
                collection(db, 'students'),
                where('classId', '==', classId)
              );
              const studentsSnap = await getDocs(studentsQuery);
              if (studentsSnap.size > 0) {
                const batch = writeBatch(db);
                studentsSnap.docs.forEach(studentDoc => {
                  batch.update(studentDoc.ref, {
                    classId: deleteField(),
                    updatedAt: new Date().toISOString(),
                  });
                });
                await batch.commit();
              }

              const classRef = doc(db, 'classes', classId);
              await deleteDoc(classRef);

              Alert.alert('Success', 'Class deleted successfully');
              navigation.goBack();
            } catch (error) {
              console.error('Error deleting class:', error);
              Alert.alert('Error', 'Failed to delete class. Please try again.');
            }
          },
        },
      ]
    );
  };

  const handleSyncStudentCount = () => {
    Alert.alert(
      'Sync Student Count?',
      'This will recalculate the enrolled count by checking which students actually belong to this class. Use this to fix inaccurate counts after manual Firebase edits.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sync',
          onPress: async () => {
            try {
              setLoading(true);
              // Query students whose classId matches this class
              const studentsQuery = query(
                collection(db, 'students'),
                where('classId', '==', classId)
              );
              const studentsSnap = await getDocs(studentsQuery);
              const realStudentIds = studentsSnap.docs.map(d => d.id);

              // Overwrite the class students array with the real list
              const classRef = doc(db, 'classes', classId);
              await updateDoc(classRef, {
                students: realStudentIds,
                updatedAt: new Date().toISOString(),
              });

              await loadClassData();
              Alert.alert(
                'Synced!',
                `Student count updated to ${realStudentIds.length} enrolled student${realStudentIds.length !== 1 ? 's' : ''}.`
              );
            } catch (error) {
              console.error('Error syncing student count:', error);
              Alert.alert('Error', 'Failed to sync student count. Please try again.');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleLeaveClass = () => {
    Alert.alert(
      'Leave Class?',
      `Are you sure you want to remove your access to "${classData.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);
              await leaveSharedClass(classId, user.uid);

              // Clear students cache to remove these students from view
              await AsyncStorage.removeItem(`@students_cache_${user.uid}`);
              await AsyncStorage.removeItem(`@students_cache_timestamp_${user.uid}`);

              Alert.alert('Success', 'You have left the class');
              navigation.goBack();
            } catch (error) {
              console.error('Error leaving class:', error);
              Alert.alert('Error', 'Failed to leave class');
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const isTeacher = user?.type === 'teacher' || user?.type === 'admin';

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!classData) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.errorContainer}>
          <AlertCircle size={48} color={theme.error} />
          <Text style={[theme.typography.h2, { color: theme.muted, marginTop: 16 }]}>
            Class not found
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const enrolledCount = students.length || classData.students?.length || 0;
  const expectedStudents = classData.expectedStudents || classData.capacity || 20;
  const fillRate = Math.round((enrolledCount / expectedStudents) * 100);
  const scores = scored
    .map((st) => ({ name: st.name || `${st.firstName || ''} ${st.lastName || ''}`.trim(), score: currentScore(st) }))
    .sort((a, b) => a.score - b.score);
  const average = scores.length ? Math.round(scores.reduce((sum, st) => sum + st.score, 0) / scores.length) : 100;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <ChevronLeft size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={[theme.typography.h2, { color: theme.primary, flex: 1 }]}>
          Class Details
        </Text>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Everything about the class at a glance */}
        <View style={[styles.summaryCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
          <View style={styles.summaryHeader}>
            <Text style={[styles.summaryName, { color: theme.ink }]}>{classData.name}</Text>
            {user?.type === 'admin' && (
              <TouchableOpacity
                accessibilityLabel="Edit class"
                onPress={handleEdit}
                style={[styles.summaryIconButton, { backgroundColor: theme.background }]}
                activeOpacity={0.7}
              >
                <Edit2 size={18} color={theme.ink} strokeWidth={2} />
              </TouchableOpacity>
            )}
          </View>

          <Text style={[styles.summaryMeta, { color: theme.muted }]}>
            <Text style={{ color: classData.status === 'inactive' ? theme.error : theme.success, fontFamily: fonts.bold }}>
              {classData.status === 'inactive' ? 'Inactive' : 'Active'}
            </Text>
            {classData.schedule ? ` · ${classData.schedule}` : ''}
          </Text>
          {classData.description ? (
            <Text style={[styles.summaryDescription, { color: theme.muted }]}>{classData.description}</Text>
          ) : null}

          <View style={styles.summaryStats}>
            <TouchableOpacity
              style={[styles.summaryStat, { backgroundColor: theme.navy }]}
              onPress={() => navigation.navigate('MainTabs', { screen: 'Students', params: { filterClassId: classId } })}
              activeOpacity={0.8}
            >
              <Text style={[styles.summaryNumber, { color: '#FFFFFF' }]}>{enrolledCount}</Text>
              <View style={styles.summaryStatRow}>
                <Text style={[styles.summaryLabel, { color: '#FFFFFF' }]}>Enrolled</Text>
                <ChevronRight size={14} color="#F2C14E" />
              </View>
            </TouchableOpacity>
            {[
              [expectedStudents, 'Expected'],
              [`${fillRate}%`, 'Fill rate'],
            ].map(([number, label]) => (
              <View key={label} style={[styles.summaryStat, { backgroundColor: theme.background }]}>
                <Text style={[styles.summaryNumber, { color: theme.ink }]}>{number}</Text>
                <Text style={[styles.summaryLabel, { color: theme.muted }]}>{label}</Text>
              </View>
            ))}
          </View>

          <View style={[styles.summaryCode, { backgroundColor: theme.background }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.summaryLabel, { color: theme.muted }]}>Join code</Text>
              <Text style={[styles.summaryCodeText, { color: theme.ink }]}>{classData.joinCode}</Text>
            </View>
            <TouchableOpacity
              accessibilityLabel="Copy join code"
              style={[styles.summaryIconButton, { backgroundColor: theme.card }]}
              onPress={handleCopyJoinCode}
              activeOpacity={0.7}
            >
              <Copy size={18} color={theme.ink} />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityLabel="Share join code"
              style={[styles.summaryIconButton, { backgroundColor: theme.card }]}
              onPress={handleShareJoinCode}
              activeOpacity={0.7}
            >
              <Share2 size={18} color={theme.ink} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Account Information */}
        <View style={styles.section}>
          <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
            CLASS INFORMATION
          </Text>
          <View style={[styles.infoCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
            <View style={styles.infoRow}>
              <Info size={16} color={theme.muted} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={[theme.typography.caption, { color: theme.muted }]}>Created</Text>
                <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2 }]}>
                  {formatDate(classData.createdAt)}
                </Text>
              </View>
            </View>
            <View style={[styles.infoRow, { marginTop: 12 }]}>
              <Clock size={16} color={theme.muted} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={[theme.typography.caption, { color: theme.muted }]}>Last Updated</Text>
                <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2 }]}>
                  {formatDate(classData.updatedAt)}
                </Text>
              </View>
            </View>
            {teacherName ? (
              <View style={[styles.infoRow, { marginTop: 12 }]}>
                <User size={16} color={theme.muted} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Teacher</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2 }]}>
                    {teacherName}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        </View>

        {/* Charts */}
        <View style={{ gap: 12, marginBottom: 24 }}>
          <AttendanceWeekCard week={getWeekDays(students)} cardBg={theme.card} />
          <StudentBehaviorCard
            scores={scores}
            average={average}
            suspended={scores.filter((st) => st.score < 50).length}
            atRisk={scores.filter((st) => st.score >= 50 && st.score < 70).length}
            cardBg={theme.card}
          />
        </View>

        {/* Actions Section */}
        <View style={{ gap: 12, marginBottom: 20 }}>
          {/* Sync Student Count Button (Admin only) */}
          {user?.type === 'admin' && (
            <TouchableOpacity
              style={[styles.syncCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}
              onPress={handleSyncStudentCount}
              activeOpacity={0.7}
            >
              <View style={[styles.syncIconContainer, { backgroundColor: theme.info + '15' }]}>
                <RefreshCw size={20} color={theme.info} strokeWidth={2} />
              </View>
              <View style={styles.syncTextContainer}>
                <Text style={[styles.syncLabel, { color: theme.primary }]}>Sync Student Count</Text>
                <Text style={[styles.syncDesc, { color: theme.muted }]}>Fix inaccurate enrollment numbers</Text>
              </View>
              <ChevronRight size={18} color={theme.muted} strokeWidth={2} />
            </TouchableOpacity>
          )}

          {/* Delete Button (Admin or Owner) */}
          {(user?.type === 'admin' || (user?.type === 'teacher' && classData.teacherId === user.uid)) && (
            <TouchableOpacity
              style={[
                styles.deleteButton,
                {
                  backgroundColor: theme.error + '08',
                  borderColor: theme.error + '30',
                }
              ]}
              onPress={handleDeleteClass}
              activeOpacity={0.6}
            >
              <Trash2 size={18} color={theme.error} strokeWidth={2} />
              <Text style={[styles.deleteButtonText, { color: theme.error }]}>
                Delete Class
              </Text>
            </TouchableOpacity>
          )}

          {/* Leave Button (Shared Teacher) */}
          {user?.type === 'teacher' && classData.sharedWith?.includes(user.uid) && (
            <TouchableOpacity
              style={[
                styles.deleteButton,
                {
                  backgroundColor: theme.warning + '08',
                  borderColor: theme.warning + '30',
                }
              ]}
              onPress={handleLeaveClass}
              activeOpacity={0.6}
            >
              <LogOut size={18} color={theme.warning} strokeWidth={2} />
              <Text style={[styles.deleteButtonText, { color: theme.warning }]}>
                Leave Class
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  summaryCard: { borderRadius: 22, padding: 16, marginBottom: 24, gap: 10 },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  summaryName: { flex: 1, fontFamily: fonts.bold, fontSize: 24, letterSpacing: -0.5 },
  summaryMeta: { fontFamily: fonts.regular, fontSize: 13, textTransform: 'capitalize', marginTop: -6 },
  summaryDescription: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  summaryStats: { flexDirection: 'row', gap: 8 },
  summaryStat: { flex: 1, borderRadius: 16, padding: 12 },
  summaryStatRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  summaryNumber: { fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.5 },
  summaryLabel: { fontFamily: fonts.regular, fontSize: 13 },
  summaryCode: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 16, padding: 12 },
  summaryCodeText: { fontFamily: fonts.bold, fontSize: 22, letterSpacing: 3 },
  summaryIconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 24,
  },
  infoCard: {
    borderRadius: 12,
    padding: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  deleteButton: {
    marginTop: 8,
    marginBottom: 0,
    marginHorizontal: 0,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 14,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  deleteButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  syncCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 16,
    gap: 14,
    marginBottom: 4,
  },
  syncIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncTextContainer: {
    flex: 1,
  },
  syncLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  syncDesc: {
    fontSize: 12,
    marginTop: 2,
  },
});
