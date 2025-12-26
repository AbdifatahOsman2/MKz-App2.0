import React, { useState, useContext, useRef } from 'react';
import { View, Text, StyleSheet, Alert, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity, TouchableWithoutFeedback, Keyboard, Modal } from 'react-native';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { auth, db, updateTeacherPassword } from '../firebase';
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
  const newPasswordRef = useRef(null);
  const confirmPasswordRef = useRef(null);

  // First login password change states
  const [showPasswordChangeModal, setShowPasswordChangeModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordChangeLoading, setPasswordChangeLoading] = useState(false);
  const [passwordChangeErrors, setPasswordChangeErrors] = useState({});
  const [pendingUserData, setPendingUserData] = useState(null);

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

  // Validate password change form
  const validatePasswordChange = () => {
    const errors = {};

    if (!newPassword) {
      errors.newPassword = 'New password is required';
    } else if (newPassword.length < 6) {
      errors.newPassword = 'Password must be at least 6 characters';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password';
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }

    setPasswordChangeErrors(errors);
    return Object.keys(errors).length === 0;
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
        
        // Check if this is first login and user needs to change password
        if (userData.firstLogin === true && userData.type === 'teacher') {
          setPendingUserData(userData);
          setShowPasswordChangeModal(true);
        } else {
        completeLogin(userData);
        }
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

  const handlePasswordChange = async () => {
    if (!validatePasswordChange()) {
      return;
    }

    setPasswordChangeLoading(true);
    try {
      const currentUser = auth.currentUser;
      
      if (!currentUser) {
        Alert.alert('Error', 'Session expired. Please log in again.');
        setShowPasswordChangeModal(false);
        return;
      }

      // Update password using the firebase function
      await updateTeacherPassword(currentUser, newPassword);
      
      // Close modal and complete login
      setShowPasswordChangeModal(false);
      setNewPassword('');
      setConfirmPassword('');
      setPasswordChangeErrors({});
      
      Alert.alert(
        'Password Updated',
        'Your password has been successfully changed.',
        [{ text: 'OK', onPress: () => completeLogin({ ...pendingUserData, firstLogin: false }) }]
      );
    } catch (error) {
      let errorMessage = 'Failed to update password';
      
      if (error.code === 'auth/weak-password') {
        errorMessage = 'Password is too weak. Please choose a stronger password.';
      } else if (error.code === 'auth/requires-recent-login') {
        errorMessage = 'Session expired. Please log in again.';
        await auth.signOut();
        setShowPasswordChangeModal(false);
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      Alert.alert('Error', errorMessage);
    } finally {
      setPasswordChangeLoading(false);
    }
  };

  const handleCancelPasswordChange = async () => {
    Alert.alert(
      'Cancel Password Change?',
      'You must change your password before continuing. Would you like to log out?',
      [
        { text: 'Stay', style: 'cancel' },
        { 
          text: 'Log Out', 
          style: 'destructive',
          onPress: async () => {
            await auth.signOut();
            setShowPasswordChangeModal(false);
            setNewPassword('');
            setConfirmPassword('');
            setPasswordChangeErrors({});
            setPendingUserData(null);
          }
        }
      ]
    );
  };

  const completeLogin = (userData) => {
    setSuccess(true);
    
    // Show success state briefly then navigate
    setTimeout(() => {
      Alert.alert('Success', `Welcome back, ${userData.displayName || userData.name}!`);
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
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    backButton: {
      padding: 8,
    },
    keyboardDismissBtn: {
      padding: 8,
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
    // Password Change Modal Styles
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    modalContent: {
      backgroundColor: theme.card,
      borderRadius: 20,
      width: '100%',
      maxWidth: 400,
      shadowColor: '#000',
      shadowOpacity: 0.25,
      shadowOffset: { width: 0, height: 4 },
      shadowRadius: 16,
      elevation: 10,
    },
    modalHeader: {
      alignItems: 'center',
      paddingTop: 24,
      paddingHorizontal: 24,
      paddingBottom: 16,
    },
    modalIconContainer: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: '#FFA500' + '15',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
    },
    modalTitle: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      textAlign: 'center',
      marginBottom: 8,
    },
    modalSubtitle: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      lineHeight: 20,
    },
    modalBody: {
      paddingHorizontal: 24,
      paddingVertical: 16,
    },
    modalFooter: {
      padding: 24,
      paddingTop: 8,
      gap: 12,
    },
    changePasswordButton: {
      backgroundColor: theme.secondaryGreen || '#22C55E',
      paddingVertical: 14,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    changePasswordButtonDisabled: {
      opacity: 0.6,
    },
    changePasswordButtonText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: '#fff',
    },
    cancelButton: {
      paddingVertical: 14,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
    },
    cancelButtonText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
    },
    requirementsList: {
      backgroundColor: theme.background,
      borderRadius: 12,
      padding: 16,
      marginTop: 8,
    },
    requirementItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 8,
    },
    requirementText: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    requirementTextMet: {
      color: theme.secondaryGreen || '#22C55E',
    },
  });

  // Check password requirements
  const passwordLengthMet = newPassword.length >= 6;
  const passwordsMatch = newPassword === confirmPassword && confirmPassword.length > 0;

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
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
          </TouchableOpacity>
            {/* Keyboard dismiss button */}
            <TouchableOpacity 
              style={styles.keyboardDismissBtn}
              onPress={Keyboard.dismiss}
              activeOpacity={0.7}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <MaterialCommunityIcons name="keyboard-off" size={22} color={theme.muted} />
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
      </TouchableWithoutFeedback>

      {/* Password Change Modal - Shown on First Login */}
      <Modal
        visible={showPasswordChangeModal}
        transparent
        animationType="fade"
        onRequestClose={handleCancelPasswordChange}
      >
        <KeyboardAvoidingView 
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={styles.modalIconContainer}>
                <MaterialCommunityIcons 
                  name="lock-reset" 
                  size={32} 
                  color="#FFA500" 
                />
              </View>
              <Text style={styles.modalTitle}>Change Your Password</Text>
              <Text style={styles.modalSubtitle}>
                For security reasons, you must set a new password before continuing.
              </Text>
            </View>

            {/* Body */}
            <View style={styles.modalBody}>
              <FormInput
                ref={newPasswordRef}
                label="New Password"
                value={newPassword}
                onChangeText={setNewPassword}
                error={passwordChangeErrors.newPassword}
                hint="Choose a strong password"
                leftIcon="lock"
                secureTextEntry
                required
                editable={!passwordChangeLoading}
                returnKeyType="next"
                onSubmitEditing={() => confirmPasswordRef.current?.focus()}
              />

              <FormInput
                ref={confirmPasswordRef}
                label="Confirm Password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                error={passwordChangeErrors.confirmPassword}
                hint="Re-enter your new password"
                leftIcon="lock-check"
                secureTextEntry
                required
                editable={!passwordChangeLoading}
                returnKeyType="done"
                onSubmitEditing={handlePasswordChange}
              />

              {/* Password Requirements */}
              <View style={styles.requirementsList}>
                <View style={styles.requirementItem}>
                  <MaterialCommunityIcons 
                    name={passwordLengthMet ? 'check-circle' : 'circle-outline'} 
                    size={18} 
                    color={passwordLengthMet ? (theme.secondaryGreen || '#22C55E') : theme.muted} 
                  />
                  <Text style={[
                    styles.requirementText,
                    passwordLengthMet && styles.requirementTextMet
                  ]}>
                    At least 6 characters
                  </Text>
                </View>
                <View style={[styles.requirementItem, { marginBottom: 0 }]}>
                  <MaterialCommunityIcons 
                    name={passwordsMatch ? 'check-circle' : 'circle-outline'} 
                    size={18} 
                    color={passwordsMatch ? (theme.secondaryGreen || '#22C55E') : theme.muted} 
                  />
                  <Text style={[
                    styles.requirementText,
                    passwordsMatch && styles.requirementTextMet
                  ]}>
                    Passwords match
                  </Text>
                </View>
              </View>
            </View>

            {/* Footer */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[
                  styles.changePasswordButton,
                  passwordChangeLoading && styles.changePasswordButtonDisabled
                ]}
                onPress={handlePasswordChange}
                disabled={passwordChangeLoading}
                activeOpacity={0.8}
              >
                {passwordChangeLoading ? (
                  <Text style={styles.changePasswordButtonText}>Updating...</Text>
                ) : (
                  <Text style={styles.changePasswordButtonText}>Set New Password</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelButton}
                onPress={handleCancelPasswordChange}
                disabled={passwordChangeLoading}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelButtonText}>Log Out Instead</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
};

export default Login;
