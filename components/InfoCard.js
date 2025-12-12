import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const InfoCard = ({
  title,
  icon,
  iconColor,
  children,
  actionButton,
  actionText,
  onActionPress,
  onPress,
  style,
  headerStyle,
  showLeftBorder = false,
  leftBorderColor,
  ...otherProps
}) => {
  const { theme } = useTheme();

  const styles = StyleSheet.create({
    card: {
      backgroundColor: theme.card,
      padding: 16,
      marginBottom: 16,
      borderRadius: 8,
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 2,
      ...(showLeftBorder && {
        borderLeftWidth: 4,
        borderLeftColor: leftBorderColor || theme.secondaryGreen,
      }),
      ...style,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 20,
      paddingBottom: 12,
      ...headerStyle,
    },
    cardTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginLeft: 12,
      flex: 1,
    },
    actionButton: {
      marginLeft: 'auto',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 14,
      backgroundColor: theme.background,
    },
    actionText: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    content: {
      flex: 1,
    },
  });

  const CardWrapper = onPress ? TouchableOpacity : View;

  return (
    <CardWrapper 
      style={styles.card} 
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      {...otherProps}
    >
      {(title || icon) && (
        <View style={styles.cardHeader}>
          {icon && (
            <MaterialCommunityIcons 
              name={icon} 
              size={20} 
              color={iconColor || theme.primary} 
            />
          )}
          {title && <Text style={styles.cardTitle}>{title}</Text>}
          {(actionButton || onActionPress) && (
            <TouchableOpacity 
              style={styles.actionButton}
              onPress={onActionPress}
            >
              {actionButton || <Text style={styles.actionText}>{actionText}</Text>}
            </TouchableOpacity>
          )}
        </View>
      )}
      <View style={styles.content}>
        {children}
      </View>
    </CardWrapper>
  );
};

export default InfoCard;
