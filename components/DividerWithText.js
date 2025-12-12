/**
 * DividerWithText
 * 
 * Reusable divider component with text in the middle (e.g., "or").
 * Used in login screens to separate different authentication methods.
 * 
 * Props:
 * - text: Text to display in the middle of the divider (default: "or")
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';

const DividerWithText = ({ text = "or" }) => {
  const { theme } = useTheme();

  return (
    <View style={styles.container}>
      <View style={[styles.line, { backgroundColor: theme.border }]} />
      <Text style={[styles.text, { color: theme.muted }]}>{text}</Text>
      <View style={[styles.line, { backgroundColor: theme.border }]} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
  },
  line: {
    flex: 1,
    height: 1,
  },
  text: {
    marginHorizontal: 16,
    fontSize: 14,
    fontFamily: 'IBMPlexSans_500Medium',
  },
});

export default DividerWithText;

