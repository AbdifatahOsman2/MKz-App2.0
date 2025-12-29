import React, { useState, useCallback, useContext, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ScrollView, Modal, TextInput, Platform, Keyboard, TouchableWithoutFeedback } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useFocusEffect } from '@react-navigation/native';
import { 
  getStudentById, 
  getBehaviorCategories, 
  createBehaviorIncident, 
  getStudentBehaviorSummary,
  checkAndResetBehaviorScore,
  setSuspension,
  deleteBehaviorIncident,
  getCurrentBehaviorMonth,
  getBehaviorStatus
} from '../firebase';
import { UserContext } from '../context/UserContext';
import BehaviorScoreBadge, { BehaviorStatusIndicator } from '../components/BehaviorScoreBadge';
import DateTimePicker from '@react-native-community/datetimepicker';

const BehaviorDetail = (props) => {
  const { route, navigation } = props;
  const { student = {}, classId = null } = route?.params || {};
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const isTeacher = user?.type === 'teacher';
  const isAdmin = user?.type === 'admin';
  const canEdit = isTeacher || isAdmin;
  
  // State
  const [studentData, setStudentData] = useState(student);
  const [categories, setCategories] = useState([]);
  const [behaviorSummary, setBehaviorSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  
  // Add incident modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [pointsToDeduct, setPointsToDeduct] = useState(0);
  const [description, setDescription] = useState('');
  const [otherCategoryName, setOtherCategoryName] = useState('');
  
  // Suspension modal state
  const [suspensionModalVisible, setSuspensionModalVisible] = useState(false);
  const [suspensionDate, setSuspensionDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Load data
  const loadData = useCallback(async () => {
    if (!student?.id) return;
    
    try {
      setRefreshing(true);
      
      // Check and reset behavior score if new month
      await checkAndResetBehaviorScore(student.id);
      
      // Load student data
      const updatedStudent = await getStudentById(student.id);
      setStudentData(updatedStudent);
      
      // Load behavior categories
      const cats = await getBehaviorCategories();
      setCategories(cats);
      
      // Load behavior summary
      const summary = await getStudentBehaviorSummary(student.id);
      setBehaviorSummary(summary);
      
    } catch (error) {
      console.warn('Failed to load behavior data:', error.message);
    } finally {
      setRefreshing(false);
    }
  }, [student?.id]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // Get preview score (what score would be after this incident)
  const getPreviewScore = () => {
    const currentScore = behaviorSummary?.score ?? 100;
    return Math.max(0, currentScore - pointsToDeduct);
  };

  // Handle category selection
  const handleCategorySelect = (category) => {
    setSelectedCategory(category);
    setPointsToDeduct(0);
    setDescription('');
    setOtherCategoryName('');
  };

  // Handle submit incident
  const handleSubmitIncident = async () => {
    if (!selectedCategory) {
      Alert.alert('Error', 'Please select a behavior category');
      return;
    }
    
    if (pointsToDeduct <= 0) {
      Alert.alert('Error', 'Please enter points to deduct');
      return;
    }
    
    if (selectedCategory.name === 'other' && !otherCategoryName.trim()) {
      Alert.alert('Error', 'Please enter a name for this incident');
      return;
    }
    
    // Validate max points
    if (selectedCategory.name !== 'other' && pointsToDeduct > selectedCategory.maxPoints) {
      Alert.alert('Error', `Maximum ${selectedCategory.maxPoints} points allowed for ${selectedCategory.label}`);
      return;
    }

    setLoading(true);
    try {
      const incident = {
        studentId: student.id,
        teacherId: user?.uid || user?.email,
        teacherName: user?.name || user?.email || 'Teacher',
        classId: classId || studentData?.classId || '',
        category: selectedCategory.name,
        categoryLabel: selectedCategory.name === 'other' ? otherCategoryName : selectedCategory.label,
        pointsDeducted: pointsToDeduct,
        description: description.trim()
      };
      
      const result = await createBehaviorIncident(incident);
      
      // Check if student reached suspension threshold
      if (result.newScore <= 50 && result.newStatus === 'suspended') {
        Alert.alert(
          '⚠️ Student Suspended',
          `${studentData.name || studentData.firstName}'s score has dropped to ${result.newScore}. Would you like to set a suspension end date?`,
          [
            { text: 'Set Date', onPress: () => setSuspensionModalVisible(true) },
            { text: 'Skip', style: 'cancel' }
          ]
        );
      } else if (result.newScore <= 60) {
        Alert.alert(
          '⚠️ Warning',
          `${studentData.name || studentData.firstName}'s score is now ${result.newScore}. Consider speaking with the student.`,
          [{ text: 'OK' }]
        );
      }
      
      // Reset form and close modal
      setSelectedCategory(null);
      setPointsToDeduct(0);
      setDescription('');
      setOtherCategoryName('');
      setModalVisible(false);
      
      // Refresh data
      await loadData();
      
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to add incident');
    } finally {
      setLoading(false);
    }
  };

  // Handle suspension date set
  const handleSetSuspension = async () => {
    try {
      await setSuspension(student.id, suspensionDate);
      setSuspensionModalVisible(false);
      await loadData();
      Alert.alert('Success', 'Suspension date set successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to set suspension date');
    }
  };

  // Handle delete incident (admin only)
  const handleDeleteIncident = async (incident) => {
    if (!isAdmin) return;
    
    Alert.alert(
      'Delete Incident',
      `Are you sure you want to delete this incident? This will add ${incident.pointsDeducted} points back to the student's score.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteBehaviorIncident(incident.id, student.id);
              await loadData();
              Alert.alert('Success', 'Incident deleted');
            } catch (error) {
              Alert.alert('Error', 'Failed to delete incident');
            }
          }
        }
      ]
    );
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  };

  const getScoreColor = (score) => {
    if (score >= 85) return theme.success || '#22C55E';
    if (score >= 70) return '#EAB308';
    if (score >= 51) return '#F97316';
    return theme.error || '#EF4444';
  };

  const getCategoryIcon = (type) => {
    switch (type) {
      case 'major': return 'alert-octagon';
      case 'moderate': return 'alert-circle';
      case 'minor': return 'alert';
      case 'other': return 'pencil';
      default: return 'alert-circle';
    }
  };

  const getCategoryColor = (type) => {
    switch (type) {
      case 'major': return theme.error || '#EF4444';
      case 'moderate': return '#F97316';
      case 'minor': return '#EAB308';
      case 'other': return theme.muted;
      default: return theme.muted;
    }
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
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      marginBottom: 16,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    title: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginLeft: 15,
    },
    addButton: {
      backgroundColor: theme.secondaryGreen,
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    content: {
      flex: 1,
      paddingHorizontal: 20,
    },
    
    // Student info card
    studentCard: {
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 20,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: theme.border,
    },
    studentName: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 16,
    },
    scoreSection: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    scoreLeft: {
      flex: 1,
    },
    scoreLabel: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginBottom: 4,
    },
    scoreValue: {
      fontSize: 48,
      fontFamily: 'IBMPlexSans_700Bold',
    },
    scoreMax: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    statusBadge: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
    },
    statusText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      textTransform: 'capitalize',
    },
    
    // Warning banner
    warningBanner: {
      backgroundColor: '#F97316' + '15',
      borderWidth: 1,
      borderColor: '#F97316',
      borderRadius: 12,
      padding: 16,
      marginBottom: 20,
      flexDirection: 'row',
      alignItems: 'center',
    },
    suspendedBanner: {
      backgroundColor: theme.error + '15',
      borderColor: theme.error,
    },
    warningIcon: {
      marginRight: 12,
    },
    warningText: {
      flex: 1,
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: '#F97316',
    },
    suspendedText: {
      color: theme.error,
    },
    
    // Incidents section
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    sectionTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
    },
    monthLabel: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    incidentCard: {
      backgroundColor: theme.card,
      borderRadius: 12,
      padding: 16,
      marginBottom: 12,
      borderLeftWidth: 4,
    },
    incidentHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 8,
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
    incidentMeta: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    incidentDate: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    incidentTeacher: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    incidentDescription: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginTop: 8,
      fontStyle: 'italic',
    },
    deleteButton: {
      padding: 4,
      marginLeft: 8,
    },
    emptyText: {
      textAlign: 'center',
      color: theme.muted,
      fontFamily: 'IBMPlexSans_400Regular',
      fontStyle: 'italic',
      marginTop: 40,
    },
    
    // Modal styles
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'flex-start',
      alignItems: 'center',
      paddingTop: 60,
    },
    modalContent: {
      backgroundColor: theme.card,
      borderRadius: 20,
      padding: 24,
      width: '92%',
      maxHeight: '85%',
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 20,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    modalTitle: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
    },
    closeButton: {
      padding: 4,
    },
    
    // Category selection
    categorySection: {
      marginBottom: 20,
    },
    categoryLabel: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginBottom: 8,
    },
    categoryTypeHeader: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
      marginTop: 16,
      marginBottom: 8,
      textTransform: 'uppercase',
    },
    categoryGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    categoryChip: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
    },
    categoryChipSelected: {
      backgroundColor: theme.secondaryGreen + '15',
      borderColor: theme.secondaryGreen,
    },
    categoryChipText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_500Medium',
      color: theme.primary,
      marginLeft: 6,
    },
    categoryMaxPoints: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginLeft: 4,
    },
    
    // Points input
    pointsSection: {
      marginBottom: 20,
    },
    pointsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    pointsInput: {
      backgroundColor: theme.background,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: 24,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      width: 100,
      textAlign: 'center',
    },
    pointsMax: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    pointsButtons: {
      flexDirection: 'row',
      gap: 8,
    },
    pointButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    
    // Preview section
    previewSection: {
      backgroundColor: theme.background,
      borderRadius: 12,
      padding: 16,
      marginBottom: 20,
    },
    previewRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    previewLabel: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    previewValue: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_700Bold',
    },
    previewArrow: {
      marginHorizontal: 8,
    },
    
    // Description input
    descriptionSection: {
      marginBottom: 20,
    },
    descriptionInput: {
      backgroundColor: theme.background,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 16,
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      minHeight: 80,
      textAlignVertical: 'top',
    },
    otherNameInput: {
      backgroundColor: theme.background,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 16,
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginBottom: 12,
    },
    
    // Submit button
    submitButton: {
      backgroundColor: theme.secondaryGreen,
      borderRadius: 12,
      padding: 16,
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'center',
    },
    submitButtonDisabled: {
      opacity: 0.5,
    },
    submitButtonText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_700Bold',
      color: '#FFFFFF',
      marginLeft: 8,
    },
    
    // Suspension modal
    suspensionContent: {
      backgroundColor: theme.card,
      borderRadius: 20,
      padding: 24,
      width: '85%',
    },
    suspensionTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 16,
      textAlign: 'center',
    },
    dateButton: {
      backgroundColor: theme.background,
      borderRadius: 12,
      padding: 16,
      alignItems: 'center',
      marginBottom: 20,
      borderWidth: 1,
      borderColor: theme.border,
    },
    dateButtonText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    suspensionButtons: {
      flexDirection: 'row',
      gap: 12,
    },
    cancelButton: {
      flex: 1,
      backgroundColor: theme.background,
      borderRadius: 12,
      padding: 14,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.border,
    },
    cancelButtonText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
    },
    confirmButton: {
      flex: 1,
      backgroundColor: theme.error,
      borderRadius: 12,
      padding: 14,
      alignItems: 'center',
    },
    confirmButtonText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_700Bold',
      color: '#FFFFFF',
    },
    historyButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.background,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.border,
    },
    historyButtonText: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_500Medium',
      color: theme.primary,
      marginLeft: 4,
    },
  });

  const currentScore = behaviorSummary?.score ?? studentData?.behaviorScore ?? 100;
  const currentStatus = behaviorSummary?.status || getBehaviorStatus(currentScore);
  const incidents = behaviorSummary?.incidents || [];

  // Group categories by type
  const majorCategories = categories.filter(c => c.type === 'major');
  const moderateCategories = categories.filter(c => c.type === 'moderate');
  const minorCategories = categories.filter(c => c.type === 'minor');
  const otherCategory = categories.find(c => c.type === 'other');

  if (!studentData?.id) {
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
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
          </TouchableOpacity>
          <Text style={styles.title}>Behavior</Text>
        </View>
        {canEdit && (
          <TouchableOpacity style={styles.addButton} onPress={() => setModalVisible(true)}>
            <MaterialCommunityIcons name="plus" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Student Score Card */}
        <View style={styles.studentCard}>
          <Text style={styles.studentName}>
            {studentData.name || `${studentData.firstName} ${studentData.lastName}`.trim()}
          </Text>
          <View style={styles.scoreSection}>
            <View style={styles.scoreLeft}>
              <Text style={styles.scoreLabel}>Current Score</Text>
              <Text style={[styles.scoreValue, { color: getScoreColor(currentScore) }]}>
                {currentScore}
              </Text>
              <Text style={styles.scoreMax}>out of 100</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: getScoreColor(currentScore) + '15' }]}>
              <Text style={[styles.statusText, { color: getScoreColor(currentScore) }]}>
                {currentStatus.replace('_', ' ')}
              </Text>
            </View>
          </View>
        </View>

        {/* Warning Banners */}
        {currentStatus === 'suspended' && (
          <View style={[styles.warningBanner, styles.suspendedBanner]}>
            <MaterialCommunityIcons name="alert-octagon" size={24} color={theme.error} style={styles.warningIcon} />
            <Text style={[styles.warningText, styles.suspendedText]}>
              Student is SUSPENDED. Contact parents immediately.
              {studentData.suspendedUntil && `\nUntil: ${new Date(studentData.suspendedUntil).toLocaleDateString()}`}
            </Text>
          </View>
        )}
        {currentStatus === 'needs_improvement' && (
          <View style={styles.warningBanner}>
            <MaterialCommunityIcons name="alert-circle" size={24} color="#F97316" style={styles.warningIcon} />
            <Text style={styles.warningText}>
              Student needs improvement. Consider a parent meeting.
            </Text>
          </View>
        )}

        {/* Incidents Section */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>This Month's Incidents</Text>
          <TouchableOpacity 
            style={styles.historyButton}
            onPress={() => navigation.navigate('BehaviorHistory', { student: studentData })}
          >
            <MaterialCommunityIcons name="history" size={16} color={theme.primary} />
            <Text style={styles.historyButtonText}>History</Text>
          </TouchableOpacity>
        </View>

        {incidents.length === 0 ? (
          <Text style={styles.emptyText}>No incidents recorded this month 🎉</Text>
        ) : (
          incidents.map((incident) => (
            <View 
              key={incident.id} 
              style={[
                styles.incidentCard, 
                { borderLeftColor: getCategoryColor(categories.find(c => c.name === incident.category)?.type) }
              ]}
            >
              <View style={styles.incidentHeader}>
                <Text style={styles.incidentCategory}>{incident.categoryLabel}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={[styles.incidentPoints, { color: theme.error }]}>
                    -{incident.pointsDeducted}
                  </Text>
                  {isAdmin && (
                    <TouchableOpacity 
                      style={styles.deleteButton}
                      onPress={() => handleDeleteIncident(incident)}
                    >
                      <MaterialCommunityIcons name="trash-can-outline" size={18} color={theme.muted} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
              {incident.description && (
                <Text style={styles.incidentDescription}>"{incident.description}"</Text>
              )}
              <View style={styles.incidentMeta}>
                <Text style={styles.incidentDate}>{formatDate(incident.createdAt)}</Text>
                <Text style={styles.incidentTeacher}>{incident.teacherName}</Text>
              </View>
            </View>
          ))
        )}
        
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Add Incident Modal */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Incident</Text>
              <TouchableOpacity 
                style={styles.closeButton} 
                onPress={() => {
                  setModalVisible(false);
                  setSelectedCategory(null);
                  setPointsToDeduct(0);
                  setDescription('');
                }}
              >
                <MaterialCommunityIcons name="close" size={24} color={theme.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Category Selection */}
              <View style={styles.categorySection}>
                <Text style={styles.categoryLabel}>Select Category</Text>
                
                {majorCategories.length > 0 && (
                  <>
                    <Text style={styles.categoryTypeHeader}>Major Offenses</Text>
                    <View style={styles.categoryGrid}>
                      {majorCategories.map((cat) => (
                        <TouchableOpacity
                          key={cat.name}
                          style={[
                            styles.categoryChip,
                            selectedCategory?.name === cat.name && styles.categoryChipSelected
                          ]}
                          onPress={() => handleCategorySelect(cat)}
                        >
                          <MaterialCommunityIcons 
                            name={getCategoryIcon(cat.type)} 
                            size={16} 
                            color={getCategoryColor(cat.type)} 
                          />
                          <Text style={styles.categoryChipText}>{cat.label}</Text>
                          <Text style={styles.categoryMaxPoints}>({cat.maxPoints})</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </>
                )}
                
                {moderateCategories.length > 0 && (
                  <>
                    <Text style={styles.categoryTypeHeader}>Moderate Offenses</Text>
                    <View style={styles.categoryGrid}>
                      {moderateCategories.map((cat) => (
                        <TouchableOpacity
                          key={cat.name}
                          style={[
                            styles.categoryChip,
                            selectedCategory?.name === cat.name && styles.categoryChipSelected
                          ]}
                          onPress={() => handleCategorySelect(cat)}
                        >
                          <MaterialCommunityIcons 
                            name={getCategoryIcon(cat.type)} 
                            size={16} 
                            color={getCategoryColor(cat.type)} 
                          />
                          <Text style={styles.categoryChipText}>{cat.label}</Text>
                          <Text style={styles.categoryMaxPoints}>({cat.maxPoints})</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </>
                )}
                
                {minorCategories.length > 0 && (
                  <>
                    <Text style={styles.categoryTypeHeader}>Minor Offenses</Text>
                    <View style={styles.categoryGrid}>
                      {minorCategories.map((cat) => (
                        <TouchableOpacity
                          key={cat.name}
                          style={[
                            styles.categoryChip,
                            selectedCategory?.name === cat.name && styles.categoryChipSelected
                          ]}
                          onPress={() => handleCategorySelect(cat)}
                        >
                          <MaterialCommunityIcons 
                            name={getCategoryIcon(cat.type)} 
                            size={16} 
                            color={getCategoryColor(cat.type)} 
                          />
                          <Text style={styles.categoryChipText}>{cat.label}</Text>
                          <Text style={styles.categoryMaxPoints}>({cat.maxPoints})</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </>
                )}
                
                {otherCategory && (
                  <>
                    <Text style={styles.categoryTypeHeader}>Custom</Text>
                    <View style={styles.categoryGrid}>
                      <TouchableOpacity
                        style={[
                          styles.categoryChip,
                          selectedCategory?.name === 'other' && styles.categoryChipSelected
                        ]}
                        onPress={() => handleCategorySelect(otherCategory)}
                      >
                        <MaterialCommunityIcons name="pencil" size={16} color={theme.muted} />
                        <Text style={styles.categoryChipText}>Other</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </View>

              {/* Other category name input */}
              {selectedCategory?.name === 'other' && (
                <View style={styles.descriptionSection}>
                  <Text style={styles.categoryLabel}>Incident Name *</Text>
                  <TextInput
                    style={styles.otherNameInput}
                    value={otherCategoryName}
                    onChangeText={setOtherCategoryName}
                    placeholder="e.g., Left class early"
                    placeholderTextColor={theme.muted}
                  />
                </View>
              )}

              {/* Points Input */}
              {selectedCategory && (
                <View style={styles.pointsSection}>
                  <Text style={styles.categoryLabel}>
                    Points to Deduct 
                    {selectedCategory.name !== 'other' && ` (max ${selectedCategory.maxPoints})`}
                  </Text>
                  <View style={styles.pointsRow}>
                    <View style={styles.pointsButtons}>
                      <TouchableOpacity 
                        style={styles.pointButton}
                        onPress={() => setPointsToDeduct(Math.max(0, pointsToDeduct - 1))}
                      >
                        <MaterialCommunityIcons name="minus" size={20} color={theme.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={styles.pointButton}
                        onPress={() => setPointsToDeduct(Math.max(0, pointsToDeduct - 5))}
                      >
                        <Text style={{ fontFamily: 'IBMPlexSans_600SemiBold', color: theme.primary }}>-5</Text>
                      </TouchableOpacity>
                    </View>
                    
                    <TextInput
                      style={styles.pointsInput}
                      value={String(pointsToDeduct)}
                      onChangeText={(text) => {
                        const num = parseInt(text) || 0;
                        const max = selectedCategory.name === 'other' ? 100 : selectedCategory.maxPoints;
                        setPointsToDeduct(Math.min(max, Math.max(0, num)));
                      }}
                      keyboardType="number-pad"
                    />
                    
                    <View style={styles.pointsButtons}>
                      <TouchableOpacity 
                        style={styles.pointButton}
                        onPress={() => {
                          const max = selectedCategory.name === 'other' ? 100 : selectedCategory.maxPoints;
                          setPointsToDeduct(Math.min(max, pointsToDeduct + 5));
                        }}
                      >
                        <Text style={{ fontFamily: 'IBMPlexSans_600SemiBold', color: theme.primary }}>+5</Text>
                      </TouchableOpacity>
                      <TouchableOpacity 
                        style={styles.pointButton}
                        onPress={() => {
                          const max = selectedCategory.name === 'other' ? 100 : selectedCategory.maxPoints;
                          setPointsToDeduct(Math.min(max, pointsToDeduct + 1));
                        }}
                      >
                        <MaterialCommunityIcons name="plus" size={20} color={theme.primary} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              )}

              {/* Score Preview */}
              {selectedCategory && pointsToDeduct > 0 && (
                <View style={styles.previewSection}>
                  <Text style={styles.categoryLabel}>Score Preview</Text>
                  <View style={styles.previewRow}>
                    <View style={{ alignItems: 'center' }}>
                      <Text style={styles.previewLabel}>Current</Text>
                      <Text style={[styles.previewValue, { color: getScoreColor(currentScore) }]}>
                        {currentScore}
                      </Text>
                    </View>
                    <MaterialCommunityIcons 
                      name="arrow-right" 
                      size={24} 
                      color={theme.muted} 
                      style={styles.previewArrow}
                    />
                    <View style={{ alignItems: 'center' }}>
                      <Text style={styles.previewLabel}>After</Text>
                      <Text style={[styles.previewValue, { color: getScoreColor(getPreviewScore()) }]}>
                        {getPreviewScore()}
                      </Text>
                    </View>
                  </View>
                  {getPreviewScore() <= 50 && (
                    <Text style={{ color: theme.error, fontSize: 12, textAlign: 'center', marginTop: 8 }}>
                      ⚠️ This will result in SUSPENSION
                    </Text>
                  )}
                </View>
              )}

              {/* Description Input */}
              <View style={styles.descriptionSection}>
                <Text style={styles.categoryLabel}>Notes (optional)</Text>
                <TextInput
                  style={styles.descriptionInput}
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Add details about the incident..."
                  placeholderTextColor={theme.muted}
                  multiline
                />
              </View>

              {/* Submit Button */}
              <TouchableOpacity
                style={[
                  styles.submitButton,
                  (!selectedCategory || pointsToDeduct <= 0 || loading) && styles.submitButtonDisabled
                ]}
                onPress={handleSubmitIncident}
                disabled={!selectedCategory || pointsToDeduct <= 0 || loading}
              >
                <MaterialCommunityIcons name="check" size={20} color="#FFFFFF" />
                <Text style={styles.submitButtonText}>
                  {loading ? 'Submitting...' : 'Submit Incident'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Suspension Date Modal */}
      <Modal visible={suspensionModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.suspensionContent}>
            <Text style={styles.suspensionTitle}>Set Suspension End Date</Text>
            
            <TouchableOpacity 
              style={styles.dateButton}
              onPress={() => setShowDatePicker(true)}
            >
              <Text style={styles.dateButtonText}>
                {suspensionDate.toLocaleDateString('en-US', { 
                  weekday: 'long', 
                  month: 'long', 
                  day: 'numeric', 
                  year: 'numeric' 
                })}
              </Text>
            </TouchableOpacity>
            
            {showDatePicker && (
              <DateTimePicker
                value={suspensionDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                minimumDate={new Date()}
                onChange={(event, date) => {
                  setShowDatePicker(Platform.OS === 'ios');
                  if (date) setSuspensionDate(date);
                }}
              />
            )}
            
            <View style={styles.suspensionButtons}>
              <TouchableOpacity 
                style={styles.cancelButton}
                onPress={() => setSuspensionModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.confirmButton}
                onPress={handleSetSuspension}
              >
                <Text style={styles.confirmButtonText}>Set Date</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default BehaviorDetail;
