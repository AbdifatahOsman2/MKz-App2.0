import React, { useContext, useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Animated,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../context/ThemeContext';
import { UserContext } from '../../context/UserContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getAllStudents, getTeacherClasses, getStudentsByClassId, updateStudentAttendance } from '../../services/firebase';
import { Plus, Search, User, BookOpen, CheckCircle, XCircle, Clock } from 'lucide-react-native';

// Cache configuration
const STUDENTS_CACHE_KEY = '@students_cache';
const CACHE_TIMESTAMP_KEY = '@students_cache_timestamp';
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

// Separate component for student card to properly use React hooks
const StudentCard = ({ item, user, theme, attendanceStatus, submittingAttendance, handleAttendance, handleAddLesson, navigation }) => {
  const isTeacher = user?.type === 'teacher';
  const currentAttendance = attendanceStatus[item.id];
  const isSubmitting = submittingAttendance[item.id];

  // Animation refs for each attendance button - NOW VALID because this is a component
  const scaleAnimPresent = useRef(new Animated.Value(1)).current;
  const scaleAnimAbsent = useRef(new Animated.Value(1)).current;
  const scaleAnimLate = useRef(new Animated.Value(1)).current;

  // Animation function
  const animateButton = (animValue) => {
    Animated.sequence([
      Animated.timing(animValue, {
        toValue: 0.92,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.spring(animValue, {
        toValue: 1,
        friction: 3,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const studentName = item.name || `${item.firstName || ''} ${item.lastName || ''}`.trim();

  // Get highlight color based on attendance status
  const getHighlightStyle = () => {
    if (!currentAttendance) return {};

    switch (currentAttendance) {
      case 'present':
        return {
          borderLeftWidth: 4,
          borderLeftColor: theme.success,
          backgroundColor: theme.success + '08',
        };
      case 'absent':
        return {
          borderLeftWidth: 4,
          borderLeftColor: theme.error,
          backgroundColor: theme.error + '08',
        };
      case 'late':
        return {
          borderLeftWidth: 4,
          borderLeftColor: theme.warning,
          backgroundColor: theme.warning + '08',
        };
      default:
        return {};
    }
  };

  return (
    <View style={[styles.studentCard, { backgroundColor: theme.card, ...theme.shadows.sm }, getHighlightStyle()]}>
      {/* Main Card Content - Tappable */}
      <TouchableOpacity
        style={styles.studentCardMain}
        onPress={() =>
          navigation.navigate(
            user?.type === 'parent' ? 'ChildView' : 'StudentView',
            { studentId: item.id }
          )
        }
        activeOpacity={0.7}
      >
        <View style={styles.studentHeader}>
          <View style={styles.studentHeaderLeft}>
            <View style={[styles.avatar, { backgroundColor: theme.secondaryGreen }]}>
              <User size={24} color={theme.white} />
            </View>
            <View style={styles.studentInfo}>
              <Text style={[theme.typography.h3, { color: theme.primary }]}>{studentName}</Text>
              <View style={styles.studentMeta}>
                <BookOpen size={14} color={theme.muted} />
                <Text style={[theme.typography.caption, { color: theme.muted, marginLeft: 4 }]}>
                  {item.studyType || 'Quran'}
                </Text>
                {item.age && (
                  <Text style={[theme.typography.caption, { color: theme.muted, marginLeft: 12 }]}>
                    Age: {item.age}
                  </Text>
                )}
              </View>
            </View>
          </View>

          {/* Add Lesson Button - Only for Teachers */}
          {isTeacher && (
            <TouchableOpacity
              style={[styles.addLessonButton, { backgroundColor: theme.secondaryGreen }]}
              onPress={(e) => handleAddLesson(item.id, e)}
              activeOpacity={0.7}
            >
              <BookOpen size={20} color={theme.white} />
            </TouchableOpacity>
          )}
        </View>

        {/* Additional Student Info */}
        {item.className && (
          <View style={styles.additionalInfo}>
            <Text style={[theme.typography.caption, { color: theme.muted }]}>
              Class: {item.className}
            </Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Attendance Buttons - Only for Teachers */}
      {isTeacher && (
        <View style={[styles.attendanceRow, { borderTopColor: theme.border }]}>
          {/* Present Button */}
          <Animated.View style={{ transform: [{ scale: scaleAnimPresent }], flex: 1 }}>
            <TouchableOpacity
              style={[
                styles.attendanceButton,
                {
                  backgroundColor: currentAttendance === 'present' ? theme.success : theme.success + '20',
                  borderWidth: currentAttendance === 'present' ? 2 : 0,
                  borderColor: theme.success,
                },
              ]}
              onPress={(e) => handleAttendance(item.id, 'present', scaleAnimPresent, animateButton, e)}
              activeOpacity={0.7}
              disabled={isSubmitting}
            >
              <CheckCircle
                size={18}
                color={currentAttendance === 'present' ? theme.white : theme.success}
              />
              <Text
                style={[
                  theme.typography.caption,
                  {
                    color: currentAttendance === 'present' ? theme.white : theme.success,
                    marginLeft: 6,
                    fontWeight: '600',
                  },
                ]}
              >
                Present
              </Text>
              {isSubmitting && currentAttendance === 'present' && (
                <ActivityIndicator size="small" color={theme.white} style={{ marginLeft: 4 }} />
              )}
            </TouchableOpacity>
          </Animated.View>

          {/* Absent Button */}
          <Animated.View style={{ transform: [{ scale: scaleAnimAbsent }], flex: 1 }}>
            <TouchableOpacity
              style={[
                styles.attendanceButton,
                {
                  backgroundColor: currentAttendance === 'absent' ? theme.error : theme.error + '20',
                  borderWidth: currentAttendance === 'absent' ? 2 : 0,
                  borderColor: theme.error,
                },
              ]}
              onPress={(e) => handleAttendance(item.id, 'absent', scaleAnimAbsent, animateButton, e)}
              activeOpacity={0.7}
              disabled={isSubmitting}
            >
              <XCircle
                size={18}
                color={currentAttendance === 'absent' ? theme.white : theme.error}
              />
              <Text
                style={[
                  theme.typography.caption,
                  {
                    color: currentAttendance === 'absent' ? theme.white : theme.error,
                    marginLeft: 6,
                    fontWeight: '600',
                  },
                ]}
              >
                Absent
              </Text>
              {isSubmitting && currentAttendance === 'absent' && (
                <ActivityIndicator size="small" color={theme.white} style={{ marginLeft: 4 }} />
              )}
            </TouchableOpacity>
          </Animated.View>

          {/* Late Button */}
          <Animated.View style={{ transform: [{ scale: scaleAnimLate }], flex: 1 }}>
            <TouchableOpacity
              style={[
                styles.attendanceButton,
                {
                  backgroundColor: currentAttendance === 'late' ? theme.warning : theme.warning + '20',
                  borderWidth: currentAttendance === 'late' ? 2 : 0,
                  borderColor: theme.warning,
                },
              ]}
              onPress={(e) => handleAttendance(item.id, 'late', scaleAnimLate, animateButton, e)}
              activeOpacity={0.7}
              disabled={isSubmitting}
            >
              <Clock
                size={18}
                color={currentAttendance === 'late' ? theme.white : theme.warning}
              />
              <Text
                style={[
                  theme.typography.caption,
                  {
                    color: currentAttendance === 'late' ? theme.white : theme.warning,
                    marginLeft: 6,
                    fontWeight: '600',
                  },
                ]}
              >
                Late
              </Text>
              {isSubmitting && currentAttendance === 'late' && (
                <ActivityIndicator size="small" color={theme.white} style={{ marginLeft: 4 }} />
              )}
            </TouchableOpacity>
          </Animated.View>
        </View>
      )}
    </View>
  );
};

export default function StudentsTab() {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const [students, setStudents] = useState([]);
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [attendanceStatus, setAttendanceStatus] = useState({}); // Track attendance per student
  const [submittingAttendance, setSubmittingAttendance] = useState({}); // Track loading state

  // Use useFocusEffect to reload on screen focus
  useFocusEffect(
    React.useCallback(() => {
      loadStudents();
    }, [user])
  );

  useEffect(() => {
    filterStudents();
  }, [searchQuery, students]);

  const loadStudents = async (forceRefresh = false) => {
    try {
      // Try to load from cache first for instant display
      if (!forceRefresh) {
        const cachedData = await AsyncStorage.getItem(STUDENTS_CACHE_KEY);
        if (cachedData) {
          const students = JSON.parse(cachedData);
          setStudents(students);
          setFilteredStudents(students);
          setLoading(false); // Show cached data immediately

          // Load today's attendance from cached data
          if (user?.type === 'teacher') {
            const today = getLocalDateString();
            const todayAttendance = {};
            students.forEach((student) => {
              if (student.attendance?.[today]) {
                todayAttendance[student.id] = student.attendance[today].status;
              }
            });
            setAttendanceStatus(todayAttendance);
          }
        }
      }

      // Check if cache is fresh
      const timestamp = await AsyncStorage.getItem(CACHE_TIMESTAMP_KEY);
      const now = Date.now();
      const cacheAge = timestamp ? now - parseInt(timestamp) : CACHE_DURATION + 1;

      // Fetch fresh data if cache is stale or forced refresh
      if (forceRefresh || cacheAge > CACHE_DURATION) {
        setLoading(true);
        let studentsData = [];

        if (user?.type === 'admin') {
          studentsData = await getAllStudents();
        } else if (user?.type === 'teacher') {
          // Fetch classes first
          const classes = await getTeacherClasses(user.uid);

          // OPTIMIZATION: Fetch all students in parallel instead of sequentially
          const studentPromises = classes.map(classItem =>
            getStudentsByClassId(classItem.id)
          );

          const classStudentsArrays = await Promise.all(studentPromises);

          // Flatten the results
          studentsData = classStudentsArrays.flat();

          // Remove duplicates (in case student is in multiple classes)
          const uniqueStudents = [];
          const seenIds = new Set();
          for (const student of studentsData) {
            if (!seenIds.has(student.id)) {
              seenIds.add(student.id);
              uniqueStudents.push(student);
            }
          }
          studentsData = uniqueStudents;

        } else if (user?.type === 'parent') {
          const allStudents = await getAllStudents();
          studentsData = allStudents.filter(
            (student) => student.familyCode === user.familyCode
          );
        }

        // Update cache with fresh data
        await AsyncStorage.setItem(STUDENTS_CACHE_KEY, JSON.stringify(studentsData));
        await AsyncStorage.setItem(CACHE_TIMESTAMP_KEY, now.toString());

        setStudents(studentsData);
        setFilteredStudents(studentsData);

        // Load today's attendance for each student (teachers only)
        if (user?.type === 'teacher') {
          // Use local timezone date to avoid UTC offset issues
          const today = getLocalDateString();
          const todayAttendance = {};

          // OPTIMIZATION: Process attendance data synchronously (it's already loaded)
          studentsData.forEach((student) => {
            if (student.attendance?.[today]) {
              todayAttendance[student.id] = student.attendance[today].status;
            }
          });

          setAttendanceStatus(todayAttendance);
        }

        setLoading(false);
      }
    } catch (error) {
      // Handle error silently
      setLoading(false);
    }
  };

  // Helper function to get local date string in YYYY-MM-DD format
  const getLocalDateString = (date = new Date()) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const filterStudents = () => {
    if (!searchQuery.trim()) {
      setFilteredStudents(students);
      return;
    }

    const query = searchQuery.toLowerCase();
    const filtered = students.filter((student) => {
      const fullName = `${student.firstName || ''} ${student.lastName || ''}`.toLowerCase();
      const name = (student.name || '').toLowerCase();
      return fullName.includes(query) || name.includes(query);
    });

    setFilteredStudents(filtered);
  };

  const handleAttendance = async (studentId, status, animValue, animateButtonFn, e) => {
    e?.stopPropagation();

    // Trigger haptic feedback (mobile only)
    if (Platform.OS !== 'web') {
      try {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch (error) {
        // Haptics not supported, continue silently
      }
    }

    // Trigger button press animation
    animateButtonFn(animValue);

    // Get today's date string in local timezone
    const dateStr = getLocalDateString();

    try {
      // Set submitting state for this student
      setSubmittingAttendance(prev => ({ ...prev, [studentId]: true }));

      // Update attendance in Firebase
      await updateStudentAttendance(studentId, dateStr, status);

      // Update local state to reflect the change
      setAttendanceStatus(prev => ({ ...prev, [studentId]: status }));

      // Invalidate cache to trigger fresh data fetch on next load
      await AsyncStorage.removeItem(CACHE_TIMESTAMP_KEY);

      // Success animation - brief scale up
      Animated.sequence([
        Animated.timing(animValue, {
          toValue: 1.05,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(animValue, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start();

      // Clear submitting state after success animation
      setTimeout(() => {
        setSubmittingAttendance(prev => ({ ...prev, [studentId]: false }));
      }, 600);
    } catch (error) {
      // Handle error silently and clear submitting state
      setSubmittingAttendance(prev => ({ ...prev, [studentId]: false }));
    }
  };

  const handleAddLesson = (studentId, e) => {
    e?.stopPropagation();
    navigation.navigate('LessonForm', { studentId });
  };

  const renderStudentItem = ({ item }) => {
    return (
      <StudentCard
        item={item}
        user={user}
        theme={theme}
        attendanceStatus={attendanceStatus}
        submittingAttendance={submittingAttendance}
        handleAttendance={handleAttendance}
        handleAddLesson={handleAddLesson}
        navigation={navigation}
      />
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[theme.typography.h1, { color: theme.primary }]}>
          {user?.type === 'parent' ? 'My Children' : 'Students'}
        </Text>
        {user?.type === 'admin' && (
          <TouchableOpacity
            style={[styles.addButton, { backgroundColor: theme.primary }]}
            onPress={() => navigation.navigate('StudentForm')}
          >
            <Plus size={24} color={theme.white} />
          </TouchableOpacity>
        )}
      </View>

      {/* Search Bar */}
      <View style={[styles.searchContainer, { backgroundColor: theme.card }]}>
        <Search size={20} color={theme.muted} />
        <TextInput
          style={[styles.searchInput, { color: theme.primary }]}
          placeholder="Search students..."
          placeholderTextColor={theme.muted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Students List */}
      {filteredStudents.length > 0 ? (
        <FlatList
          data={filteredStudents}
          renderItem={renderStudentItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <View style={styles.emptyState}>
          <User size={64} color={theme.muted} />
          <Text style={[theme.typography.h3, { color: theme.muted, marginTop: 16 }]}>
            {searchQuery ? 'No students found' : 'No students yet'}
          </Text>
          <Text style={[theme.typography.body, { color: theme.muted, marginTop: 8 }]}>
            {searchQuery
              ? 'Try adjusting your search'
              : user?.type === 'admin'
                ? 'Add your first student to get started'
                : 'No students assigned yet'}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 60,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  addButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 16,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  studentCard: {
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
  },
  studentCardMain: {
    padding: 16,
  },
  studentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  studentHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  studentInfo: {
    flex: 1,
  },
  studentMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    flexWrap: 'wrap',
  },
  addLessonButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  additionalInfo: {
    marginTop: 10,
    paddingTop: 10,
  },
  attendanceRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  attendanceButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
});
