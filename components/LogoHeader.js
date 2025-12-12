/**
 * LogoHeader
 * 
 * Reusable logo header component used in login screens and forms.
 * Displays the MKZ logo with welcome text and subtitle.
 * 
 * Props:
 * - title: Main title text (default: "Welcome to MKZ")
 * - subtitle: Subtitle/description text
 * - logoSize: Size of logo (default: 80)
 */

import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';

const LogoHeader = ({ 
  title = "Welcome to MKZ", 
  subtitle,
  logoSize = 80 
}) => {
  const { theme } = useTheme();

  return (
    <View style={styles.container}>
      <Image 
        source={require('../assets/MKZlogo.png')} 
        style={[styles.logo, { width: logoSize, height: logoSize }]}
        resizeMode="contain"
      />
      <Text style={[styles.title, { color: theme.primary }]}>{title}</Text>
      {subtitle && (
        <Text style={[styles.subtitle, { color: theme.muted }]}>{subtitle}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logo: {
    marginBottom: 16,
  },
  title: {
    fontSize: 26,
    fontFamily: 'IBMPlexSans_700Bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: 'IBMPlexSans_400Regular',
    textAlign: 'center',
    paddingHorizontal: 32,
    lineHeight: 20,
  },
});

export default LogoHeader;

