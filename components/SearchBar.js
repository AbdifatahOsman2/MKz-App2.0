import React from 'react';
import { View, TextInput, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const SearchBar = ({
  placeholder = 'Search...',
  value,
  onChangeText,
  style,
  containerStyle,
  inputStyle,
  icon = 'magnify',
  ...otherProps
}) => {
  const { theme } = useTheme();

  const styles = StyleSheet.create({
    wrapper: {
      paddingHorizontal: 20,
      marginBottom: 20,
      ...containerStyle,
    },
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      height: 44,
      backgroundColor: theme.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      ...style,
    },
    icon: {
      marginRight: 12,
    },
    input: {
      flex: 1,
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      ...inputStyle,
    },
  });

  return (
    <View style={styles.wrapper}>
      <View style={styles.container}>
        <MaterialCommunityIcons 
          name={icon} 
          size={20} 
          color={theme.muted}
          style={styles.icon}
        />
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={theme.muted}
          value={value}
          onChangeText={onChangeText}
          {...otherProps}
        />
      </View>
    </View>
  );
};

export default SearchBar;
