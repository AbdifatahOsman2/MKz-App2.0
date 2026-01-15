import React, { useState, useEffect } from 'react';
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
  Shield,
  AlertTriangle,
  TrendingDown,
  AlertCircle,
  Award,
  Calendar,
  User as UserIcon,
} from 'lucide-react-native';
import { getStudentById } from '../services/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../services/firebase';

export default function BehaviorView() {
  const { theme } = useTheme();
  const navigation = useNavigation();
  const route = useRoute();
  const { studentId } = route.params;

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [allIncidents, setAllIncidents] = useState([]);
  const [groupedIncidents, setGroupedIncidents] = useState({});

  useEffect(() => {
    loadStudentAndIncidents();
  }, [studentId]);

  useEffect(() => {
    if (allIncidents.length > 0) {
      groupIncidentsByMonth();
    }
  }, [allIncidents]);

  const loadStudentAndIncidents = async () => {
    try {
      setLoading(true);
      const studentData = await getStudentById(studentId);
      setStudent(studentData);

      // Fetch all incidents for this student
      const q = query(
        collection(db, 'behaviorIncidents'),
        where('studentId', '==', studentId)
      );

      const snapshot = await getDocs(q);
      const incidents = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Sort by date (most recent first)
      incidents.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      setAllIncidents(incidents);
    } catch (error) {
      console.error('Error loading student and incidents:', error);
    } finally {
      setLoading(false);
    }
  };

  const groupIncidentsByMonth = () => {
    if (allIncidents.length === 0) {
      setGroupedIncidents({});
      return;
    }

    // Group by month
    const grouped = {};
    allIncidents.forEach(incident => {
      // month field is in YYYY-MM format
      const monthKey = incident.month;
      if (!monthKey) return;

      // Convert YYYY-MM to readable format
      const [year, month] = monthKey.split('-');
      const monthName = new Date(`${year}-${month}-01`).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric'
      });

      if (!grouped[monthName]) {
        grouped[monthName] = [];
      }
      grouped[monthName].push(incident);
    });

    setGroupedIncidents(grouped);
  };

  const getBehaviorStatusColor = (status) => {
    switch (status) {
      case 'excellent':
        return theme.success;
      case 'good':
        return theme.info;
      case 'needs_improvement':
        return theme.warning;
      case 'suspended':
        return theme.error;
      default:
        return theme.muted;
    }
  };

  const formatStatusLabel = (status) => {
    if (!status) return 'N/A';
    return status.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  const getCategoryColor = (category) => {
    // Assign colors based on category
    const colorMap = {
      'disruptive': theme.error,
      'disrespectful': theme.warning,
      'incomplete_work': theme.info,
      'tardiness': '#FF9800', // orange
      'other': theme.muted,
    };
    return colorMap[category] || theme.primary;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatShortDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  };

  const IncidentCard = ({ incident, index }) => {
    const categoryColor = getCategoryColor(incident.category);

    return (
      <View
        key={index}
        style={[
          styles.incidentCard,
          {
            backgroundColor: theme.card,
            ...theme.shadows.sm,
          },
        ]}
      >
        {/* Category Badge and Points */}
        <View style={styles.headerRow}>
          <View style={[styles.categoryBadge, { backgroundColor: categoryColor + '15' }]}>
            <AlertTriangle size={14} color={categoryColor} strokeWidth={2} />
            <Text
              style={[
                styles.categoryText,
                { color: categoryColor },
              ]}
            >
              {incident.categoryLabel || incident.category}
            </Text>
          </View>

          <View style={[styles.pointsBadge, { backgroundColor: theme.error + '15' }]}>
            <TrendingDown size={14} color={theme.error} strokeWidth={2} />
            <Text
              style={[
                styles.pointsText,
                { color: theme.error },
              ]}
            >
              -{incident.pointsDeducted || 0} pts
            </Text>
          </View>
        </View>

        {/* Description */}
        <Text
          style={[
            styles.descriptionText,
            { color: theme.primary },
          ]}
        >
          {incident.description || 'No description provided'}
        </Text>

        {/* Bottom Row: Date and Teacher */}
        <View style={styles.bottomRow}>
          <View style={styles.infoItem}>
            <Calendar size={12} color={theme.muted} />
            <Text style={[styles.infoText, { color: theme.muted }]}>
              {formatShortDate(incident.createdAt)}
            </Text>
          </View>

          {incident.teacherName && (
            <View style={styles.infoItem}>
              <UserIcon size={12} color={theme.muted} />
              <Text style={[styles.infoText, { color: theme.muted }]}>
                {incident.teacherName}
              </Text>
            </View>
          )}
        </View>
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
            Student not found
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const currentScore = student.behaviorScore || 100;
  const currentStatus = student.behaviorStatus || 'excellent';
  const statusColor = getBehaviorStatusColor(currentStatus);
  const totalIncidents = allIncidents.length;

  // Calculate total points deducted
  const totalPointsDeducted = allIncidents.reduce((sum, inc) => sum + (inc.pointsDeducted || 0), 0);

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

      {/* Behavior List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Student Name Header */}
        <View style={styles.titleContainer}>
          <Text style={[styles.studentName, { color: theme.primary }]}>
            {student.firstName || student.name}'s Behavior
          </Text>
          <Text style={[styles.totalCount, { color: theme.muted }]}>
            {totalIncidents} {totalIncidents === 1 ? 'incident' : 'incidents'} recorded
          </Text>
        </View>

        {/* Stats Summary */}
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Award size={24} color={statusColor} />
            <Text style={[styles.statNumber, { color: statusColor }]}>{currentScore}</Text>
            <Text style={[styles.statLabel, { color: theme.muted }]}>Current Score</Text>
            <Text style={[styles.statusLabel, { color: statusColor }]}>
              {formatStatusLabel(currentStatus)}
            </Text>
          </View>

          <View style={styles.statItem}>
            <AlertTriangle size={24} color={theme.warning} />
            <Text style={[styles.statNumber, { color: theme.warning }]}>{totalIncidents}</Text>
            <Text style={[styles.statLabel, { color: theme.muted }]}>Total Incidents</Text>
          </View>

          <View style={styles.statItem}>
            <TrendingDown size={24} color={theme.error} />
            <Text style={[styles.statNumber, { color: theme.error }]}>{totalPointsDeducted}</Text>
            <Text style={[styles.statLabel, { color: theme.muted }]}>Points Lost</Text>
          </View>
        </View>

        {Object.keys(groupedIncidents).length === 0 ? (
          <View style={styles.emptyContainer}>
            <Shield size={64} color={theme.success} strokeWidth={1.5} />
            <Text
              style={[
                styles.emptyTitle,
                { color: theme.primary },
              ]}
            >
              Excellent Behavior!
            </Text>
            <Text
              style={[
                styles.emptySubtitle,
                { color: theme.muted },
              ]}
            >
              No incidents recorded. Keep up the great work!
            </Text>
          </View>
        ) : (
          Object.entries(groupedIncidents).map(([monthYear, incidents]) => (
            <View key={monthYear} style={styles.monthSection}>
              {/* Month Header */}
              <View style={styles.monthHeaderRow}>
                <Text style={[styles.monthTitle, { color: theme.primary }]}>
                  {monthYear}
                </Text>
                <View style={[styles.monthBadge, { backgroundColor: theme.error + '15' }]}>
                  <Text style={[styles.monthBadgeText, { color: theme.error }]}>
                    -{incidents.reduce((sum, inc) => sum + (inc.pointsDeducted || 0), 0)} pts
                  </Text>
                </View>
              </View>

              {/* Incidents for this month */}
              <View style={styles.incidentsContainer}>
                {incidents.map((incident, index) => (
                  <IncidentCard key={index} incident={incident} index={index} />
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
  statusLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
    marginTop: 2,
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
  monthHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  monthTitle: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  monthBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  monthBadgeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  incidentsContainer: {
    gap: 16,
  },
  incidentCard: {
    borderRadius: 16,
    padding: 20,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 5,
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  pointsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 5,
  },
  pointsText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  descriptionText: {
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
    gap: 16,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  infoText: {
    fontSize: 13,
    fontWeight: '500',
  },
});
