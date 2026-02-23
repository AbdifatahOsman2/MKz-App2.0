import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../services/firebase.js';
import { Mail, Lock, Eye, EyeOff, AlertCircle } from 'lucide-react-native';

export default function StaffLogin() {
  const { theme } = useTheme();
  const navigation = useNavigation();
  const { t } = useTranslation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Validation
    if (!email || !password) {
      setError(t('auth.enterEmailPassword'));
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Firebase authentication
      await signInWithEmailAndPassword(auth, email.trim(), password);

      // UserContext automatically handles:
      // 1. Fetching user profile from Firestore
      // 2. Storing in context state
      // 3. Persisting to local storage
      // 4. Navigation to MainTabs (happens in App.js)

    } catch (error) {
      // Handle Firebase auth errors
      let errorMessage = t('auth.loginFailed');

      switch (error.code) {
        case 'auth/user-not-found':
          errorMessage = t('auth.noAccount');
          break;
        case 'auth/wrong-password':
          errorMessage = t('auth.wrongPassword');
          break;
        case 'auth/invalid-email':
          errorMessage = t('auth.invalidEmail');
          break;
        case 'auth/user-disabled':
          errorMessage = t('auth.accountDisabled');
          break;
        case 'auth/network-request-failed':
          errorMessage = t('auth.networkError');
          break;
        case 'auth/too-many-requests':
          errorMessage = t('auth.tooManyAttempts');
          break;
        case 'auth/invalid-credential':
          errorMessage = t('auth.invalidCredentials');
          break;
      }

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Logo */}
        <View style={styles.logoContainer}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        {/* Title */}
        <Text style={[theme.typography.h1, { color: theme.primary, textAlign: 'center', marginBottom: 8 }]}>
          {t('auth.staffLogin')}
        </Text>
        <Text style={[theme.typography.body, { color: theme.muted, textAlign: 'center', marginBottom: 40 }]}>
          {t('auth.staffLoginSubtitle')}
        </Text>

        {/* Login Card */}
        <View style={[styles.card, { backgroundColor: theme.card, ...theme.shadows.md }]}>
          {/* Error Message */}
          {error ? (
            <View style={[styles.errorContainer, { backgroundColor: theme.error + '10', borderColor: theme.error }]}>
              <AlertCircle size={18} color={theme.error} />
              <Text style={[theme.typography.caption, { color: theme.error, marginLeft: 8, flex: 1 }]}>
                {error}
              </Text>
            </View>
          ) : null}

          {/* Email Input */}
          <View style={styles.inputGroup}>
            <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 8, fontWeight: '600' }]}>
              {t('auth.emailAddress')}
            </Text>
            <View style={[styles.inputContainer, { backgroundColor: theme.background, borderColor: theme.border }]}>
              <Mail size={20} color={theme.muted} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { color: theme.primary }]}
                placeholder="email@example.com"
                placeholderTextColor={theme.muted}
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  setError('');
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
              />
            </View>
          </View>

          {/* Password Input */}
          <View style={styles.inputGroup}>
            <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 8, fontWeight: '600' }]}>
              {t('auth.password')}
            </Text>
            <View style={[styles.inputContainer, { backgroundColor: theme.background, borderColor: theme.border }]}>
              <Lock size={20} color={theme.muted} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { color: theme.primary }]}
                placeholder={t('auth.enterPassword')}
                placeholderTextColor={theme.muted}
                value={password}
                onChangeText={(text) => {
                  setPassword(text);
                  setError('');
                }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
                onSubmitEditing={handleLogin}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeButton}
                disabled={loading}
              >
                {showPassword ? (
                  <EyeOff size={20} color={theme.muted} />
                ) : (
                  <Eye size={20} color={theme.muted} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Login Button */}
          <TouchableOpacity
            style={[
              styles.loginButton,
              {
                backgroundColor: loading ? theme.muted : theme.secondaryGreen,
                ...theme.shadows.sm,
              },
            ]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color={theme.primary} />
            ) : (
              <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '700' }]}>
                {t('auth.signIn')}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <TouchableOpacity
          style={styles.footerButton}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.navigate('ParentLogin');
          }}
          activeOpacity={0.7}
        >
          <Text style={[theme.typography.caption, { color: theme.muted }]}>
            {t('auth.areYouParent')}{' '}
            <Text style={{ color: theme.secondaryGreen, fontWeight: '600' }}>
              {t('auth.useFamilyCode')}
            </Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 40,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 32,
    marginTop: 20,
  },
  logo: {
    width: 120,
    height: 120,
    borderRadius: 30,
  },
  card: {
    borderRadius: 16,
    padding: 24,
    marginBottom: 24,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 50,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'IBMPlexSans_400Regular',
  },
  eyeButton: {
    padding: 8,
    marginLeft: 4,
  },
  loginButton: {
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  footerButton: {
    alignItems: 'center',
    paddingVertical: 12,
  },
});
