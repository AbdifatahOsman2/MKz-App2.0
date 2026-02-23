import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Alert,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation, useRoute } from '@react-navigation/native';
import {
  ChevronLeft,
  Users,
  BookOpen,
  Calendar,
  Info,
  Share2,
  Copy,
  User,
  Clock,
  Sunrise,
  Sunset,
  AlertCircle,
  CheckCircle,
  TrendingUp,
  Edit2,
  Trash2,
  LogOut,
  RefreshCw,
  ChevronRight,
} from 'lucide-react-native';
import { doc, getDoc, collection, query, where, getDocs, updateDoc, deleteDoc, writeBatch, deleteField } from 'firebase/firestore';
import { db, leaveSharedClass } from '../services/firebase.js';
import * as Clipboard from 'expo-clipboard';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BottomSheetModal } from '../components/modals';
import { PrimaryButton, SecondaryButton } from '../components/buttons';
import { CustomInput } from '../components/form';
import { KeyboardDoneButton } from '../components/KeyboardDoneButton';

export default function ClassView() {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const route = useRoute();
  const { classId } = route.params;

  const [classData, setClassData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    description: '',
    expectedStudents: '',
    capacity: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadClassData();
  }, [classId]);

  const loadClassData = async () => {
    try {
      setLoading(true);

      // Get class document
      const classRef = doc(db, 'classes', classId);
      const classSnap = await getDoc(classRef);

      if (classSnap.exists()) {
        const data = { id: classSnap.id, ...classSnap.data() };
        setClassData(data);
      }
    } catch (error) {
      console.error('Error loading class:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyJoinCode = async () => {
    if (classData?.joinCode) {
      await Clipboard.setStringAsync(classData.joinCode);
      Alert.alert('Copied!', 'Join code copied to clipboard');
    }
  };

  const handleShareJoinCode = async () => {
    if (classData?.joinCode) {
      try {
        await Share.share({
          message: `Join my class "${classData.name}"!\n\nJoin Code: ${classData.joinCode}\n\nUse this code to join the class.`,
        });
      } catch (error) {
        console.error('Error sharing:', error);
      }
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return 'N/A';
    }
  };

  const handleOpenEditModal = () => {
    setEditForm({
      name: classData.name || '',
      description: classData.description || '',
      expectedStudents: classData.expectedStudents?.toString() || '',
      capacity: classData.capacity?.toString() || '',
    });
    setEditModalVisible(true);
  };

  const handleSaveChanges = async () => {
    // Validation
    if (!editForm.name.trim()) {
      Alert.alert('Error', 'Class name is required');
      return;
    }

    const expectedStudents = parseInt(editForm.expectedStudents);
    const capacity = parseInt(editForm.capacity);

    if (isNaN(expectedStudents) || expectedStudents < 1) {
      Alert.alert('Error', 'Please enter a valid number for expected students');
      return;
    }

    if (isNaN(capacity) || capacity < 1) {
      Alert.alert('Error', 'Please enter a valid number for capacity');
      return;
    }

    try {
      setSaving(true);

      const classRef = doc(db, 'classes', classId);
      await updateDoc(classRef, {
        name: editForm.name.trim(),
        description: editForm.description.trim(),
        expectedStudents,
        capacity,
      });

      await loadClassData();
      setEditModalVisible(false);
      Alert.alert('Success', 'Class updated successfully');
    } catch (error) {
      console.error('Error updating class:', error);
      Alert.alert('Error', 'Failed to update class. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteClass = () => {
    Alert.alert(
      'Delete Class?',
      `Are you sure you want to delete "${classData.name}"?\n\nThis will:\n• Remove all student enrollments\n• Delete all class data\n• This action cannot be undone`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Clear classId from all students who belong to this class
              const studentsQuery = query(
                collection(db, 'students'),
                where('classId', '==', classId)
              );
              const studentsSnap = await getDocs(studentsQuery);
              if (studentsSnap.size > 0) {
                const batch = writeBatch(db);
                studentsSnap.docs.forEach(studentDoc => {
                  batch.update(studentDoc.ref, {
                    classId: deleteField(),
                    updatedAt: new Date().toISOString(),
                  });
                });
                await batch.commit();
              }

              const classRef = doc(db, 'classes', classId);
              await deleteDoc(classRef);

              Alert.alert('Success', 'Class deleted successfully');
              navigation.goBack();
            } catch (error) {
              console.error('Error deleting class:', error);
              Alert.alert('Error', 'Failed to delete class. Please try again.');
            }
          },
        },
      ]
    );
  };

  const handleSyncStudentCount = () => {
    Alert.alert(
      'Sync Student Count?',
      'This will recalculate the enrolled count by checking which students actually belong to this class. Use this to fix inaccurate counts after manual Firebase edits.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sync',
          onPress: async () => {
            try {
              setLoading(true);
              // Query students whose classId matches this class
              const studentsQuery = query(
                collection(db, 'students'),
                where('classId', '==', classId)
              );
              const studentsSnap = await getDocs(studentsQuery);
              const realStudentIds = studentsSnap.docs.map(d => d.id);

              // Overwrite the class students array with the real list
              const classRef = doc(db, 'classes', classId);
              await updateDoc(classRef, {
                students: realStudentIds,
                updatedAt: new Date().toISOString(),
              });

              await loadClassData();
              Alert.alert(
                'Synced!',
                `Student count updated to ${realStudentIds.length} enrolled student${realStudentIds.length !== 1 ? 's' : ''}.`
              );
            } catch (error) {
              console.error('Error syncing student count:', error);
              Alert.alert('Error', 'Failed to sync student count. Please try again.');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleLeaveClass = () => {
    Alert.alert(
      'Leave Class?',
      `Are you sure you want to remove your access to "${classData.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);
              await leaveSharedClass(classId, user.uid);

              // Clear students cache to remove these students from view
              await AsyncStorage.removeItem(`@students_cache_${user.uid}`);
              await AsyncStorage.removeItem(`@students_cache_timestamp_${user.uid}`);

              Alert.alert('Success', 'You have left the class');
              navigation.goBack();
            } catch (error) {
              console.error('Error leaving class:', error);
              Alert.alert('Error', 'Failed to leave class');
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const isTeacher = user?.type === 'teacher' || user?.type === 'admin';

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!classData) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.errorContainer}>
          <AlertCircle size={48} color={theme.error} />
          <Text style={[theme.typography.h2, { color: theme.muted, marginTop: 16 }]}>
            Class not found
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const enrolledCount = classData.students?.length || 0;
  const expectedStudents = classData.expectedStudents || classData.capacity || 20;
  const fillRate = Math.round((enrolledCount / expectedStudents) * 100);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <ChevronLeft size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={[theme.typography.h2, { color: theme.primary, flex: 1 }]}>
          Class Details
        </Text>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <View style={[styles.profileCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
          <View style={styles.profileHeader}>
            <View style={[styles.avatar, { backgroundColor: theme.info }]}>
              <Users size={40} color={theme.white} />
            </View>
            <View style={styles.profileInfo}>
              <View style={styles.nameRow}>
                <Text style={[theme.typography.h1, { color: theme.primary, flex: 1 }]}>
                  {classData.name}
                </Text>
                {user?.type === 'admin' && (
                  <TouchableOpacity
                    onPress={handleOpenEditModal}
                    style={[
                      styles.editButton,
                      {
                        backgroundColor: theme.primary + '08',
                        borderWidth: 1,
                        borderColor: theme.primary + '20',
                      }
                    ]}
                    activeOpacity={0.6}
                  >
                    <Edit2 size={16} color={theme.primary} strokeWidth={2} />
                  </TouchableOpacity>
                )}
              </View>
              <View style={styles.profileMeta}>
                <View style={[styles.badge, { backgroundColor: classData.status === 'active' ? theme.success + '20' : theme.error + '20' }]}>
                  <Text style={[theme.typography.caption, {
                    color: classData.status === 'active' ? theme.success : theme.error,
                    fontWeight: '600',
                    textTransform: 'capitalize'
                  }]}>
                    {classData.status || 'Active'}
                  </Text>
                </View>
                {classData.schedule && (
                  <View style={[styles.badge, { backgroundColor: theme.primary + '10' }]}>
                    {classData.schedule.toLowerCase() === 'afternoon' ? (
                      <Sunset size={12} color={theme.warning} />
                    ) : (
                      <Sunrise size={12} color={theme.info} />
                    )}
                    <Text style={[theme.typography.caption, { color: theme.primary, fontWeight: '600', marginLeft: 4, textTransform: 'capitalize' }]}>
                      {classData.schedule}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          {/* Description */}
          {classData.description && (
            <View style={[styles.descriptionSection, { borderTopColor: theme.border }]}>
              <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 8 }]}>
                DESCRIPTION
              </Text>
              <Text style={[theme.typography.body, { color: theme.primary }]}>
                {classData.description}
              </Text>
            </View>
          )}

          {/* Join Code Section */}
          <View style={[styles.joinCodeSection, { borderTopColor: theme.border }]}>
            <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
              JOIN CODE
            </Text>
            <View style={[styles.joinCodeCard, { backgroundColor: theme.info + '10', borderColor: theme.info }]}>
              <View style={styles.joinCodeContent}>
                <BookOpen size={20} color={theme.info} />
                <Text style={[styles.joinCodeText, { color: theme.info }]}>
                  {classData.joinCode}
                </Text>
              </View>
              <View style={styles.joinCodeActions}>
                <TouchableOpacity
                  style={[styles.iconButton, { backgroundColor: theme.info + '20' }]}
                  onPress={handleCopyJoinCode}
                  activeOpacity={0.7}
                >
                  <Copy size={18} color={theme.info} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.iconButton, { backgroundColor: theme.info + '20' }]}
                  onPress={handleShareJoinCode}
                  activeOpacity={0.7}
                >
                  <Share2 size={18} color={theme.info} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        {/* Stats Section */}
        <View style={styles.section}>
          <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
            CLASS STATS
          </Text>

          <View style={styles.statsGrid}>
            <TouchableOpacity
              style={[styles.statCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}
              onPress={() => navigation.navigate('MainTabs', {
                screen: 'Students',
                params: { filterClassId: classId }
              })}
              activeOpacity={0.7}
            >
              <View style={[styles.statIcon, { backgroundColor: theme.success + '15' }]}>
                <Users size={24} color={theme.success} />
              </View>
              <Text style={[styles.statNumber, { color: theme.success }]}>{enrolledCount}</Text>
              <Text style={[styles.statLabel, { color: theme.muted }]}>Enrolled</Text>
            </TouchableOpacity>

            <View style={[styles.statCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
              <View style={[styles.statIcon, { backgroundColor: theme.info + '15' }]}>
                <CheckCircle size={24} color={theme.info} />
              </View>
              <Text style={[styles.statNumber, { color: theme.info }]}>{expectedStudents}</Text>
              <Text style={[styles.statLabel, { color: theme.muted }]}>Expected</Text>
            </View>

            <View style={[styles.statCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
              <View style={[styles.statIcon, { backgroundColor: theme.warning + '15' }]}>
                <TrendingUp size={24} color={theme.warning} />
              </View>
              <Text style={[styles.statNumber, { color: theme.warning }]}>{fillRate}%</Text>
              <Text style={[styles.statLabel, { color: theme.muted }]}>Fill Rate</Text>
            </View>
          </View>
        </View>


        {/* Account Information */}
        <View style={styles.section}>
          <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 12 }]}>
            CLASS INFORMATION
          </Text>
          <View style={[styles.infoCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
            <View style={styles.infoRow}>
              <Info size={16} color={theme.muted} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={[theme.typography.caption, { color: theme.muted }]}>Created</Text>
                <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2 }]}>
                  {formatDate(classData.createdAt)}
                </Text>
              </View>
            </View>
            <View style={[styles.infoRow, { marginTop: 12 }]}>
              <Clock size={16} color={theme.muted} />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={[theme.typography.caption, { color: theme.muted }]}>Last Updated</Text>
                <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2 }]}>
                  {formatDate(classData.updatedAt)}
                </Text>
              </View>
            </View>
            {classData.teacherId && (
              <View style={[styles.infoRow, { marginTop: 12 }]}>
                <User size={16} color={theme.muted} />
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[theme.typography.caption, { color: theme.muted }]}>Teacher ID</Text>
                  <Text style={[theme.typography.body, { color: theme.primary, marginTop: 2, fontSize: 12 }]}>
                    {classData.teacherId}
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Actions Section */}
        <View style={{ gap: 12, marginBottom: 20 }}>
          {/* Sync Student Count Button (Admin only) */}
          {user?.type === 'admin' && (
            <TouchableOpacity
              style={[styles.syncCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}
              onPress={handleSyncStudentCount}
              activeOpacity={0.7}
            >
              <View style={[styles.syncIconContainer, { backgroundColor: theme.info + '15' }]}>
                <RefreshCw size={20} color={theme.info} strokeWidth={2} />
              </View>
              <View style={styles.syncTextContainer}>
                <Text style={[styles.syncLabel, { color: theme.primary }]}>Sync Student Count</Text>
                <Text style={[styles.syncDesc, { color: theme.muted }]}>Fix inaccurate enrollment numbers</Text>
              </View>
              <ChevronRight size={18} color={theme.muted} strokeWidth={2} />
            </TouchableOpacity>
          )}

          {/* Delete Button (Admin or Owner) */}
          {(user?.type === 'admin' || (user?.type === 'teacher' && classData.teacherId === user.uid)) && (
            <TouchableOpacity
              style={[
                styles.deleteButton,
                {
                  backgroundColor: theme.error + '08',
                  borderColor: theme.error + '30',
                }
              ]}
              onPress={handleDeleteClass}
              activeOpacity={0.6}
            >
              <Trash2 size={18} color={theme.error} strokeWidth={2} />
              <Text style={[styles.deleteButtonText, { color: theme.error }]}>
                Delete Class
              </Text>
            </TouchableOpacity>
          )}

          {/* Leave Button (Shared Teacher) */}
          {user?.type === 'teacher' && classData.sharedWith?.includes(user.uid) && (
            <TouchableOpacity
              style={[
                styles.deleteButton,
                {
                  backgroundColor: theme.warning + '08',
                  borderColor: theme.warning + '30',
                }
              ]}
              onPress={handleLeaveClass}
              activeOpacity={0.6}
            >
              <LogOut size={18} color={theme.warning} strokeWidth={2} />
              <Text style={[styles.deleteButtonText, { color: theme.warning }]}>
                Leave Class
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* Edit Modal */}
      <BottomSheetModal
        visible={editModalVisible}
        onClose={() => setEditModalVisible(false)}
        title="Edit Class"
      >
        <View style={{ padding: 20 }}>
          <CustomInput
            label="Class Name"
            value={editForm.name}
            onChangeText={(text) => setEditForm({ ...editForm, name: text })}
            placeholder="Enter class name"
            required
            inputAccessoryViewID="done_accessory"
          />

          <CustomInput
            label="Description"
            value={editForm.description}
            onChangeText={(text) => setEditForm({ ...editForm, description: text })}
            placeholder="Enter class description"
            multiline
            numberOfLines={3}
            inputAccessoryViewID="done_accessory"
          />

          <CustomInput
            label="Expected Students"
            value={editForm.expectedStudents}
            onChangeText={(text) => setEditForm({ ...editForm, expectedStudents: text })}
            placeholder="Enter expected number of students"
            keyboardType="number-pad"
            required
            inputAccessoryViewID="done_accessory"
          />

          <CustomInput
            label="Capacity"
            value={editForm.capacity}
            onChangeText={(text) => setEditForm({ ...editForm, capacity: text })}
            placeholder="Enter class capacity"
            keyboardType="number-pad"
            required
            inputAccessoryViewID="done_accessory"
          />

          <View style={{ flexDirection: 'row', gap: 12, marginTop: 24 }}>
            <SecondaryButton
              label="Cancel"
              onPress={() => setEditModalVisible(false)}
              fullWidth
            />
            <PrimaryButton
              label="Save Changes"
              onPress={handleSaveChanges}
              loading={saving}
              fullWidth
            />
          </View>
        </View>
      </BottomSheetModal>

      <KeyboardDoneButton />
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
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  profileCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  profileInfo: {
    flex: 1,
  },
  profileMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  descriptionSection: {
    borderTopWidth: 1,
    marginTop: 20,
    paddingTop: 20,
  },
  joinCodeSection: {
    borderTopWidth: 1,
    marginTop: 20,
    paddingTop: 20,
  },
  joinCodeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
  },
  joinCodeContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  joinCodeText: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 2,
  },
  joinCodeActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  statIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  studentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  studentAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  studentInfo: {
    flex: 1,
  },
  studentMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  emptyState: {
    borderRadius: 16,
    padding: 40,
    alignItems: 'center',
    marginBottom: 24,
  },
  infoCard: {
    borderRadius: 12,
    padding: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButton: {
    marginTop: 8,
    marginBottom: 0,
    marginHorizontal: 0,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 14,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  deleteButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  syncCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 16,
    gap: 14,
    marginBottom: 4,
  },
  syncIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncTextContainer: {
    flex: 1,
  },
  syncLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  syncDesc: {
    fontSize: 12,
    marginTop: 2,
  },
});
