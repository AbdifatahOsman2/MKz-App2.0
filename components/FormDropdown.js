import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  StyleSheet,
  Animated,
  Modal,
  ScrollView,
  Platform,
  Dimensions
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const { height: screenHeight } = Dimensions.get('window');

const FormDropdown = ({
  label,
  value,
  onSelect,
  options = [],
  error,
  hint,
  placeholder = 'Select an option',
  required = false,
  disabled = false,
  searchable = false,
  multiSelect = false,
  leftIcon,
  containerStyle,

  testID,
  ...otherProps
}) => {
  const { theme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  const animatedValue = useRef(new Animated.Value(value ? 1 : 0)).current;
  const shakeAnimation = useRef(new Animated.Value(0)).current;
  const focusAnimation = useRef(new Animated.Value(0)).current;
  const dropdownAnimation = useRef(new Animated.Value(0)).current;

  // Animate label position
  useEffect(() => {
    Animated.timing(animatedValue, {
      toValue: (isOpen || value) ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [isOpen, value]);

  // Focus animation
  useEffect(() => {
    Animated.timing(focusAnimation, {
      toValue: isOpen ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [isOpen]);

  // Dropdown animation
  useEffect(() => {
    if (isOpen) {
      Animated.spring(dropdownAnimation, {
        toValue: 1,
        tension: 180,
        friction: 12,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(dropdownAnimation, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [isOpen]);

  // Error shake animation
  useEffect(() => {
    if (error) {
      Animated.sequence([
        Animated.timing(shakeAnimation, {
          toValue: 10,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnimation, {
          toValue: -10,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnimation, {
          toValue: 0,
          duration: 100,
          useNativeDriver: true,
        })
      ]).start();
    }
  }, [error]);

  const handlePress = () => {
    if (!disabled) {
      setIsOpen(!isOpen);
    }
  };

  const handleSelect = (option) => {
    if (multiSelect) {
      // Handle multi-select logic
      const currentValues = Array.isArray(value) ? value : [];
      const isSelected = currentValues.some(v => v.value === option.value);
      
      if (isSelected) {
        onSelect(currentValues.filter(v => v.value !== option.value));
      } else {
        onSelect([...currentValues, option]);
      }
    } else {
      onSelect(option);
      setIsOpen(false);
    }
  };

  const getDisplayValue = () => {
    if (multiSelect && Array.isArray(value)) {
      if (value.length === 0) return placeholder || 'Select options';
      if (value.length === 1) return value[0].label;
      return `${value.length} items selected`;
    }
    
    return value?.label || placeholder || 'Select an option';
  };

  const filteredOptions = searchable
    ? options.filter(option =>
        option.label.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : options;

  const labelTop = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [14, -8],
  });

  const labelFontSize = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 12],
  });

  const labelColor = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [theme.muted, isOpen ? theme.secondaryGreen : theme.primary],
  });

  const borderColor = focusAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [error ? theme.error : theme.border, error ? theme.error : theme.secondaryGreen],
  });

  const shadowOpacity = focusAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0.05, 0.15],
  });

  const dropdownScale = dropdownAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1],
  });

  const dropdownOpacity = dropdownAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const styles = StyleSheet.create({
    container: {
      marginBottom: 24,
      width: '100%',
    },
    inputContainer: {
      position: 'relative',
      width: '100%',
    },
    animatedContainer: {
      width: '100%',
      transform: [{ translateX: shakeAnimation }],
    },
    dropdownTrigger: {
      width: '100%',
      minHeight: 52,
      justifyContent: 'center',
    },
    trigger: {
      backgroundColor: theme.card,
      borderRadius: 0,
      paddingHorizontal: leftIcon ? 48 : 16,
      paddingRight: 48,
      paddingTop: 20,
      paddingBottom: 12,
      minHeight: 52,
      width: '100%',
      justifyContent: 'center',
      borderWidth: 1.5,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 8,
      elevation: 3,
    },
    label: {
      position: 'absolute',
      left: leftIcon ? 48 : 16,
      backgroundColor: theme.card,
      paddingHorizontal: 8,
      borderRadius: 0,
      fontFamily: 'IBMPlexSans_700Bold',
      fontSize: 14,
      color: theme.primary,
      zIndex: 1,
      letterSpacing: 0.5,
    },
    triggerText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
    },
    placeholderText: {
      color: theme.muted,
    },
    leftIconContainer: {
      position: 'absolute',
      left: 12,
      top: 16,
      zIndex: 2,
    },
    rightIconContainer: {
      position: 'absolute',
      right: 12,
      top: 16,
      zIndex: 2,
    },
    errorText: {
      color: theme.error,
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      marginTop: 6,
      marginLeft: 4,
    },
    hintText: {
      color: theme.muted,
      fontSize: 13,
      fontFamily: 'IBMPlexSans_400Regular',
      marginTop: 4,
      marginLeft: 4,
    },
    requiredAsterisk: {
      color: theme.error,
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    
    // Modal styles
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    modalContent: {
      backgroundColor: theme.card,
      borderRadius: 0,
      maxHeight: screenHeight * 0.6,
      width: '100%',
      maxWidth: 400,
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 20,
      elevation: 10,
    },
    modalHeader: {
      paddingHorizontal: 20,
      paddingTop: 20,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.border + '30',
    },
    modalTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      textAlign: 'center',
    },
    optionsList: {
      maxHeight: screenHeight * 0.4,
    },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.border + '20',
    },
    optionSelected: {
      backgroundColor: theme.secondaryGreen + '10',
    },
    optionText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      flex: 1,
    },
    optionSelectedText: {
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.secondaryGreen,
    },
    checkIcon: {
      marginLeft: 12,
    },
    closeButton: {
      alignSelf: 'center',
      padding: 16,
      marginTop: 8,
    },
    closeButtonText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.secondaryGreen,
    },
  });

  const isOptionSelected = (option) => {
    if (multiSelect && Array.isArray(value)) {
      return value.some(v => v.value === option.value);
    }
    return value && value.value === option.value;
  };

  return (
    <View style={[styles.container, containerStyle]} testID={testID}>
      <Animated.View style={styles.animatedContainer} pointerEvents="box-none">
        <View style={styles.inputContainer} pointerEvents="box-none">
          {/* Floating Label */}
          <Animated.Text
            style={[
              styles.label,
              {
                top: labelTop,
                fontSize: labelFontSize,
                color: labelColor,
              },
            ]}
            pointerEvents="none"
          >
            {label}
            {required && <Text style={styles.requiredAsterisk}> *</Text>}
          </Animated.Text>

          {/* Left Icon */}
          {leftIcon && (
            <View style={styles.leftIconContainer} pointerEvents="none">
              <MaterialCommunityIcons
                name={leftIcon}
                size={20}
                color={isOpen ? theme.secondaryGreen : theme.muted}
              />
            </View>
          )}

          {/* Trigger */}
          <TouchableOpacity
            onPress={handlePress}
            disabled={disabled}
            activeOpacity={0.6}
            delayPressIn={0}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.dropdownTrigger}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={`${label}. Current selection: ${getDisplayValue()}`}
            accessibilityHint="Tap to open dropdown menu"
          >
            <Animated.View
              style={[
                styles.trigger,
                {
                  borderColor: borderColor,
                  shadowColor: theme.primary,
                  shadowOpacity: shadowOpacity,
                  opacity: disabled ? 0.6 : 1,
                },
              ]}
              pointerEvents="none"
            >
              <Text
                style={[
                  styles.triggerText,
                  (!value || (multiSelect && Array.isArray(value) && value.length === 0)) && styles.placeholderText,
                ]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {getDisplayValue()}
              </Text>
            </Animated.View>
          </TouchableOpacity>

          {/* Dropdown Arrow */}
          <View style={styles.rightIconContainer} pointerEvents="none">
            <MaterialCommunityIcons
              name={isOpen ? 'chevron-up' : 'chevron-down'}
              size={24}
              color={isOpen ? theme.secondaryGreen : theme.muted}
            />
          </View>
        </View>

        {/* Error Message */}
        {error && <Text style={styles.errorText}>{error}</Text>}
        
        {/* Hint Message */}
        {hint && !error && <Text style={styles.hintText}>{hint}</Text>}
      </Animated.View>

      {/* Dropdown Modal */}
      <Modal
        visible={isOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
      >
        <TouchableWithoutFeedback onPress={() => setIsOpen(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
          <Animated.View
            style={[
              styles.modalContent,
              {
                transform: [{ scale: dropdownScale }],
                opacity: dropdownOpacity,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{label}</Text>
            </View>

                <ScrollView 
                  style={styles.optionsList} 
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
              {filteredOptions.map((option, index) => {
                const selected = isOptionSelected(option);
                return (
                  <TouchableOpacity
                    key={option.value || index}
                    style={[styles.option, selected && styles.optionSelected]}
                    onPress={() => handleSelect(option)}
                        activeOpacity={0.6}
                        delayPressIn={0}
                    accessible={true}
                    accessibilityRole="button"
                    accessibilityLabel={`${option.label}${selected ? ', selected' : ''}`}
                    accessibilityState={{ selected: selected }}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        selected && styles.optionSelectedText,
                      ]}
                    >
                      {option.label}
                    </Text>
                    {selected && (
                      <MaterialCommunityIcons
                        name="check"
                        size={20}
                        color={theme.secondaryGreen}
                        style={styles.checkIcon}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setIsOpen(false)}
                  activeOpacity={0.6}
                  delayPressIn={0}
                  hitSlop={{ top: 10, bottom: 10, left: 20, right: 20 }}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel={multiSelect ? "Done selecting" : "Close dropdown"}
            >
              <Text style={styles.closeButtonText}>
                {multiSelect ? 'Done' : 'Close'}
              </Text>
            </TouchableOpacity>
          </Animated.View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
};

export default FormDropdown;
