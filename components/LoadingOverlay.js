import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const LoadingOverlay = ({ visible, text = 'Loading system data...' }) => {
  const { theme } = useTheme();

  if (!visible) return null;

  return (
    <View style={styles.loadingOverlay}>
      <View style={[styles.loadingContainer, { backgroundColor: theme.card }]}>
        <MaterialCommunityIcons 
          name="loading" 
          size={32} 
          color={theme.secondaryGreen} 
          style={{ transform: [{ rotate: '45deg' }] }}
        />
        <Text style={[styles.loadingText, { color: theme.primary }]}>{text}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  loadingContainer: {
    padding: 24,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 8,
  },
  loadingText: {
    fontSize: 16,
    fontFamily: 'IBMPlexSans_600SemiBold',
    marginTop: 12,
  },
});

export default LoadingOverlay;

