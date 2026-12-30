import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, TextInput } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { sendPasswordResetEmail } from 'firebase/auth';
import { AlertCircle, CheckCircle2 } from 'lucide-react-native';
import { auth } from '../services/firebase.js';
import AuthGlassLayout, {
  GlassGoldButton,
  glassInputStyles,
} from '../components/auth/AuthGlassLayout';

export default function ForgotPassword() {
  const navigation = useNavigation();
  const { t } = useTranslation();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleReset = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!email.trim()) {
      setError(t('auth.enterEmail'));
      setSuccess('');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      await sendPasswordResetEmail(auth, email.trim());
      setSuccess(t('auth.resetLinkSent'));
    } catch (err) {
      let msg = t('auth.loginFailed');
      switch (err.code) {
        case 'auth/invalid-email':
          msg = t('auth.invalidEmail');
          break;
        case 'auth/user-not-found':
          msg = t('auth.noAccount');
          break;
        case 'auth/network-request-failed':
          msg = t('auth.networkError');
          break;
        case 'auth/too-many-requests':
          msg = t('auth.tooManyAttempts');
          break;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthGlassLayout
      title={t('auth.forgotPasswordTitle')}
      subtitle={t('auth.forgotPasswordSubtitle')}
      footerLinkText={t('auth.backToStaffLogin')}
      onFooterPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        navigation.goBack();
      }}
      cardTopSpacing={160}
    >
      {error ? (
        <View style={glassInputStyles.bannerError}>
          <AlertCircle size={18} color="#FECACA" />
          <Text style={glassInputStyles.bannerText}>{error}</Text>
        </View>
      ) : null}

      {success ? (
        <View style={glassInputStyles.bannerSuccess}>
          <CheckCircle2 size={18} color="#BBF7D0" />
          <Text style={glassInputStyles.bannerText}>{success}</Text>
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
              setSuccess('');
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!loading}
            onSubmitEditing={handleReset}
            returnKeyType="send"
          />
        </View>
      </View>

      <GlassGoldButton
        label={t('auth.sendResetLink')}
        onPress={handleReset}
        loading={loading}
      />
    </AuthGlassLayout>
  );
}
