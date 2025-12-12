import React, { useState, useRef } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert, KeyboardAvoidingView, Platform, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { addDoc, collection, updateDoc, doc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import FormInput from '../components/FormInput';
import FormSection from '../components/FormSection';
import FormDropdown from '../components/FormDropdown';
import SubmitButton from '../components/SubmitButton';
import PageHeader from '../components/PageHeader';
import LogoHeader from '../components/LogoHeader';

const CreateStudent = ({ route, navigation }) => {
  const { classId, className } = route.params;
  const { theme } = useTheme();
  // Ensure auth.currentUser exists before accessing email
  const teacherId = auth.currentUser ? auth.currentUser.email : null;

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState(''); // State for Gender
  const [parentPhone, setParentPhone] = useState('');
  const [familyCode, setFamilyCode] = useState('');
  const [schedule, setSchedule] = useState('');
  const [studyType, setStudyType] = useState(''); // State for Study Type ('Quran' or 'Arabic')
  const [hasCompletedArabic, setHasCompletedArabic] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errors, setErrors] = useState({});

  // Form refs for keyboard navigation
  const ageRef = useRef(null);
  const phoneRef = useRef(null);
  const familyCodeRef = useRef(null);
  const scheduleRef = useRef(null);

  // Validation function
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
    } else if (isNaN(age) || parseInt(age) < 3 || parseInt(age) > 18) {
      newErrors.age = 'Please enter a valid age (3-18)';
    }

    if (!gender) {
      newErrors.gender = 'Please select a gender';
    }

    if (!familyCode.trim()) {
      newErrors.familyCode = 'Family code is required';
    } else if (familyCode.trim().length < 3) {
      newErrors.familyCode = 'Family code must be at least 3 characters';
    }

    if (parentPhone && !/^\d{10,15}$/.test(parentPhone.replace(/\D/g, ''))) {
      newErrors.parentPhone = 'Please enter a valid phone number';
    }

    if (!hasCompletedArabic && !studyType) {
      newErrors.studyType = 'Please select a study type';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      return;
    }

    if (!teacherId) {
      Alert.alert('Authentication Error', 'Teacher ID not found. Please ensure you are logged in.');
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      // If student has completed Arabic, automatically set studyType to Quran
      const finalStudyType = hasCompletedArabic ? 'Quran' : (studyType || 'Arabic');

      const fullName = `${firstName.trim()}${lastName.trim() ? ' ' : ''}${lastName.trim()}`;
      const newStudent = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        name: fullName,
        age: parseInt(age),
        gender,
        parentPhone: parentPhone.replace(/\D/g, ''),
        familyCode: familyCode.trim().toUpperCase(),
        schedule: schedule.trim() || '',
        classId,
        className,
        teacherId,
        studyType: finalStudyType,
        hasCompletedArabic,
        arabicProgress: hasCompletedArabic ? {
          letters: 'complete',
          harakat: 'complete',
          joiningLetters: 'complete',
          words: 'complete',
          sentences: 'complete',
          tajweedRules: {
            idghaamWithGhunnah: true,
            idghaamWithoutGhunnah: true,
            ikhfa: true,
            ithhaar: true,
            iqlab: true
          }
        } : {
          letters: 'notStarted',
          harakat: 'notStarted',
          joiningLetters: 'notStarted',
          words: 'notStarted',
          sentences: 'notStarted',
          tajweedRules: {
            idghaamWithGhunnah: false,
            idghaamWithoutGhunnah: false,
            ikhfa: false,
            ithhaar: false,
            iqlab: false
          }
        },
        quranMemorization: [],
        attendance: {},
        behavior: [],
        teacherComments: [],
        createdAt: new Date().toISOString(),
      };

      // Add student to the 'students' collection
      const docRef = await addDoc(collection(db, 'students'), newStudent);

      // Update the class document with the new student's ID
      const classRef = doc(db, 'classes', classId);
      await updateDoc(classRef, {
        students: [...(route.params.students || []), docRef.id]
      });

      setSuccess(true);
      
      // Navigate back after success animation
      setTimeout(() => {
        navigation.goBack();
      }, 1500);

    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to create student');
    } finally {
      setLoading(false);
    }
  };

  // Form options data
  const genderOptions = [
    { label: 'Male', value: 'male' },
    { label: 'Female', value: 'female' }
  ];

  const studyTypeOptions = [
    { label: 'Arabic Learning', value: 'Arabic' },
    { label: 'Quran Memorization', value: 'Quran' }
  ];

  const styles = StyleSheet.create({
    container: {
      backgroundColor: theme.background,
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      paddingBottom: 100,
    },
    form: {
      paddingHorizontal: 20,
    },
    completionToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.card,
      padding: 16,
      borderRadius: 20,
      marginBottom: 20,
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 2,
    },
    toggleContent: {
      flex: 1,
      marginRight: 12,
    },
    toggleTitle: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginBottom: 4,
    },
    toggleSubtitle: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      lineHeight: 18,
    },
    toggleButton: {
      width: 44,
      height: 24,
      borderRadius: 14,
      backgroundColor: theme.border,
      justifyContent: 'center',
      paddingHorizontal: 2,
    },
    toggleButtonActive: {
      backgroundColor: theme.secondaryGreen,
    },
    toggleCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: theme.card,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.2,
      shadowRadius: 2,
      elevation: 2,
    },
    toggleCircleActive: {
      transform: [{ translateX: 20 }],
    },
    buttonContainer: {
      paddingHorizontal: 20,
      paddingBottom: 20,
      marginTop: 20,
    },
  });

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <PageHeader 
        title="Add Student"
        onBack={() => navigation.goBack()}
      />

      <ScrollView 
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <LogoHeader 
          title="MKZ Islamic Academy"
          subtitle="Creating Tomorrow's Islamic Leaders"
          logoSize={100}
        />

        <View style={styles.form}>
          {/* Basic Information Section */}
          <FormSection 
            title="Basic Information" 
            subtitle="Essential details about the student"
            icon="account-circle"
          >
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <FormInput
                  label="First Name"
                  value={firstName}
                  onChangeText={setFirstName}
                  error={errors.firstName}
                  hint="First name"
                  leftIcon="account"
                  required
                  validationIcon
                  autoCapitalize="words"
                  returnKeyType="next"
                />
              </View>
              <View style={{ flex: 1 }}>
                <FormInput
                  label="Last Name"
                  value={lastName}
                  onChangeText={setLastName}
                  error={errors.lastName}
                  hint="Last name"
                  leftIcon="account"
                  required
                  validationIcon
                  autoCapitalize="words"
                  returnKeyType="next"
                  onSubmitEditing={() => ageRef.current?.focus()}
                />
              </View>
            </View>

            <FormInput
              ref={ageRef}
              label="Age"
              value={age}
              onChangeText={setAge}
              error={errors.age}
              hint="Student's age (3-18 years)"
              leftIcon="calendar"
              keyboardType="numeric"
              required
              validationIcon
              maxLength={2}
              returnKeyType="next"
              onSubmitEditing={() => phoneRef.current?.focus()}
            />

            <FormDropdown
              label="Gender"
              value={gender ? { label: gender, value: gender.toLowerCase() } : null}
              onSelect={(option) => setGender(option.label)}
              options={genderOptions}
              error={errors.gender}
              hint="Select the student's gender"
              leftIcon="human-male-female"
              required
            />
          </FormSection>

          {/* Contact Information Section */}
          <FormSection 
            title="Contact Information" 
            subtitle="Family contact details and identification"
            icon="phone"
          >
            <FormInput
              ref={phoneRef}
              label="Parent Phone"
              value={parentPhone}
              onChangeText={setParentPhone}
              error={errors.parentPhone}
              hint="*Required - Parent or guardian contact number"
              leftIcon="phone"
              required
              keyboardType="phone-pad"
              returnKeyType="next"
              onSubmitEditing={() => familyCodeRef.current?.focus()}
            />

            <FormInput
              ref={familyCodeRef}
              label="Family Code"
              value={familyCode}
              onChangeText={setFamilyCode}
              error={errors.familyCode}
              hint="Use the last 4 digits of the parent's phone number"
              leftIcon="card-text"
              autoCapitalize="characters"
              required
              validationIcon
              returnKeyType="next"
              onSubmitEditing={() => scheduleRef.current?.focus()}
            />

            <FormInput
              ref={scheduleRef}
              label="Schedule"
              value={schedule}
              onChangeText={setSchedule}
              hint="Class timing (e.g., Mon/Wed 4pm, Daily 9am)"
              leftIcon="clock"
              returnKeyType="done"
            />
          </FormSection>

          {/* Learning Path Section */}
          <FormSection 
            title="Learning Path" 
            subtitle="Student's current Arabic and Quran study level"
            icon="book-open-variant"
          >
            {/* Arabic Completion Toggle */}
            <TouchableOpacity
              style={styles.completionToggle}
              onPress={() => setHasCompletedArabic(!hasCompletedArabic)}
              activeOpacity={0.8}
            >
              <View style={styles.toggleContent}>
                <Text style={styles.toggleTitle}>Arabic Learning Complete</Text>
                <Text style={styles.toggleSubtitle}>
                  Has the student already mastered Arabic reading and writing?
                </Text>
              </View>
              
              <View style={[styles.toggleButton, hasCompletedArabic && styles.toggleButtonActive]}>
                <View style={[
                  styles.toggleCircle, 
                  hasCompletedArabic && styles.toggleCircleActive
                ]} />
              </View>
            </TouchableOpacity>

            {/* Study Type Selection - Only show if Arabic not completed */}
            {!hasCompletedArabic && (
              <FormDropdown
                label="Study Focus"
                value={studyType ? studyTypeOptions.find(opt => opt.value === studyType) : null}
                onSelect={(option) => setStudyType(option.value)}
                options={studyTypeOptions}
                error={errors.studyType}
                hint="Choose the primary area of study for this student"
                leftIcon="book-education"
                required
              />
            )}

            {hasCompletedArabic && (
              <View style={[styles.completionToggle, { backgroundColor: theme.success + '10', borderWidth: 1, borderColor: theme.success + '30' }]}>
                <MaterialCommunityIcons name="check-circle" size={24} color={theme.success} />
                <View style={[styles.toggleContent, { marginLeft: 12 }]}>
                  <Text style={[styles.toggleTitle, { color: theme.success }]}>Ready for Quran</Text>
                  <Text style={styles.toggleSubtitle}>
                    This student will automatically be enrolled in Quran memorization
                  </Text>
                </View>
              </View>
            )}
          </FormSection>
        </View>
      </ScrollView>

      {/* Submit Button */}
      <View style={styles.buttonContainer}>
        <SubmitButton
          title="Create Student"
          onPress={handleSubmit}
          loading={loading}
          success={success}
          icon="account-plus"
          size="large"
          gradient
        />
      </View>
    </KeyboardAvoidingView>
  );
};

export default CreateStudent;
