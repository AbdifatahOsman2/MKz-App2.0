import React, { useState, useEffect, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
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
  Plus,
  X,
  CheckCircle,
} from 'lucide-react-native';
import { getStudentById } from '../services/firebase.js';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { addDoc } from '../services/firestoreWrites';
import { db } from '../services/firebase.js';
import { saveBehaviorScore } from '../services/behaviorScores';
import { applyScores, currentScore } from '../utils/behavior';
import BehaviorSheet from '../components/BehaviorSheet';
import AlrahmaHeader from '../components/AlrahmaHeader';

// Predefined behavior categories organized by severity level
const BEHAVIOR_CATEGORIES = [
  {
    level: 'major',
    icon: '🚨',
    label: 'Major Offense',
    color: '#DC2626', // red
    behaviors: [
      { id: 'fighting', label: 'Fighting', maxPoints: 25 },
      { id: 'disrespecting_teacher', label: 'Disrespecting Teacher', maxPoints: 20 },
      { id: 'bad_language', label: 'Bad Language', maxPoints: 20 },
    ]
  },
  {
    level: 'moderate',
    icon: '⚠️',
    label: 'Moderate Offense',
    color: '#F59E0B', // orange
    behaviors: [
      { id: 'using_phone', label: 'Using Phone', maxPoints: 10 },
      { id: 'talking', label: 'Conversations/Talking', maxPoints: 10 },
      { id: 'incomplete_homework', label: 'Incomplete Homework', maxPoints: 10 },
      { id: 'unexcused_absent', label: 'Absent (Unexcused)', maxPoints: 10 },
    ]
  },
  {
    level: 'minor',
    icon: '🔸',
    label: 'Minor Offense',
    color: '#3B82F6', // blue
    behaviors: [
      { id: 'no_book', label: 'No Kitaab/Book', maxPoints: 5 },
    ]
  },
  {
    level: 'custom',
    icon: '✏️',
    label: 'Custom',
    color: '#6B7280', // gray
    behaviors: [
      { id: 'other', label: 'Other', maxPoints: 25 },
    ]
  }
];

export default function BehaviorView() {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const route = useRoute();
  const { t } = useTranslation();
  const { studentId } = route.params;

  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [allIncidents, setAllIncidents] = useState([]);
  const [groupedIncidents, setGroupedIncidents] = useState({});

  // Form state
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState(null); // major, moderate, minor, custom
  const [selectedBehavior, setSelectedBehavior] = useState(null);
  const [maxPoints, setMaxPoints] = useState(25);
  const [pointsToDeduct, setPointsToDeduct] = useState('');
  const [incidentDescription, setIncidentDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);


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
      if (!student) setLoading(true);

      const q = query(
        collection(db, 'behaviorIncidents'),
        where('studentId', '==', studentId)
      );

      // Fetch student and incidents in parallel instead of sequentially
      const [rawStudent, snapshot] = await Promise.all([
        getStudentById(studentId),
        getDocs(q),
      ]);

      const incidents = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Sort by date (most recent first)
      incidents.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      setAllIncidents(incidents);
      setStudent(applyScores([rawStudent], incidents)[0]);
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
      const monthName = new Date(Number(year), Number(month) - 1, 1).toLocaleDateString('en-US', {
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

  const handleLevelSelect = (category) => {
    setSelectedLevel(category.level);
    setSelectedBehavior(null);
    setPointsToDeduct('');
  };

  const handleBehaviorSelect = (behavior) => {
    setSelectedBehavior(behavior.id);
    setMaxPoints(behavior.maxPoints);
    setPointsToDeduct(behavior.maxPoints.toString());
  };

  const incrementPoints = () => {
    const current = parseInt(pointsToDeduct) || 0;
    if (current < maxPoints) {
      setPointsToDeduct((current + 1).toString());
    }
  };

  const decrementPoints = () => {
    const current = parseInt(pointsToDeduct) || 0;
    if (current > 1) {
      setPointsToDeduct((current - 1).toString());
    }
  };

  const handleOpenModal = () => {
    setModalVisible(true);
  };

  const handleCloseModal = () => {
    setModalVisible(false);
    setSelectedLevel(null);
    setSelectedBehavior(null);
    setPointsToDeduct('');
    setIncidentDescription('');
  };

  const handleSubmitIncident = async () => {
    if (!selectedLevel) {
      Alert.alert('Error', 'Please select a severity level');
      return;
    }
    if (!selectedBehavior) {
      Alert.alert('Error', 'Please select a specific behavior');
      return;
    }
    if (!pointsToDeduct || parseInt(pointsToDeduct) <= 0) {
      Alert.alert('Error', 'Please enter valid points to deduct');
      return;
    }
    const points = parseInt(pointsToDeduct);
    if (points > maxPoints) {
      Alert.alert('Error', `Points cannot exceed ${maxPoints} for this behavior`);
      return;
    }
    if (!incidentDescription.trim()) {
      Alert.alert('Error', 'Please provide a description of the incident');
      return;
    }

    try {
      setSubmitting(true);

      const category = BEHAVIOR_CATEGORIES.find(c => c.level === selectedLevel);
      const behavior = category?.behaviors.find(b => b.id === selectedBehavior);
      const now = new Date();
      const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      const incidentData = {
        studentId,
        level: selectedLevel,
        levelLabel: category?.label || selectedLevel,
        behaviorId: selectedBehavior,
        behaviorLabel: behavior?.label || selectedBehavior,
        pointsDeducted: points,
        maxPoints: behavior?.maxPoints || points,
        description: incidentDescription.trim(),
        createdAt: now.toISOString(),
        month: monthKey,
        teacherName: user?.name || user?.email || 'Unknown',
      };

      await addDoc(collection(db, 'behaviorIncidents'), incidentData);

      await saveBehaviorScore(studentId);

      await loadStudentAndIncidents();

      handleCloseModal();
      Alert.alert('Success', 'Behavior incident recorded successfully');
    } catch (error) {
      console.error('Error submitting incident:', error);
      Alert.alert('Error', 'Failed to save incident. Please try again.');
    } finally {
      setSubmitting(false);
    }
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
          {incident.description || t('common.noData')}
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
            {t('common.studentNotFound')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const score = currentScore(student);
  const currentStatus = student.behaviorStatus || 'excellent';
  const statusColor = getBehaviorStatusColor(currentStatus);
  const totalIncidents = allIncidents.length;

  // Calculate total points deducted
  const totalPointsDeducted = allIncidents.reduce((sum, inc) => sum + (inc.pointsDeducted || 0), 0);

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: theme.background }]}
    >
      {/* Floating Plus Button - only for teachers/admins */}
      {user?.type !== 'parent' && (
        <TouchableOpacity
          style={[styles.floatingPlusButton, { backgroundColor: theme.navy }]}
          onPress={handleOpenModal}
          activeOpacity={0.8}
        >
          <Plus size={26} color={theme.white} strokeWidth={2.5} />
        </TouchableOpacity>
      )}

      {/* Behavior List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 12, paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ marginBottom: 16 }}>
          <AlrahmaHeader
            title={`${student.firstName || student.name || 'Student'} · Behavior`}
            subtitle={`${totalIncidents} ${totalIncidents === 1 ? 'incident' : 'incidents'} recorded`}
            titleSize={24}
            logoSize={52}
            showBack
            onBack={() => navigation.goBack()}
          />
        </View>

        {/* Stats Summary */}
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Award size={24} color={statusColor} />
            <Text style={[styles.statNumber, { color: statusColor }]}>{score}</Text>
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
            <Image
              source={require('../../assets/excellent.png')}
              style={styles.excellentImage}
              resizeMode="contain"
            />
            <Text
              style={[
                styles.emptyTitle,
                { color: theme.primary },
              ]}
            >
              {t('childView.excellent')} Behavior!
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

      {/* Behavior Sheet Pop-up (Board 11) */}
      <BehaviorSheet
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        student={student}
        onSaved={() => loadStudentAndIncidents()}
      />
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
  floatingPlusButton: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 20,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
      },
      android: {
        elevation: 16,
      },
    }),
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBody: {
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 10,
  },
  levelsGrid: {
    gap: 10,
  },
  levelOption: {
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    gap: 8,
  },
  levelIcon: {
    fontSize: 24,
  },
  levelLabel: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  behaviorsContainer: {
    gap: 10,
  },
  behaviorOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
  },
  behaviorLabel: {
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },
  behaviorPoints: {
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 12,
  },
  pointsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pointsButton: {
    width: 50,
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pointsButtonText: {
    fontSize: 24,
    fontWeight: '600',
  },
  pointsInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  maxPointsHint: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 6,
  },
  descriptionInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    minHeight: 120,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderTopWidth: 1,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  submitButton: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  excellentImage: {
    width: 280,
    height: 280,
    marginBottom: 16,
  },
});
