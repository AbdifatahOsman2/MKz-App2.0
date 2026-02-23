import React, { useState, useContext } from 'react';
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
import { UserContext } from '../context/UserContext';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { collection, query, where, getDocs, doc, setDoc } from 'firebase/firestore';
import { signInAnonymously, signOut } from 'firebase/auth';
import { db, auth } from '../services/firebase.js';
import { Phone, AlertCircle } from 'lucide-react-native';

export default function ParentLogin() {
  const { theme } = useTheme();
  const { setUser } = useContext(UserContext);
  const navigation = useNavigation();
  const { t } = useTranslation();

  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Format phone as user types: (XXX) XXX-XXXX
  const handlePhoneChange = (text) => {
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
    setPhoneNumber(formatted);
    setError('');
  };

  const handleLogin = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Extract digits and validate
    const digits = phoneNumber.replace(/\D/g, '');
    if (digits.length < 10) {
      setError(t('auth.enterFamilyCode'));
      return;
    }

    setLoading(true);
    setError('');

    try {
      // 1. Sign in anonymously first to get permission to read
      const userCredential = await signInAnonymously(auth);
      const user = userCredential.user;

      // 2. Query students by familyCode (full phone digits)
      const studentsRef = collection(db, 'students');
      const q = query(studentsRef, where('familyCode', '==', digits));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        setError(t('auth.invalidFamilyCode'));
        try {
          await signOut(auth);
        } catch (e) {
          console.error('Error signing out:', e);
        }
        setLoading(false);
        return;
      }

      // 3. Get student data to extract parent name
      const firstStudent = querySnapshot.docs[0].data();
      const parentName = firstStudent.parentName || 'Parent';

      // 4. Create/Update parent user document in Firestore
      const parentUser = {
        uid: user.uid,
        name: parentName,
        type: 'parent',
        familyCode: digits,
        studentCount: querySnapshot.docs.length,
        isAnonymous: true,
        createdAt: new Date().toISOString(),
      };

      await setDoc(doc(db, 'users', user.uid), parentUser);

      // 5. Update application state
      await setUser(parentUser);

    } catch (error) {
      console.error('Login error:', error);
      setError(t('auth.loginFailed'));
      try {
        await signOut(auth);
      } catch (e) { }
    } finally {
      if (loading) setLoading(false);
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
          {t('auth.parentLogin')}
        </Text>
        <Text style={[theme.typography.body, { color: theme.muted, textAlign: 'center', marginBottom: 40 }]}>
          {t('auth.parentLoginSubtitle')}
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

          {/* Phone Number Input */}
          <View style={styles.inputGroup}>
            <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 8, fontWeight: '600' }]}>
              {t('auth.familyCode')}
            </Text>
            <View style={[styles.phoneInputWrapper, { backgroundColor: theme.background, borderColor: error ? theme.error : theme.border }]}>
              <View style={[styles.phonePrefix, { borderRightColor: theme.border }]}>
                <Phone size={18} color={theme.muted} />
                <Text style={[styles.phonePrefixText, { color: theme.muted }]}>+1</Text>
              </View>
              <TextInput
                style={[styles.phoneInput, { color: theme.primary }]}
                placeholder={t('auth.enterCode')}
                placeholderTextColor={theme.muted}
                value={phoneNumber}
                onChangeText={handlePhoneChange}
                keyboardType="phone-pad"
                editable={!loading}
                onSubmitEditing={handleLogin}
              />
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
                {t('auth.accessDashboard')}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <TouchableOpacity
          style={styles.footerButton}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.navigate('StaffLogin');
          }}
          activeOpacity={0.7}
        >
          <Text style={[theme.typography.caption, { color: theme.muted }]}>
            {t('auth.areYouStaff')}{' '}
            <Text style={{ color: theme.secondaryGreen, fontWeight: '600' }}>
              {t('auth.staffLoginLink')}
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
  // Phone input styles
  phoneInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    overflow: 'hidden',
    height: 52,
  },
  phonePrefix: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: '100%',
    borderRightWidth: 1,
    gap: 6,
  },
  phonePrefixText: {
    fontSize: 15,
    fontWeight: '600',
  },
  phoneInput: {
    flex: 1,
    fontSize: 16,
    paddingHorizontal: 12,
    fontFamily: 'IBMPlexSans_400Regular',
    letterSpacing: 0.5,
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
