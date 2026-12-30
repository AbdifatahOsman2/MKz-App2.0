import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { AlertCircle, Eye, EyeOff } from 'lucide-react-native';
import { auth } from '../services/firebase.js';
import AuthGlassLayout, {
  GlassGoldButton,
  glassInputStyles,
} from '../components/auth/AuthGlassLayout';
import { fonts } from '../theme';

export default function StaffLogin() {
  const navigation = useNavigation();
  const { t } = useTranslation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!email.trim() || !password) {
      setError(t('auth.enterEmailPassword'));
      return;
    }

    setLoading(true);
    setError('');

    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      let errorMessage = t('auth.loginFailed');
      switch (err.code) {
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
    <AuthGlassLayout
      title={t('auth.staffLogin')}
      subtitle={t('auth.staffLoginSubtitle')}
      footerPrefix={t('auth.areYouParent')}
      footerLinkText={t('auth.useFamilyCode')}
      onFooterPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        navigation.navigate('ParentLogin');
      }}
    >
      {error ? (
        <View style={glassInputStyles.bannerError}>
          <AlertCircle size={18} color="#FECACA" />
          <Text style={glassInputStyles.bannerText}>{error}</Text>
        </View>
      ) : null}

      <View style={glassInputStyles.fieldGroup}>
        <Text style={glassInputStyles.label}>{t('auth.emailAddress')}</Text>
        <View style={glassInputStyles.inputContainer}>
          <TextInput
            style={glassInputStyles.input}
            placeholder="you@example.com"
            placeholderTextColor="#C9D0E0"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              setError('');
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!loading}
            returnKeyType="next"
          />
        </View>
      </View>

      <View style={glassInputStyles.fieldGroup}>
        <Text style={glassInputStyles.label}>{t('auth.password')}</Text>
        <View style={glassInputStyles.inputContainer}>
          <TextInput
            style={glassInputStyles.input}
            placeholder={t('auth.enterPassword')}
            placeholderTextColor="#C9D0E0"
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
            returnKeyType="go"
          />
          <TouchableOpacity
            onPress={() => setShowPassword((prev) => !prev)}
            style={styles.eyeButton}
            disabled={loading}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            {showPassword ? (
              <EyeOff size={20} color="#C9D0E0" />
            ) : (
              <Eye size={20} color="#C9D0E0" />
            )}
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          navigation.navigate('ForgotPassword');
        }}
        style={styles.forgotLink}
        activeOpacity={0.75}
      >
        <Text style={styles.forgotText}>{t('auth.forgotPassword')}</Text>
      </TouchableOpacity>

      <GlassGoldButton
        label={t('auth.signIn')}
        onPress={handleLogin}
        loading={loading}
      />
    </AuthGlassLayout>
  );
}

const styles = StyleSheet.create({
  eyeButton: {
    paddingLeft: 10,
  },
  forgotLink: {
    alignSelf: 'flex-end',
    marginTop: -4,
    marginBottom: -4,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  forgotText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    lineHeight: 18,
    color: '#FFD77A',
  },
});
