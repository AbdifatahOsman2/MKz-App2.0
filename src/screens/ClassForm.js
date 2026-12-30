import React, { useState, useContext, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BookOpen, GraduationCap, User } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import AlrahmaHeader from '../components/AlrahmaHeader';
import {
  FormCard,
  FormField,
  FormSelect,
  FormSubmitButton,
} from '../components/form/FormPrimitives';
import { createClassRecord, updateClassRecord, getAllTeachers } from '../services/firebase.js';

const SCHEDULE_OPTIONS = [
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
];

// Creates a class, or edits the one passed in as route.params.classData
export default function ClassForm({ navigation, route }) {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const editing = route?.params?.classData || null;
  const isAdmin = user?.type === 'admin';

  const [name, setName] = useState(editing?.name || '');
  const [description, setDescription] = useState(editing?.description || '');
  const [schedule, setSchedule] = useState(editing ? String(editing.schedule || '').toLowerCase() : 'morning');
  const [expectedStudents, setExpectedStudents] = useState(String(editing?.expectedStudents || editing?.capacity || 20));
  const [teacherId, setTeacherId] = useState(editing?.teacherId || '');
  const [teachers, setTeachers] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const list = await getAllTeachers();
        setTeachers(list || []);
      } catch (e) {
        console.error('Error loading teachers:', e);
      }
    })();
  }, []);

  const validateForm = () => {
    const newErrors = {};
    if (!name.trim()) newErrors.name = 'Class name is required';
    if (!schedule) newErrors.schedule = 'Please select a schedule';
    if (!expectedStudents || isNaN(parseInt(expectedStudents, 10)) || parseInt(expectedStudents, 10) < 1) {
      newErrors.expectedStudents = 'Please enter a valid number';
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
      if (editing) {
        await updateClassRecord(editing.id, {
          name: name.trim(),
          description: description.trim(),
          schedule,
          expectedStudents: parseInt(expectedStudents, 10),
          // Only an admin can hand a class to another teacher
          ...(isAdmin ? { teacherId } : {}),
        });
        Alert.alert('Saved', 'Class updated.');
        navigation.goBack();
        return;
      }
      const result = await createClassRecord({
        name: name.trim(),
        description: description.trim(),
        schedule,
        expectedStudents: parseInt(expectedStudents, 10) || 20,
        teacherId: teacherId || user?.uid || '',
      });
      Alert.alert(
        'Class created',
        `Join code: ${result.joinCode}\n\nShare this code so teachers can join.`,
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (error) {
      console.error('Error saving class:', error);
      Alert.alert('Error', `Failed to ${editing ? 'save' : 'create'} class. Please try again.`);
    } finally {
      setSubmitting(false);
    }
  };

  const teacherOptions = [
    { value: '', label: editing ? 'No teacher' : 'Skip for now' },
    ...teachers.map((t) => ({ value: t.id, label: t.name || t.email || 'Teacher' })),
  ];
  // Keep whoever owns the class now, even if they are not in the teacher list
  if (teacherId && !teacherOptions.some((o) => o.value === teacherId)) {
    teacherOptions.push({ value: teacherId, label: teacherId === user?.uid ? 'You' : 'Current owner' });
  }
  const scheduleOptions = !schedule || SCHEDULE_OPTIONS.some((o) => o.value === schedule)
    ? SCHEDULE_OPTIONS
    : [...SCHEDULE_OPTIONS, { value: schedule, label: schedule.charAt(0).toUpperCase() + schedule.slice(1) }];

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
            title={editing ? 'Edit class' : 'Create class'}
            subtitle="Fields marked * are required"
            titleSize={28}
            logoSize={54}
            showBack
            onBack={() => navigation.goBack()}
          />

          {/* Section 1: Class details (Green badge — Board 25) */}
          <FormCard
            title="Class details"
            icon={<BookOpen size={20} color={theme.green} strokeWidth={1.8} />}
            iconBg={theme.greenSoft}
          >
            <FormField
              label="Class name"
              required
              value={name}
              onChangeText={(t) => {
                setName(t);
                setErrors((p) => ({ ...p, name: null }));
              }}
              placeholder="e.g. Zayd bin Thabit"
              error={errors.name}
            />
            <FormField
              label="Description (optional)"
              value={description}
              onChangeText={setDescription}
              placeholder="What this class covers"
            />
          </FormCard>

          {/* Section 2: Schedule and size (Navy badge — Board 25) */}
          <FormCard
            title="Schedule and size"
            icon={<GraduationCap size={20} color={theme.navy} strokeWidth={1.8} />}
            iconBg={theme.navySoft}
          >
            <FormSelect
              label="Schedule"
              required
              value={schedule}
              options={scheduleOptions}
              onValueChange={setSchedule}
              error={errors.schedule}
            />
            <FormField
              label="Student capacity"
              required
              value={expectedStudents}
              onChangeText={(t) => {
                setExpectedStudents(t.replace(/\D/g, ''));
                setErrors((p) => ({ ...p, expectedStudents: null }));
              }}
              placeholder="e.g. 20"
              keyboardType="number-pad"
              error={errors.expectedStudents}
            />
          </FormCard>

          {/* Section 3: Teacher (Gold badge — Board 25) */}
          {!editing || isAdmin ? (
            <FormCard
              title="Teacher"
              icon={<User size={20} color={theme.goldText} strokeWidth={1.8} />}
              iconBg={theme.goldSoft}
            >
              <FormSelect
                label="Assign a teacher (optional)"
                value={teacherId}
                options={teacherOptions}
                onValueChange={setTeacherId}
                placeholder="Skip for now"
                hint={editing ? undefined : 'A join code is made when you create the class.'}
              />
            </FormCard>
          ) : null}

          <FormSubmitButton
            label={editing ? 'Save changes' : 'Create class'}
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
