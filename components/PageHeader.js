/**
 * PageHeader
 * 
 * Reusable page header component with back button and title.
 * Used in detail screens and forms across the app.
 * 
 * Props:
 * - title: Header title text
 * - onBack: Back button press handler
 * - rightElement: Optional element to display on the right side
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';

const PageHeader = ({ title, onBack, rightElement }) => {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { 
      backgroundColor: theme.card, 
      borderBottomColor: theme.border,
      paddingTop: insets.top + 12
    }]}>
      <TouchableOpacity 
        onPress={onBack} 
        style={styles.backButton}
        activeOpacity={0.7}
      >
        <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
      </TouchableOpacity>
      <Text style={[styles.title, { color: theme.primary }]}>{title}</Text>
      {rightElement && <View style={styles.rightElement}>{rightElement}</View>}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  backButton: {
    marginRight: 12,
    padding: 4,
  },
  title: {
    fontSize: 20,
    fontFamily: 'IBMPlexSans_700Bold',
    flex: 1,
  },
  rightElement: {
    marginLeft: 12,
  },
});

export default PageHeader;

