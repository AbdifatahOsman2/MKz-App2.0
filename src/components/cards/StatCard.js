import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { Card } from './Card';

export const StatCard = ({
    icon,
    value,
    label,
    color = null,
    onPress = null,
}) => {
    const { theme } = useTheme();
    const statColor = color || theme.primary;

    return (
        <Card onPress={onPress} padding="medium" style={styles.container}>
            <View style={styles.iconContainer}>{icon}</View>
            <Text style={[styles.value, { color: statColor }]}>{value}</Text>
            <Text style={[styles.label, { color: theme.muted }]}>{label}</Text>
        </Card>
    );
};

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 100,
    },
    iconContainer: {
        marginBottom: 8,
    },
    value: {
        fontSize: 24,
        fontWeight: '700',
        marginBottom: 4,
    },
    label: {
        fontSize: 13,
        fontWeight: '500',
        textAlign: 'center',
    },
});
