import React, { useCallback, useState, useContext, useRef } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput, ActivityIndicator, Alert, Animated, Keyboard } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { UserContext } from '../context/UserContext';
import { doc, getDoc } from 'firebase/firestore';
import { db, updateStudentAttendance, getStudentById } from '../firebase';
import { useFocusEffect } from '@react-navigation/native';
import FormInput from '../components/FormInput';

const ClassDetail = ({ route, navigation }) => {
  const { className = '', classId = null, students: studentIds = [] } = route?.params || {};
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { user } = useContext(UserContext);
  const isTeacher = user?.type === 'teacher';
  const [searchQuery, setSearchQuery] = useState('');
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [attendanceLoading, setAttendanceLoading] = useState({});
  
  // Checkmark animations for each student card
  const [successCheckmarks, setSuccessCheckmarks] = useState({});
  const checkmarkAnimations = useRef({}).current;

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const studentPromises = studentIds.map(id => getDoc(doc(db, 'students', id)));
      const results = await Promise.allSettled(studentPromises);
      const fullStudents = results
        .filter(result => result.status === 'fulfilled' && result.value.exists())
        .map(result => ({ id: result.value.id, ...result.value.data() }));

      // Log any failed fetches
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          console.warn(`Failed to fetch student ${studentIds[index]}:`, result.reason?.message);
        }
      });

      setStudents(fullStudents);
    } catch (error) {
      console.warn('Failed to fetch students:', error.message);
    } finally {
      setLoading(false);
    }
  }, [studentIds]);

  // Refresh students when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      fetchStudents();
    }, [fetchStudents])
  );

  // Attendance helper functions
  const getTodayAttendanceStatus = (student) => {
    const todayIso = new Date().toISOString().split('T')[0];
    const record = student.attendance?.[todayIso];
    return record?.status || null;
  };

  const handleAttendanceUpdate = async (studentId, status) => {
    setAttendanceLoading(prev => ({ ...prev, [studentId]: true }));
    try {
      const date = new Date().toISOString().split('T')[0];
      await updateStudentAttendance(studentId, date, status);
      
      // Refresh student data after successful update
      const updatedStudent = await getStudentById(studentId);
      setStudents(prev => prev.map(s => s.id === studentId ? { ...s, ...updatedStudent } : s));
      showSuccessCheckmark(studentId);
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to update attendance');
    }
    setAttendanceLoading(prev => ({ ...prev, [studentId]: false }));
  };

  // Initialize animation for a student if it doesn't exist
  const getCheckmarkAnimation = (studentId) => {
    if (!checkmarkAnimations[studentId]) {
      checkmarkAnimations[studentId] = {
        scale: new Animated.Value(0),
        opacity: new Animated.Value(0)
      };
    }
    return checkmarkAnimations[studentId];
  };

  // Checkmark animation for successful attendance updates
  const showSuccessCheckmark = (studentId) => {
    const animation = getCheckmarkAnimation(studentId);
    
    setSuccessCheckmarks(prev => ({ ...prev, [studentId]: true }));
    
    // Reset animations
    animation.scale.setValue(0);
    animation.opacity.setValue(0);
    
    // Animate in
    Animated.parallel([
      Animated.spring(animation.scale, {
        toValue: 1,
        tension: 200,
        friction: 10,
        useNativeDriver: true,
      }),
      Animated.timing(animation.opacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      })
    ]).start(() => {
      // After showing, fade out
      setTimeout(() => {
        Animated.parallel([
          Animated.timing(animation.scale, {
            toValue: 0.8,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(animation.opacity, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          })
        ]).start(() => {
          setSuccessCheckmarks(prev => ({ ...prev, [studentId]: false }));
        });
      }, 800); // Show for 800ms before fading
    });
  };

  // 🔍 Filtered students
  const filteredStudents = students.filter(student => {
    const displayName = `${(student.firstName || '').trim()}${student.lastName ? ' ' : ''}${(student.lastName || '').trim()}` || (student.name || '');
    return typeof displayName === 'string' && displayName.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingTop: 65,
      paddingBottom: 16,
    },
    backButton: {
      padding: 8,
      borderRadius: 8,
      marginRight: 12,
    },
    headerTitle: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      flex: 1,
    },
    addButton: {
      padding: 8,
      borderRadius: 8,
      backgroundColor: theme.secondaryGreen + '15',
    },
    searchContainer: {
      paddingHorizontal: 20,
      marginBottom: 16,
    },
    scrollContainer: {
      paddingHorizontal: 20,
      paddingBottom: 20,
    },
    card: {
      backgroundColor: theme.card,
      padding: 16,
      borderRadius: 20,
      marginBottom: 16,
      shadowColor: theme.primary,
      shadowOpacity: 0.05,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 8,
      elevation: 2,
      width: '100%',
    },
    cardContent: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
    },
    studentInfo: {
      flex: 1,
      marginRight: 12,
    },
    cardTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4,
    },
    iconBadge: {
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    studentName: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 4,
      marginTop: 8,
    },
    ageTextUnderName: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginBottom: 12,
    },
    ageText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    addLessonButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 16,
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.secondaryGreen + '30',
    },
    addLessonText: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.secondaryGreen,
      marginLeft: 4,
    },
    infoText: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginBottom: 6,
      lineHeight: 18,
    },
    infoLabel: {
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
      fontSize: 12,
    },
    progressText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginTop: 4,
    },

    // Attendance Styles
    attendanceSection: {
      marginTop: 8,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: theme.background,
    },
    todayStatusRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    todayLabel: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
    },
    statusBadge: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 16,
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
    },
    presentBadge: {
      backgroundColor: theme.success + '15',
      borderColor: theme.success + '40',
    },
    absentBadge: {
      backgroundColor: theme.error + '15',
      borderColor: theme.error + '40',
    },
    excusedBadge: {
      backgroundColor: theme.warning + '15',
      borderColor: theme.warning + '40',
    },
    notMarkedBadge: {
      backgroundColor: theme.background,
      borderColor: theme.muted + '40',
    },
    statusText: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    attendanceButtons: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 4,
      marginTop: 4,
    },
    attendanceButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 6,
      paddingHorizontal: 4,
      borderRadius: 12,
      backgroundColor: theme.background,
      borderWidth: 1,
      minHeight: 28,
    },
    presentButton: {
      borderColor: theme.success + '40',
      backgroundColor: theme.success + '08',
    },
    absentButton: {
      borderColor: theme.error + '40',
      backgroundColor: theme.error + '08',
    },
    excusedButton: {
      borderColor: theme.warning + '40',
      backgroundColor: theme.warning + '08',
    },
    attendanceButtonText: {
      marginLeft: 3,
      fontSize: 10,
      fontFamily: 'IBMPlexSans_600SemiBold',
      textAlign: 'center',
    },
    successCheckmark: {
      position: 'absolute',
      top: 8,
      right: 8,
      zIndex: 10,
      backgroundColor: theme.card,
      borderRadius: 10,
      padding: 2,
      shadowColor: theme.success,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 3,
      elevation: 4,
    },
  });

  // ⏳ Show loader while fetching
  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{className}</Text>
        <TouchableOpacity 
          style={styles.addButton}
          onPress={() => navigation.navigate('CreateStudent', { classId, className, students: studentIds })}
        >
          <MaterialCommunityIcons name="plus" size={24} color={theme.primary} />
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <FormInput
          label="Search Students"
          value={searchQuery}
          onChangeText={setSearchQuery}
          leftIcon="magnify"
          hint={filteredStudents.length !== students.length 
            ? `Showing ${filteredStudents.length} of ${students.length} students`
            : "Search by student name"
          }
          rightIcon={searchQuery ? "close" : null}
          onRightIconPress={() => setSearchQuery('')}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScrollBeginDrag={Keyboard.dismiss}
      >
        {filteredStudents.map((student) => (
          <TouchableOpacity 
            key={student.id} 
            style={styles.card}
            onPress={() =>
              navigation.navigate('StudentDetail', {
                student,
                className,
                classId,
                teacherId: student.teacherId
              })
            }
          >
            {/* Success Checkmark */}
            {successCheckmarks[student.id] && (
              <Animated.View style={[
                styles.successCheckmark,
                {
                  opacity: getCheckmarkAnimation(student.id).opacity,
                  transform: [{ scale: getCheckmarkAnimation(student.id).scale }]
                }
              ]}>
                <MaterialCommunityIcons 
                  name="check-circle" 
                  size={20} 
                  color={theme.success} 
                />
              </Animated.View>
            )}
            
            <View style={styles.cardContent}>
              <View style={styles.studentInfo}>
                {/* Top Row with Small Icon and Add Lesson Button */}
                <View style={styles.cardTopRow}>
                  <View style={[styles.iconBadge, { backgroundColor: theme.secondaryGreen }]}>
                    <MaterialCommunityIcons name="account" size={12} color={theme.primary} />
                  </View>
                  {isTeacher && (
                    <TouchableOpacity
                      style={styles.addLessonButton}
                      onPress={(e) => {
                        e.stopPropagation();
                        navigation.navigate('AddLesson', { student });
                      }}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <MaterialCommunityIcons name="plus-circle-outline" size={14} color={theme.secondaryGreen} />
                      <Text style={styles.addLessonText}>Add Lesson</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* Student Name */}
                <Text style={styles.studentName}>
                  {`${(student.firstName || '').trim()}${student.lastName ? ' ' : ''}${(student.lastName || '').trim()}` || (student.name || '')}
                </Text>
                
                {/* Age under name */}
                <Text style={styles.ageTextUnderName}>{t('age')} {student.age}</Text>

                {/* Family Code */}
                <Text style={styles.infoText}>
                  <Text style={styles.infoLabel}>{t('familyCode')}: </Text>
                  {student.familyCode || 'N/A'}
                </Text>

                {/* Current Surah - Only show if exists */}
                {student.lessons?.some(l => l.type === 'Quran') && (
                  <Text style={styles.infoText}>
                    <Text style={styles.infoLabel}>{t('currentSurah')}: </Text>
                    {student.lessons
                      .filter(l => l.type === 'Quran')
                      .sort((a, b) => b.date.seconds - a.date.seconds)
                      .reduce((surah, lesson) => {
                        if (surah) return surah;
                        const match = lesson.content.match(/Surah\s+([^,]+)/i);
                        return match ? match[1] : null;
                      }, null)}
                  </Text>
                )}

                {/* Attendance Section */}
                <View style={styles.attendanceSection}>
                  {/* Today's Status */}
                  <View style={styles.todayStatusRow}>
                    <Text style={styles.todayLabel}>Today's Status:</Text>
                    <View style={[
                      styles.statusBadge,
                      getTodayAttendanceStatus(student) === 'present' && styles.presentBadge,
                      getTodayAttendanceStatus(student) === 'absent' && styles.absentBadge,
                      getTodayAttendanceStatus(student) === 'excused' && styles.excusedBadge,
                      !getTodayAttendanceStatus(student) && styles.notMarkedBadge
                    ]}>
                      <Text style={[
                        styles.statusText,
                        getTodayAttendanceStatus(student) === 'present' && { color: theme.success },
                        getTodayAttendanceStatus(student) === 'absent' && { color: theme.error },
                        getTodayAttendanceStatus(student) === 'excused' && { color: theme.warning },
                        !getTodayAttendanceStatus(student) && { color: theme.muted }
                      ]}>
                        {getTodayAttendanceStatus(student) 
                          ? getTodayAttendanceStatus(student).charAt(0).toUpperCase() + getTodayAttendanceStatus(student).slice(1)
                          : 'Not marked'}
                      </Text>
                    </View>
                  </View>

                  {/* Attendance Buttons - Only show for teachers */}
                  {isTeacher && (
                    <View style={styles.attendanceButtons}>
                      <TouchableOpacity 
                        style={[styles.attendanceButton, styles.presentButton]} 
                        onPress={() => handleAttendanceUpdate(student.id, 'present')}
                        disabled={attendanceLoading[student.id]}
                      >
                        <MaterialCommunityIcons name="check-circle" size={14} color={theme.success} />
                        <Text style={[styles.attendanceButtonText, { color: theme.success }]}>Present</Text>
                      </TouchableOpacity>

                      <TouchableOpacity 
                        style={[styles.attendanceButton, styles.absentButton]}
                        onPress={() => handleAttendanceUpdate(student.id, 'absent')}
                        disabled={attendanceLoading[student.id]}
                      >
                        <MaterialCommunityIcons name="close-circle" size={14} color={theme.error} />
                        <Text style={[styles.attendanceButtonText, { color: theme.error }]}>Absent</Text>
                      </TouchableOpacity>

                      <TouchableOpacity 
                        style={[styles.attendanceButton, styles.excusedButton]}
                        onPress={() => handleAttendanceUpdate(student.id, 'excused')}
                        disabled={attendanceLoading[student.id]}
                      >
                        <MaterialCommunityIcons name="calendar-remove" size={14} color={theme.warning} />
                        <Text style={[styles.attendanceButtonText, { color: theme.warning }]}>Excused</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={24} color={theme.muted} />
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

export default ClassDetail;
