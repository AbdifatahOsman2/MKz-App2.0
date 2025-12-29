import React, { useState, useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  Pressable,
  StyleSheet, 
  Animated,
  Platform 
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const FormInput = forwardRef(({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  hint,
  keyboardType = 'default',
  autoCapitalize = 'none',
  secureTextEntry = false,
  multiline = false,
  maxLength,
  returnKeyType = 'next',
  onSubmitEditing,
  editable = true,
  required = false,
  validationIcon = false,
  leftIcon,
  rightIcon,
  onRightIconPress,
  containerStyle,
  inputStyle,
  testID,
  ...otherProps
}, ref) => {
  const { theme } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [isValid, setIsValid] = useState(false);
  const [showPassword, setShowPassword] = useState(!secureTextEntry);
  
  // Internal ref for the TextInput
  const inputRef = useRef(null);
  
  // Expose focus method to parent components
  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
    blur: () => inputRef.current?.blur(),
    clear: () => inputRef.current?.clear(),
  }));
  
  // Handle tap on input container to focus
  const handleContainerPress = () => {
    if (editable) {
      inputRef.current?.focus();
    }
  };
  
  const animatedValue = useRef(new Animated.Value(value ? 1 : 0)).current;
  const shakeAnimation = useRef(new Animated.Value(0)).current;
  const focusAnimation = useRef(new Animated.Value(0)).current;
  const scaleAnimation = useRef(new Animated.Value(1)).current;

  // Validate input
  useEffect(() => {
    if (required && value) {
      setIsValid(value.trim().length > 0);
    } else if (!required && value) {
      setIsValid(true);
    } else {
      setIsValid(false);
    }
  }, [value, required]);

  // Animate label position
  useEffect(() => {
    const animation = Animated.timing(animatedValue, {
      toValue: (isFocused || value) ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [isFocused, value]);

  // Focus animation
  useEffect(() => {
    const animation = Animated.timing(focusAnimation, {
      toValue: isFocused ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [isFocused]);

  // Error shake animation
  useEffect(() => {
    let animation;
    if (error) {
      animation = Animated.sequence([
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
      ]);
      animation.start();
    }
    return () => animation?.stop();
  }, [error]);

  // Success animation
  useEffect(() => {
    let animation;
    if (isValid && value && !error) {
      animation = Animated.spring(scaleAnimation, {
        toValue: 1.02,
        duration: 150,
        useNativeDriver: true,
      });
      animation.start(() => {
        Animated.spring(scaleAnimation, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }).start();
      });
    }
    return () => animation?.stop();
  }, [isValid, value, error]);

  const handleFocus = () => {
    setIsFocused(true);
  };

  const handleBlur = () => {
    setIsFocused(false);
  };

  const handleTextChange = (text) => {
    onChangeText(text);
  };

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
    outputRange: [theme.muted, isFocused ? theme.secondaryGreen : theme.primary],
  });

  const borderColor = focusAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [error ? theme.error : theme.border, error ? theme.error : theme.secondaryGreen],
  });

  const shadowOpacity = focusAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0.05, 0.15],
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
      transform: [
        { translateX: shakeAnimation },
        { scale: scaleAnimation }
      ],
    },
    inputPressable: {
      width: '100%',
    },
    input: {
      backgroundColor: theme.card,
      borderRadius: 0,
      paddingHorizontal: leftIcon ? 48 : 16,
      paddingRight: (rightIcon || secureTextEntry || validationIcon) ? 48 : 16,
      paddingTop: 20,
      paddingBottom: 12,
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      minHeight: multiline ? 80 : 52,
      width: '100%',
      textAlignVertical: multiline ? 'top' : 'center',
      ...inputStyle,
    },
    animatedInput: {
      width: '100%',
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
      flexDirection: 'row',
      alignItems: 'center',
    },
    iconTouchArea: {
      minWidth: 44,
      minHeight: 44,
      justifyContent: 'center',
      alignItems: 'center',
      marginLeft: 4,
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
    validationIcon: {
      marginLeft: 8,
    },
    requiredAsterisk: {
      color: theme.error,
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
  });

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
                color={isFocused ? theme.secondaryGreen : theme.muted}
              />
            </View>
          )}

          {/* Input Field - Wrapped in Pressable for full-width touch target */}
          <Pressable 
            onPress={handleContainerPress}
            style={styles.inputPressable}
            accessible={false}
          >
            <Animated.View
              style={[
                styles.animatedInput,
                {
                  borderColor: borderColor,
                  shadowColor: theme.primary,
                  shadowOpacity: shadowOpacity,
                },
              ]}
              pointerEvents="box-none"
            >
              <TextInput
                ref={inputRef}
                style={styles.input}
                value={value}
                onChangeText={handleTextChange}
                onFocus={handleFocus}
                onBlur={handleBlur}
                placeholder=""
                keyboardType={keyboardType}
                autoCapitalize={autoCapitalize}
                secureTextEntry={secureTextEntry && !showPassword}
                multiline={multiline}
                maxLength={maxLength}
                returnKeyType={returnKeyType}
                onSubmitEditing={onSubmitEditing}
                editable={editable}
                placeholderTextColor="transparent"
                accessible={true}
                accessibilityLabel={label}
                accessibilityHint={hint || placeholder}
                focusable={editable}
                {...otherProps}
              />
            </Animated.View>
          </Pressable>

          {/* Right Icons */}
          <View style={styles.rightIconContainer}>
            {secureTextEntry && (
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
                style={styles.iconTouchArea}
                activeOpacity={0.6}
                delayPressIn={0}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? "Hide password" : "Show password"}
              >
                <MaterialCommunityIcons
                  name={showPassword ? 'eye-off' : 'eye'}
                  size={20}
                  color={theme.muted}
                />
              </TouchableOpacity>
            )}
            
            {validationIcon && isValid && !error && (
              <MaterialCommunityIcons
                name="check-circle"
                size={20}
                color={theme.success}
                style={styles.validationIcon}
              />
            )}
            
            {rightIcon && (
              <TouchableOpacity
                onPress={onRightIconPress}
                hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
                style={styles.iconTouchArea}
                activeOpacity={0.6}
                delayPressIn={0}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel="Action button"
              >
                <MaterialCommunityIcons
                  name={rightIcon}
                  size={20}
                  color={isFocused ? theme.secondaryGreen : theme.muted}
                />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Error Message */}
        {error && <Text style={styles.errorText}>{error}</Text>}
        
        {/* Hint Message */}
        {hint && !error && <Text style={styles.hintText}>{hint}</Text>}
      </Animated.View>
    </View>
  );
});

export default FormInput;
