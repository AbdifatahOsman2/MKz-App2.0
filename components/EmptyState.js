import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const EmptyState = ({
  icon = 'inbox-outline',
  title,
  subtitle,
  action,
  style,
  iconSize = 48,
  iconColor,
}) => {
  const { theme } = useTheme();

  const styles = StyleSheet.create({
    container: {
      alignItems: 'center',
      paddingVertical: 40,
      paddingHorizontal: 20,
      ...style,
    },
    icon: {
      marginBottom: 16,
    },
    title: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
      textAlign: 'center',
      marginBottom: title && subtitle ? 8 : 0,
    },
    subtitle: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      lineHeight: 20,
      opacity: 0.8,
    },
    actionContainer: {
      marginTop: 20,
    },
  });

  return (
    <View style={styles.container}>
      <MaterialCommunityIcons 
        name={icon} 
        size={iconSize} 
        color={iconColor || theme.muted}
        style={styles.icon}
      />
      {title && <Text style={styles.title}>{title}</Text>}
      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      {action && (
        <View style={styles.actionContainer}>
          {action}
        </View>
      )}
    </View>
  );
};

export default EmptyState;
