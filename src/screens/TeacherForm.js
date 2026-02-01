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
import { CustomInput } from '../components/form/CustomInput';
import { CustomPicker } from '../components/form/CustomPicker';
import { KeyboardDoneButton } from '../components/KeyboardDoneButton';
import { ChevronLeft, CheckCircle, UserPlus, User, Mail, Phone, BookOpen, Plus, Users } from 'lucide-react-native';
import { createTeacherAccount, getAllClasses, createClassRecord } from '../services/firebase.js';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../services/firebase.js';

export default function TeacherForm({ navigation }) {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);

  // Form fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [specialization, setSpecialization] = useState('');

  // Class assignment
  const [classOption, setClassOption] = useState('skip'); // 'existing', 'new', 'skip'
  const [selectedClassId, setSelectedClassId] = useState('');
  const [newClassName, setNewClassName] = useState('');
  const [newClassDescription, setNewClassDescription] = useState('');
  const [newClassSchedule, setNewClassSchedule] = useState('morning');
  const [newClassExpectedStudents, setNewClassExpectedStudents] = useState('20');

  // Classes list
  const [classes, setClasses] = useState([]);
  const [loadingClasses, setLoadingClasses] = useState(true);

  // Load classes on mount
  useEffect(() => {
    const loadClasses = async () => {
      try {
        const classesList = await getAllClasses();
        setClasses(classesList);
      } catch (error) {
        console.error('Error loading classes:', error);
      } finally {
        setLoadingClasses(false);
      }
    };
    loadClasses();
  }, []);

  // State
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const validateForm = () => {
    const newErrors = {};

    if (!firstName.trim()) {
      newErrors.firstName = 'First name is required';
    }
    if (!lastName.trim()) {
      newErrors.lastName = 'Last name is required';
    }
    if (!email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = 'Please enter a valid email';
    }

    // Phone is optional but if entered should be validated roughly
    if (phone.trim() && phone.replace(/\D/g, '').length < 10) {
      newErrors.phone = 'Please enter a valid phone number';
    }

    // Class assignment validation
    if (classOption === 'existing' && !selectedClassId) {
      newErrors.selectedClassId = 'Please select a class';
    }
    if (classOption === 'new' && !newClassName.trim()) {
      newErrors.newClassName = 'Please enter a class name';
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

      const teacherData = {
        name: `${firstName.trim()} ${lastName.trim()}`,
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        specialization: specialization.trim(),
        password: '123456', // Default password as requested
      };

      const result = await createTeacherAccount(teacherData);
      const teacherUid = result.uid;

      // Handle class assignment
      let classJoinCode = null;
      if (classOption === 'new') {
        // Create new class and assign teacher
        const classData = {
          name: newClassName.trim(),
          description: newClassDescription.trim(),
          schedule: newClassSchedule,
          expectedStudents: parseInt(newClassExpectedStudents) || 20,
          teacherId: teacherUid,
        };
        const classResult = await createClassRecord(classData);
        classJoinCode = classResult.joinCode;
      } else if (classOption === 'existing') {
        // Update existing class with teacher
        const selectedClass = classes.find(c => c.id === selectedClassId);
        if (selectedClass) {
          // Update class teacherId via firebase
          await updateDoc(doc(db, 'classes', selectedClassId), {
            teacherId: teacherUid,
          });
        }
      }

      let successMessage = `Teacher account created successfully!\n\nEmail: ${teacherData.email}\nPassword: ${teacherData.password}`;
      if (classOption === 'new') {
        successMessage += `\n\nClass "${newClassName}" created!\nJoin Code: ${classJoinCode}`;
      } else if (classOption === 'existing') {
        const className = classes.find(c => c.id === selectedClassId)?.name || 'class';
        successMessage += `\n\nAssigned to: ${className}`;
      }

      Alert.alert(
        'Success',
        successMessage,
        [
          { text: 'OK', onPress: () => navigation.goBack() }
        ]
      );
    } catch (error) {
      console.error('Error creating teacher:', error);
      let errorMessage = 'Failed to create teacher account. Please try again.';
      if (error.code === 'auth/email-already-in-use') {
        errorMessage = 'This email is already registered.';
      }
      Alert.alert('Error', errorMessage);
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
            <UserPlus size={32} color={theme.info} strokeWidth={2} />
          </View>
          <View style={styles.headerDetails}>
            <Text style={[styles.headerLabel, { color: theme.muted }]}>
              NEW STAFF
            </Text>
            <Text style={[styles.headerTitle, { color: theme.primary }]}>
              Add Teacher
            </Text>
            <Text style={[styles.headerSubtitle, { color: theme.muted }]}>
              Default password will be 123456
            </Text>
          </View>
        </View>

        {/* Account Information Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            ACCOUNT INFORMATION
          </Text>
          <View style={[styles.formCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconContainer, { backgroundColor: theme.primary + '15' }]}>
                <User size={18} color={theme.primary} strokeWidth={2} />
              </View>
              <Text style={[styles.sectionTitle, { color: theme.primary }]}>
                Personal Details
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
                label="Email Address"
                value={email}
                onChangeText={setEmail}
                placeholder="teacher@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                error={errors.email}
                inputAccessoryViewID="done_accessory"
              />
            </View>
          </View>
        </View>

        {/* Professional Info Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            PROFESSIONAL INFO
          </Text>
          <View style={[styles.formCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconContainer, { backgroundColor: theme.secondaryGreen + '15' }]}>
                <BookOpen size={18} color={theme.secondaryGreen} strokeWidth={2} />
              </View>
              <Text style={[styles.sectionTitle, { color: theme.primary }]}>
                Work Details
              </Text>
            </View>

            <View style={styles.fieldGroup}>
              <CustomInput
                label="Specialization (Optional)"
                value={specialization}
                onChangeText={setSpecialization}
                placeholder="e.g. Quran, Arabic, Islamic Studies"
                inputAccessoryViewID="done_accessory"
              />

              <View style={styles.phoneInputContainer}>
                <Text style={[styles.inputLabel, { color: theme.primary }]}>Phone Number (Optional)</Text>
                <View style={[styles.phoneInputWrapper, { backgroundColor: theme.background, borderColor: errors.phone ? theme.error : theme.border }]}>
                  <View style={[styles.phonePrefix, { borderRightColor: theme.border }]}>
                    <Phone size={18} color={theme.muted} />
                    <Text style={[styles.phonePrefixText, { color: theme.muted }]}>+1</Text>
                  </View>
                  <CustomInput
                    value={phone}
                    onChangeText={(text) => {
                      // Simple formatter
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
                      setPhone(formatted);
                    }}
                    placeholder="(555) 123-4567"
                    keyboardType="phone-pad"
                    containerStyle={styles.phoneInputField}
                    inputStyle={styles.phoneInputText}
                    inputAccessoryViewID="done_accessory"
                  />
                </View>
                {errors.phone && (
                  <Text style={[styles.errorText, { color: theme.error }]}>{errors.phone}</Text>
                )}
              </View>
            </View>
          </View>
        </View>

        {/* Class Assignment Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>CLASS ASSIGNMENT (OPTIONAL)</Text>
          <View style={[styles.formCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconContainer, { backgroundColor: theme.info + '15' }]}>
                <Users size={18} color={theme.info} strokeWidth={2} />
              </View>
              <Text style={[styles.sectionTitle, { color: theme.primary }]}>Assign to Class</Text>
            </View>

            <View style={styles.fieldGroup}>
              <CustomPicker
                label="Class Assignment"
                value={classOption}
                options={[
                  { value: 'skip', label: 'Skip for now' },
                  { value: 'existing', label: 'Assign to existing class' },
                  { value: 'new', label: 'Create new class' },
                ]}
                onValueChange={setClassOption}
              />

              {classOption === 'existing' && (
                <CustomPicker
                  label="Select Class"
                  value={selectedClassId}
                  options={classes.map(c => ({ value: c.id, label: c.name }))}
                  onValueChange={setSelectedClassId}
                  placeholder="Choose a class"
                  error={errors.selectedClassId}
                />
              )}

              {classOption === 'new' && (
                <>
                  <View style={[styles.newClassHeader, { backgroundColor: theme.primary + '08', borderColor: theme.primary + '20' }]}>
                    <Plus size={16} color={theme.primary} />
                    <Text style={[styles.newClassHeaderText, { color: theme.primary }]}>New Class Details</Text>
                  </View>

                  <CustomInput
                    label="Class Name"
                    value={newClassName}
                    onChangeText={setNewClassName}
                    placeholder="e.g., Quran Level 1"
                    error={errors.newClassName}
                    inputAccessoryViewID="done_accessory"
                  />

                  <CustomInput
                    label="Description (Optional)"
                    value={newClassDescription}
                    onChangeText={setNewClassDescription}
                    placeholder="Brief description..."
                    multiline
                    inputAccessoryViewID="done_accessory"
                  />

                  <CustomPicker
                    label="Schedule"
                    value={newClassSchedule}
                    options={[
                      { value: 'morning', label: 'Morning' },
                      { value: 'afternoon', label: 'Afternoon' },
                      { value: 'weekend', label: 'Weekend' },
                    ]}
                    onValueChange={setNewClassSchedule}
                  />

                  <CustomInput
                    label="Expected Students"
                    value={newClassExpectedStudents}
                    onChangeText={setNewClassExpectedStudents}
                    placeholder="20"
                    keyboardType="number-pad"
                    inputAccessoryViewID="done_accessory"
                  />
                </>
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
              <Text style={[styles.submitButtonText, { color: theme.white }]}>Create Teacher Account</Text>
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
  // New Class Header
  newClassHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
    marginBottom: 8,
  },
  newClassHeaderText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
