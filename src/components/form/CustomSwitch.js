import React from 'react';
import { View, Text, Switch, StyleSheet } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

export const CustomSwitch = ({ label, value, onValueChange, description }) => {
  const { theme } = useTheme();

  return (
    <View style={styles.container}>
      <View style={{ flex: 1 }}>
        <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '600' }]}>
          {label}
        </Text>
        {description && (
          <Text style={[theme.typography.caption, { color: theme.muted, marginTop: 4 }]}>
            {description}
          </Text>
        )}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: theme.muted + '30', true: theme.accent + '50' }}
        thumbColor={value ? theme.accent : theme.card}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
});
