import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';

const InfoRow = ({
  label,
  value,
  isLast = false,
  style,
  labelStyle,
  valueStyle,
  showSeparator = false,
}) => {
  const { theme } = useTheme();

  const styles = StyleSheet.create({
    container: {
      paddingVertical: 8,
      ...(!isLast && showSeparator && {
        borderBottomWidth: 1,
        borderBottomColor: theme.background,
      }),
      ...style,
    },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    label: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      flex: 1,
      ...labelStyle,
    },
    value: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      flex: 2,
      textAlign: 'right',
      ...valueStyle,
    },
  });

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{value}</Text>
      </View>
    </View>
  );
};

export default InfoRow;
