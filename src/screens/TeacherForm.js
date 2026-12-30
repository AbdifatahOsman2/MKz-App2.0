import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { User, BookOpen, GraduationCap } from 'lucide-react-native';
import { doc } from 'firebase/firestore';
import { updateDoc } from '../services/firestoreWrites';
import { useTheme } from '../context/ThemeContext';
import AlrahmaHeader from '../components/AlrahmaHeader';
import {
  FormCard,
  FormField,
  FormPhoneInput,
  FormSelect,
  FormSubmitButton,
} from '../components/form/FormPrimitives';
import { db, createTeacherAccount, getAllClasses } from '../services/firebase.js';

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

export default function TeacherForm({ navigation }) {
  const { theme } = useTheme();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [classes, setClasses] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const list = await getAllClasses();
        setClasses(list || []);
      } catch (e) {
        console.error('Error loading classes:', e);
      }
    })();
  }, []);

  const validateForm = () => {
    const newErrors = {};
    if (!firstName.trim()) newErrors.firstName = 'First name is required';
    if (!lastName.trim()) newErrors.lastName = 'Last name is required';
    if (!email.trim()) {
      newErrors.email = 'Email address is required';
    } else if (!/\S+@\S+\.\S+/.test(email.trim())) {
      newErrors.email = 'Please enter a valid email';
    }
    if (phone.trim() && phone.replace(/\D/g, '').length < 10) {
      newErrors.phone = 'Please enter a valid 10-digit phone number';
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
      const teacherData = {
        name: `${firstName.trim()} ${lastName.trim()}`,
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        specialization: specialization.trim(),
        password: '123456',
      };
      const result = await createTeacherAccount(teacherData);

      if (selectedClassId) {
        await updateDoc(doc(db, 'classes', selectedClassId), {
          teacherId: result.uid,
        });
      }

      const assignedName = classes.find((c) => c.id === selectedClassId)?.name;
      Alert.alert(
        'Teacher account created',
        `Email: ${teacherData.email}\nDefault password: 123456${
          assignedName ? `\n\nAssigned to: ${assignedName}` : ''
        }`,
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (error) {
      console.error('Error creating teacher:', error);
      Alert.alert('Error', error.message || 'Failed to create teacher account.');
    } finally {
      setSubmitting(false);
    }
  };

  const classOptions = [
    { value: '', label: 'Skip for now' },
    ...classes.map((c) => ({ value: c.id, label: c.name })),
  ];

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
            title="Add teacher"
            subtitle="Fields marked * are required"
            titleSize={28}
            logoSize={54}
            showBack
            onBack={() => navigation.goBack()}
          />

          {/* Section 1: Personal details (Navy badge — Board 26) */}
          <FormCard
            title="Personal details"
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
              label="Email address"
              required
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                setErrors((p) => ({ ...p, email: null }));
              }}
              placeholder="teacher@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              error={errors.email}
              hint="Default password is 123456."
            />
          </FormCard>

          {/* Section 2: Work details (Green badge — Board 26) */}
          <FormCard
            title="Work details"
            icon={<BookOpen size={20} color={theme.green} strokeWidth={1.8} />}
            iconBg={theme.greenSoft}
          >
            <FormField
              label="Specialization (optional)"
              value={specialization}
              onChangeText={setSpecialization}
              placeholder="e.g. Quran, Arabic, Islamic Studies"
            />
            <FormPhoneInput
              label="Phone number (optional)"
              value={phone}
              onChangeText={(t) => {
                setPhone(formatPhoneInput(t));
                setErrors((p) => ({ ...p, phone: null }));
              }}
              placeholder="(555) 123-4567"
              error={errors.phone}
            />
          </FormCard>

          {/* Section 3: Class assignment (Gold badge — Board 26) */}
          <FormCard
            title="Class assignment"
            icon={<GraduationCap size={20} color={theme.goldText} strokeWidth={1.8} />}
            iconBg={theme.goldSoft}
          >
            <FormSelect
              label="Class (optional)"
              value={selectedClassId}
              options={classOptions}
              onValueChange={setSelectedClassId}
              placeholder="Skip for now"
            />
          </FormCard>

          <FormSubmitButton
            label="Create teacher account"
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
});
