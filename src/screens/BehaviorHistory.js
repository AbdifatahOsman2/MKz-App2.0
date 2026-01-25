import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useRoute, useNavigation } from '@react-navigation/native';
import { ChevronLeft, Calendar, AlertCircle } from 'lucide-react-native';
import { getStudentById } from '../services/firebase.js';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../services/firebase.js';

export default function BehaviorHistory() {
  const { theme } = useTheme();
  const route = useRoute();
  const navigation = useNavigation();
  const { studentId } = route.params;

  const [student, setStudent] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [groupedIncidents, setGroupedIncidents] = useState({});

  useEffect(() => {
    loadData();
  }, [studentId]);

  useEffect(() => {
    if (incidents.length > 0) {
      groupIncidentsByDate();
    }
  }, [incidents]);

  const loadData = async () => {
    try {
      setLoading(true);

      // Load student data
      const studentData = await getStudentById(studentId);
      setStudent(studentData);

      // Load behavior incidents
      const q = query(
        collection(db, 'behaviorIncidents'),
        where('studentId', '==', studentId)
      );

      const snapshot = await getDocs(q);
      const incidentsList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Sort by date (most recent first)
      incidentsList.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      setIncidents(incidentsList);
    } catch (error) {
      console.error('Error loading behavior history:', error);
    } finally {
      setLoading(false);
    }
  };

  const groupIncidentsByDate = () => {
    const grouped = {};

    incidents.forEach(incident => {
      const date = new Date(incident.createdAt);
      const dateKey = date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      if (!grouped[dateKey]) {
        grouped[dateKey] = [];
      }
      grouped[dateKey].push(incident);
    });

    setGroupedIncidents(grouped);
  };

  const getLevelColor = (level) => {
    switch (level) {
      case 'major': return '#DC2626'; // red
      case 'moderate': return '#F59E0B'; // orange
      case 'minor': return '#3B82F6'; // blue
      default: return '#6B7280'; // gray
    }
  };

  const getLevelIcon = (level) => {
    switch (level) {
      case 'major': return '🚨';
      case 'moderate': return '⚠️';
      case 'minor': return '🔸';
      default: return '✏️';
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.primary} style={styles.loader} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <ChevronLeft size={28} color={theme.primary} />
        </TouchableOpacity>
        <View style={styles.headerTextContainer}>
          <Text style={[theme.typography.h2, { color: theme.primary }]}>Behavior History</Text>
          {student && (
            <Text style={[theme.typography.caption, { color: theme.muted }]}>
              {student.firstName || student.name}
            </Text>
          )}
        </View>
      </View>

      {/* Content */}
      {incidents.length === 0 ? (
        // Perfect Behavior - Show excellent.png
        <View style={styles.emptyState}>
          <Image
            source={require('../../assets/excellent.png')}
            style={styles.excellentImage}
            resizeMode="contain"
          />
          <Text style={[styles.emptyTitle, { color: theme.success }]}>
            🎉 Perfect Behavior!
          </Text>
          <Text style={[styles.emptySubtitle, { color: theme.muted }]}>
            No incidents recorded
          </Text>
          <Text style={[styles.emptyDescription, { color: theme.muted }]}>
            Keep up the excellent work!
          </Text>
        </View>
      ) : (
        // Show Incidents List
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {Object.entries(groupedIncidents).map(([date, dateIncidents]) => (
            <View key={date} style={styles.dateSection}>
              {/* Date Header */}
              <View style={styles.dateHeader}>
                <Calendar size={16} color={theme.muted} />
                <Text style={[styles.dateText, { color: theme.muted }]}>{date}</Text>
              </View>

              {/* Incidents for this date */}
              {dateIncidents.map((incident) => (
                <View
                  key={incident.id}
                  style={[
                    styles.incidentCard,
                    {
                      backgroundColor: theme.card,
                      borderLeftColor: getLevelColor(incident.level),
                      ...theme.shadows.sm
                    }
                  ]}
                >
                  {/* Incident Header */}
                  <View style={styles.incidentHeader}>
                    <Text style={styles.levelIcon}>{getLevelIcon(incident.level)}</Text>
                    <View style={styles.incidentHeaderText}>
                      <Text style={[styles.behaviorLabel, { color: theme.primary }]}>
                        {incident.behaviorLabel || 'Behavior Incident'}
                      </Text>
                      <Text style={[styles.levelLabel, { color: getLevelColor(incident.level) }]}>
                        {incident.levelLabel || incident.level}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.pointsBadge,
                        { backgroundColor: getLevelColor(incident.level) + '20' }
                      ]}
                    >
                      <Text style={[styles.pointsText, { color: getLevelColor(incident.level) }]}>
                        -{incident.pointsDeducted}
                      </Text>
                    </View>
                  </View>

                  {/* Description */}
                  {incident.description && (
                    <Text style={[styles.descriptionText, { color: theme.primary }]}>
                      {incident.description}
                    </Text>
                  )}

                  {/* Footer */}
                  <View style={styles.incidentFooter}>
                    <Text style={[styles.teacherText, { color: theme.muted }]}>
                      Recorded by: {incident.teacherName || 'Teacher'}
                    </Text>
                    <Text style={[styles.timeText, { color: theme.muted }]}>
                      {new Date(incident.createdAt).toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                        hour12: true
                      })}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
  },
  backButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTextContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  // Empty State (Perfect Behavior)
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingBottom: 60,
  },
  excellentImage: {
    width: 280,
    height: 280,
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyDescription: {
    fontSize: 16,
    textAlign: 'center',
  },
  // Incidents List
  dateSection: {
    marginBottom: 24,
  },
  dateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  dateText: {
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  incidentCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
  },
  incidentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  levelIcon: {
    fontSize: 24,
  },
  incidentHeaderText: {
    flex: 1,
  },
  behaviorLabel: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  levelLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  pointsBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  pointsText: {
    fontSize: 14,
    fontWeight: '700',
  },
  descriptionText: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
    opacity: 0.9,
  },
  incidentFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  teacherText: {
    fontSize: 12,
    fontWeight: '500',
  },
  timeText: {
    fontSize: 12,
    fontWeight: '500',
  },
});
