import React, { useState, useEffect, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User, Phone, BookOpen, CheckCircle } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import AlrahmaHeader from '../components/AlrahmaHeader';
import {
  FormCard,
  FormField,
  FormPhoneInput,
  FormSelect,
  FormSubmitButton,
} from '../components/form/FormPrimitives';
import {
  createStudentRecord,
  getTeacherClasses,
  getAllClasses,
  getStudentsByPhone,
} from '../services/firebase.js';
import { fonts } from '../theme';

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

const formatPhoneInput = (text) => {
  const digits = text.replace(/\D/g, '').slice(0, 10);
  let out = '';
  if (digits.length > 0) {
    out = '(' + digits.slice(0, 3);
    if (digits.length > 3) out += ') ' + digits.slice(3, 6);
    if (digits.length > 6) out += '-' + digits.slice(6, 10);
  }
  return out;
};

export default function StudentForm({ navigation }) {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [age, setAge] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [studyType, setStudyType] = useState('Quran');
  const [schedule, setSchedule] = useState('morning');
  const [gender, setGender] = useState('Male');
  const [selectedClassId, setSelectedClassId] = useState('');

  const [classes, setClasses] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [existingFamily, setExistingFamily] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        if (user?.type === 'teacher') {
          const teacherClasses = await getTeacherClasses(user.uid);
          setClasses(teacherClasses);
          if (teacherClasses.length > 0) setSelectedClassId(teacherClasses[0].id);
        } else if (user?.type === 'admin') {
          const allClasses = await getAllClasses();
          setClasses(allClasses);
        }
      } catch (e) {
        console.error('Error loading classes:', e);
      }
    })();
  }, [user]);

  useEffect(() => {
    const digits = parentPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      setExistingFamily(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const matches = await getStudentsByPhone(digits);
        if (matches.length > 0) {
          setExistingFamily({
            familyCode: matches[0].familyCode,
            parentName: matches[0].parentName,
            students: matches.map((m) => m.name),
          });
        } else {
          setExistingFamily(null);
        }
      } catch {
        setExistingFamily(null);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [parentPhone]);

  const validateForm = () => {
    const newErrors = {};
    if (!firstName.trim()) newErrors.firstName = 'First name is required';
    if (!lastName.trim()) newErrors.lastName = 'Last name is required';
    if (age.trim() && (isNaN(parseInt(age, 10)) || parseInt(age, 10) < 1 || parseInt(age, 10) > 100)) {
      newErrors.age = 'Please enter a valid age';
    }
    const digits = parentPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      newErrors.parentPhone = 'Please enter a valid 10-digit phone number';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      Alert.alert('Check required fields', 'Please fill in all fields marked with *.');
      return;
    }
    try {
      setSubmitting(true);
      const digits = parentPhone.replace(/\D/g, '');
      const studentData = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        name: `${firstName.trim()} ${lastName.trim()}`.trim(),
        age: age.trim() ? parseInt(age, 10) : '',
        parentName: parentName.trim() || lastName.trim(),
        parentPhone: parentPhone.trim(),
        familyCode: digits,
        studyType,
        schedule,
        gender,
        classId: selectedClassId || '',
        teacherId: user?.type === 'teacher' ? user.uid : '',
        status: 'active',
      };

      await createStudentRecord(studentData);
      if (user?.uid) {
        await AsyncStorage.multiRemove([
          `@students_cache_${user.uid}`,
          `@students_cache_timestamp_${user.uid}`,
        ]);
      }

      Alert.alert('Student added', `${studentData.name} has been enrolled.`, [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      console.error('Error creating student:', error);
      Alert.alert('Error', error.message || 'Failed to add student. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const classOptions = classes.map((c) => ({ value: c.id, label: c.name }));

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <AlrahmaHeader
            title="Add student"
            subtitle="Fields marked * are required"
            titleSize={28}
            logoSize={54}
            showBack
            onBack={() => navigation.goBack()}
          />

          {/* Section 1: Student details (Navy badge — Board 13) */}
          <FormCard
            title="Student details"
            icon={<User size={20} color={theme.navy} strokeWidth={1.8} />}
            iconBg={theme.navySoft}
          >
            <FormField
              label="First name"
              required
              value={firstName}
              onChangeText={(t) => {
                setFirstName(t);
                setErrors((p) => ({ ...p, firstName: null }));
              }}
              placeholder="Enter first name"
              error={errors.firstName}
            />
            <FormField
              label="Last name"
              required
              value={lastName}
              onChangeText={(t) => {
                setLastName(t);
                setErrors((p) => ({ ...p, lastName: null }));
              }}
              placeholder="Enter last name"
              error={errors.lastName}
            />
            <FormField
              label="Age"
              value={age}
              onChangeText={(t) => {
                setAge(t.replace(/\D/g, ''));
                setErrors((p) => ({ ...p, age: null }));
              }}
              placeholder="Enter age"
              keyboardType="number-pad"
              error={errors.age}
            />
          </FormCard>

          {/* Section 2: Parent or guardian (Gold badge — Board 13) */}
          <FormCard
            title="Parent or guardian"
            icon={<Phone size={20} color={theme.goldText} strokeWidth={1.8} />}
            iconBg={theme.goldSoft}
          >
            <FormField
              label="Parent name (optional)"
              value={parentName}
              onChangeText={setParentName}
              placeholder="Uses the last name if blank"
            />
            <FormPhoneInput
              label="Phone number"
              required
              value={parentPhone}
              onChangeText={(t) => {
                setParentPhone(formatPhoneInput(t));
                setErrors((p) => ({ ...p, parentPhone: null }));
              }}
              placeholder="(555) 123-4567"
              error={errors.parentPhone}
              hint="The family uses this number to log in."
            />
            {existingFamily ? (
              <View style={[styles.familyBanner, { backgroundColor: theme.greenSoft }]}>
                <CheckCircle size={16} color={theme.green} />
                <Text style={[styles.familyText, { color: theme.green }]}>
                  Existing family found ({existingFamily.parentName}):{' '}
                  {existingFamily.students.join(', ')}
                </Text>
              </View>
            ) : null}
          </FormCard>

          {/* Section 3: Program details (Green badge — Board 13) */}
          <FormCard
            title="Program details"
            icon={<BookOpen size={20} color={theme.green} strokeWidth={1.8} />}
            iconBg={theme.greenSoft}
          >
            <FormSelect
              label="Study type"
              value={studyType}
              options={STUDY_TYPES}
              onValueChange={setStudyType}
            />
            <FormSelect
              label="Schedule"
              value={schedule}
              options={SCHEDULE_OPTIONS}
              onValueChange={setSchedule}
            />
            <FormSelect
              label="Gender"
              value={gender}
              options={GENDER_OPTIONS}
              onValueChange={setGender}
            />
            {classOptions.length > 0 ? (
              <FormSelect
                label="Class"
                value={selectedClassId}
                options={classOptions}
                onValueChange={setSelectedClassId}
                placeholder="Choose a class"
              />
            ) : null}
          </FormCard>

          <FormSubmitButton
            label="Add student"
            onPress={handleSubmit}
            loading={submitting}
          />
          <View style={{ height: 24 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 12,
  },
  familyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
  },
  familyText: {
    flex: 1,
    fontFamily: fonts.semiBold,
    fontSize: 12.5,
  },
});
