import React, { useState, useContext, useRef } from 'react';
import { View, Text, StyleSheet, Alert, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity } from 'react-native';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { auth, db } from '../firebase';
import FormInput from '../components/FormInput';
import FormSection from '../components/FormSection';
import SubmitButton from '../components/SubmitButton';
import LogoHeader from '../components/LogoHeader';
import DividerWithText from '../components/DividerWithText';

const Login = ({ navigation }) => {
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errors, setErrors] = useState({});
  const { setUser } = useContext(UserContext);

  // Form refs for keyboard navigation
  const passwordRef = useRef(null);

  const createUserProfile = async (user, userType) => {
    try {
      const userProfile = {
        uid: user.uid,
        email: user.email,
        type: userType,
        displayName: user.displayName || email.split('@')[0],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await setDoc(doc(db, 'users', user.uid), userProfile);
      return userProfile;
    } catch (error) {
      // Error creating user profile
      throw error;
    }
  };

  // Validation function
  const validateForm = () => {
    const newErrors = {};

    if (!email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!password) {
      newErrors.password = 'Password is required';
    } else if (password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleTeacherLogin = async () => {
    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setErrors({});
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);
      
      let userData;
      
      if (userDoc.exists()) {
        userData = userDoc.data();
        if (userData.type !== 'teacher' && userData.type !== 'admin') {
          Alert.alert(
            'Account Type Mismatch', 
            'This account is not registered as a teacher or admin.',
            [{ text: 'OK', onPress: () => auth.signOut() }]
          );
          return;
        }
        completeLogin(userData);
      } else {
        Alert.alert(
          'First Time Login',
          'No profile found. Creating teacher profile for this account.',
          [
            {
              text: 'Cancel',
              onPress: () => auth.signOut(),
              style: 'cancel'
            },
            {
              text: 'Create Profile',
              onPress: async () => {
                try {
                  userData = await createUserProfile(user, 'teacher');
                  completeLogin(userData);
                } catch (error) {
                  Alert.alert('Error', 'Failed to create user profile');
                  await auth.signOut();
                }
              }
            }
          ]
        );
      }
    } catch (error) {
      let errorMessage = 'Login failed';
      switch (error.code) {
        case 'auth/user-not-found':
          errorMessage = 'No account found with this email';
          break;
        case 'auth/wrong-password':
          errorMessage = 'Incorrect password';
          break;
        case 'auth/invalid-email':
          errorMessage = 'Invalid email address';
          break;
        case 'auth/user-disabled':
          errorMessage = 'This account has been disabled';
          break;
        case 'auth/too-many-requests':
          errorMessage = 'Too many failed attempts. Please try again later';
          break;
        default:
          errorMessage = error.message;
      }
      Alert.alert('Login Error', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const completeLogin = (userData) => {
    setSuccess(true);
    
    // Show success state briefly then navigate
    setTimeout(() => {
      Alert.alert('Success', `Welcome back, ${userData.displayName}!`);
    }, 1000);
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
    },
    header: {
      paddingTop: 60,
      paddingBottom: 20,
      paddingHorizontal: 24,
    },
    backButton: {
      alignSelf: 'flex-start',
      padding: 8,
      marginBottom: 20,
    },
    content: {
      flex: 1,
      paddingHorizontal: 24,
      justifyContent: 'center',
    },
    scrollContent: {
      flexGrow: 1,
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
      <ScrollView 
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <LogoHeader 
            title="Teacher Portal"
            subtitle="Sign in to manage your classes and students"
          />

          <View style={styles.form}>
            <FormSection 
              title="Sign In" 
              subtitle="Enter your credentials to access the teacher dashboard"
              icon="login"
            >
              <FormInput
                label="Email Address"
                value={email}
                onChangeText={setEmail}
                error={errors.email}
                hint="Enter your registered email address"
                leftIcon="email"
                keyboardType="email-address"
                autoCapitalize="none"
                required
                validationIcon
                editable={!loading}
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
              />

              <FormInput
                ref={passwordRef}
                label="Password"
                value={password}
                onChangeText={setPassword}
                error={errors.password}
                hint="Minimum 6 characters"
                leftIcon="lock"
                secureTextEntry
                required
                validationIcon
                editable={!loading}
                returnKeyType="done"
                onSubmitEditing={handleTeacherLogin}
              />
            </FormSection>

            <SubmitButton
              title="Sign In"
              onPress={handleTeacherLogin}
              loading={loading}
              success={success}
              icon="login"
              size="large"
              disabled={loading}
            />
          </View>

          <DividerWithText text="or" />

          <SubmitButton
            title="Parent Access"
            onPress={() => navigation.navigate('FamilyCodeLogin')}
            variant="outline"
            icon="account-supervisor"
            disabled={loading}
          />

          <View style={styles.bottomSpacer} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default Login;