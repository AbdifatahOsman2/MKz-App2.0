import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useNavigation, useRoute } from '@react-navigation/native';
import { AlertCircle, Calendar } from 'lucide-react-native';
import { getStudentById } from '../services/firebase.js';
import AlrahmaHeader from '../components/AlrahmaHeader';
import { fonts } from '../theme';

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
    if (student) groupAttendanceByMonth();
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

    const attendanceArray = Object.entries(student.attendance).map(([date, data]) => ({
      date,
      ...data,
    }));

    attendanceArray.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const grouped = {};
    attendanceArray.forEach((record) => {
      const [year, month, day] = record.date.split('-').map(Number);
      const date = new Date(year, month - 1, day);
      const monthYear = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      if (!grouped[monthYear]) grouped[monthYear] = [];
      grouped[monthYear].push(record);
    });

    setGroupedAttendance(grouped);
  };

  const getStatusMeta = (status) => {
    switch (status) {
      case 'present':
        return { label: t('attendance.present', 'Present'), color: theme.green, bg: theme.greenSoft };
      case 'absent':
        return { label: t('attendance.absent', 'Absent'), color: theme.red, bg: theme.redSoft };
      case 'late':
        return { label: t('attendance.late', 'Late'), color: theme.amber, bg: theme.amberSoft };
      default:
        return { label: status || 'N/A', color: theme.muted, bg: theme.background };
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'long',
      day: 'numeric',
    });
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.navy} />
        </View>
      </SafeAreaView>
    );
  }

  if (!student) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.center}>
          <AlertCircle size={48} color={theme.red} />
          <Text style={[styles.errorText, { color: theme.ink }]}>
            {t('common.studentNotFound')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const attendanceEntries = student.attendance ? Object.values(student.attendance) : [];
  const totalDays = attendanceEntries.length;
  const presentDays = attendanceEntries.filter((a) => a.status === 'present').length;
  const absentDays = attendanceEntries.filter((a) => a.status === 'absent').length;
  const lateDays = attendanceEntries.filter((a) => a.status === 'late').length;
  const attendanceRate = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <AlrahmaHeader
          title="Attendance"
          subtitle={`${student.firstName || student.name || 'Student'} · ${attendanceRate}% rate`}
          titleSize={28}
          showBack
          onBack={() => navigation.goBack()}
        />

        {/* 3-stat summary row */}
        {totalDays > 0 ? (
          <View style={styles.statsRow}>
            <View style={[styles.statCard, { backgroundColor: theme.card }]}>
              <Text style={[styles.statValue, { color: theme.green }]}>{presentDays}</Text>
              <Text style={[styles.statLabel, { color: theme.muted }]}>
                {t('attendance.present', 'Present')}
              </Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: theme.card }]}>
              <Text style={[styles.statValue, { color: theme.amber }]}>{lateDays}</Text>
              <Text style={[styles.statLabel, { color: theme.muted }]}>
                {t('attendance.late', 'Late')}
              </Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: theme.card }]}>
              <Text style={[styles.statValue, { color: theme.red }]}>{absentDays}</Text>
              <Text style={[styles.statLabel, { color: theme.muted }]}>
                {t('attendance.absent', 'Absent')}
              </Text>
            </View>
          </View>
        ) : null}

        {Object.keys(groupedAttendance).length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card }]}>
            <Calendar size={44} color={theme.muted} strokeWidth={1.6} />
            <Text style={[styles.emptyTitle, { color: theme.ink }]}>
              {t('attendance.noRecords', 'No attendance records yet')}
            </Text>
            <Text style={[styles.emptySubtitle, { color: theme.muted }]}>
              {t('attendance.willAppear', 'Attendance taken by the teacher will appear here.')}
            </Text>
          </View>
        ) : (
          Object.entries(groupedAttendance).map(([monthYear, records]) => (
            <View key={monthYear} style={styles.monthGroup}>
              <Text style={[styles.monthTitle, { color: theme.muted }]}>{monthYear}</Text>
              {records.map((record, idx) => {
                const meta = getStatusMeta(record.status);
                return (
                  <View
                    key={`${record.date}-${idx}`}
                    style={[styles.recordCard, { backgroundColor: theme.card }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.recordDate, { color: theme.ink }]}>
                        {formatDate(record.date)}
                      </Text>
                      {record.note ? (
                        <Text style={[styles.recordNote, { color: theme.muted }]}>
                          “{record.note}”
                        </Text>
                      ) : null}
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
                      <Text style={[styles.statusText, { color: meta.color }]}>
                        {meta.label}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          ))
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
  errorText: { fontFamily: fonts.bold, fontSize: 17 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statCard: {
    flex: 1,
    borderRadius: 20,
    padding: 16,
    alignItems: 'center',
  },
  statValue: {
    fontFamily: fonts.bold,
    fontSize: 26,
  },
  statLabel: {
    fontFamily: fonts.regular,
    fontSize: 13,
    marginTop: 2,
  },
  monthGroup: {
    gap: 8,
    marginTop: 6,
  },
  monthTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    marginLeft: 4,
  },
  recordCard: {
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  recordDate: {
    fontFamily: fonts.bold,
    fontSize: 15,
  },
  recordNote: {
    fontFamily: fonts.regular,
    fontSize: 13,
    marginTop: 4,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statusText: {
    fontFamily: fonts.bold,
    fontSize: 12,
  },
  emptyCard: {
    borderRadius: 22,
    padding: 32,
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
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
});
