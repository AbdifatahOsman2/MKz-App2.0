import React, { useState, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { collection, query, where, getDocs, doc, setDoc } from 'firebase/firestore';
import { signInAnonymously, signOut } from 'firebase/auth';
import { Phone, AlertCircle } from 'lucide-react-native';
import { db, auth } from '../services/firebase.js';
import { UserContext } from '../context/UserContext';
import AuthGlassLayout, {
  GlassGoldButton,
  glassInputStyles,
} from '../components/auth/AuthGlassLayout';
import { fonts } from '../theme';

export default function ParentLogin() {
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

    const digits = phoneNumber.replace(/\D/g, '');
    if (digits.length < 10) {
      setError(t('auth.enterFamilyCode'));
      return;
    }

    setLoading(true);
    setError('');

    try {
      const userCredential = await signInAnonymously(auth);
      const user = userCredential.user;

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

      const firstStudent = querySnapshot.docs[0].data();
      const parentName = firstStudent.parentName || 'Parent';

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
      await setUser(parentUser);
    } catch (err) {
      console.error('Login error:', err);
      setError(t('auth.loginFailed'));
      try {
        await signOut(auth);
      } catch (e) {}
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthGlassLayout
      title={t('auth.parentLogin')}
      subtitle={t('auth.parentLoginSubtitle')}
      footerPrefix={t('auth.areYouStaff')}
      footerLinkText={t('auth.staffLoginLink')}
      onFooterPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        navigation.navigate('StaffLogin');
      }}
      cardTopSpacing={160}
    >
      {error ? (
        <View style={glassInputStyles.bannerError}>
          <AlertCircle size={18} color="#FECACA" />
          <Text style={glassInputStyles.bannerText}>{error}</Text>
        </View>
      ) : null}

      <View style={glassInputStyles.fieldGroup}>
        <Text style={glassInputStyles.label}>{t('auth.familyCode')}</Text>
        <View
          style={[
            styles.phoneWrapper,
            error && glassInputStyles.inputContainerError,
          ]}
        >
          <View style={styles.phonePrefix}>
            <Phone size={18} color="#FFFFFF" strokeWidth={1.8} />
            <Text style={styles.prefixText}>+1</Text>
          </View>
          <TextInput
            style={styles.phoneInput}
            placeholder={t('auth.enterCode')}
            placeholderTextColor="#C9D0E0"
            value={phoneNumber}
            onChangeText={handlePhoneChange}
            keyboardType="phone-pad"
            editable={!loading}
            onSubmitEditing={handleLogin}
            returnKeyType="go"
          />
        </View>
      </View>

      <GlassGoldButton
        label={t('auth.accessDashboard')}
        onPress={handleLogin}
        loading={loading}
      />
    </AuthGlassLayout>
  );
}

const styles = StyleSheet.create({
  phoneWrapper: {
    height: 56,
    borderRadius: 18,
    backgroundColor: 'rgba(6, 12, 32, 0.42)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  phonePrefix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: '100%',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255, 255, 255, 0.28)',
  },
  prefixText: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  phoneInput: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 14,
    fontFamily: fonts.semiBold,
    fontSize: 17,
    color: '#FFFFFF',
  },
});
