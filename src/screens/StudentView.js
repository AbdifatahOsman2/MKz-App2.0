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
import {
  getStudentById,
  getAllClasses,
  updateStudentRecord,
  updateFamilyNameByCode
} from '../services/firebase.js';
import { doc, updateDoc, arrayUnion, arrayRemove, getDoc, deleteDoc } from 'firebase/firestore';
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

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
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

  useFocusEffect(
    React.useCallback(() => {
      loadStudent();
    }, [studentId])
  );

  const loadStudent = async () => {
    try {
      setLoading(true);
      const studentData = await getStudentById(studentId);
      setStudent(studentData);

      // Fetch class name if student has a classId
      if (studentData.classId) {
        try {
          const classRef = doc(db, 'classes', studentData.classId);
          const classSnap = await getDoc(classRef);
          if (classSnap.exists()) {
            setClassName(classSnap.data().name || 'Unknown Class');
          } else {
            setClassName('Class not found');
          }
        } catch (err) {
          console.error('Error fetching class name:', err);
          setClassName('Error loading class');
        }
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
    Alert.alert(
      'Delete Student?',
      `Are you sure you want to delete "${studentName}"?\n\nThis will:\n• Remove all attendance records\n• Remove all lesson history\n• Remove all behavior incidents\n• Remove from assigned class\n• This action cannot be undone`,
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
              // Remove from class if assigned
              if (student.classId) {
                const classRef = doc(db, 'classes', student.classId);
                await updateDoc(classRef, {
                  students: arrayRemove(studentId),
                });
              }

              // Delete student document
              const studentRef = doc(db, 'students', studentId);
              await deleteDoc(studentRef);

              // Clear cache
              await AsyncStorage.removeItem('students_cache');
              await AsyncStorage.removeItem('students_cache_timestamp');

              Alert.alert('Success', 'Student deleted successfully');
              navigation.navigate('MainTabs', { screen: 'Students' });
            } catch (error) {
              console.error('Error deleting student:', error);
              Alert.alert('Error', 'Failed to delete student. Please try again.');
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <ChevronLeft size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={[theme.typography.h2, { color: theme.primary, flex: 1 }]}>
          Student Profile
        </Text>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <View style={[styles.profileCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
          <View style={styles.profileHeader}>
            <View style={[styles.avatar, { backgroundColor: theme.secondaryGreen }]}>
              <User size={28} color={theme.white} />
            </View>
            <View style={styles.profileInfo}>
              <View style={styles.nameRow}>
                <Text style={[theme.typography.h1, { color: theme.primary, flex: 1 }]}>
                  {studentName}
                </Text>
                {isTeacher && (
                  <TouchableOpacity
                    onPress={handleOpenEditModal}
                    style={[
                      styles.editButton,
                      {
                        backgroundColor: theme.primary + '08',
                        borderWidth: 1,
                        borderColor: theme.primary + '20',
                      }
                    ]}
                    activeOpacity={0.6}
                  >
                    <Edit2 size={16} color={theme.primary} strokeWidth={2} />
                  </TouchableOpacity>
                )}
              </View>
              <View style={styles.profileMeta}>
                <View style={[styles.badge, { backgroundColor: getDisplayValue(student.status, 'active') === 'active' ? theme.success + '20' : theme.error + '20' }]}>
                  <Text style={[theme.typography.caption, {
                    color: getDisplayValue(student.status, 'active') === 'active' ? theme.success : theme.error,
                    fontWeight: '600',
                    textTransform: 'capitalize'
                  }]}>
                    {getDisplayValue(student.status, 'Active')}
                  </Text>
                </View>
                <View style={[styles.badge, { backgroundColor: theme.secondaryGreen + '20' }]}>
                  <Text style={[theme.typography.caption, { color: theme.secondaryGreen, fontWeight: '600' }]}>
                    {getDisplayValue(student.studyType, 'Quran')}
                  </Text>
                </View>
                {student.className && (
                  <View style={[styles.badge, { backgroundColor: theme.primary + '10' }]}>
                    <Text style={[theme.typography.caption, { color: theme.primary, fontWeight: '600' }]}>
                      {getDisplayValue(student.className)}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          {/* Student Details */}
          <View style={[styles.detailsSection, { borderTopColor: theme.border }]}>
            <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
              STUDENT INFORMATION
            </Text>
            <View style={styles.detailsGrid}>
              {student.firstName && (
                <View style={styles.detailItem}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>First Name</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginTop: 4 }]}>
                    {student.firstName}
                  </Text>
                </View>
              )}
              {student.lastName && (
                <View style={styles.detailItem}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Last Name</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginTop: 4 }]}>
                    {student.lastName}
                  </Text>
                </View>
              )}
              {student.age && (
                <View style={styles.detailItem}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Age</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginTop: 4 }]}>
                    {student.age} years
                  </Text>
                </View>
              )}
              {student.gender && (
                <View style={styles.detailItem}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Gender</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginTop: 4 }]}>
                    {student.gender}
                  </Text>
                </View>
              )}
              {student.familyCode && (
                <View style={styles.detailItem}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Family Code</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginTop: 4 }]}>
                    {student.familyCode}
                  </Text>
                </View>
              )}
              {student.schedule && (
                <View style={styles.detailItem}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Schedule</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                    {getDisplayValue(student.schedule, 'morning').toLowerCase() === 'afternoon' ? (
                      <Sunset size={16} color="#F59E0B" />
                    ) : (
                      <Sunrise size={16} color="#3B82F6" />
                    )}
                    <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginLeft: 6, textTransform: 'capitalize' }]}>
                      {getDisplayValue(student.schedule, 'Morning')}
                    </Text>
                  </View>
                </View>
              )}
            </View>

            {/* Achievements Section */}
            {student.hasCompletedArabic && (
              <View style={[styles.achievementSection, { marginTop: 16 }]}>
                <View style={[styles.achievementBadge, { backgroundColor: theme.success + '15', borderColor: theme.success }]}>
                  <CheckCircle size={18} color={theme.success} />
                  <Text style={[theme.typography.body, { color: theme.success, marginLeft: 8, fontWeight: '600' }]}>
                    Completed Arabic Program
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Parent Contact */}
          {(student.parentName || student.parentPhone) && (
            <View style={[styles.contactSection, { borderTopColor: theme.border }]}>
              <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
                PARENT / GUARDIAN INFORMATION
              </Text>
              {student.parentName && (
                <View style={styles.contactInfoRow}>
                  <View style={[styles.contactIcon, { backgroundColor: theme.primary + '10' }]}>
                    <Users size={18} color={theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[theme.typography.caption, { color: theme.muted }]}>Parent Name</Text>
                    <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginTop: 2 }]}>
                      {student.parentName}
                    </Text>
                  </View>
                </View>
              )}
              {student.parentPhone && (
                <View style={[styles.contactInfoRow, { marginTop: 12 }]}>
                  <View style={[styles.contactIcon, { backgroundColor: theme.success + '10' }]}>
                    <Phone size={18} color={theme.success} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[theme.typography.caption, { color: theme.muted }]}>Contact Number</Text>
                    <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600', marginTop: 2 }]}>
                      {student.parentPhone}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Suspension Warning */}
          {student.suspendedUntil && new Date(student.suspendedUntil) > new Date() && (
            <View style={[styles.warningSection, { backgroundColor: theme.error + '10', borderLeftColor: theme.error }]}>
              <AlertCircle size={20} color={theme.error} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[theme.typography.body, { color: theme.error, fontWeight: '600' }]}>
                  Student Suspended
                </Text>
                <Text style={[theme.typography.caption, { color: theme.error, marginTop: 2 }]}>
                  Until: {formatDate(student.suspendedUntil)}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Quick Actions - Only for Teachers/Admin */}
        {isTeacher && (
          <View style={styles.section}>
            <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
              QUICK ACTIONS
            </Text>
            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[
                  styles.actionButton,
                  {
                    backgroundColor: isDark
                      ? theme.secondaryGreen + '20'
                      : theme.secondaryGreen,
                    borderWidth: isDark ? 1.5 : 0,
                    borderColor: isDark ? theme.secondaryGreen + '40' : 'transparent',
                  },
                ]}
                onPress={() => navigation.navigate('LessonForm', { studentId: student.id })}
                activeOpacity={0.7}
              >
                <Plus size={20} color={isDark ? theme.secondaryGreen : theme.white} strokeWidth={2.5} />
                <Text style={[theme.typography.body, { color: isDark ? theme.secondaryGreen : theme.white, marginLeft: 8, fontWeight: '600' }]}>
                  Add Lesson
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionButton, { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }]}
                onPress={() => navigation.navigate('AttendanceView', { studentId: student.id })}
                activeOpacity={0.7}
              >
                <Calendar size={20} color={theme.primary} />
                <Text style={[theme.typography.body, { color: theme.primary, marginLeft: 8, fontWeight: '600' }]}>
                  Attendance
                </Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={[styles.actionButtonFull, { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, marginTop: 12 }]}
              onPress={() => navigation.navigate('BehaviorView', { studentId: student.id })}
              activeOpacity={0.7}
            >
              <TrendingUp size={20} color={theme.primary} />
              <Text style={[theme.typography.body, { color: theme.primary, marginLeft: 8, fontWeight: '600' }]}>
                View Behavior
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Progress Section */}
        <View style={styles.section}>
          <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
            PROGRESS
          </Text>

          {/* Quran Progress */}
          {getDisplayValue(student.studyType) === 'Quran' && student.quranProgress && (() => {
            const currentSurah = getSurahByNumber(student.quranProgress.currentSurah || 1);
            const completedSurahs = student.quranProgress.completedSurahs || [];
            const totalCompleted = completedSurahs.length;

            return (
              <View style={[
                styles.progressCard,
                {
                  backgroundColor: theme.secondaryGreen + '10',
                  borderLeftWidth: 4,
                  borderLeftColor: theme.secondaryGreen,
                  padding: 16,
                  ...theme.shadows.md
                }
              ]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                  <BookOpen size={20} color={theme.secondaryGreen} strokeWidth={2.5} />
                  <Text style={[theme.typography.h3, { color: theme.primary, marginLeft: 8 }]}>
                    Quran Progress
                  </Text>
                </View>

                <View style={[styles.progressRow, { marginBottom: 12 }]}>
                  <Text style={[theme.typography.body, { color: theme.muted }]}>Current Surah</Text>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[theme.typography.h3, { color: theme.secondaryGreen, fontWeight: '700' }]}>
                      {currentSurah?.name || 'Al-Fatihah'}
                    </Text>
                    <Text style={[theme.typography.caption, { color: theme.muted, marginTop: 2 }]}>
                      Surah {student.quranProgress.currentSurah || 1}
                    </Text>
                  </View>
                </View>

                <View style={[styles.progressRow, { marginBottom: 12 }]}>
                  <Text style={[theme.typography.body, { color: theme.muted }]}>Current Ayah</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600' }]}>
                    {student.quranProgress.currentAyah || 1} / {currentSurah?.ayahCount || 7}
                  </Text>
                </View>


              </View>
            );
          })()}

          {/* Arabic Progress */}
          {getDisplayValue(student.studyType) !== 'Quran' && student.arabicProgress && (() => {
            const completedCount = ARABIC_CATEGORIES.filter(cat =>
              student.arabicProgress[cat.id] === 'completed'
            ).length;
            const totalCount = ARABIC_CATEGORIES.length;
            const progressPercent = Math.round((completedCount / totalCount) * 100);

            return (
              <View style={[styles.progressCard, { backgroundColor: theme.card, ...theme.shadows.sm, padding: 16 }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                  <Text style={[theme.typography.h3, { color: theme.primary }]}>
                    {progressPercent}% Complete
                  </Text>
                  <Text style={[theme.typography.body, { color: theme.muted }]}>
                    {completedCount}/{totalCount} Skills
                  </Text>
                </View>
                <View style={{ height: 10, backgroundColor: theme.border, borderRadius: 5, overflow: 'hidden' }}>
                  <View
                    style={{
                      height: '100%',
                      width: `${progressPercent}%`,
                      backgroundColor: theme.success,
                      borderRadius: 5
                    }}
                  />
                </View>
              </View>
            );
          })()}
        </View>

        {/* Recent Lessons */}
        {recentLessons.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[theme.typography.caption, { color: theme.muted }]}>
                RECENT LESSONS
              </Text>
              {(student.lessons || []).length > 0 && (
                <TouchableOpacity
                  style={[styles.viewAllButton, {
                    backgroundColor: theme.secondaryGreen + '15',
                    borderColor: theme.secondaryGreen,
                  }]}
                  onPress={() => navigation.navigate('AllLessons', { studentId: student.id })}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.viewAllText, { color: theme.secondaryGreen }]}>
                    View All ({(student.lessons || []).length})
                  </Text>
                  <ChevronRight size={16} color={theme.secondaryGreen} strokeWidth={3} />
                </TouchableOpacity>
              )}
            </View>
            {recentLessons.map((lesson, index) => (
              <View
                key={index}
                style={[
                  styles.lessonCard,
                  { backgroundColor: theme.card, ...theme.shadows.sm, borderLeftColor: lesson.type === 'Quran' ? theme.secondaryGreen : theme.info },
                ]}
              >
                <View style={styles.lessonHeader}>
                  <View style={[styles.lessonBadge, { backgroundColor: lesson.type === 'Quran' ? theme.secondaryGreen + '20' : theme.info + '20' }]}>
                    <Text style={[theme.typography.caption, { color: lesson.type === 'Quran' ? theme.secondaryGreen : theme.info, fontWeight: '600' }]}>
                      {lesson.type}
                    </Text>
                  </View>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>
                    {lesson.date ? new Date(lesson.date.seconds * 1000).toLocaleDateString() : 'N/A'}
                  </Text>
                </View>
                <Text style={[theme.typography.body, { color: theme.primary, marginTop: 6 }]}>
                  {formatLessonForDisplay(lesson)}
                </Text>
                {lesson.status && (
                  <View style={{ marginTop: 8 }}>
                    <Text style={[theme.typography.caption, {
                      color: lesson.status === 'completed' ? theme.success : lesson.status === 'needs_help' ? theme.error : theme.warning,
                      textTransform: 'capitalize'
                    }]}>
                      {lesson.status.replace('_', ' ')}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}



        {/* Quran Memorization */}
        {student.quranMemorization && student.quranMemorization.length > 0 && (
          <View style={styles.section}>
            <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
              QURAN MEMORIZATION
            </Text>
            <View style={[styles.progressCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
              <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600' }]}>
                Memorized Portions
              </Text>
              <Text style={[theme.typography.body, { color: theme.success, marginTop: 8, fontSize: 16 }]}>
                {student.quranMemorization.length} {student.quranMemorization.length === 1 ? 'portion' : 'portions'} memorized
              </Text>
            </View>
          </View>
        )}



        {/* Teacher Comments */}
        {teacherComments.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[theme.typography.caption, { color: theme.muted }]}>
                TEACHER COMMENTS
              </Text>
            </View>
            {teacherComments.map((comment, index) => (
              <View
                key={index}
                style={[styles.commentCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}
              >
                <View style={styles.commentHeader}>
                  <MessageSquare size={16} color={theme.primary} />
                  <Text style={[theme.typography.caption, { color: theme.muted, marginLeft: 6 }]}>
                    {formatDate(comment.date)}
                  </Text>
                </View>
                <Text style={[theme.typography.body, { color: theme.primary, marginTop: 8 }]}>
                  {comment.comment}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Account Information */}
        <View style={styles.section}>
          <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
            ACCOUNT INFORMATION
          </Text>
          <View style={[styles.infoCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
            <View style={styles.infoRow}>
              <Info size={16} color={theme.muted} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={[theme.typography.caption, { color: theme.muted }]}>Enrolled Since</Text>
                <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2 }]}>
                  {formatDate(student.createdAt)}
                </Text>
              </View>
            </View>
            <View style={[styles.infoRow, { marginTop: 12 }]}>
              <Clock size={16} color={theme.muted} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={[theme.typography.caption, { color: theme.muted }]}>Last Updated</Text>
                <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2 }]}>
                  {formatDate(student.updatedAt)}
                </Text>
              </View>
            </View>
            {student.classId && (
              <View style={[styles.infoRow, { marginTop: 12 }]}>
                <BookOpen size={16} color={theme.muted} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Class</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2 }]}>
                    {className || 'Loading...'}
                  </Text>
                  <Text style={[theme.typography.caption, { color: theme.muted, marginTop: 2, fontSize: 11 }]}>
                    ID: {student.classId}
                  </Text>
                </View>
              </View>
            )}
            {student.teacherId && (
              <View style={[styles.infoRow, { marginTop: 12 }]}>
                <User size={16} color={theme.muted} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Assigned Teacher</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2, fontSize: 12 }]}>
                    {student.teacherId}
                  </Text>
                </View>
              </View>
            )}
            {student.behaviorMonth && (
              <View style={[styles.infoRow, { marginTop: 12 }]}>
                <Shield size={16} color={theme.muted} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Behavior Period</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2 }]}>
                    {student.behaviorMonth}
                  </Text>
                </View>
              </View>
            )}
            {student.lastBehaviorReset && (
              <View style={[styles.infoRow, { marginTop: 12 }]}>
                <Calendar size={16} color={theme.muted} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Last Behavior Reset</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2 }]}>
                    {formatDate(student.lastBehaviorReset)}
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Student Management Actions - Teachers & Admins */}
        {isTeacher && (
          <View style={styles.managementSection}>
            <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
              STUDENT MANAGEMENT
            </Text>

            {/* Transfer */}
            <TouchableOpacity
              style={[styles.managementCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}
              onPress={handleOpenTransferModal}
              activeOpacity={0.7}
            >
              <View style={[styles.managementIconContainer, { backgroundColor: theme.info + '15' }]}>
                <ArrowRightLeft size={20} color={theme.info} strokeWidth={2} />
              </View>
              <View style={styles.managementTextContainer}>
                <Text style={[styles.managementLabel, { color: theme.primary }]}>Transfer Student</Text>
                <Text style={[styles.managementDesc, { color: theme.muted }]}>Move to a different class</Text>
              </View>
              <ChevronRight size={18} color={theme.muted} strokeWidth={2} />
            </TouchableOpacity>

            {/* Delete */}
            <TouchableOpacity
              style={[styles.managementCard, { backgroundColor: theme.card, ...theme.shadows.sm, marginTop: 10 }]}
              onPress={handleDeleteStudent}
              activeOpacity={0.7}
            >
              <View style={[styles.managementIconContainer, { backgroundColor: theme.error + '15' }]}>
                <Trash2 size={20} color={theme.error} strokeWidth={2} />
              </View>
              <View style={styles.managementTextContainer}>
                <Text style={[styles.managementLabel, { color: theme.error }]}>Delete Student</Text>
                <Text style={[styles.managementDesc, { color: theme.muted }]}>Permanently remove all records</Text>
              </View>
              <ChevronRight size={18} color={theme.muted} strokeWidth={2} />
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Transfer Student Modal */}
      <Modal
        visible={transferModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setTransferModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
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
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
      },
      android: {
        elevation: 16,
      },
    }),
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
