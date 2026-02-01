import React, { useState, useContext, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { CustomPicker } from '../components/form/CustomPicker';
import { CustomInput } from '../components/form/CustomInput';
import { KeyboardDoneButton } from '../components/KeyboardDoneButton';
import { ChevronLeft, CheckCircle, Users, BookOpen, Calendar, FileText } from 'lucide-react-native';
import { createClassRecord, getAllTeachers } from '../services/firebase.js';

const SCHEDULE_OPTIONS = [
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'weekend', label: 'Weekend' },
];

export default function ClassForm({ navigation }) {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);

  // Form fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [schedule, setSchedule] = useState('morning');
  const [expectedStudents, setExpectedStudents] = useState('20');
  const [teacherId, setTeacherId] = useState('');

  // Teachers list
  const [teachers, setTeachers] = useState([]);
  const [loadingTeachers, setLoadingTeachers] = useState(true);

  // State
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Load teachers on mount
  useEffect(() => {
    const loadTeachers = async () => {
      try {
        const teachersList = await getAllTeachers();
        setTeachers(teachersList);
      } catch (error) {
        console.error('Error loading teachers:', error);
      } finally {
        setLoadingTeachers(false);
      }
    };
    loadTeachers();
  }, []);

  const validateForm = () => {
    const newErrors = {};

    if (!name.trim()) {
      newErrors.name = 'Class name is required';
    }
    if (!schedule) {
      newErrors.schedule = 'Please select a schedule';
    }
    if (expectedStudents && (isNaN(parseInt(expectedStudents)) || parseInt(expectedStudents) < 1)) {
      newErrors.expectedStudents = 'Please enter a valid number';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      Alert.alert('Validation Error', 'Please fill in all required fields');
      return;
    }

    try {
      setSubmitting(true);

      const classData = {
        name: name.trim(),
        description: description.trim(),
        schedule: schedule,
        expectedStudents: parseInt(expectedStudents) || 20,
        teacherId: teacherId || user?.uid || '',
      };

      const result = await createClassRecord(classData);

      Alert.alert(
        'Class Created!',
        `Join Code: ${result.joinCode}\n\nShare this code with students to join.`,
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (error) {
      console.error('Error creating class:', error);
      Alert.alert('Error', 'Failed to create class. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Minimal Floating Back Button */}
      <TouchableOpacity
        style={styles.floatingBackButton}
        onPress={() => navigation.goBack()}
        activeOpacity={0.7}
      >
        <ChevronLeft size={28} color={theme.primary} strokeWidth={2} />
      </TouchableOpacity>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >

        {/* Header Card */}
        <View
          style={[
            styles.headerCard,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              ...theme.shadows.md,
            }
          ]}
        >
          <View style={[styles.avatarLarge, { backgroundColor: theme.info + '15', borderColor: theme.info + '30' }]}>
            <Users size={32} color={theme.info} strokeWidth={2} />
          </View>
          <View style={styles.headerDetails}>
            <Text style={[styles.headerLabel, { color: theme.muted }]}>
              NEW CLASS
            </Text>
            <Text style={[styles.headerTitle, { color: theme.primary }]}>
              Create Class
            </Text>
            <Text style={[styles.headerSubtitle, { color: theme.muted }]}>
              Set up your new class
            </Text>
          </View>
        </View>

        {/* Class Information Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            CLASS INFORMATION
          </Text>
          <View style={[styles.formCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconContainer, { backgroundColor: theme.primary + '15' }]}>
                <BookOpen size={18} color={theme.primary} strokeWidth={2} />
              </View>
              <Text style={[styles.sectionTitle, { color: theme.primary }]}>
                Basic Details
              </Text>
            </View>

            <View style={styles.fieldGroup}>
              <CustomInput
                label="Class Name"
                value={name}
                onChangeText={setName}
                placeholder="e.g., Quran Level 1"
                error={errors.name}
                inputAccessoryViewID="done_accessory"
              />

              <CustomInput
                label="Description (Optional)"
                value={description}
                onChangeText={setDescription}
                placeholder="Brief description of the class..."
                multiline
                inputAccessoryViewID="done_accessory"
              />
            </View>
          </View>
        </View>

        {/* Schedule Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            SCHEDULE & SIZE
          </Text>
          <View style={[styles.formCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconContainer, { backgroundColor: theme.secondaryGreen + '15' }]}>
                <Calendar size={18} color={theme.secondaryGreen} strokeWidth={2} />
              </View>
              <Text style={[styles.sectionTitle, { color: theme.primary }]}>
                Settings
              </Text>
            </View>

            <View style={styles.fieldGroup}>
              <CustomPicker
                label="Schedule"
                value={schedule}
                options={SCHEDULE_OPTIONS}
                onValueChange={setSchedule}
                placeholder="Select schedule"
                error={errors.schedule}
              />

              <CustomPicker
                label="Assign Teacher (Optional)"
                value={teacherId}
                options={[
                  { value: '', label: 'No teacher assigned' },
                  ...teachers.map(t => ({ value: t.uid, label: t.name }))
                ]}
                onValueChange={setTeacherId}
                placeholder="Select teacher"
              />

              <CustomInput
                label="Expected Students"
                value={expectedStudents}
                onChangeText={setExpectedStudents}
                placeholder="20"
                keyboardType="number-pad"
                error={errors.expectedStudents}
                inputAccessoryViewID="done_accessory"
              />
            </View>
          </View>
        </View>

        {/* Info Card */}
        <View style={[styles.infoCard, { backgroundColor: theme.info + '10', borderLeftColor: theme.info }]}>
          <FileText size={16} color={theme.info} />
          <Text style={[styles.infoText, { color: theme.info }]}>
            A unique 6-character join code will be generated automatically.
          </Text>
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          style={[
            styles.submitButton,
            { backgroundColor: theme.secondaryGreen },
            submitting && styles.buttonDisabled
          ]}
          onPress={handleSubmit}
          disabled={submitting}
          activeOpacity={0.8}
        >
          {submitting ? (
            <ActivityIndicator size="small" color={theme.white} />
          ) : (
            <>
              <CheckCircle size={20} color={theme.white} strokeWidth={2.5} />
              <Text style={[styles.submitButtonText, { color: theme.white }]}>Create Class</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      <KeyboardDoneButton />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  contentContainer: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 40,
  },
  // Header Card
  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 24,
  },
  avatarLarge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  headerDetails: {
    flex: 1,
  },
  headerLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 4,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 14,
    fontWeight: '500',
  },
  // Section
  section: {
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  formCard: {
    padding: 16,
    borderRadius: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 10,
  },
  sectionIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.2,
    flex: 1,
  },
  fieldGroup: {
    gap: 14,
  },
  // Info Card
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    borderLeftWidth: 4,
    marginBottom: 20,
    gap: 10,
  },
  infoText: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 20,
    flex: 1,
  },
  // Submit Button
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 14,
    marginTop: 8,
    marginBottom: 8,
    gap: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  submitButtonText: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
