import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Modal,
  Alert,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import {
  ChevronLeft,
  User,
  BookOpen,
  Calendar,
  TrendingUp,
  MessageSquare,
  Phone,
  Mail,
  Award,
  Clock,
  Shield,
  Info,
  AlertCircle,
  Users,
  CheckCircle,
  Sunrise,
  Sunset,
  ArrowRightLeft,
  X,
  ChevronRight,
  Edit2,
  Trash2,
  CheckSquare,
  Square,
  Plus,
} from 'lucide-react-native';
import { Linking } from 'react-native';
import AlrahmaHeader from '../components/AlrahmaHeader';
import BehaviorSheet from '../components/BehaviorSheet';
import { withBehaviorScores } from '../services/behaviorScores';
import { readCacheSync, writeCache } from '../utils/cacheUtils';
import {
  getStudentById,
  getAllClasses,
  updateStudentRecord,
  updateFamilyNameByCode
} from '../services/firebase.js';
import { doc, arrayUnion, arrayRemove, getDoc } from 'firebase/firestore';
import { deleteDoc, updateDoc } from '../services/firestoreWrites';
import { db } from '../services/firebase.js';
import { BottomSheetModal } from '../components/modals';
import { PrimaryButton, SecondaryButton } from '../components/buttons';
import { CustomInput, CustomPicker } from '../components/form';
import { formatLessonForDisplay, getSurahByNumber } from '../utils/quranData';
import {
  ARABIC_CATEGORIES,
  getStatusColor,
  getStatusLabel,
} from '../utils/arabicData';

export default function StudentView() {
  const { theme, isDark } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const route = useRoute();
  const { studentId } = route.params;

  const studentCacheKey = `@student_detail_${studentId}`;
  const initialStudent = readCacheSync(studentCacheKey)?.data || null;
  const [student, setStudent] = useState(initialStudent);
  const [loading, setLoading] = useState(!initialStudent);
  const [className, setClassName] = useState(null);
  const [recentLessons, setRecentLessons] = useState([]);
  const [transferModalVisible, setTransferModalVisible] = useState(false);
  const [availableClasses, setAvailableClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [transferring, setTransferring] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    familyName: '',
    age: '',
    parentPhone: '',
    schedule: '',
    studyType: '',
    status: '',
  });
  const [applyToFamily, setApplyToFamily] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showFamilyCode, setShowFamilyCode] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [behaviorSheetVisible, setBehaviorSheetVisible] = useState(false);

  useFocusEffect(
    React.useCallback(() => {
      loadStudent();
    }, [studentId])
  );

  const loadStudent = async () => {
    try {
      // Never block an already-rendered profile with a full-screen spinner on focus return
      if (!student && !readCacheSync(studentCacheKey)?.data) {
        setLoading(true);
      }
      const [studentData] = await withBehaviorScores([await getStudentById(studentId)]);
      setStudent(studentData);
      writeCache(studentCacheKey, studentData);

      // Fetch class name if student has a classId (non-blocking)
      if (studentData.classId) {
        getDoc(doc(db, 'classes', studentData.classId))
          .then((classSnap) => {
            setClassName(classSnap.exists() ? classSnap.data().name || 'Unknown Class' : 'Class not found');
          })
          .catch(() => setClassName('Error loading class'));
      } else {
        setClassName(null);
      }

      // Get recent lessons (last 5)
      if (studentData.lessons && studentData.lessons.length > 0) {
        const sortedLessons = [...studentData.lessons].sort((a, b) => {
          const dateA = a.date?.seconds || 0;
          const dateB = b.date?.seconds || 0;
          return dateB - dateA;
        });
        setRecentLessons(sortedLessons.slice(0, 5));
      } else {
        setRecentLessons([]);
      }
    } catch (error) {
      console.error('Error loading student:', error);
    } finally {
      setLoading(false);
    }
  };

  // Helper to safely get string from potential {value, label} objects
  const getDisplayValue = (field, defaultValue = '') => {
    if (!field) return defaultValue;
    if (typeof field === 'string') return field;
    return field.value || field.label || defaultValue;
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

  if (!student) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.errorContainer}>
          <Text style={[theme.typography.h2, { color: theme.muted }]}>Student not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const studentName = student.name || `${student.firstName || ''} ${student.lastName || ''}`.trim();

  // Calculate attendance stats
  const attendanceEntries = student.attendance ? Object.values(student.attendance) : [];
  const totalDays = attendanceEntries.length;
  const presentDays = attendanceEntries.filter(a => a.status === 'present').length;
  const absentDays = attendanceEntries.filter(a => a.status === 'absent').length;
  const lateDays = attendanceEntries.filter(a => a.status === 'late').length;
  const attendanceRate = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

  // recentLessons is now managed in state and set in loadStudent()

  // Get recent teacher comments
  const teacherComments = student.teacherComments ? Object.entries(student.teacherComments)
    .map(([date, data]) => ({ date, ...data }))
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 3) : [];

  // Format dates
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

  // Behavior status color
  const getBehaviorColor = () => {
    const status = student.behaviorStatus || 'excellent';
    switch (status) {
      case 'excellent':
        return theme.success;
      case 'good':
        return theme.info;
      case 'needs_improvement':
        return theme.warning;
      case 'suspended':
        return theme.error;
      default:
        return theme.muted;
    }
  };

  // Transfer student handlers
  const handleOpenTransferModal = async () => {
    try {
      setTransferModalVisible(true);
      // Load ALL classes (not just teacher's classes)
      const classes = await getAllClasses();
      // Filter out current class
      const filtered = classes.filter(c => c.id !== student.classId);
      setAvailableClasses(filtered);
    } catch (error) {
      console.error('Error loading classes:', error);
      Alert.alert('Error', 'Failed to load classes');
    }
  };

  const handleTransferStudent = async () => {
    if (!selectedClassId) {
      Alert.alert('Error', 'Please select a class');
      return;
    }

    try {
      setTransferring(true);

      // Update student's classId and preserve name field
      await updateStudentRecord(studentId, {
        classId: selectedClassId,
        name: `${student.firstName || ''} ${student.lastName || ''}`.trim() || student.name,
      });

      // Remove from old class if it still exists (class may have been deleted)
      if (student.classId) {
        try {
          const oldClassRef = doc(db, 'classes', student.classId);
          const oldClassSnap = await getDoc(oldClassRef);
          if (oldClassSnap.exists()) {
            await updateDoc(oldClassRef, {
              students: arrayRemove(studentId),
              updatedAt: new Date().toISOString(),
            });
          }
        } catch (e) {
          // Old class was deleted — safe to continue with transfer
        }
      }

      // Add to new class
      const newClassRef = doc(db, 'classes', selectedClassId);
      await updateDoc(newClassRef, {
        students: arrayUnion(studentId),
        updatedAt: new Date().toISOString(),
      });

      // Clear AsyncStorage cache so students list refreshes
      await AsyncStorage.removeItem('students_cache');
      await AsyncStorage.removeItem('students_cache_timestamp');

      Alert.alert('Success', 'Student transferred successfully!', [
        {
          text: 'OK',
          onPress: () => {
            setTransferModalVisible(false);
            setSelectedClassId('');
            // Navigate back to students list
            navigation.navigate('MainTabs', { screen: 'Students' });
          },
        },
      ]);
    } catch (error) {
      console.error('Error transferring student:', error);
      Alert.alert('Error', 'Failed to transfer student');
    } finally {
      setTransferring(false);
    }
  };

  const handleOpenEditModal = () => {
    setEditForm({
      firstName: student.firstName || '',
      lastName: student.lastName || '',
      familyName: student.familyName || '',
      age: student.age?.toString() || '',
      parentPhone: student.parentPhone || '',
      schedule: getDisplayValue(student.schedule, ''),
      studyType: getDisplayValue(student.studyType, 'Quran'),
      status: getDisplayValue(student.status, 'active'),
    });
    // Reset family checkbox
    setApplyToFamily(false);
    setEditModalVisible(true);
  };

  const handleSaveChanges = async () => {
    // Validation
    if (!editForm.firstName.trim()) {
      Alert.alert('Error', 'First name is required');
      return;
    }

    if (!editForm.lastName.trim()) {
      Alert.alert('Error', 'Last name is required');
      return;
    }

    const age = parseInt(editForm.age);
    if (isNaN(age) || age < 1 || age > 100) {
      Alert.alert('Error', 'Please enter a valid age (1-100)');
      return;
    }


    try {
      setSaving(true);

      // Calculate new family code from phone number
      const phoneDigits = editForm.parentPhone.replace(/\D/g, '');
      const newFamilyCode = phoneDigits.slice(-4);

      await updateStudentRecord(studentId, {
        firstName: editForm.firstName.trim(),
        lastName: editForm.lastName.trim(),
        familyName: editForm.familyName.trim(),
        age,
        parentPhone: editForm.parentPhone.trim(),
        familyCode: newFamilyCode,
        schedule: editForm.schedule,
        studyType: editForm.studyType,
        status: editForm.status,
      });

      await loadStudent();

      // Handle Family Name Batch Update if checked
      if (applyToFamily && student.familyCode && editForm.familyName.trim()) {
        await updateFamilyNameByCode(student.familyCode, editForm.familyName.trim());
      }

      await loadStudent();
      setEditModalVisible(false);
      Alert.alert('Success', 'Student updated successfully');
    } catch (error) {
      console.error('Error updating student:', error);
      Alert.alert('Error', 'Failed to update student. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStudent = () => {
    setDeleteModalVisible(true);
  };

  const confirmDeleteStudent = async () => {
    try {
      setDeleting(true);
      if (student.classId) {
        const classRef = doc(db, 'classes', student.classId);
        await updateDoc(classRef, {
          students: arrayRemove(studentId),
        });
      }
      const studentRef = doc(db, 'students', studentId);
      await deleteDoc(studentRef);
      await AsyncStorage.removeItem('students_cache');
      await AsyncStorage.removeItem('students_cache_timestamp');
      setDeleteModalVisible(false);
      Alert.alert('Success', 'Student deleted successfully');
      navigation.navigate('MainTabs', { screen: 'Students' });
    } catch (error) {
      console.error('Error deleting student:', error);
      Alert.alert('Error', 'Failed to delete student. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        style={styles.content}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 12, paddingBottom: 120, gap: 12 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Branded Alrahma Header (Boards 14 & 15) */}
        <AlrahmaHeader
          title="Student profile"
          titleSize={30}
          logoSize={56}
          showBack
          onBack={() => navigation.goBack()}
        />

        {/* Student Identity Card with Edit Pill */}
        <View style={{ backgroundColor: theme.card, borderRadius: 22, padding: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 28, letterSpacing: -0.5, color: theme.ink }}>
                {studentName}
              </Text>
              <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 13, color: theme.muted, marginTop: 2 }}>
                {getDisplayValue(student.status, 'Active')} · {getDisplayValue(student.studyType, 'Quran')}
                {className ? ` · ${className}` : ''}
              </Text>
            </View>
            {isTeacher && (
              <TouchableOpacity
                onPress={handleOpenEditModal}
                activeOpacity={0.75}
                style={{
                  minHeight: 44,
                  borderRadius: 999,
                  backgroundColor: theme.background,
                  paddingHorizontal: 18,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontFamily: 'Figtree_600SemiBold', fontSize: 15, color: theme.ink }}>Edit</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Exact 3-button CTA Row (Boards 14 & 15): Navy Add lesson + White Attendance + White Behavior */}
        {isTeacher && (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              onPress={() => navigation.navigate('LessonForm', { studentId: student.id })}
              activeOpacity={0.85}
              style={{
                flex: 1,
                minHeight: 48,
                borderRadius: 999,
                backgroundColor: theme.navy,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 10,
              }}
            >
              <Text style={{ fontFamily: 'Figtree_600SemiBold', fontSize: 14, color: '#FFFFFF' }}>
                Add lesson
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('AttendanceView', { studentId: student.id })}
              activeOpacity={0.8}
              style={{
                flex: 1,
                minHeight: 48,
                borderRadius: 999,
                backgroundColor: theme.card,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 10,
              }}
            >
              <Text style={{ fontFamily: 'Figtree_600SemiBold', fontSize: 14, color: theme.ink }}>
                Attendance
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setBehaviorSheetVisible(true)}
              activeOpacity={0.8}
              style={{
                flex: 1,
                minHeight: 48,
                borderRadius: 999,
                backgroundColor: theme.card,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 10,
              }}
            >
              <Text style={{ fontFamily: 'Figtree_600SemiBold', fontSize: 14, color: theme.ink }}>
                Behavior
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Suspension Warning */}
        {student.suspendedUntil && new Date(student.suspendedUntil) > new Date() && (
          <View style={[styles.warningSection, { backgroundColor: theme.redSoft, borderLeftColor: theme.red, borderRadius: 16 }]}>
            <AlertCircle size={20} color={theme.red} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 14, color: theme.red }}>
                Student suspended
              </Text>
              <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 13, color: theme.red, marginTop: 2 }}>
                Until {formatDate(student.suspendedUntil)}
              </Text>
            </View>
          </View>
        )}

        {/* Student Information (Grouped Clean Card — Boards 14 & 15) */}
        <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 17, color: theme.ink, marginTop: 6 }}>
          Student information
        </Text>
        <View style={{ backgroundColor: theme.card, borderRadius: 22, paddingVertical: 10, paddingHorizontal: 16, gap: 6 }}>
          {[
            student.firstName ? { label: 'First name', value: student.firstName } : null,
            student.lastName ? { label: 'Last name', value: student.lastName } : null,
            student.age ? { label: 'Age', value: `${student.age} years` } : null,
            student.gender ? { label: 'Gender', value: student.gender } : null,
            student.familyCode
              ? {
                  label: 'Family code',
                  value: showFamilyCode ? student.familyCode : 'Hidden for privacy',
                  action: showFamilyCode ? 'Hide' : 'Show',
                  onPress: () => setShowFamilyCode((prev) => !prev),
                }
              : null,
            student.schedule ? { label: 'Schedule', value: getDisplayValue(student.schedule, 'Morning') } : null,
          ]
            .filter(Boolean)
            .map((row, i) => (
              <View
                key={i}
                style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 13, color: theme.muted }}>
                    {row.label}
                  </Text>
                  <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 15, color: theme.ink }}>
                    {row.value}
                  </Text>
                </View>
                {row.action ? (
                  <TouchableOpacity onPress={row.onPress} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 13, color: theme.navy }}>
                      {row.action}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ))}
        </View>

        {/* Parent / Guardian Card with Call Action */}
        {(student.parentName || student.parentPhone) && (
          <>
            <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 17, color: theme.ink, marginTop: 6 }}>
              Parent / guardian
            </Text>
            <View style={{ backgroundColor: theme.card, borderRadius: 22, paddingVertical: 10, paddingHorizontal: 16, gap: 6 }}>
              {student.parentName ? (
                <View style={{ minHeight: 44, justifyContent: 'center' }}>
                  <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 13, color: theme.muted }}>
                    Parent name
                  </Text>
                  <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 15, color: theme.ink }}>
                    {student.parentName}
                  </Text>
                </View>
              ) : null}
              {student.parentPhone ? (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}>
                  <View>
                    <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 13, color: theme.muted }}>
                      Contact number
                    </Text>
                    <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 15, color: theme.ink }}>
                      {student.parentPhone}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      const digits = String(student.parentPhone).replace(/\D/g, '');
                      if (digits) Linking.openURL(`tel:${digits}`);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 13, color: theme.navy }}>
                      Call
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          </>
        )}

        {/* Progress Card — Quran (Board 14) or Arabic (Board 15) */}
        <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 17, color: theme.ink, marginTop: 6 }}>
          {getDisplayValue(student.studyType) === 'Quran' ? 'Quran progress' : 'Progress'}
        </Text>

        {getDisplayValue(student.studyType) === 'Quran' && student.quranProgress && (() => {
          const currentSurah = getSurahByNumber(student.quranProgress.currentSurah || 1);
          const curAyah = Number(student.quranProgress.currentAyah || 1);
          const maxAyah = Number(currentSurah?.ayahCount || 7);
          const pct = Math.min(100, Math.round((curAyah / maxAyah) * 100));
          return (
            <View style={{ backgroundColor: theme.card, borderRadius: 22, padding: 16 }}>
              <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 13, color: theme.muted }}>
                Current surah · {student.quranProgress.currentSurah || 1}
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 28, letterSpacing: -0.5, color: theme.ink }}>
                  {currentSurah?.name || 'Al-Fatihah'}
                </Text>
                {currentSurah?.arabic ? (
                  <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 24, color: theme.ink }}>
                    {currentSurah.arabic}
                  </Text>
                ) : null}
              </View>
              <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 14, color: theme.ink, marginTop: 8 }}>
                Current ayah {curAyah} of {maxAyah}
              </Text>
              <View style={{ height: 8, borderRadius: 9, backgroundColor: theme.track, marginTop: 10, overflow: 'hidden' }}>
                <View style={{ width: `${pct}%`, height: 8, borderRadius: 9, backgroundColor: theme.green }} />
              </View>
            </View>
          );
        })()}

        {getDisplayValue(student.studyType) !== 'Quran' && (() => {
          const completedCount = student.arabicProgress
            ? ARABIC_CATEGORIES.filter((cat) => student.arabicProgress[cat.id] === 'completed').length
            : 0;
          const totalCount = ARABIC_CATEGORIES.length;
          const pct = Math.round((completedCount / totalCount) * 100);
          return (
            <View style={{ backgroundColor: theme.card, borderRadius: 22, padding: 16 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 22, letterSpacing: -0.5, color: theme.ink }}>
                  {pct}% complete
                </Text>
                <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 13, color: theme.muted }}>
                  {completedCount} of {totalCount} skills
                </Text>
              </View>
              <View style={{ height: 8, borderRadius: 9, backgroundColor: theme.track, marginTop: 10, overflow: 'hidden' }}>
                <View style={{ width: `${pct}%`, height: 8, borderRadius: 9, backgroundColor: theme.green }} />
              </View>
            </View>
          );
        })()}

        {/* Recent Lessons (Boards 14 & 15) */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
          <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 17, color: theme.ink }}>
            Recent lessons
          </Text>
          {(student.lessons || []).length > 0 && (
            <TouchableOpacity
              onPress={() => navigation.navigate('AllLessons', { studentId: student.id })}
              activeOpacity={0.75}
              style={{
                minHeight: 40,
                borderRadius: 999,
                backgroundColor: theme.card,
                paddingHorizontal: 14,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontFamily: 'Figtree_600SemiBold', fontSize: 13, color: theme.ink }}>
                View all ({(student.lessons || []).length})
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {recentLessons.length === 0 ? (
          <View style={{ backgroundColor: theme.card, borderRadius: 22, padding: 16 }}>
            <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 20, letterSpacing: -0.5, color: theme.ink }}>
              No lessons yet
            </Text>
            <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 13, color: theme.muted, marginTop: 2 }}>
              Lessons you add will show here.
            </Text>
          </View>
        ) : (
          recentLessons.map((lesson, idx) => {
            const passed =
              lesson.status === 'passed' ||
              lesson.status === 'completed' ||
              lesson.content?.memorization === 'passed';
            return (
              <View
                key={idx}
                style={{
                  backgroundColor: theme.card,
                  borderRadius: 22,
                  paddingVertical: 13,
                  paddingHorizontal: 16,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 15, color: theme.ink }}>
                    {formatLessonForDisplay(lesson)}
                  </Text>
                  <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 13, color: theme.muted, marginTop: 2 }}>
                    {lesson.type || getDisplayValue(student.studyType, 'Quran')}
                    {lesson.date?.seconds
                      ? ` · ${new Date(lesson.date.seconds * 1000).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })}`
                      : ''}
                  </Text>
                </View>
                <Text
                  style={{
                    fontFamily: 'Figtree_700Bold',
                    fontSize: 13,
                    color: passed ? theme.green : theme.amber,
                  }}
                >
                  {passed ? 'Passed' : 'Needs help'}
                </Text>
              </View>
            );
          })
        )}

        {/* Account Information */}
        <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 17, color: theme.ink, marginTop: 6 }}>
          Account information
        </Text>
        <View style={{ backgroundColor: theme.card, borderRadius: 22, paddingVertical: 10, paddingHorizontal: 16, gap: 6 }}>
          <View style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 13, color: theme.muted }}>Enrolled since</Text>
            <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 15, color: theme.ink }}>{formatDate(student.createdAt)}</Text>
          </View>
          {className ? (
            <View style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 13, color: theme.muted }}>Class</Text>
              <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 15, color: theme.ink }}>{className}</Text>
            </View>
          ) : null}
        </View>

        {/* Student Management */}
        {isTeacher && (
          <>
            <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 17, color: theme.ink, marginTop: 6 }}>
              Student management
            </Text>
            <TouchableOpacity
              onPress={handleOpenTransferModal}
              activeOpacity={0.75}
              style={{
                backgroundColor: theme.card,
                borderRadius: 22,
                paddingVertical: 13,
                paddingHorizontal: 16,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <View>
                <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 15, color: theme.ink }}>
                  Transfer student
                </Text>
                <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 13, color: theme.muted, marginTop: 2 }}>
                  Move to a different class
                </Text>
              </View>
              <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 20, color: theme.ink }}>›</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleDeleteStudent}
              activeOpacity={0.75}
              style={{
                backgroundColor: theme.card,
                borderRadius: 22,
                paddingVertical: 13,
                paddingHorizontal: 16,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <View>
                <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 15, color: theme.ink }}>
                  Delete student
                </Text>
                <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 13, color: theme.muted, marginTop: 2 }}>
                  Permanently remove all records
                </Text>
              </View>
              <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 20, color: theme.red }}>›</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      {/* Record Behavior Slide-Up Bottom Sheet (Board 11) */}
      <BehaviorSheet
        visible={behaviorSheetVisible}
        onClose={() => setBehaviorSheetVisible(false)}
        student={student}
        onSaved={() => loadStudent()}
        showHistory
      />

      {/* Delete Student Confirmation Pop-up (Board 16) */}
      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(10,14,24,0.6)',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 28,
          }}
        >
          <View
            style={{
              width: '100%',
              backgroundColor: theme.card,
              borderRadius: 28,
              padding: 24,
              alignItems: 'center',
            }}
          >
            <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 22, color: theme.ink, textAlign: 'center' }}>
              Delete {studentName}?
            </Text>
            <Text
              style={{
                fontFamily: 'Figtree_400Regular',
                fontSize: 14,
                lineHeight: 21,
                color: theme.muted,
                textAlign: 'center',
                marginTop: 10,
                marginBottom: 18,
              }}
            >
              This permanently removes the student and all their lessons, attendance and behavior records. You can’t undo this.
            </Text>
            <TouchableOpacity
              onPress={confirmDeleteStudent}
              disabled={deleting}
              activeOpacity={0.85}
              style={{
                width: '100%',
                height: 50,
                borderRadius: 999,
                backgroundColor: '#A93226',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {deleting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 15, color: '#FFFFFF' }}>
                  Delete student
                </Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setDeleteModalVisible(false)}
              disabled={deleting}
              activeOpacity={0.8}
              style={{
                width: '100%',
                height: 50,
                borderRadius: 999,
                backgroundColor: isDark ? theme.background : '#EEF0F4',
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 8,
              }}
            >
              <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 15, color: theme.ink }}>
                Cancel
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Transfer Student Modal */}
      <Modal
        visible={transferModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setTransferModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setTransferModalVisible(false)}
          />
          <View style={[styles.modalContent, { backgroundColor: theme.card }]}>
            {/* Modal Header */}
            <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.modalTitle, { color: theme.primary }]}>
                Transfer Student
              </Text>
              <TouchableOpacity
                onPress={() => setTransferModalVisible(false)}
                style={styles.closeButton}
              >
                <X size={24} color={theme.muted} />
              </TouchableOpacity>
            </View>

            {/* Modal Body */}
            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <Text style={[styles.modalDescription, { color: theme.muted }]}>
                Select a class to transfer {student?.firstName || 'this student'} to:
              </Text>

              {availableClasses.length === 0 ? (
                <View style={styles.emptyClasses}>
                  <AlertCircle size={48} color={theme.muted} />
                  <Text style={[theme.typography.body, { color: theme.muted, marginTop: 16, textAlign: 'center' }]}>
                    No other classes available
                  </Text>
                </View>
              ) : (
                <View style={styles.classesGrid}>
                  {availableClasses.map((classItem) => (
                    <TouchableOpacity
                      key={classItem.id}
                      style={[
                        styles.classOption,
                        {
                          backgroundColor: selectedClassId === classItem.id
                            ? theme.secondaryGreen + '15'
                            : theme.background,
                          borderColor: selectedClassId === classItem.id
                            ? theme.secondaryGreen
                            : theme.border,
                        },
                      ]}
                      onPress={() => setSelectedClassId(classItem.id)}
                    >
                      <View style={styles.classOptionHeader}>
                        <Users size={20} color={selectedClassId === classItem.id ? theme.secondaryGreen : theme.primary} />
                        <Text
                          style={[
                            styles.classOptionName,
                            {
                              color: selectedClassId === classItem.id
                                ? theme.secondaryGreen
                                : theme.primary,
                            },
                          ]}
                        >
                          {classItem.name || 'Unnamed Class'}
                        </Text>
                      </View>
                      {classItem.description && (
                        <Text
                          style={[
                            styles.classOptionDesc,
                            { color: theme.muted },
                          ]}
                          numberOfLines={1}
                        >
                          {classItem.description}
                        </Text>
                      )}
                      {classItem.schedule && (
                        <Text
                          style={[
                            styles.classOptionMeta,
                            { color: theme.muted },
                          ]}
                        >
                          {classItem.schedule} • {classItem.students?.length || 0} students
                        </Text>
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </ScrollView>

            {/* Modal Footer */}
            <View style={[styles.modalFooter, { borderTopColor: theme.border }]}>
              <TouchableOpacity
                style={[styles.cancelButton, { borderColor: theme.border }]}
                onPress={() => setTransferModalVisible(false)}
                disabled={transferring}
              >
                <Text style={[styles.cancelButtonText, { color: theme.muted }]}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.transferButton,
                  { backgroundColor: theme.secondaryGreen },
                  (transferring || !selectedClassId) && styles.buttonDisabled,
                ]}
                onPress={handleTransferStudent}
                disabled={transferring || !selectedClassId}
              >
                {transferring ? (
                  <ActivityIndicator size="small" color={theme.white} />
                ) : (
                  <>
                    <ArrowRightLeft size={20} color={theme.white} strokeWidth={2.5} />
                    <Text style={[styles.transferButtonText, { color: theme.white }]}>
                      Transfer
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Modal */}
      <BottomSheetModal
        visible={editModalVisible}
        onClose={() => setEditModalVisible(false)}
        title="Edit Student"
      >
        <ScrollView
          style={{ maxHeight: '100%' }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Basic Information */}
          <View style={{ marginBottom: 4 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#888', marginBottom: 12, marginTop: 8, letterSpacing: 0.5 }}>
              BASIC INFORMATION
            </Text>
            <CustomInput
              label="First Name"
              value={editForm.firstName}
              onChangeText={(text) => setEditForm({ ...editForm, firstName: text })}
              placeholder="Enter first name"
              returnKeyType="done"
              inputAccessoryViewID="done_accessory"
              required
            />

            <CustomInput
              label="Last Name"
              value={editForm.lastName}
              onChangeText={(text) => setEditForm({ ...editForm, lastName: text })}
              placeholder="Enter last name"
              returnKeyType="done"
              inputAccessoryViewID="done_accessory"
              required
            />

            <CustomInput
              label="Family Name"
              value={editForm.familyName}
              onChangeText={(text) => setEditForm({ ...editForm, familyName: text })}
              placeholder="Enter family name"
              returnKeyType="done"
              inputAccessoryViewID="done_accessory"
            />


            {/* Family Batch Update Checkbox */}
            {student.familyCode && (
              <TouchableOpacity
                style={[
                  styles.checkboxContainer,
                  {
                    backgroundColor: applyToFamily ? theme.primary + '10' : theme.background,
                    borderColor: applyToFamily ? theme.primary : theme.border,
                    borderWidth: 1.5,
                    padding: 16,
                    borderRadius: 16,
                    marginTop: 12,
                    marginBottom: 16,
                    shadowColor: theme.shadow,
                    shadowOffset: { width: 0, height: 2 },
                    shadowOpacity: 0.05,
                    shadowRadius: 4,
                    elevation: 1,
                  }
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setApplyToFamily(!applyToFamily);
                }}
                activeOpacity={0.7}
              >
                <View style={{
                  width: 24,
                  height: 24,
                  borderRadius: 8,
                  backgroundColor: applyToFamily ? theme.primary : 'transparent',
                  borderWidth: applyToFamily ? 0 : 2,
                  borderColor: applyToFamily ? 'transparent' : theme.muted,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 14
                }}>
                  {applyToFamily && <CheckCircle size={16} color="white" strokeWidth={3} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.checkboxLabel, { color: theme.primary, fontSize: 16, fontWeight: '700', letterSpacing: 0.3 }]}>
                    Update Entire Family
                  </Text>
                  <Text style={{ fontSize: 13, color: theme.muted, marginTop: 4, lineHeight: 18 }}>
                    Apply this change to all students with family code: <Text style={{ fontWeight: '600', color: theme.primary }}>{student.familyCode}</Text>
                  </Text>
                </View>
              </TouchableOpacity>
            )}

            <CustomInput
              label="Age"
              value={editForm.age}
              onChangeText={(text) => setEditForm({ ...editForm, age: text })}
              placeholder="Enter age"
              keyboardType="number-pad"
              returnKeyType="done"
              inputAccessoryViewID="done_accessory"
              required
            />

            <CustomInput
              label="Parent Phone"
              value={editForm.parentPhone}
              onChangeText={(text) => setEditForm({ ...editForm, parentPhone: text })}
              placeholder="Enter parent phone number"
              keyboardType="phone-pad"
              returnKeyType="done"
              inputAccessoryViewID="done_accessory"
            />
            {editForm.parentPhone && editForm.parentPhone.replace(/\D/g, '').length >= 4 && (
              <Text style={{ fontSize: 12, color: theme.muted, marginTop: 6, marginBottom: 12, fontStyle: 'italic' }}>
                Family Code will be: <Text style={{ fontWeight: '600', color: theme.primary }}>{editForm.parentPhone.replace(/\D/g, '').slice(-4)}</Text>
              </Text>
            )}

            <CustomPicker
              label="Schedule"
              value={editForm.schedule}
              onValueChange={(value) => setEditForm({ ...editForm, schedule: value })}
              options={[
                { label: 'Morning', value: 'Morning' },
                { label: 'Afternoon', value: 'Afternoon' },
              ]}
            />

            <CustomPicker
              label="Study Type"
              value={editForm.studyType}
              onValueChange={(value) => setEditForm({ ...editForm, studyType: value })}
              options={[
                { label: 'Quran', value: 'Quran' },
                { label: 'Arabic', value: 'Arabic' },
              ]}
              required
            />

            <CustomPicker
              label="Status"
              value={editForm.status}
              onValueChange={(value) => setEditForm({ ...editForm, status: value })}
              options={[
                { label: 'Active', value: 'active' },
                { label: 'Inactive', value: 'inactive' },
              ]}
              required
            />
          </View>

          <View style={{ flexDirection: 'row', gap: 12, marginTop: 24 }}>
            <SecondaryButton
              label="Cancel"
              onPress={() => setEditModalVisible(false)}
              fullWidth
            />
            <PrimaryButton
              label="Save Changes"
              onPress={handleSaveChanges}
              loading={saving}
              fullWidth
            />
          </View>
        </ScrollView>
      </BottomSheetModal>
    </SafeAreaView >
  );
}

const styles = StyleSheet.create({
  checkboxContainer: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkboxLabel: {},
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
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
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
  profileCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  profileInfo: {
    flex: 1,
    marginLeft: 12,
  },
  profileMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    flexWrap: 'wrap',
    gap: 8,
  },
  metaItem: {
    marginRight: 12,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  detailsSection: {
    borderTopWidth: 1,
    marginTop: 20,
    paddingTop: 20,
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  detailItem: {
    flex: 1,
    minWidth: '45%',
  },
  contactSection: {
    borderTopWidth: 1,
    marginTop: 20,
    paddingTop: 20,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  warningSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    padding: 12,
    borderRadius: 12,
    borderLeftWidth: 4,
  },
  achievementSection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  achievementBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  contactInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  contactIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  skillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  tajweedContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tajweedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  actionButtonFull: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  lessonCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
  },
  lessonHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lessonBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  progressCard: {
    borderRadius: 12,
    padding: 16,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  attendanceBreakdown: {
    marginTop: 12,
    padding: 16,
    borderRadius: 12,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  breakdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  breakdownDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  commentCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoCard: {
    borderRadius: 12,
    padding: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  // View All Button
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1.5,
    gap: 4,
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  // Student Management Section
  managementSection: {
    marginBottom: 32,
  },
  managementCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 16,
    gap: 14,
  },
  managementIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  managementTextContainer: {
    flex: 1,
  },
  managementLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  managementDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  // Transfer Modal Styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(10,14,24,0.6)',
  },
  modalContent: {
    borderRadius: 28,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBody: {
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  modalDescription: {
    fontSize: 15,
    marginBottom: 20,
    lineHeight: 22,
  },
  emptyClasses: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  classesGrid: {
    gap: 12,
  },
  classOption: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
  },
  classOptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  classOptionName: {
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
  },
  classOptionDesc: {
    fontSize: 14,
    marginBottom: 4,
  },
  classOptionMeta: {
    fontSize: 12,
    textTransform: 'capitalize',
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderTopWidth: 1,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  transferButton: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  transferButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButton: {
    marginTop: 32,
    marginBottom: 40,
    marginHorizontal: 20,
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
});
