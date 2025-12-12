import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

/**
 * BehaviorScoreBadge - Displays behavior score with color coding
 * @param {number} score - Behavior score (0-100)
 * @param {string} size - 'small', 'medium', 'large'
 * @param {boolean} showLabel - Show status label
 * @param {boolean} showIcon - Show status icon
 * @param {object} style - Additional container styles
 */
const BehaviorScoreBadge = ({ 
  score = 100, 
  size = 'medium', 
  showLabel = false, 
  showIcon = true,
  style 
}) => {
  const { theme } = useTheme();
  
  // Get status based on score
  const getStatus = () => {
    if (score >= 85) return { label: 'Excellent', key: 'excellent' };
    if (score >= 70) return { label: 'Good', key: 'good' };
    if (score >= 51) return { label: 'Needs Improvement', key: 'needs_improvement' };
    return { label: 'Suspended', key: 'suspended' };
  };
  
  // Get color based on score
  const getColor = () => {
    if (score >= 85) return theme.success || '#22C55E'; // Green
    if (score >= 70) return '#EAB308'; // Yellow
    if (score >= 51) return '#F97316'; // Orange
    return theme.error || '#EF4444'; // Red
  };
  
  // Get icon based on status
  const getIcon = () => {
    if (score >= 85) return 'star-circle';
    if (score >= 70) return 'thumb-up';
    if (score >= 51) return 'alert-circle';
    return 'alert-octagon';
  };
  
  const status = getStatus();
  const color = getColor();
  const icon = getIcon();
  
  // Size configurations
  const sizes = {
    small: {
      container: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
      score: { fontSize: 12 },
      icon: 14,
      label: { fontSize: 10 }
    },
    medium: {
      container: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
      score: { fontSize: 16 },
      icon: 18,
      label: { fontSize: 12 }
    },
    large: {
      container: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20 },
      score: { fontSize: 24 },
      icon: 28,
      label: { fontSize: 14 }
    }
  };
  
  const sizeConfig = sizes[size] || sizes.medium;
  
  const styles = StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: color + '15',
      ...sizeConfig.container,
    },
    scoreText: {
      fontFamily: 'IBMPlexSans_700Bold',
      color: color,
      marginLeft: showIcon ? 6 : 0,
      ...sizeConfig.score,
    },
    labelText: {
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: color,
      marginLeft: 6,
      ...sizeConfig.label,
    },
  });
  
  return (
    <View style={[styles.container, style]}>
      {showIcon && (
        <MaterialCommunityIcons name={icon} size={sizeConfig.icon} color={color} />
      )}
      <Text style={styles.scoreText}>{score}</Text>
      {showLabel && (
        <Text style={styles.labelText}>{status.label}</Text>
      )}
    </View>
  );
};

/**
 * BehaviorStatusIndicator - Full status display with score and label
 * For larger displays like cards or detail views
 */
export const BehaviorStatusIndicator = ({ 
  score = 100, 
  suspendedUntil = null,
  style 
}) => {
  const { theme } = useTheme();
  
  const getStatus = () => {
    if (score >= 85) return { label: 'Excellent', key: 'excellent' };
    if (score >= 70) return { label: 'Good', key: 'good' };
    if (score >= 51) return { label: 'Needs Improvement', key: 'needs_improvement' };
    return { label: 'Suspended', key: 'suspended' };
  };
  
  const getColor = () => {
    if (score >= 85) return theme.success || '#22C55E';
    if (score >= 70) return '#EAB308';
    if (score >= 51) return '#F97316';
    return theme.error || '#EF4444';
  };
  
  const getIcon = () => {
    if (score >= 85) return 'star-circle';
    if (score >= 70) return 'thumb-up';
    if (score >= 51) return 'alert-circle';
    return 'alert-octagon';
  };
  
  const status = getStatus();
  const color = getColor();
  const icon = getIcon();
  
  const formatSuspensionDate = (date) => {
    if (!date) return null;
    try {
      const d = new Date(date);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return null;
    }
  };
  
  const styles = StyleSheet.create({
    container: {
      alignItems: 'center',
      padding: 16,
      backgroundColor: color + '10',
      borderRadius: 16,
      borderWidth: 1,
      borderColor: color + '30',
    },
    iconContainer: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: color + '20',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    scoreText: {
      fontSize: 32,
      fontFamily: 'IBMPlexSans_700Bold',
      color: color,
    },
    outOfText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginTop: 2,
    },
    statusLabel: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: color,
      marginTop: 8,
    },
    suspensionText: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.error,
      marginTop: 8,
      textAlign: 'center',
    },
  });
  
  return (
    <View style={[styles.container, style]}>
      <View style={styles.iconContainer}>
        <MaterialCommunityIcons name={icon} size={32} color={color} />
      </View>
      <Text style={styles.scoreText}>{score}</Text>
      <Text style={styles.outOfText}>out of 100</Text>
      <Text style={styles.statusLabel}>{status.label}</Text>
      {status.key === 'suspended' && suspendedUntil && (
        <Text style={styles.suspensionText}>
          Suspended until {formatSuspensionDate(suspendedUntil)}
        </Text>
      )}
    </View>
  );
};

/**
 * BehaviorMiniScore - Compact inline score display
 * For use in lists or inline with text
 */
export const BehaviorMiniScore = ({ score = 100, style }) => {
  const getColor = () => {
    if (score >= 85) return '#22C55E';
    if (score >= 70) return '#EAB308';
    if (score >= 51) return '#F97316';
    return '#EF4444';
  };
  
  const color = getColor();
  
  const styles = StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: color + '15',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 8,
    },
    text: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_700Bold',
      color: color,
    },
  });
  
  return (
    <View style={[styles.container, style]}>
      <Text style={styles.text}>{score}</Text>
    </View>
  );
};

export default BehaviorScoreBadge;

