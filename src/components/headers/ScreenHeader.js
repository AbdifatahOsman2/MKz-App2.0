import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

export const ScreenHeader = ({
    title,
    subtitle = null,
    leftAction = null,
    rightActions = [],
}) => {
    const { theme } = useTheme();

    return (
        <View style={styles.header}>
            <View style={styles.leftSection}>
                {leftAction && <View style={styles.leftAction}>{leftAction}</View>}
                <View style={styles.titleContainer}>
                    <Text style={[styles.title, { color: theme.primary }]}>{title}</Text>
                    {subtitle && (
                        <Text style={[styles.subtitle, { color: theme.muted }]}>{subtitle}</Text>
                    )}
                </View>
            </View>
            {rightActions.length > 0 && (
                <View style={styles.rightSection}>
                    {rightActions.map((action, index) => (
                        <View key={index} style={styles.actionButton}>
                            {action}
                        </View>
                    ))}
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 12,
        paddingTop: Platform.OS === 'ios' ? 50 : 20,
    },
    leftSection: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    leftAction: {
        marginRight: 12,
    },
    titleContainer: {
        flex: 1,
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        letterSpacing: -0.5,
    },
    subtitle: {
        fontSize: 14,
        margintop: 4,
    },
    rightSection: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    actionButton: {
        marginLeft: 8,
    },
});
