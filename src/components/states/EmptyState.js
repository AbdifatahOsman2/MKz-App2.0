import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

export const EmptyState = ({
    icon,
    title,
    message,
    action = null,
}) => {
    const { theme } = useTheme();

    return (
        <View style={styles.container}>
            {icon && <View style={styles.iconContainer}>{icon}</View>}
            {title && (
                <Text style={[styles.title, { color: theme.primary }]}>
                    {title}
                </Text>
            )}
            {message && (
                <Text style={[styles.message, { color: theme.muted }]}>
                    {message}
                </Text>
            )}
            {action && <View style={styles.actionContainer}>{action}</View>}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 40,
    },
    iconContainer: {
        marginBottom: 16,
    },
    title: {
        fontSize: 20,
        fontWeight: '600',
        textAlign: 'center',
        marginBottom: 8,
    },
    message: {
        fontSize: 15,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 24,
    },
    actionContainer: {
        marginTop: 8,
    },
});
