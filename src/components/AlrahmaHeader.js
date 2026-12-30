import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../theme';

const ALRAHMA_LOGO = require('../../assets/alrahma-logo.png');

export default function AlrahmaHeader({
  title,
  subtitle,
  showBack = false,
  onBack,
  rightContent,
  titleSize = 26,
  logoSize = 52,
  showLogo = false,
}) {
  const { theme, isDark } = useTheme();

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (onBack) onBack();
  };

  const backButton = showBack ? (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={handleBack}
      activeOpacity={0.75}
      style={[
        styles.circleBtn,
        {
          backgroundColor: theme.card,
          borderColor: isDark ? theme.border : 'rgba(21,26,24,0.06)',
        },
      ]}
    >
      <ChevronLeft size={22} color={theme.ink} strokeWidth={2.2} />
    </TouchableOpacity>
  ) : null;

  return (
    <View style={styles.row}>
      {backButton}
      {showLogo ? (
        <Image
          source={ALRAHMA_LOGO}
          style={{ width: logoSize, height: logoSize }}
          resizeMode="contain"
        />
      ) : null}
      <View style={styles.titleWrap}>
        <Text
          style={[
            styles.title,
            {
              color: theme.ink,
              fontSize: titleSize,
              lineHeight: titleSize * 1.12,
            },
          ]}
          numberOfLines={2}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: theme.muted }]} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rightContent}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 58,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: fonts.bold,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
