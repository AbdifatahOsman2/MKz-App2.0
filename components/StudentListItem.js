import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const StudentListItem = ({
  student,
  onPress,
  showStats = true,
  attendanceStats,
  icon = 'account',
  iconColor,
  rightContent,
  style,
  nameStyle,
  detailsStyle,
  isParentView = false,
}) => {
  const { theme } = useTheme();

  const getStudentIcon = (student) => {
    if (student.studyType === 'Quran') {
      return student.gender === 'Female' ? 'account-heart' : 'account-star';
    }
    if (student.studyType === 'Arabic') {
      return student.gender === 'Female' ? 'account-circle' : 'account-arrow-right';
    }
    return 'account';
  };

  const styles = StyleSheet.create({
    card: {
      backgroundColor: theme.card,
      borderRadius: isParentView ? 16 : 12,
      padding: isParentView ? 20 : 16,
      marginBottom: 16,
      width: isParentView ? '95%' : '100%',
      alignSelf: isParentView ? 'center' : 'stretch',
      borderLeftWidth: 4,
      borderLeftColor: theme.secondaryGreen,
      shadowColor: theme.primary,
      shadowOpacity: 0.05,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: isParentView ? 8 : 3,
      elevation: 2,
      ...style,
    },
    cardTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: isParentView ? 10 : 4,
    },
    iconBadge: {
      width: isParentView ? 36 : 24,
      height: isParentView ? 36 : 24,
      borderRadius: isParentView ? 10 : 6,
      backgroundColor: iconColor || theme.secondaryGreen,
      alignItems: 'center',
      justifyContent: 'center',
    },
    statsContainer: {
      alignItems: 'flex-end',
    },
    statsText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
    },
    statsSubtext: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    studentName: {
      fontSize: isParentView ? 20 : 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 4,
      ...nameStyle,
    },
    gradeText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginBottom: isParentView ? 12 : 0,
      ...detailsStyle,
    },
    rightContent: {
      marginLeft: 'auto',
    },
  });

  return (
    <TouchableOpacity 
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.cardTopRow}>
        <View style={styles.iconBadge}>
          <MaterialCommunityIcons 
            name={getStudentIcon(student)}
            size={isParentView ? 20 : 16} 
            color={theme.primary} 
          />
        </View>
        
        {showStats && attendanceStats && (
          <View style={styles.statsContainer}>
            <Text style={styles.statsText}>
              Attendance: {attendanceStats.percentage?.toFixed(0) || 0}%
            </Text>
            <Text style={styles.statsSubtext}>
              ({attendanceStats.present || 0}/{attendanceStats.total || 0} days)
            </Text>
          </View>
        )}

        {rightContent && (
          <View style={styles.rightContent}>
            {rightContent}
          </View>
        )}
      </View>

      <Text style={styles.studentName}>{student.name}</Text>
      <Text style={styles.gradeText}>
        {student.studyType} • Age {student.age}
      </Text>

      {/* Additional content can be passed as children */}
      {React.Children.count(children) > 0 && children}
    </TouchableOpacity>
  );
};

export default StudentListItem;
