import React, { useRef, useEffect } from 'react';
import { 
  TouchableOpacity, 
  Text, 
  StyleSheet, 
  Animated, 
  View,
  Platform 
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const SubmitButton = ({
  title = 'Submit',
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary', // 'primary', 'secondary', 'outline'
  size = 'large', // 'small', 'medium', 'large'
  icon,
  iconPosition = 'left', // 'left', 'right'
  success = false,
  style,
  textStyle,

  gradient = false,
  ...otherProps
}) => {
  const { theme } = useTheme();
  
  const scaleAnimation = useRef(new Animated.Value(1)).current;
  const opacityAnimation = useRef(new Animated.Value(1)).current;
  const successAnimation = useRef(new Animated.Value(0)).current;
  const loadingAnimation = useRef(new Animated.Value(0)).current;

  // Loading animation
  useEffect(() => {
    if (loading) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(loadingAnimation, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(loadingAnimation, {
            toValue: 0,
            duration: 1000,
            useNativeDriver: true,
          })
        ])
      );
      pulse.start();
      
      return () => pulse.stop();
    }
  }, [loading]);

  // Success animation
  useEffect(() => {
    if (success) {
      Animated.spring(successAnimation, {
        toValue: 1,
        tension: 180,
        friction: 12,
        useNativeDriver: true,
      }).start();


    } else {
      successAnimation.setValue(0);
    }
  }, [success]);

  const handlePressIn = () => {
    if (!disabled && !loading) {
      Animated.parallel([
        Animated.spring(scaleAnimation, {
          toValue: 0.96,
          tension: 300,
          friction: 10,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnimation, {
          toValue: 0.8,
          duration: 100,
          useNativeDriver: true,
        })
      ]).start();
    }
  };

  const handlePressOut = () => {
    if (!disabled && !loading) {
      Animated.parallel([
        Animated.spring(scaleAnimation, {
          toValue: 1,
          tension: 300,
          friction: 10,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnimation, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        })
      ]).start();
    }
  };

  const handlePress = () => {
    if (!disabled && !loading && onPress) {
      onPress();
    }
  };

  const getButtonSize = () => {
    switch (size) {
      case 'small':
        return { paddingVertical: 10, paddingHorizontal: 16, fontSize: 14, iconSize: 16 };
      case 'medium':
        return { paddingVertical: 12, paddingHorizontal: 20, fontSize: 15, iconSize: 18 };
      case 'large':
      default:
        return { paddingVertical: 16, paddingHorizontal: 24, fontSize: 16, iconSize: 20 };
    }
  };

  const getButtonColors = () => {
    const isDisabled = disabled || loading;
    
    switch (variant) {
      case 'secondary':
        return {
          backgroundColor: isDisabled ? theme.muted + '30' : theme.card,
          textColor: isDisabled ? theme.muted : theme.primary,
          borderColor: isDisabled ? theme.muted + '30' : theme.border,
          borderWidth: 1.5,
        };
      case 'outline':
        return {
          backgroundColor: 'transparent',
          textColor: isDisabled ? theme.muted : theme.secondaryGreen,
          borderColor: isDisabled ? theme.muted : theme.secondaryGreen,
          borderWidth: 1.5,
        };
      case 'primary':
      default:
        return {
          backgroundColor: isDisabled ? theme.muted + '50' : theme.secondaryGreen,
          textColor: isDisabled ? theme.muted : theme.primary,
          borderColor: 'transparent',
          borderWidth: 0,
        };
    }
  };

  const buttonSize = getButtonSize();
  const buttonColors = getButtonColors();
  
  const loadingOpacity = loadingAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 1],
  });

  const successScale = successAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const styles = StyleSheet.create({
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 0,
      backgroundColor: buttonColors.backgroundColor,
      borderWidth: buttonColors.borderWidth,
      borderColor: buttonColors.borderColor,
      paddingVertical: buttonSize.paddingVertical,
      paddingHorizontal: buttonSize.paddingHorizontal,
      shadowColor: variant === 'primary' ? theme.secondaryGreen : 'transparent',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: variant === 'primary' ? 4 : 0,
      minHeight: 48,
    },
    gradientButton: {
      // Add gradient styling if needed
      shadowOpacity: 0.4,
      shadowRadius: 12,
    },
    buttonText: {
      fontSize: buttonSize.fontSize,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: buttonColors.textColor,
      textAlign: 'center',
    },
    loadingText: {
      opacity: 0.7,
    },
    iconContainer: {
      marginHorizontal: 4,
    },
    successIcon: {
      position: 'absolute',
    },
    loadingContainer: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    loadingDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: buttonColors.textColor,
      marginHorizontal: 2,
    },
  });

  const renderIcon = () => {
    if (success) {
      return (
        <Animated.View 
          style={[
            styles.iconContainer, 
            styles.successIcon,
            { transform: [{ scale: successScale }] }
          ]}
        >
          <MaterialCommunityIcons
            name="check-circle"
            size={buttonSize.iconSize}
            color={buttonColors.textColor}
          />
        </Animated.View>
      );
    }

    if (loading) {
      return (
        <View style={[styles.iconContainer, styles.loadingContainer]}>
          {[0, 1, 2].map((index) => (
            <Animated.View
              key={index}
              style={[
                styles.loadingDot,
                {
                  opacity: loadingOpacity,
                  transform: [{
                    translateY: loadingAnimation.interpolate({
                      inputRange: [0, 0.5, 1],
                      outputRange: [0, index === 1 ? -4 : 0, 0],
                    })
                  }]
                }
              ]}
            />
          ))}
        </View>
      );
    }

    if (icon) {
      return (
        <View style={styles.iconContainer}>
          <MaterialCommunityIcons
            name={icon}
            size={buttonSize.iconSize}
            color={buttonColors.textColor}
          />
        </View>
      );
    }

    return null;
  };

  const renderContent = () => {
    if (success) {
      return (
        <Animated.View style={{ opacity: successAnimation }}>
          <Text style={styles.buttonText}>Success!</Text>
        </Animated.View>
      );
    }

    return (
      <>
        {iconPosition === 'left' && renderIcon()}
        <Text style={[styles.buttonText, loading && styles.loadingText]}>
          {loading ? 'Processing...' : title}
        </Text>
        {iconPosition === 'right' && renderIcon()}
      </>
    );
  };

  return (
    <Animated.View
      style={{
        transform: [{ scale: scaleAnimation }],
        opacity: opacityAnimation,
      }}
      pointerEvents="box-none"
    >
      <TouchableOpacity
        style={[
          styles.button,
          gradient && styles.gradientButton,
          style
        ]}
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled || loading}
        activeOpacity={0.7}
        delayPressIn={0}
        hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
        {...otherProps}
      >
        {renderContent()}
      </TouchableOpacity>
    </Animated.View>
  );
};

export default SubmitButton;
