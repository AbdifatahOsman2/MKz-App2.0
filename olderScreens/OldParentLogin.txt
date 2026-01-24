import React, { useState, useRef } from 'react';
import { View, StyleSheet, Alert, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, TouchableWithoutFeedback, Keyboard } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { collection, query, where, getDocs, doc, setDoc } from 'firebase/firestore';
import { signInAnonymously } from 'firebase/auth';
import { auth, db } from '../firebase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import FormInput from '../components/FormInput';
import FormSection from '../components/FormSection';
import SubmitButton from '../components/SubmitButton';
import LogoHeader from '../components/LogoHeader';
import DividerWithText from '../components/DividerWithText';

const FamilyCodeLogin = ({ navigation }) => {
  const { theme } = useTheme();
  const [familyCode, setFamilyCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errors, setErrors] = useState({});

  // Validation function
  const validateForm = () => {
    const newErrors = {};

    if (!familyCode.trim()) {
      newErrors.familyCode = 'Family code is required';
    } else if (familyCode.trim().length < 3) {
      newErrors.familyCode = 'Family code must be at least 3 characters';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setErrors({});
    try {
      // First sign in anonymously
      const { user } = await signInAnonymously(auth);
      
      // Create or update user document with family code
      await setDoc(doc(db, 'users', user.uid), {
        familyCode: familyCode.trim(),
        type: 'parent',
        isAnonymous: true,
        createdAt: new Date().toISOString()
      });

      // Query Firestore for students with this family code
      const studentsRef = collection(db, 'students');
      const q = query(studentsRef, where('familyCode', '==', familyCode.trim()));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        Alert.alert('Error', 'Invalid family code. Please try again.');
        // Sign out if no students found
        await auth.signOut();
        return;
      }

      // Get all students for this family
      const students = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Store family code in AsyncStorage for session
      await AsyncStorage.setItem('@family_code', familyCode);
    } catch (error) {
      // Error verifying family code
      Alert.alert('Error', 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
    },
    content: {
      flex: 1,
      paddingHorizontal: 24,
      justifyContent: 'center',
    },
    scrollContent: {
      flexGrow: 1,
    },
    keyboardDismissRow: {
      alignItems: 'flex-end',
      paddingTop: 50,
      paddingRight: 24,
    },
    form: {
      marginBottom: 32,
    },

    bottomSpacer: {
      height: 40,
    },
  });

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <ScrollView 
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
          {/* Keyboard dismiss button */}
          <View style={styles.keyboardDismissRow}>
            <TouchableOpacity 
              onPress={Keyboard.dismiss}
              activeOpacity={0.7}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <MaterialCommunityIcons name="keyboard-off" size={22} color={theme.muted} />
            </TouchableOpacity>
          </View>
          
        <View style={styles.content}>
          <LogoHeader 
            title="Welcome to MKZ"
            subtitle="Enter your family code to access your children's progress and information"
          />

          <View style={styles.form}>
            <FormSection 
              title="Family Access" 
              subtitle="Connect with your family code to view student progress"
              icon="account-supervisor"
            >
              <FormInput
                label="Family Code"
                value={familyCode}
                onChangeText={setFamilyCode}
                error={errors.familyCode}
                hint="Enter the code provided by your child's teacher"
                leftIcon="card-text"
                autoCapitalize="characters"
                required
                validationIcon
                editable={!loading}
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
              />
            </FormSection>

            <SubmitButton
              title="Access Student Portal"
              onPress={handleSubmit}
              loading={loading}
              success={success}
              icon="account-group"
              size="large"
              disabled={loading}
            />
          </View>

          <DividerWithText text="or" />

          <SubmitButton
            title="Teacher Portal"
            onPress={() => navigation.navigate('Login')}
            variant="outline"
            icon="school"
            disabled={loading}
          />

          <View style={styles.bottomSpacer} />
        </View>
      </ScrollView>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
};

export default FamilyCodeLogin; 