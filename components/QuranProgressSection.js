import React, { useState, useEffect, useRef, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import {
  processQuranProgress,
  formatAyahRange,
  getStatusColor,
  getStatusText,
  MEMORIZATION_STATUSES
} from '../utils/quranData';

const QuranProgressSection = ({ lessons, showCompleted = false, onCompletedCount = null }) => {
  const { theme } = useTheme();
  const [includeCompleted, setIncludeCompleted] = useState(showCompleted);

  const quranProgress = React.useMemo(() => {
    const progress = processQuranProgress(lessons, [], true); // Always get all surahs for counting
    return includeCompleted ? progress : progress.filter(surah => !surah.isCompleted);
  }, [lessons, includeCompleted]);

  // Store callback in ref to avoid infinite loops from unstable parent callbacks
  const onCompletedCountRef = useRef(onCompletedCount);
  useEffect(() => {
    onCompletedCountRef.current = onCompletedCount;
  }, [onCompletedCount]);

  // Move the completed count callback to useEffect
  useEffect(() => {
    if (onCompletedCountRef.current) {
      const progress = processQuranProgress(lessons, [], true);
      const completedCount = progress.filter(surah => surah.isCompleted).length;
      onCompletedCountRef.current(completedCount);
    }
  }, [lessons]);

  const styles = StyleSheet.create({
    container: {
      marginBottom: 24,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    sectionTitle: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
    },
    toggleButton: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 8,
      backgroundColor: theme.background,
      borderRadius: 8,
    },
    toggleText: {
      marginLeft: 8,
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
    },
    surahCard: {
      backgroundColor: theme.card,
      padding: 16,
      borderRadius: 8,
      marginBottom: 12,
      borderLeftWidth: 4,
      borderLeftColor: theme.secondaryGreen,
    },
    completedCard: {
      borderLeftColor: theme.success,
      opacity: 0.8,
    },
    surahHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    surahTitle: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    surahProgress: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    completedText: {
      color: theme.success,
    },
    progressBarContainer: {
      height: 8,
      backgroundColor: theme.background,
      borderRadius: 4,
      marginBottom: 8,
      overflow: 'hidden',
    },
    progressBar: {
      height: '100%',
      backgroundColor: theme.secondaryGreen,
      borderRadius: 4,
    },
    completedProgressBar: {
      backgroundColor: theme.success,
    },
    rangesContainer: {
      backgroundColor: theme.background,
      borderRadius: 8,
      padding: 12,
      marginBottom: 8,
    },
    rangeRow: {
      flexDirection: 'row',
      marginBottom: 8,
      alignItems: 'center',
    },
    rangeLabel: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      marginRight: 8,
      minWidth: 100,
    },
    rangeValue: {
      flex: 1,
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
    },
    lastUpdated: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      fontStyle: 'italic',
    },
  });

  if (!quranProgress || quranProgress.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.sectionTitle}>Quran Progress Overview</Text>
        <TouchableOpacity 
          style={styles.toggleButton}
          onPress={() => setIncludeCompleted(!includeCompleted)}
        >
          <MaterialCommunityIcons 
            name={includeCompleted ? "eye-off" : "eye"} 
            size={20} 
            color={theme.primary} 
          />
          <Text style={styles.toggleText}>
            {includeCompleted ? "Hide Completed" : "Show Completed"}
          </Text>
        </TouchableOpacity>
      </View>

      {quranProgress.map((surah) => (
        <View key={surah.surahNumber} style={[
          styles.surahCard,
          surah.isCompleted && styles.completedCard
        ]}>
          <View style={styles.surahHeader}>
            <Text style={styles.surahTitle}>
              📖 Surah {surah.surahName} ({surah.surahNumber})
            </Text>
            <Text style={[
              styles.surahProgress,
              surah.isCompleted && styles.completedText
            ]}>
              {Math.round(surah.progressPercentage)}% 
              ({surah.memorizedAyahs}/{surah.totalAyahs})
            </Text>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressBarContainer}>
            <View 
              style={[
                styles.progressBar,
                { width: `${surah.progressPercentage}%` },
                surah.isCompleted && styles.completedProgressBar
              ]} 
            />
          </View>

          {/* Ayah Ranges by Status */}
          <View style={styles.rangesContainer}>
            {Object.values(MEMORIZATION_STATUSES).map(status => {
              const ranges = surah.ayahRanges.filter(r => r.status === status);
              if (!ranges || ranges.length === 0) return null;

              return (
                <View key={status} style={styles.rangeRow}>
                  <Text style={[
                    styles.rangeLabel,
                    { color: getStatusColor(status, theme) }
                  ]}>
                    {getStatusText(status)}:
                  </Text>
                  <Text style={styles.rangeValue}>
                    Ayahs {ranges.map(r => formatAyahRange(r.start, r.end)).join(', ')}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* Last Updated */}
          {surah.lastUpdated && (
            <Text style={styles.lastUpdated}>
              Last updated: {new Date(surah.lastUpdated.seconds * 1000).toLocaleDateString()}
            </Text>
          )}
        </View>
      ))}
    </View>
  );
};

export default QuranProgressSection; 