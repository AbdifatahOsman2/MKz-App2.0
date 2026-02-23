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
  RefreshControl,
  Modal,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useNavigation, useFocusEffect, useRoute } from '@react-navigation/native';
import { useTheme } from '../../context/ThemeContext';
import { UserContext } from '../../context/UserContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getAllStudents, getTeacherClasses, getStudentsByClassId, updateStudentAttendance, getAllTeachers, getAllClasses } from '../../services/firebase.js';
import { Plus, Search, User, BookOpen, CheckCircle, XCircle, Clock, Filter, Check, BookPlus } from 'lucide-react-native';

// Cache configuration - keys are user-specific now
const getCacheKey = (userId) => `@students_cache_${userId}`;
const getCacheTimestampKey = (userId) => `@students_cache_timestamp_${userId}`;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

// Separate component for student card to properly use React hooks
const StudentCard = ({ item, user, theme, isDark, attendanceStatus, submittingAttendance, handleAttendance, handleAddLesson, navigation }) => {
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
              <User size={20} color={theme.white} />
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
              style={[
                styles.addLessonButton,
                {
                  backgroundColor: isDark
                    ? theme.secondaryGreen + '25'
                    : theme.secondaryGreen + '12',
                  borderColor: isDark
                    ? theme.secondaryGreen + '50'
                    : theme.secondaryGreen + '30',
                },
              ]}
              onPress={(e) => handleAddLesson(item.id, e)}
              activeOpacity={0.7}
            >
              <Plus size={18} color={isDark ? theme.secondaryGreen + 'CC' : theme.secondaryGreen} strokeWidth={2.5} />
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
  const { theme, isDark } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const route = useRoute();
  const [students, setStudents] = useState([]);
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [attendanceStatus, setAttendanceStatus] = useState({}); // Track attendance per student
  const [submittingAttendance, setSubmittingAttendance] = useState({}); // Track loading state
  const [refreshing, setRefreshing] = useState(false); // Track pull-to-refresh state

  // Filter state
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [activeFilter, setActiveFilter] = useState({ type: 'all', id: null, name: 'All Students' });
  // const [teachers, setTeachers] = useState([]); // Teacher filtering removed
  const [classesList, setClassesList] = useState([]);

  // Use useFocusEffect to reload on screen focus
  useFocusEffect(
    React.useCallback(() => {
      loadStudents();
    }, [user])
  );

  // Handle filterClassId from route params (e.g., from ClassView)
  useEffect(() => {
    const filterClassId = route.params?.filterClassId;
    if (filterClassId && classesList.length > 0) {
      const matchedClass = classesList.find(c => c.id === filterClassId);
      if (matchedClass) {
        setActiveFilter({ type: 'class', id: filterClassId, name: matchedClass.name });
      }
    }
  }, [route.params?.filterClassId, classesList]);

  useEffect(() => {
    filterStudents();
  }, [searchQuery, students, activeFilter]);

  // Load filter options for admin and teachers
  useEffect(() => {
    if (user?.type === 'admin' || user?.type === 'teacher') {
      const loadOptions = async () => {
        try {
          let cList;
          if (user?.type === 'admin') {
            cList = await getAllClasses();
          } else {
            // Teachers get their owned + shared classes
            cList = await getTeacherClasses(user.uid);
          }
          setClassesList(cList);
        } catch (e) {
          // Handle error silently
        }
      };
      loadOptions();
    }
  }, [user]);

  const loadStudents = async (forceRefresh = false) => {
    try {
      // Get user-specific cache keys
      const STUDENTS_CACHE_KEY = getCacheKey(user?.uid);
      const CACHE_TIMESTAMP_KEY = getCacheTimestampKey(user?.uid);

      // Try to load from cache first for instant display
      if (!forceRefresh && user?.uid) {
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

          if (classes.length === 0) {
            studentsData = [];
          } else {
            // OPTIMIZATION: Fetch all students in parallel instead of sequentially
            const studentPromises = classes.map(classItem => {
              return getStudentsByClassId(classItem.id);
            });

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
          }

        } else if (user?.type === 'parent') {
          const allStudents = await getAllStudents();
          studentsData = allStudents.filter(
            (student) => student.familyCode === user.familyCode
          );
        }

        setStudents(studentsData);
        setFilteredStudents(studentsData);

        // Update cache with fresh data using user-specific keys
        if (user?.uid) {
          await AsyncStorage.setItem(getCacheKey(user.uid), JSON.stringify(studentsData));
          await AsyncStorage.setItem(getCacheTimestampKey(user.uid), now.toString());
        }

        // Load today's attendance for each student (teachers only)
        if (user?.type === 'teacher') {
          const today = getLocalDateString();
          const todayAttendance = {};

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
    let filtered = students;

    // Apply category filter
    if (activeFilter.type === 'class') {
      filtered = filtered.filter(s => s.classId === activeFilter.id);
    }

    // Apply search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter((student) => {
        const fullName = `${student.firstName || ''} ${student.lastName || ''}`.toLowerCase();
        const name = (student.name || '').toLowerCase();
        const phone = (student.parentPhone || '').toLowerCase();

        // Remove formatting from both query and stored phone for better matching
        const cleanQuery = query.replace(/\D/g, '');
        const cleanPhone = phone.replace(/\D/g, '');

        const phoneMatch = cleanQuery.length > 0 ? cleanPhone.includes(cleanQuery) : phone.includes(query);

        return fullName.includes(query) || name.includes(query) || phoneMatch;
      });
    }

    setFilteredStudents(filtered);
  };

  // Pull-to-refresh handler
  const onRefresh = async () => {
    setRefreshing(true);
    await loadStudents(true); // Force refresh
    setRefreshing(false);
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

    const dateStr = getLocalDateString();

    try {
      setSubmittingAttendance(prev => ({ ...prev, [studentId]: true }));

      await updateStudentAttendance(studentId, dateStr, status);

      setAttendanceStatus(prev => ({ ...prev, [studentId]: status }));

      // Invalidate cache to trigger fresh data fetch on next load
      if (user?.uid) {
        await AsyncStorage.removeItem(getCacheKey(user.uid));
        await AsyncStorage.removeItem(getCacheTimestampKey(user.uid));
      }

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
        isDark={isDark}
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
        <View>
          <Text style={[theme.typography.h1, { color: theme.primary }]}>
            {user?.type === 'parent' ? 'My Children' : 'Students'}
          </Text>
          {activeFilter.type !== 'all' && (
            <Text style={[theme.typography.caption, { color: theme.secondaryGreen }]}>
              Filtered by: {activeFilter.name}
            </Text>
          )}
        </View>

        {(user?.type === 'admin' || user?.type === 'teacher') && (
          <TouchableOpacity
            style={[styles.filterButton, { backgroundColor: activeFilter.type !== 'all' ? theme.secondaryGreen : theme.card }]}
            onPress={() => setFilterModalVisible(true)}
          >
            <Filter size={20} color={activeFilter.type !== 'all' ? theme.white : theme.primary} />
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
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[theme.primary]}
              tintColor={theme.primary}
            />
          }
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

      {/* Filter Modal */}
      <Modal
        visible={filterModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <View style={[styles.modalContainer, { backgroundColor: theme.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
            <Text style={[theme.typography.h3, { color: theme.primary }]}>Filter Students</Text>
            <TouchableOpacity
              onPress={() => setFilterModalVisible(false)}
              style={[styles.closeButton, { backgroundColor: theme.muted + '20' }]}
            >
              <Text style={{ color: theme.primary, fontWeight: 'bold' }}>Done</Text>
            </TouchableOpacity>
          </View>

          <FlatList
            data={[
              { type: 'header', title: 'General' },
              { type: 'option', label: 'All Students', value: 'all', id: null },
              { type: 'header', title: 'By Class' },
              ...classesList.map(c => ({ type: 'option', label: c.name, value: 'class', id: c.id })),
            ]}
            keyExtractor={(item, index) => index.toString()}
            contentContainerStyle={{ padding: 20 }}
            renderItem={({ item }) => {
              if (item.type === 'header') {
                return (
                  <Text style={[styles.filterSectionTitle, { color: theme.muted }]}>
                    {item.title}
                  </Text>
                );
              }

              const isSelected = activeFilter.type === item.value && activeFilter.id === item.id;

              return (
                <TouchableOpacity
                  style={[
                    styles.filterOption,
                    {
                      backgroundColor: theme.card,
                      borderColor: isSelected ? theme.secondaryGreen : theme.border,
                      borderWidth: isSelected ? 2 : 1
                    }
                  ]}
                  onPress={() => {
                    setActiveFilter({ type: item.value, id: item.id, name: item.label });
                    setFilterModalVisible(false);
                  }}
                >
                  <Text style={[theme.typography.body, { color: theme.primary, fontWeight: isSelected ? '700' : '400' }]}>
                    {item.label}
                  </Text>
                  {isSelected && <Check size={20} color={theme.secondaryGreen} />}
                </TouchableOpacity>
              );
            }}
          />
        </View>
      </Modal>
    </View >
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
    paddingHorizontal: 16, // Reduced from 20
    marginBottom: 12, // Reduced from 16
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
    marginHorizontal: 16, // Reduced from 20
    marginBottom: 12, // Reduced from 16
    paddingHorizontal: 14, // Reduced from 16
    paddingVertical: 10, // Reduced from 12
    borderRadius: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10, // Reduced from 12
    fontSize: 15, // Reduced from 16
  },
  listContent: {
    paddingHorizontal: 16, // Reduced from 20
    paddingBottom: 100,
  },
  studentCard: {
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
  },
  studentCardMain: {
    padding: 14, // Reduced from 16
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
    width: 44, // Reduced from 52
    height: 44,
    borderRadius: 22,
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
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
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
  filterButton: {
    padding: 10,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
  },
  closeButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
  },
  filterSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 20,
    marginBottom: 10,
    textTransform: 'uppercase',
  },
  filterOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
  },
});
