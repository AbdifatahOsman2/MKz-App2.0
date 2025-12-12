/**
 * DashboardStatCard
 * 
 * Reusable stat card component used across Admin, Teacher, and Parent dashboards.
 * Displays an icon, value, and label in a consistent card format.
 * 
 * Props:
 * - icon: MaterialCommunityIcons icon name
 * - value: Stat value to display (number or string)
 * - label: Description label
 * - iconColor: Color for the icon (default: theme.secondaryGreen)
 * - onPress: Optional press handler
 * - badge: Optional badge element to display in top-right corner
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const DashboardStatCard = ({
  icon,
  value,
  label,
  iconColor,
  onPress,
  badge,
}) => {
  const { theme } = useTheme();
  const effectiveIconColor = iconColor || theme.secondaryGreen;

  const CardContent = () => (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <MaterialCommunityIcons 
        name={icon} 
        size={24} 
        color={effectiveIconColor} 
        style={styles.icon}
      />
      <Text style={[styles.value, { color: theme.primary }]}>{value}</Text>
      <Text style={[styles.label, { color: theme.muted }]}>{label}</Text>
      {badge && <View style={styles.badgeContainer}>{badge}</View>}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity 
        style={styles.container}
        onPress={onPress}
        activeOpacity={0.7}
      >
        <CardContent />
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      <CardContent />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minWidth: '47%',
  },
  card: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
  },
  icon: {
    marginBottom: 8,
  },
  value: {
    fontSize: 24,
    fontFamily: 'IBMPlexSans_700Bold',
    marginBottom: 4,
  },
  label: {
    fontSize: 11,
    fontFamily: 'IBMPlexSans_400Regular',
    textAlign: 'center',
  },
  badgeContainer: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
});

export default DashboardStatCard;

