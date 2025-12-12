import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const ScreenHeader = ({
  title,
  onBackPress,
  rightButton,
  rightIcon = 'cog-outline',
  onRightPress,
  showBackButton = true,
  style,
  titleStyle,
  containerStyle,
}) => {
  const { theme } = useTheme();

  const styles = StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      marginBottom: 20,
      justifyContent: 'space-between',
      ...containerStyle,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    backButton: {
      padding: 6,
      marginRight: 15,
    },
    title: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      flex: 1,
      ...titleStyle,
    },
    rightButton: {
      padding: 6,
    },
  });

  return (
    <View style={[styles.header, style]}>
      <View style={styles.headerLeft}>
        {showBackButton && (
          <TouchableOpacity 
            style={styles.backButton}
            onPress={onBackPress}
          >
            <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
          </TouchableOpacity>
        )}
        <Text style={styles.title}>{title}</Text>
      </View>
      
      {(rightButton || onRightPress) && (
        <TouchableOpacity 
          style={styles.rightButton}
          onPress={onRightPress}
        >
          {rightButton || (
            <MaterialCommunityIcons name={rightIcon} size={24} color={theme.primary} />
          )}
        </TouchableOpacity>
      )}
    </View>
  );
};

export default ScreenHeader;
