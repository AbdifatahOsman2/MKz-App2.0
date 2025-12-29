import React, { useEffect, useState, useContext, useCallback, useRef } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert, Animated } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { printToFileAsync } from 'expo-print';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { getStudentById, deleteStudentLesson, updateSpecificLesson } from '../firebase';
import { UserContext } from '../context/UserContext';

import QuranProgressSection from '../components/QuranProgressSection';

// Helper function to get status icon
const getStatusIcon = (status) => {
  switch (status) {
    case 'completed':
      return 'check-circle';
    case 'needs help':
      return 'alert-circle';
    case 'pending':
    default:
      return 'clock-outline';
  }
};

// Helper function to get status color
const getStatusColor = (status, theme) => {
  switch (status) {
    case 'completed':
      return theme.secondaryGreen + '20';
    case 'needs help':
      return theme.error + '20';
    case 'pending':
    default:
      return theme.warning + '20';
  }
};

// Helper function to get status border color
const getStatusBorderColor = (status, theme) => {
  switch (status) {
    case 'completed':
      return theme.secondaryGreen;
    case 'needs help':
      return theme.error;
    case 'pending':
      return theme.warning;
    default:
      return 'transparent';
  }
};

const AllLessons = ({ route, navigation }) => {
  const { student = {} } = route?.params || {};
  const { user } = useContext(UserContext); // Access user from context
  const { theme } = useTheme();
  const { t } = useLanguage();
  const [lessonsByMonth, setLessonsByMonth] = useState({});
  const [allLessons, setAllLessons] = useState([]);
  const [showExportOptions, setShowExportOptions] = useState(false);
  const [exporting, setExporting] = useState(false);
  const animationRefs = useRef({});

  // Helper function to get or create animation value for a lesson
  const getAnimationValue = (month, index) => {
    const key = `${month}-${index}`;
    if (!animationRefs.current[key]) {
      animationRefs.current[key] = new Animated.Value(0);
    }
    return animationRefs.current[key];
  };

  // Use a refetch function to update lessons after deletion
  const fetchLessons = useCallback(async () => {
    try {
      if (!student || !student.id) {
        return;
      }
      const updatedStudent = await getStudentById(student.id); // Fetch latest student data
      const lessons = updatedStudent.lessons || [];
      setAllLessons(lessons); // Store all lessons for QuranProgressSection

      const grouped = lessons.reduce((acc, lesson) => {
        // Ensure date is a Date object for sorting and display
        const date = lesson.date instanceof Date
                     ? lesson.date
                     : new Date(lesson.date.seconds * 1000);
        const monthKey = date.toLocaleString('default', { month: 'long', year: 'numeric' });
        if (!acc[monthKey]) acc[monthKey] = [];
        acc[monthKey].push({ ...lesson, date }); // Add the lesson with the correct Date object
        return acc;
      }, {});

      setLessonsByMonth(grouped);
    } catch (e) {
      // Error fetching lessons
      Alert.alert(t('error'), t('failedToLoadLessons'));
    }
  }, [student]);

  useEffect(() => {
    fetchLessons();
  }, [fetchLessons]);

  // Trigger staggered animations when lessons change
  useEffect(() => {
    const animations = [];
    Object.entries(lessonsByMonth).forEach(([month, lessons]) => {
      lessons.forEach((lesson, index) => {
        const animatedValue = getAnimationValue(month, index);
        const animation = Animated.timing(animatedValue, {
          toValue: 1,
          duration: 300,
          delay: index * 50, // Stagger by 50ms
          useNativeDriver: true,
        });
        animation.start();
        animations.push(animation);
      });
    });

    // Cleanup: stop all animations when component unmounts or lessonsByMonth changes
    return () => {
      animations.forEach(animation => animation.stop());
    };
  }, [lessonsByMonth]);

  const handleDeleteLesson = async (lessonToDelete) => {
    Alert.alert(
      t('deleteLesson'),
      t('deleteLessonConfirm'),
      [
        {
          text: t('cancel'),
          style: "cancel"
        },
        {
          text: t('delete'),
          onPress: async () => {
            try {
              // Get the original lesson from the student data to ensure exact match
              const currentStudent = await getStudentById(student.id);
              const originalLesson = currentStudent.lessons.find(lesson => {
                const lessonDate = lesson.date instanceof Date 
                  ? lesson.date 
                  : new Date(lesson.date.seconds * 1000);
                return lessonDate.getTime() === lessonToDelete.date.getTime() && 
                       lesson.content === lessonToDelete.content;
              });

              if (originalLesson) {
                await deleteStudentLesson(student.id, originalLesson);
                Alert.alert(t('success'), t('lessonDeletedSuccess'));
                fetchLessons(); // Re-fetch lessons to update the UI
              } else {
                Alert.alert(t('error'), t('lessonNotFound'));
              }
            } catch (e) {
              // Delete error
              Alert.alert(t('error'), t('lessonDeleteError') + e.message);
            }
          },
          style: "destructive"
        }
      ]
  );
  };

  const getExportBaseName = () => {
    const dateStr = new Date().toISOString().replace(/[:.]/g, '-');
    const nameHint = (student?.name || student?.id || 'student')
      .toString()
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_\-]/g, '');
    return `lessons_${nameHint}_${dateStr}`;
  };

  const exportAsCsv = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const rows = [['Date', 'Content', 'Note']];
      for (const lesson of allLessons) {
        const date = lesson.date instanceof Date ? lesson.date : new Date(lesson.date.seconds * 1000);
        rows.push([date.toLocaleDateString(), lesson.content || '', lesson.note || '']);
      }
      const csvContent = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
      const fileName = `${getExportBaseName()}.csv`;
      const fileUri = FileSystem.cacheDirectory + fileName;
      await FileSystem.writeAsStringAsync(fileUri, csvContent, { encoding: FileSystem.EncodingType.UTF8 });
      await shareAsync(fileUri, { mimeType: 'text/csv', dialogTitle: 'Export Lessons (CSV)' });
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
        studentId: student?.id,
        studentName: student?.name || null,
        exportedAt: new Date().toISOString(),
        lessons: allLessons.map(lesson => ({
          ...lesson,
          date: lesson.date instanceof Date ? lesson.date.toISOString() : new Date(lesson.date.seconds * 1000).toISOString()
        }))
      };
      const jsonString = JSON.stringify(payload, null, 2);
      const fileName = `${getExportBaseName()}.json`;
      const fileUri = FileSystem.cacheDirectory + fileName;
      await FileSystem.writeAsStringAsync(fileUri, jsonString, { encoding: FileSystem.EncodingType.UTF8 });
      await shareAsync(fileUri, { mimeType: 'application/json', dialogTitle: 'Export Lessons (JSON)' });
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
      const title = `Lessons — ${student?.name || student?.id || ''}`;
      const rowsHtml = allLessons
        .map(lesson => {
          const date = lesson.date instanceof Date ? lesson.date : new Date(lesson.date.seconds * 1000);
          const note = lesson.note ? `<br><em>Note: ${lesson.note}</em>` : '';
          return `<tr><td style="padding:8px;border-bottom:1px solid #eee;">${date.toLocaleDateString()}</td><td style="padding:8px;border-bottom:1px solid #eee;">${lesson.content || ''}${note}</td></tr>`;
        })
        .join('');
      const emptyRow = allLessons.length === 0 ? '<tr><td colspan="2" style="padding:8px;color:#888;font-style:italic;">No lessons found</td></tr>' : '';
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
                  <th style="text-align:left;padding:8px;border-bottom:2px solid #333;">Content</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}${emptyRow}</tbody>
            </table>
          </body>
        </html>`;
      const { uri } = await printToFileAsync({ html });
      await shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Export Lessons (PDF)' });
    } catch (err) {
      Alert.alert('Export Error', err?.message || 'Failed to export PDF');
    }
    setExporting(false);
    setShowExportOptions(false);
  };

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
  headerWrapper: { paddingTop: 40 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 22,
    fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
    marginLeft: 12,
    flex: 1,
    textAlign: 'center',
  },
  monthSection: { marginBottom: 24 },
  monthTitle: {
    fontSize: 18,
      color: theme.primary,
    fontFamily: 'IBMPlexSans_700Bold',
    marginBottom: 8,
  },
  lessonCard: {
      backgroundColor: theme.card,
    padding: 12,
    borderRadius: 16,
    marginBottom: 10,
    position: 'relative', // Added for absolute positioning of delete button
  },
  lessonCardContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lessonDetails: {
    flex: 1,
    paddingRight: 20, // Add padding to prevent overlap with delete button
  },
  date: {
    fontSize: 14,
      color: theme.muted,
    fontFamily: 'IBMPlexSans_400Regular',
  },
  content: {
    fontSize: 16,
    fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
    flexShrink: 1,
  },
  note: {
    fontSize: 14,
    fontStyle: 'italic',
      color: theme.muted,
    fontFamily: 'IBMPlexSans_400Regular',
    marginTop: 4,
  },
  deleteButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    padding: 4,
    borderRadius: 12,
      backgroundColor: theme.error + '15', // Light red background - Will be theme-ready later
    zIndex: 1,
  },
  empty: {
    fontSize: 16,
      color: theme.muted,
    fontFamily: 'IBMPlexSans_400Regular',
    textAlign: 'center',
    marginTop: 40,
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
    homeworkContainer: {
      marginTop: 12,
      gap: 8,
    },
    homeworkLabel: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.secondaryGreen + '15',
      paddingVertical: 4,
      paddingHorizontal: 8,
      borderRadius: 6,
      alignSelf: 'flex-start',
    },
    homeworkLabelText: {
      marginLeft: 4,
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.secondaryGreen,
    },
    statusButtonsContainer: {
      flexDirection: 'row',
      gap: 8,
      flexWrap: 'wrap',
      marginTop: 8,
    },
    statusButton: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 6,
      paddingHorizontal: 10,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: theme.border,
    },
    statusButtonActive: {
      borderColor: 'transparent',
    },
    statusButtonText: {
      marginLeft: 4,
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    statusIndicator: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 6,
      paddingHorizontal: 10,
      borderRadius: 6,
    },
    statusIndicatorText: {
      marginLeft: 4,
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
});

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 20 }}>
      <View style={styles.headerWrapper}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
          </TouchableOpacity>
          <Text style={styles.title}>{t('allLessons')}</Text>
          {user?.type === 'teacher' && (
            <TouchableOpacity
              onPress={() => navigation.navigate('AddLesson', { student })}
            >
              <MaterialCommunityIcons name="plus" size={24} color={theme.primary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Add Quran Progress Section */}
      {student.studyType === 'Quran' && (
        <QuranProgressSection lessons={allLessons} />
      )}

      {Object.keys(lessonsByMonth).length === 0 ? (
        <Text style={styles.empty}>{t('noLessonsFound')}</Text>
      ) : (
        Object.entries(lessonsByMonth)
          .sort(([monthA, lessonsA], [monthB, lessonsB]) => {
            // Sort months by the most recent lesson date in each month (latest first)
            const maxDateA = Math.max(...lessonsA.map(lesson => lesson.date.getTime()));
            const maxDateB = Math.max(...lessonsB.map(lesson => lesson.date.getTime()));
            return maxDateB - maxDateA;
          })
          .map(([month, lessons]) => (
          <View key={month} style={styles.monthSection}>
            <Text style={styles.monthTitle}>{month}</Text>
            {lessons.sort((a, b) => b.date - a.date).map((lesson, index) => {
              const animatedValue = getAnimationValue(month, index);
              
              return (
                <Animated.View
                  key={lesson.id || `${month}-${lesson.type}-${index}`}
                  style={[
                    styles.lessonCard,
                    lesson.homework && lesson.status && {
                      borderLeftWidth: 4,
                      borderLeftColor: getStatusBorderColor(lesson.status, theme),
                      backgroundColor: getStatusColor(lesson.status, theme)
                    },
                    {
                      opacity: animatedValue,
                      transform: [{
                        translateY: animatedValue.interpolate({
                          inputRange: [0, 1],
                          outputRange: [20, 0],
                        })
                      }]
                    }
                  ]}
                >
                {/* Delete button positioned in top-right corner - only for teachers */}
                {user?.type === 'teacher' && (
                  <TouchableOpacity
                    onPress={() => handleDeleteLesson(lesson)}
                    style={styles.deleteButton}
                  >
                    <MaterialCommunityIcons name="close" size={16} color={theme.error} />
                  </TouchableOpacity>
                )}
                <View style={styles.lessonCardContent}>
                  <View style={styles.lessonDetails}>
                    <Text style={styles.date}>{lesson.date.toLocaleDateString()}</Text>
                    <Text style={styles.content}>{lesson.content}</Text>
                    {!!lesson.note && <Text style={styles.note}>{t('note')}: {lesson.note}</Text>}
                    {/* Show homework label and status */}
                    {lesson.homework && (
                      <View style={styles.homeworkContainer}>
                        <View style={styles.homeworkLabel}>
                          <MaterialCommunityIcons
                            name="book-education"
                            size={14}
                            color={theme.secondaryGreen}
                          />
                          <Text style={styles.homeworkLabelText}>Homework</Text>
                        </View>

                        {/* Status Controls for teachers */}
                        {user?.type === 'teacher' && (
                          <View style={styles.statusButtonsContainer}>
                            {['pending', 'completed', 'needs help'].map((status) => (
                              <TouchableOpacity
                                key={status}
                                style={[
                                  styles.statusButton,
                                  lesson.status === status && styles.statusButtonActive,
                                  { backgroundColor: getStatusColor(status, theme) }
                                ]}
                                activeOpacity={0.8}
                                onPress={async () => {
                                  try {
                                    // Update both the lesson status and homework status if it exists
                                    const updates = { status: status };
                                    if (lesson.homework) {
                                      updates.homework = {
                                        ...lesson.homework,
                                        status: status
                                      };
                                    }
                                    await updateSpecificLesson(student.id, lesson, updates);
                                    fetchLessons();
                                  } catch (error) {
                                    Alert.alert('Error', 'Failed to update lesson status: ' + error.message);
                                  }
                                }}
                              >
                                <MaterialCommunityIcons
                                  name={getStatusIcon(status)}
                                  size={16}
                                  color={theme.primary}
                                />
                                <Text style={styles.statusButtonText}>
                                  {status.charAt(0).toUpperCase() + status.slice(1)}
                                </Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        )}
                        
                        {/* Show status for non-teachers */}
                        {user?.type !== 'teacher' && (
                          <View style={[
                            styles.statusIndicator,
                            { backgroundColor: getStatusColor(lesson.status, theme) }
                          ]}>
                            <MaterialCommunityIcons
                              name={getStatusIcon(lesson.status)}
                              size={14}
                              color={theme.primary}
                            />
                            <Text style={styles.statusIndicatorText}>
                              {lesson.status.charAt(0).toUpperCase() + lesson.status.slice(1)}
                            </Text>
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                </View>
                </Animated.View>
              );
            })}
          </View>
        ))
      )}
      </ScrollView>

      {/* FAB Container - Only visible for teachers */}
      {user?.type === 'teacher' && (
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
            accessibilityLabel="Export lessons"
          >
            <MaterialCommunityIcons
              name={showExportOptions ? 'close' : 'download'}
              size={24}
              color={theme.primary}
            />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default AllLessons;