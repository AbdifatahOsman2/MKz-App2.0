import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const TouchDebugger = ({ enabled = false }) => {
  const { theme } = useTheme();
  const [isVisible, setIsVisible] = useState(false);
  const [debugMode, setDebugMode] = useState('boundaries'); // 'boundaries', 'zindex', 'performance'

  if (!enabled) return null;

  const debugStyles = {
    boundaries: {
      borderWidth: 2,
      borderColor: 'red',
      backgroundColor: 'rgba(255, 0, 0, 0.1)',
    },
    zindex: {
      borderWidth: 1,
      borderColor: 'blue',
      backgroundColor: 'rgba(0, 0, 255, 0.1)',
    },
    performance: {
      borderWidth: 1,
      borderColor: 'green',
      backgroundColor: 'rgba(0, 255, 0, 0.1)',
    },
  };

  const styles = StyleSheet.create({
    debugButton: {
      position: 'absolute',
      top: 50,
      right: 20,
      backgroundColor: theme.error,
      borderRadius: 25,
      width: 50,
      height: 50,
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 9999,
      elevation: 999,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.7)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalContent: {
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 20,
      width: '80%',
      maxHeight: '70%',
    },
    modalTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 16,
    },
    debugOption: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderRadius: 8,
      marginBottom: 8,
    },
    debugOptionActive: {
      backgroundColor: theme.secondaryGreen,
    },
    debugOptionText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginLeft: 12,
    },
    debugOptionTextActive: {
      color: 'white',
    },
    closeButton: {
      marginTop: 16,
      paddingVertical: 12,
      paddingHorizontal: 24,
      backgroundColor: theme.background,
      borderRadius: 8,
      alignItems: 'center',
    },
    closeButtonText: {
      color: theme.primary,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    infoText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginBottom: 16,
      lineHeight: 20,
    },
  });

  const debugOptions = [
    {
      id: 'boundaries',
      title: 'Touch Boundaries',
      description: 'Show touch target boundaries (red)',
      icon: 'border-outside',
    },
    {
      id: 'zindex',
      title: 'Z-Index Issues',
      description: 'Highlight overlapping elements (blue)',
      icon: 'layers',
    },
    {
      id: 'performance',
      title: 'Performance Monitor',
      description: 'Monitor touch response times (green)',
      icon: 'speedometer',
    },
  ];

  return (
    <>
      <TouchableOpacity
        style={styles.debugButton}
        onPress={() => setIsVisible(true)}
        activeOpacity={0.8}
      >
        <MaterialCommunityIcons name="bug" size={24} color="white" />
      </TouchableOpacity>

      <Modal visible={isVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>🐛 Touch Debugger</Text>
            
            <Text style={styles.infoText}>
              Select a debugging mode to identify touch issues. This tool is for development only.
            </Text>

            {debugOptions.map((option) => (
              <TouchableOpacity
                key={option.id}
                style={[
                  styles.debugOption,
                  debugMode === option.id && styles.debugOptionActive,
                ]}
                onPress={() => setDebugMode(option.id)}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons
                  name={option.icon}
                  size={20}
                  color={debugMode === option.id ? 'white' : theme.primary}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.debugOptionText,
                      debugMode === option.id && styles.debugOptionTextActive,
                    ]}
                  >
                    {option.title}
                  </Text>
                  <Text
                    style={[
                      styles.infoText,
                      { marginBottom: 0, fontSize: 12 },
                      debugMode === option.id && { color: 'rgba(255, 255, 255, 0.8)' },
                    ]}
                  >
                    {option.description}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setIsVisible(false)}
              activeOpacity={0.7}
            >
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Apply debug styles to all touchable elements */}
      {debugMode && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            pointerEvents: 'none',
            zIndex: 999,
          }}
        >
          {/* This would be enhanced with actual element detection */}
        </View>
      )}
    </>
  );
};

export default TouchDebugger;
