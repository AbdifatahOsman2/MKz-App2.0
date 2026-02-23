import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  ChevronLeft,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  Calendar,
} from 'lucide-react-native';
import { getStudentById } from '../services/firebase.js';

export default function AttendanceView() {
  const { theme } = useTheme();
  const navigation = useNavigation();
  const route = useRoute();
  const { t } = useTranslation();
  const { studentId } = route.params;

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [groupedAttendance, setGroupedAttendance] = useState({});

  useEffect(() => {
    loadStudent();
  }, [studentId]);

  useEffect(() => {
    if (student) {
      groupAttendanceByMonth();
    }
  }, [student]);

  const loadStudent = async () => {
    try {
      setLoading(true);
      const studentData = await getStudentById(studentId);
      setStudent(studentData);
    } catch (error) {
      console.error('Error loading student:', error);
    } finally {
      setLoading(false);
    }
  };

  const groupAttendanceByMonth = () => {
    if (!student?.attendance) {
      setGroupedAttendance({});
      return;
    }

    // Convert attendance object to array
    const attendanceArray = Object.entries(student.attendance).map(([date, data]) => ({
      date,
      ...data,
    }));

    // Sort by date (most recent first)
    attendanceArray.sort((a, b) => {
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      return dateB - dateA;
    });

    // Group by month
    const grouped = {};
    attendanceArray.forEach(record => {
      const [year, month, day] = record.date.split('-').map(Number);
      const date = new Date(year, month - 1, day);
      const monthYear = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

      if (!grouped[monthYear]) {
        grouped[monthYear] = [];
      }
      grouped[monthYear].push(record);
    });

    setGroupedAttendance(grouped);
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'present':
        return <CheckCircle size={18} color={theme.success} />;
      case 'absent':
        return <XCircle size={18} color={theme.error} />;
      case 'late':
        return <Clock size={18} color={theme.warning} />;
      default:
        return <AlertCircle size={18} color={theme.muted} />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'present':
        return theme.success;
      case 'absent':
        return theme.error;
      case 'late':
        return theme.warning;
      default:
        return theme.muted;
    }
  };

  const formatStatusLabel = (status) => {
    if (!status) return 'N/A';
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatShortDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  };

  const AttendanceCard = ({ record, index }) => {
    const statusColor = getStatusColor(record.status);

    return (
      <View
        key={index}
        style={[
          styles.attendanceCard,
          {
            backgroundColor: theme.card,
            ...theme.shadows.sm,
          },
        ]}
      >
        {/* Status Badge */}
        <View style={[styles.statusBadge, { backgroundColor: statusColor + '15' }]}>
          {getStatusIcon(record.status)}
          <Text
            style={[
              styles.statusText,
              { color: statusColor },
            ]}
          >
            {formatStatusLabel(record.status)}
          </Text>
        </View>

        {/* Date */}
        <Text
          style={[
            styles.dateText,
            { color: theme.primary },
          ]}
        >
          {formatDate(record.date)}
        </Text>

        {/* Short Date */}
        <View style={styles.bottomRow}>
          <Text style={[styles.shortDateText, { color: theme.muted }]}>
            {formatShortDate(record.date)}
          </Text>
        </View>

        {/* Note if present */}
        {record.note && (
          <View
            style={[
              styles.noteContainer,
              { backgroundColor: theme.background, borderColor: theme.border },
            ]}
          >
            <Text
              style={[
                styles.noteText,
                { color: theme.muted },
              ]}
            >
              "{record.note}"
            </Text>
          </View>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.background }]}
      >
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!student) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: theme.background }]}
      >
        <View style={styles.loadingContainer}>
          <AlertCircle size={48} color={theme.error} />
          <Text
            style={[
              theme.typography.body,
              { color: theme.primary, marginTop: 16 },
            ]}
          >
            {t('common.studentNotFound')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const attendanceEntries = student.attendance ? Object.values(student.attendance) : [];
  const totalDays = attendanceEntries.length;
  const presentDays = attendanceEntries.filter(a => a.status === 'present').length;
  const absentDays = attendanceEntries.filter(a => a.status === 'absent').length;
  const lateDays = attendanceEntries.filter(a => a.status === 'late').length;
  const attendanceRate = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      {/* Minimal Floating Back Button */}
      <TouchableOpacity
        style={styles.floatingBackButton}
        onPress={() => navigation.goBack()}
        activeOpacity={0.7}
      >
        <ChevronLeft size={28} color={theme.primary} strokeWidth={2} />
      </TouchableOpacity>

      {/* Attendance List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Student Name Header */}
        <View style={styles.titleContainer}>
          <Text style={[styles.studentName, { color: theme.primary }]}>
            {student.firstName || student.name}{t('attendance.possessive')}
          </Text>
          <Text style={[styles.totalCount, { color: theme.muted }]}>
            {totalDays} {totalDays === 1 ? t('attendance.dayRecorded') : t('attendance.daysRecorded', { count: totalDays })} • {t('attendance.attendanceRate', { rate: attendanceRate })}
          </Text>
        </View>

        {/* Stats Summary */}
        {totalDays > 0 && (
          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <CheckCircle size={20} color={theme.success} />
              <Text style={[styles.statNumber, { color: theme.success }]}>{presentDays}</Text>
              <Text style={[styles.statLabel, { color: theme.muted }]}>{t('attendance.present')}</Text>
            </View>
            <View style={styles.statItem}>
              <XCircle size={20} color={theme.error} />
              <Text style={[styles.statNumber, { color: theme.error }]}>{absentDays}</Text>
              <Text style={[styles.statLabel, { color: theme.muted }]}>{t('attendance.absent')}</Text>
            </View>
            <View style={styles.statItem}>
              <Clock size={20} color={theme.warning} />
              <Text style={[styles.statNumber, { color: theme.warning }]}>{lateDays}</Text>
              <Text style={[styles.statLabel, { color: theme.muted }]}>{t('attendance.late')}</Text>
            </View>
          </View>
        )}

        {Object.keys(groupedAttendance).length === 0 ? (
          <View style={styles.emptyContainer}>
            <Calendar size={64} color={theme.muted} strokeWidth={1.5} />
            <Text
              style={[
                styles.emptyTitle,
                { color: theme.primary },
              ]}
            >
              {t('attendance.noRecords')}
            </Text>
            <Text
              style={[
                styles.emptySubtitle,
                { color: theme.muted },
              ]}
            >
              {t('attendance.willAppear')}
            </Text>
          </View>
        ) : (
          Object.entries(groupedAttendance).map(([monthYear, records]) => (
            <View key={monthYear} style={styles.monthSection}>
              {/* Month Header */}
              <Text style={[styles.monthTitle, { color: theme.primary }]}>
                {monthYear}
              </Text>

              {/* Attendance records for this month */}
              <View style={styles.recordsContainer}>
                {records.map((record, index) => (
                  <AttendanceCard key={index} record={record} index={index} />
                ))}
              </View>
            </View>
          ))
        )}

        {/* Bottom spacing */}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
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
    padding: 24,
  },
  floatingBackButton: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 20,
    left: 20,
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 60,
  },
  titleContainer: {
    marginBottom: 24,
  },
  studentName: {
    fontSize: 32,
    fontWeight: '700',
    marginBottom: 6,
    letterSpacing: -0.5,
  },
  totalCount: {
    fontSize: 15,
    fontWeight: '500',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 32,
    paddingVertical: 20,
  },
  statItem: {
    alignItems: 'center',
    gap: 8,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 100,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  monthSection: {
    marginBottom: 40,
  },
  monthTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
    letterSpacing: -0.3,
  },
  recordsContainer: {
    gap: 16,
  },
  attendanceCard: {
    borderRadius: 16,
    padding: 20,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 14,
    gap: 6,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  dateText: {
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 24,
    marginBottom: 16,
    letterSpacing: -0.2,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  shortDateText: {
    fontSize: 14,
    fontWeight: '500',
  },
  noteContainer: {
    marginTop: 16,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  noteText: {
    fontSize: 14,
    fontStyle: 'italic',
    lineHeight: 20,
  },
});
