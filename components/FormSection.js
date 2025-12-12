import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const FormSection = ({ 
  title, 
  subtitle, 
  icon, 
  children, 
  showDivider = false,
  containerStyle,
  headerStyle 
}) => {
  const { theme } = useTheme();

  const styles = StyleSheet.create({
    container: {
      marginBottom: 28,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 16,
      paddingBottom: showDivider ? 12 : 0,
      borderBottomWidth: showDivider ? 1 : 0,
      borderBottomColor: theme.border + '40',
    },
    iconContainer: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: theme.secondaryGreen + '15',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    textContainer: {
      flex: 1,
    },
    title: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: subtitle ? 4 : 0,
      letterSpacing: 0.3,
    },
    subtitle: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      lineHeight: 20,
    },
    content: {
      // Container for form inputs
    },
    dividerLine: {
      height: 1,
      backgroundColor: theme.border + '20',
      marginVertical: 20,
      marginHorizontal: 8,
    },
  });

  return (
    <View style={[styles.container, containerStyle]}>
      {(title || icon) && (
        <View style={[styles.header, headerStyle]}>
          {icon && (
            <View style={styles.iconContainer}>
              <MaterialCommunityIcons
                name={icon}
                size={18}
                color={theme.secondaryGreen}
              />
            </View>
          )}
          
          {title && (
            <View style={styles.textContainer}>
              <Text style={styles.title}>{title}</Text>
              {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
            </View>
          )}
        </View>
      )}
      
      <View style={styles.content}>
        {children}
      </View>
      
      {showDivider && !title && !icon && (
        <View style={styles.dividerLine} />
      )}
    </View>
  );
};

export default FormSection;
