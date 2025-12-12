import React, { useState, useCallback, useContext } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useFocusEffect } from '@react-navigation/native';
import { 
  getStudentIncidents, 
  getStudentBehaviorSummary,
  calculateBehaviorScore,
  getBehaviorStatus
} from '../firebase';
import { UserContext } from '../context/UserContext';
import BehaviorScoreBadge from '../components/BehaviorScoreBadge';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const BehaviorHistory = (props) => {
  const { route, navigation } = props;
  const { student } = route.params;
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  
  // State
  const [selectedMonth, setSelectedMonth] = useState(() => {
    return new Date().toISOString().slice(0, 7); // YYYY-MM
  });
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [monthlyScores, setMonthlyScores] = useState({}); // Cache scores by month

  // Get available months (last 12 months)
  const getAvailableMonths = () => {
    const months = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = date.toISOString().slice(0, 7);
      months.push({
        key: monthKey,
        label: `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`
      });
    }
    return months;
  };

  const availableMonths = getAvailableMonths();

  // Load data for selected month
  const loadData = useCallback(async () => {
    if (!student?.id) return;
    
    try {
      setLoading(true);
      
      // Get incidents for selected month
      const monthIncidents = await getStudentIncidents(student.id, selectedMonth);
      setIncidents(monthIncidents);
      
      // Calculate and cache the score for this month
      const score = calculateBehaviorScore(monthIncidents);
      setMonthlyScores(prev => ({
        ...prev,
        [selectedMonth]: score
      }));
      
    } catch (error) {
    } finally {
      setLoading(false);
    }
  }, [student?.id, selectedMonth]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      weekday: 'short',
      month: 'short', 
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  };

  const getMonthLabel = (monthKey) => {
    const [year, month] = monthKey.split('-');
    return `${MONTH_NAMES[parseInt(month) - 1]} ${year}`;
  };

  const goToPreviousMonth = () => {
    const currentIndex = availableMonths.findIndex(m => m.key === selectedMonth);
    if (currentIndex < availableMonths.length - 1) {
      setSelectedMonth(availableMonths[currentIndex + 1].key);
    }
  };

  const goToNextMonth = () => {
    const currentIndex = availableMonths.findIndex(m => m.key === selectedMonth);
    if (currentIndex > 0) {
      setSelectedMonth(availableMonths[currentIndex - 1].key);
    }
  };

  const currentIndex = availableMonths.findIndex(m => m.key === selectedMonth);
  const canGoBack = currentIndex < availableMonths.length - 1;
  const canGoForward = currentIndex > 0;

  const currentScore = monthlyScores[selectedMonth] ?? 100;
  const currentStatus = getBehaviorStatus(currentScore);

  const getCategoryColor = (category) => {
    const majorOffenses = ['fighting', 'disrespect', 'bad_language'];
    const moderateOffenses = ['phone', 'talking', 'homework', 'absent'];
    const minorOffenses = ['no_book'];
    
    if (majorOffenses.includes(category)) return theme.error || '#EF4444';
    if (moderateOffenses.includes(category)) return '#F97316';
    if (minorOffenses.includes(category)) return '#EAB308';
    return theme.muted;
  };

  const getScoreColor = (score) => {
    if (score >= 85) return theme.success || '#22C55E';
    if (score >= 70) return '#EAB308';
    if (score >= 51) return '#F97316';
    return theme.error || '#EF4444';
  };

  // Group incidents by date
  const groupedIncidents = incidents.reduce((groups, incident) => {
    const date = incident.createdAt.split('T')[0];
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(incident);
    return groups;
  }, {});

  const sortedDates = Object.keys(groupedIncidents).sort((a, b) => b.localeCompare(a));

  // Calculate breakdown by category
  const categoryBreakdown = incidents.reduce((acc, incident) => {
    const cat = incident.category;
    if (!acc[cat]) {
      acc[cat] = { 
        label: incident.categoryLabel, 
        count: 0, 
        points: 0 
      };
    }
    acc[cat].count += 1;
    acc[cat].points += incident.pointsDeducted;
    return acc;
  }, {});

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
      marginBottom: 16,
    },
    title: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginLeft: 15,
      flex: 1,
    },
    content: {
      flex: 1,
      paddingHorizontal: 20,
    },
    
    // Month navigation
    monthNav: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.card,
      borderRadius: 12,
      padding: 12,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: theme.border,
    },
    monthNavButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monthNavButtonDisabled: {
      opacity: 0.3,
    },
    monthLabel: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    
    // Summary card
    summaryCard: {
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 20,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: theme.border,
    },
    summaryHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    summaryTitle: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    summaryScore: {
      fontSize: 48,
      fontFamily: 'IBMPlexSans_700Bold',
    },
    summaryStatus: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      textTransform: 'capitalize',
    },
    summaryStats: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    statItem: {
      alignItems: 'center',
    },
    statValue: {
      fontSize: 24,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
    },
    statLabel: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginTop: 4,
    },
    
    // Breakdown section
    breakdownSection: {
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 16,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: theme.border,
    },
    breakdownTitle: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginBottom: 12,
    },
    breakdownItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    breakdownItemLast: {
      borderBottomWidth: 0,
    },
    breakdownLabel: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_500Medium',
      color: theme.primary,
      flex: 1,
    },
    breakdownCount: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginRight: 12,
    },
    breakdownPoints: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_700Bold',
    },
    
    // Incidents section
    sectionTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 12,
    },
    dateGroup: {
      marginBottom: 16,
    },
    dateHeader: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
      marginBottom: 8,
    },
    incidentCard: {
      backgroundColor: theme.card,
      borderRadius: 12,
      padding: 16,
      marginBottom: 8,
      borderLeftWidth: 4,
    },
    incidentHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
    },
    incidentCategory: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      flex: 1,
    },
    incidentPoints: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_700Bold',
    },
    incidentDescription: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginTop: 8,
      fontStyle: 'italic',
    },
    incidentMeta: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 8,
    },
    incidentTime: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    incidentTeacher: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    
    emptyContainer: {
      alignItems: 'center',
      paddingVertical: 40,
    },
    emptyIcon: {
      marginBottom: 16,
    },
    emptyText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_500Medium',
      color: theme.muted,
      textAlign: 'center',
    },
    emptySubtext: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      marginTop: 8,
    },
    
    loadingText: {
      textAlign: 'center',
      color: theme.muted,
      fontFamily: 'IBMPlexSans_400Regular',
      marginTop: 40,
    },
  });

  if (!student?.id) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
          </TouchableOpacity>
          <Text style={styles.title}>Student Not Found</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.title}>Behavior History</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Month Navigation */}
        <View style={styles.monthNav}>
          <TouchableOpacity 
            style={[styles.monthNavButton, !canGoBack && styles.monthNavButtonDisabled]}
            onPress={goToPreviousMonth}
            disabled={!canGoBack}
          >
            <MaterialCommunityIcons 
              name="chevron-left" 
              size={24} 
              color={canGoBack ? theme.primary : theme.muted} 
            />
          </TouchableOpacity>
          
          <Text style={styles.monthLabel}>{getMonthLabel(selectedMonth)}</Text>
          
          <TouchableOpacity 
            style={[styles.monthNavButton, !canGoForward && styles.monthNavButtonDisabled]}
            onPress={goToNextMonth}
            disabled={!canGoForward}
          >
            <MaterialCommunityIcons 
              name="chevron-right" 
              size={24} 
              color={canGoForward ? theme.primary : theme.muted} 
            />
          </TouchableOpacity>
        </View>

        {loading ? (
          <Text style={styles.loadingText}>Loading...</Text>
        ) : (
          <>
            {/* Summary Card */}
            <View style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <View>
                  <Text style={styles.summaryTitle}>Monthly Score</Text>
                  <Text style={[styles.summaryScore, { color: getScoreColor(currentScore) }]}>
                    {currentScore}
                  </Text>
                  <Text style={[styles.summaryStatus, { color: getScoreColor(currentScore) }]}>
                    {currentStatus.replace('_', ' ')}
                  </Text>
                </View>
                <BehaviorScoreBadge score={currentScore} size="large" showIcon />
              </View>
              
              <View style={styles.summaryStats}>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{incidents.length}</Text>
                  <Text style={styles.statLabel}>Incidents</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={[styles.statValue, { color: theme.error }]}>
                    -{100 - currentScore}
                  </Text>
                  <Text style={styles.statLabel}>Points Lost</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>
                    {Object.keys(categoryBreakdown).length}
                  </Text>
                  <Text style={styles.statLabel}>Categories</Text>
                </View>
              </View>
            </View>

            {/* Category Breakdown */}
            {Object.keys(categoryBreakdown).length > 0 && (
              <View style={styles.breakdownSection}>
                <Text style={styles.breakdownTitle}>Breakdown by Category</Text>
                {Object.entries(categoryBreakdown).map(([cat, data], index, arr) => (
                  <View 
                    key={cat} 
                    style={[
                      styles.breakdownItem,
                      index === arr.length - 1 && styles.breakdownItemLast
                    ]}
                  >
                    <Text style={styles.breakdownLabel}>{data.label}</Text>
                    <Text style={styles.breakdownCount}>{data.count}x</Text>
                    <Text style={[styles.breakdownPoints, { color: theme.error }]}>
                      -{data.points}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Incidents List */}
            {incidents.length === 0 ? (
              <View style={styles.emptyContainer}>
                <MaterialCommunityIcons 
                  name="check-circle" 
                  size={64} 
                  color={theme.success || '#22C55E'} 
                  style={styles.emptyIcon}
                />
                <Text style={styles.emptyText}>No incidents this month!</Text>
                <Text style={styles.emptySubtext}>
                  {student.name || student.firstName} had a perfect record in {getMonthLabel(selectedMonth)}.
                </Text>
              </View>
            ) : (
              <>
                <Text style={styles.sectionTitle}>All Incidents</Text>
                {sortedDates.map((date) => (
                  <View key={date} style={styles.dateGroup}>
                    <Text style={styles.dateHeader}>
                      {new Date(date).toLocaleDateString('en-US', { 
                        weekday: 'long', 
                        month: 'long', 
                        day: 'numeric' 
                      })}
                    </Text>
                    {groupedIncidents[date].map((incident) => (
                      <View 
                        key={incident.id} 
                        style={[
                          styles.incidentCard, 
                          { borderLeftColor: getCategoryColor(incident.category) }
                        ]}
                      >
                        <View style={styles.incidentHeader}>
                          <Text style={styles.incidentCategory}>
                            {incident.categoryLabel}
                          </Text>
                          <Text style={[styles.incidentPoints, { color: theme.error }]}>
                            -{incident.pointsDeducted}
                          </Text>
                        </View>
                        {incident.description && (
                          <Text style={styles.incidentDescription}>
                            "{incident.description}"
                          </Text>
                        )}
                        <View style={styles.incidentMeta}>
                          <Text style={styles.incidentTime}>
                            {new Date(incident.createdAt).toLocaleTimeString('en-US', {
                              hour: 'numeric',
                              minute: '2-digit'
                            })}
                          </Text>
                          <Text style={styles.incidentTeacher}>
                            {incident.teacherName}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                ))}
              </>
            )}
          </>
        )}
        
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
};

export default BehaviorHistory;

