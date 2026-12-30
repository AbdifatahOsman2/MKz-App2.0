import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, colors } from '../theme';

const ALRAHMA_LOGO = require('../../assets/alrahma-logo.png');

export default function OnboardingScreen() {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const handleGetStarted = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await AsyncStorage.setItem('@has_seen_onboarding', 'true');
    } catch (err) {
      console.error('Error saving onboarding status:', err);
    }
    navigation.replace('ParentLogin');
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <StatusBar style="dark" />
      <Image source={ALRAHMA_LOGO} style={styles.logo} resizeMode="contain" />
      <Text style={styles.title}>{t('onboarding.brandTitle', 'Alrahma Academy')}</Text>
      <Text style={styles.subtitle}>
        {t('onboarding.brandSubtitle', 'Quran and Arabic classes')}
      </Text>
      <TouchableOpacity
        style={styles.button}
        onPress={handleGetStarted}
        activeOpacity={0.85}
      >
        <Text style={styles.buttonText}>{t('onboarding.getStarted', 'Get started')}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'stretch',
    paddingHorizontal: 32,
    gap: 16,
  },
  logo: {
    height: 240,
    width: '100%',
    alignSelf: 'center',
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 28,
    color: colors.inkDeep,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.mutedSlate,
    textAlign: 'center',
  },
  button: {
    minHeight: 52,
    borderRadius: 999,
    backgroundColor: colors.navy,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 4,
    shadowColor: colors.navy,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 4,
  },
  buttonText: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
});
