import React, { useState, useCallback, useContext } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { printToFileAsync } from 'expo-print';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useFocusEffect } from '@react-navigation/native';
import { getStudentById } from '../firebase';

const AttendanceDetail = (props) => {
  const { route, navigation } = props;
  const { student } = route.params;
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [studentData, setStudentData] = useState(student);
  const [showExportOptions, setShowExportOptions] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Refresh student data when screen is focused
  useFocusEffect(
    useCallback(() => {
      const loadStudentData = async () => {
        try {
          const updatedStudent = await getStudentById(student.id);
          setStudentData(updatedStudent);
        } catch (error) {
          // Error loading student data
        }
      };
      loadStudentData();
    }, [student.id])
  );



  const getExportBaseName = () => {
    const dateStr = new Date().toISOString().replace(/[:.]/g, '-');
    const nameHint = (studentData?.name || student?.name || studentData?.id || student?.id || 'student')
      .toString()
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_\-]/g, '');
    return `attendance_${nameHint}_${dateStr}`;
  };

  const getAttendanceEntries = () => {
    const entries = Object.entries(studentData?.attendance || {});
    return entries.sort(([dateA], [dateB]) => dateB.localeCompare(dateA));
  };

  const exportAsCsv = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const rows = [['Date', 'Status']];
      const entries = getAttendanceEntries();
      for (const [date, record] of entries) {
        rows.push([new Date(date).toLocaleDateString(), record?.status || '']);
      }
      const csvContent = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
      const fileName = `${getExportBaseName()}.csv`;
      const fileUri = FileSystem.cacheDirectory + fileName;
      await FileSystem.writeAsStringAsync(fileUri, csvContent, { encoding: FileSystem.EncodingType.UTF8 });
      await shareAsync(fileUri, { mimeType: 'text/csv', dialogTitle: 'Export Attendance (CSV)' });
    } catch (err) {
      Alert.alert('Export Error', err?.message || 'Failed to export CSV');
    }
    setExporting(false);
    setShowExportOptions(false);
  };

  const exportAsJson = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const payload = {
        studentId: studentData?.id || student?.id,
        studentName: studentData?.name || student?.name || null,
        exportedAt: new Date().toISOString(),
        attendance: studentData?.attendance || {},
      };
      const jsonString = JSON.stringify(payload, null, 2);
      const fileName = `${getExportBaseName()}.json`;
      const fileUri = FileSystem.cacheDirectory + fileName;
      await FileSystem.writeAsStringAsync(fileUri, jsonString, { encoding: FileSystem.EncodingType.UTF8 });
      await shareAsync(fileUri, { mimeType: 'application/json', dialogTitle: 'Export Attendance (JSON)' });
    } catch (err) {
      Alert.alert('Export Error', err?.message || 'Failed to export JSON');
    }
    setExporting(false);
    setShowExportOptions(false);
  };

  const exportAsPdf = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const entries = getAttendanceEntries();
      const title = `Attendance — ${studentData?.name || student?.name || studentData?.id || student?.id || ''}`;
      const rowsHtml = entries
        .map(([date, record]) => {
          const status = (record?.status || '').replace(/^\w/, (c) => c.toUpperCase());
          return `<tr><td style="padding:8px;border-bottom:1px solid #eee;">${new Date(date).toLocaleDateString()}</td><td style="padding:8px;border-bottom:1px solid #eee;">${status}</td></tr>`;
        })
        .join('');
      const emptyRow = entries.length === 0 ? '<tr><td colspan="2" style="padding:8px;color:#888;font-style:italic;">No attendance records</td></tr>' : '';
      const html = `
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1" />
            <title>${title}</title>
          </head>
          <body style="font-family: -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica, Arial, sans-serif; padding:16px; color:#111;">
            <h2 style="margin:0 0 12px 0;">${title}</h2>
            <table style="border-collapse:collapse;width:100%;">
              <thead>
                <tr>
                  <th style="text-align:left;padding:8px;border-bottom:2px solid #333;">Date</th>
                  <th style="text-align:left;padding:8px;border-bottom:2px solid #333;">Status</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}${emptyRow}</tbody>
            </table>
          </body>
        </html>`;
      const { uri } = await printToFileAsync({ html });
      await shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Export Attendance (PDF)' });
    } catch (err) {
      Alert.alert('Export Error', err?.message || 'Failed to export PDF');
    }
    setExporting(false);
    setShowExportOptions(false);
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
      paddingTop: 60,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      marginBottom: 20,
    },
    title: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginLeft: 15,
    },
    content: {
      flex: 1,
      paddingHorizontal: 20,
      paddingBottom: 20,
    },

    recordsList: {
      marginTop: 20,
    },
    recordItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: theme.card,
      padding: 16,
      borderRadius: 8,
      marginBottom: 12,
    },
    recordDate: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
    },
    statusBadge: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
    },
    presentBadge: {
      backgroundColor: theme.success + '20',
    },
    absentBadge: {
      backgroundColor: theme.error + '20',
    },
    excusedBadge: {
      backgroundColor: theme.warning + '20',
    },
    statusText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    emptyText: {
      textAlign: 'center',
      color: theme.muted,
      fontFamily: 'IBMPlexSans_400Regular',
      fontStyle: 'italic',
    },
    backButton: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 20,
    },
    backButtonText: {
      color: theme.white,
      marginLeft: 8,
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    errorText: {
      textAlign: 'center',
      color: theme.error,
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
    },
    fabContainer: {
      position: 'absolute',
      right: 20,
      bottom: 30,
      alignItems: 'flex-end',
    },
    fabButton: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.primary + '40',
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.15,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 3 },
      elevation: 3,
    },
    fabOption: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 16,
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.primary + '30',
      marginBottom: 10,
    },
    fabOptionText: {
      marginLeft: 8,
      color: theme.primary,
      fontFamily: 'IBMPlexSans_600SemiBold',
      fontSize: 13,
    },
  });

  if (!studentData?.id) {
    return (
      <View style={styles.container}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={theme.white} />
          <Text style={styles.backButtonText}>{t('goBack')}</Text>
        </TouchableOpacity>
        <Text style={styles.errorText}>{t('noStudentsFound')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
          </TouchableOpacity>
        <Text style={styles.title}>{t('attendanceTitle')}</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.recordsList}>
          {studentData.attendance && Object.entries(studentData.attendance)
            .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
            .map(([date, record]) => (
              <View key={date} style={styles.recordItem}>
                <Text style={styles.recordDate}>{new Date(date).toLocaleDateString()}</Text>
                <View style={[
                  styles.statusBadge,
                  record.status === 'present' && styles.presentBadge,
                  record.status === 'absent' && styles.absentBadge,
                  record.status === 'excused' && styles.excusedBadge,
                ]}>
                  <Text style={styles.statusText}>
                    {t(record.status)}
                  </Text>
                </View>
          </View>
        ))
          }
          {(!studentData.attendance || Object.keys(studentData.attendance).length === 0) && (
            <Text style={styles.emptyText}>{t('noAttendanceRecords')}</Text>
          )}
        </View>
    </ScrollView>

    <View style={styles.fabContainer}>
      {showExportOptions && (
        <>
          <TouchableOpacity style={styles.fabOption} onPress={exportAsPdf} disabled={exporting}>
            <MaterialCommunityIcons name="file-pdf-box" size={20} color={theme.primary} />
            <Text style={styles.fabOptionText}>Save as PDF</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.fabOption} onPress={exportAsCsv} disabled={exporting}>
            <MaterialCommunityIcons name="file-delimited" size={20} color={theme.primary} />
            <Text style={styles.fabOptionText}>Save as CSV</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.fabOption} onPress={exportAsJson} disabled={exporting}>
            <MaterialCommunityIcons name="code-json" size={20} color={theme.primary} />
            <Text style={styles.fabOptionText}>Save as JSON</Text>
          </TouchableOpacity>
        </>
      )}
      <TouchableOpacity
        style={styles.fabButton}
        onPress={() => setShowExportOptions((prev) => !prev)}
        disabled={exporting}
        accessibilityLabel="Export attendance"
      >
        <MaterialCommunityIcons
          name={showExportOptions ? 'close' : 'download'}
          size={24}
          color={theme.primary}
        />
      </TouchableOpacity>
    </View>
    </View>
  );
};

export default AttendanceDetail;