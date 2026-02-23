import React, { useState, useEffect, useContext } from 'react';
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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CustomPicker } from '../components/form/CustomPicker';
import { CustomInput } from '../components/form/CustomInput';
import { KeyboardDoneButton } from '../components/KeyboardDoneButton';
import { User, ChevronLeft, CheckCircle, UserPlus, BookOpen, Phone, Users, Info } from 'lucide-react-native';
import { createStudentRecord, getTeacherClasses, getAllClasses, getStudentsByPhone } from '../services/firebase.js';

const STUDY_TYPES = [
  { value: 'Quran', label: 'Quran' },
  { value: 'Arabic', label: 'Arabic' },
  { value: 'Both', label: 'Both (Quran & Arabic)' },
];

const SCHEDULE_OPTIONS = [
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
];

const GENDER_OPTIONS = [
  { value: 'Male', label: 'Male' },
  { value: 'Female', label: 'Female' },
];

export default function StudentForm({ navigation }) {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);

  // Form fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [age, setAge] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [studyType, setStudyType] = useState('Quran');
  const [schedule, setSchedule] = useState('morning');
  const [gender, setGender] = useState('Male');
  const [selectedClassId, setSelectedClassId] = useState('');

  // State
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Existing family detection
  const [existingFamily, setExistingFamily] = useState(null);
  const [checkingPhone, setCheckingPhone] = useState(false);

  useEffect(() => {
    loadClasses();
  }, []);

  const loadClasses = async () => {
    try {
      setLoading(true);
      if (user?.type === 'teacher') {
        const teacherClasses = await getTeacherClasses(user.uid);
        setClasses(teacherClasses);
        // Auto-select first class if available
        if (teacherClasses.length > 0) {
          setSelectedClassId(teacherClasses[0].id);
        }
      } else if (user?.type === 'admin') {
        // Admin sees all classes
        const allClasses = await getAllClasses();
        setClasses(allClasses);
      }
    } catch (error) {
      console.error('Error loading classes:', error);
    } finally {
      setLoading(false);
    }
  };

  // Debounced phone number check
  useEffect(() => {
    const digits = parentPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      setExistingFamily(null);
      return;
    }

    setCheckingPhone(true);
    const timer = setTimeout(async () => {
      try {
        const matches = await getStudentsByPhone(digits);
        if (matches.length > 0) {
          setExistingFamily({
            familyCode: matches[0].familyCode,
            parentName: matches[0].parentName,
            students: matches.map(m => m.name),
          });
        } else {
          setExistingFamily(null);
        }
      } catch (e) {
        setExistingFamily(null);
      } finally {
        setCheckingPhone(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [parentPhone]);

  const validateForm = () => {
    const newErrors = {};

    if (!firstName.trim()) {
      newErrors.firstName = 'First name is required';
    }
    if (!lastName.trim()) {
      newErrors.lastName = 'Last name is required';
    }
    if (!age.trim()) {
      newErrors.age = 'Age is required';
    } else if (isNaN(parseInt(age)) || parseInt(age) < 1 || parseInt(age) > 100) {
      newErrors.age = 'Please enter a valid age';
    }
    if (!studyType) {
      newErrors.studyType = 'Please select a study type';
    }
    if (!parentPhone.trim()) {
      newErrors.parentPhone = 'Phone number is required';
    } else {
      // Extract only digits
      const digitsOnly = parentPhone.replace(/\D/g, '');
      if (digitsOnly.length < 10) {
        newErrors.parentPhone = 'Please enter a valid 10-digit phone number';
      }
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

      // If no parent name provided, use last name
      const finalParentName = parentName.trim() || lastName.trim();

      // Generate family code from full phone digits
      const phoneDigits = parentPhone.replace(/\D/g, '');
      const familyCode = phoneDigits;

      // Get teacher ID from the selected class if possible
      const selectedClass = classes.find(c => c.id === selectedClassId);
      const assignedTeacherId = selectedClass?.teacherId || (user?.type === 'teacher' ? user?.uid : '');

      const studentData = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        age: parseInt(age),
        parentName: finalParentName,
        parentPhone: parentPhone.trim(),
        studyType: studyType,
        schedule: schedule,
        gender: gender,
        classId: selectedClassId || '',
        teacherId: assignedTeacherId,
        familyCode: familyCode,
      };

      await createStudentRecord(studentData);

      // Clear students cache so the new student appears in StudentsTab
      if (user?.uid) {
        await AsyncStorage.removeItem(`@students_cache_${user.uid}`);
        await AsyncStorage.removeItem(`@students_cache_timestamp_${user.uid}`);
      }

      Alert.alert('Success', 'Student added successfully!', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    } catch (error) {
      console.error('Error creating student:', error);
      Alert.alert('Error', 'Failed to add student. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Generate class options for picker
  const classOptions = classes.map(c => ({
    value: c.id,
    label: c.name || c.className || 'Unnamed Class',
  }));

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.accent} />
        </View>
      </SafeAreaView>
    );
  }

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
          <View style={[styles.avatarLarge, { backgroundColor: theme.secondaryGreen + '15', borderColor: theme.secondaryGreen + '30' }]}>
            <UserPlus size={32} color={theme.secondaryGreen} strokeWidth={2} />
          </View>
          <View style={styles.headerDetails}>
            <Text style={[styles.headerLabel, { color: theme.muted }]}>
              NEW STUDENT
            </Text>
            <Text style={[styles.headerTitle, { color: theme.primary }]}>
              Add Student
            </Text>
            <Text style={[styles.headerSubtitle, { color: theme.muted }]}>
              Fill in the details below
            </Text>
          </View>
        </View>

        {/* Personal Information Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            PERSONAL INFORMATION
          </Text>
          <View style={[styles.formCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconContainer, { backgroundColor: theme.primary + '15' }]}>
                <User size={18} color={theme.primary} strokeWidth={2} />
              </View>
              <Text style={[styles.sectionTitle, { color: theme.primary }]}>
                Student Details
              </Text>
            </View>

            <View style={styles.fieldGroup}>
              <CustomInput
                label="First Name"
                value={firstName}
                onChangeText={setFirstName}
                placeholder="Enter first name"
                error={errors.firstName}
                inputAccessoryViewID="done_accessory"
              />

              <CustomInput
                label="Last Name"
                value={lastName}
                onChangeText={setLastName}
                placeholder="Enter last name"
                error={errors.lastName}
                inputAccessoryViewID="done_accessory"
              />

              <CustomInput
                label="Age"
                value={age}
                onChangeText={setAge}
                placeholder="Enter age"
                keyboardType="number-pad"
                error={errors.age}
                inputAccessoryViewID="done_accessory"
              />
            </View>
          </View>
        </View>

        {/* Parent/Guardian Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            PARENT / GUARDIAN
          </Text>
          <View style={[styles.formCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconContainer, { backgroundColor: theme.info + '15' }]}>
                <Users size={18} color={theme.info} strokeWidth={2} />
              </View>
              <Text style={[styles.sectionTitle, { color: theme.primary }]}>
                Contact Information
              </Text>
            </View>

            <View style={styles.fieldGroup}>
              <CustomInput
                label="Parent Name (Optional)"
                value={parentName}
                onChangeText={setParentName}
                placeholder={`Defaults to "${lastName || 'last name'}"`}
                inputAccessoryViewID="done_accessory"
              />

              <View style={styles.phoneInputContainer}>
                <Text style={[styles.inputLabel, { color: theme.primary }]}>Phone Number *</Text>
                <View style={[styles.phoneInputWrapper, { backgroundColor: theme.background, borderColor: errors.parentPhone ? theme.error : theme.border }]}>
                  <View style={[styles.phonePrefix, { borderRightColor: theme.border }]}>
                    <Phone size={18} color={theme.muted} />
                    <Text style={[styles.phonePrefixText, { color: theme.muted }]}>+1</Text>
                  </View>
                  <CustomInput
                    value={parentPhone}
                    onChangeText={(text) => {
                      // Format as user types: (XXX) XXX-XXXX
                      const digits = text.replace(/\D/g, '').slice(0, 10);
                      let formatted = '';
                      if (digits.length > 0) {
                        formatted = '(' + digits.slice(0, 3);
                        if (digits.length > 3) {
                          formatted += ') ' + digits.slice(3, 6);
                        }
                        if (digits.length > 6) {
                          formatted += '-' + digits.slice(6, 10);
                        }
                      }
                      setParentPhone(formatted);
                    }}
                    placeholder="(555) 123-4567"
                    keyboardType="phone-pad"
                    containerStyle={styles.phoneInputField}
                    inputStyle={styles.phoneInputText}
                    inputAccessoryViewID="done_accessory"
                  />
                </View>
                {errors.parentPhone && (
                  <Text style={[styles.errorText, { color: theme.error }]}>{errors.parentPhone}</Text>
                )}
                <Text style={[styles.helperText, { color: theme.muted }]}>
                  Phone number will be used as family login code
                </Text>

                {/* Existing family detection prompt */}
                {checkingPhone && (
                  <View style={[styles.familyPrompt, { backgroundColor: theme.info + '10', borderColor: theme.info + '30' }]}>
                    <ActivityIndicator size="small" color={theme.info} />
                    <Text style={[styles.familyPromptText, { color: theme.muted }]}>Checking...</Text>
                  </View>
                )}
                {!checkingPhone && existingFamily && (
                  <View style={[styles.familyPrompt, { backgroundColor: theme.info + '10', borderColor: theme.info + '30' }]}>
                    <Info size={16} color={theme.info} />
                    <View style={styles.familyPromptContent}>
                      <Text style={[styles.familyPromptText, { color: theme.primary }]}>
                        This number belongs to <Text style={{ fontWeight: '700' }}>{existingFamily.parentName || 'a family'}</Text> (code: {existingFamily.familyCode})
                      </Text>
                      <Text style={[styles.familyPromptSub, { color: theme.muted }]}>
                        Existing: {existingFamily.students.join(', ')}
                      </Text>
                      <Text style={[styles.familyPromptSub, { color: theme.info }]}>
                        This student will be added to the same family.
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            </View>
          </View>
        </View>

        {/* Study Information Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            STUDY INFORMATION
          </Text>
          <View style={[styles.formCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconContainer, { backgroundColor: theme.secondaryGreen + '15' }]}>
                <BookOpen size={18} color={theme.secondaryGreen} strokeWidth={2} />
              </View>
              <Text style={[styles.sectionTitle, { color: theme.primary }]}>
                Program Details
              </Text>
            </View>

            <View style={styles.fieldGroup}>
              <CustomPicker
                label="Study Type"
                value={studyType}
                options={STUDY_TYPES}
                onValueChange={setStudyType}
                placeholder="Select study type"
                error={errors.studyType}
              />

              <CustomPicker
                label="Schedule"
                value={schedule}
                options={SCHEDULE_OPTIONS}
                onValueChange={setSchedule}
                placeholder="Select schedule"
              />

              <CustomPicker
                label="Gender"
                value={gender}
                options={GENDER_OPTIONS}
                onValueChange={setGender}
                placeholder="Select gender"
              />

              {classOptions.length > 0 && (
                <CustomPicker
                  label="Assign to Class"
                  value={selectedClassId}
                  options={classOptions}
                  onValueChange={setSelectedClassId}
                  placeholder="Select a class"
                />
              )}
            </View>
          </View>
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
              <Text style={[styles.submitButtonText, { color: theme.white }]}>Add Student</Text>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
    padding: 14,
    borderRadius: 12,
    borderLeftWidth: 4,
    marginBottom: 20,
  },
  infoText: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 20,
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
  // Phone Input
  phoneInputContainer: {
    marginTop: 4,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  phoneInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
    overflow: 'hidden',
  },
  phonePrefix: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRightWidth: 1,
    gap: 6,
  },
  phonePrefixText: {
    fontSize: 15,
    fontWeight: '600',
  },
  phoneInputField: {
    flex: 1,
    marginBottom: 0,
  },
  phoneInputText: {
    borderWidth: 0,
    paddingLeft: 12,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 6,
  },
  helperText: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 6,
    fontStyle: 'italic',
  },
  // Family detection prompt
  familyPrompt: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    gap: 10,
  },
  familyPromptContent: {
    flex: 1,
  },
  familyPromptText: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
  familyPromptSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
    lineHeight: 17,
  },
});
