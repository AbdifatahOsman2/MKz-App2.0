import React from 'react';
import { View, ActivityIndicator, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

export const LoadingScreen = ({
    message = 'Loading...',
    size = 'large',
}) => {
    const { theme } = useTheme();

    return (
        <View style={styles.container}>
            <ActivityIndicator size={size} color={theme.primary} />
            {message && (
                <Text style={[styles.message, { color: theme.muted }]}>
                    {message}
                </Text>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    message: {
        marginTop: 16,
        fontSize: 15,
        textAlign: 'center',
    },
});
