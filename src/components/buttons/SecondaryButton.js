import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

export const SecondaryButton = ({
    label,
    onPress,
    disabled = false,
    icon = null,
    style = {},
    fullWidth = false,
}) => {
    const { theme } = useTheme();

    return (
        <TouchableOpacity
            style={[
                styles.button,
                {
                    borderColor: theme.border,
                    backgroundColor: theme.background,
                    opacity: disabled ? 0.6 : 1,
                },
                fullWidth && styles.fullWidth,
                style,
            ]}
            onPress={onPress}
            disabled={disabled}
            activeOpacity={0.7}
        >
            <View style={styles.content}>
                {icon && <View style={styles.iconContainer}>{icon}</View>}
                <Text style={[styles.label, { color: theme.primary }]}>{label}</Text>
            </View>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    button: {
        paddingVertical: 14,
        paddingHorizontal: 24,
        borderRadius: 999,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 50,
    },
    fullWidth: {
        flex: 1,
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    iconContainer: {
        marginRight: 8,
    },
    label: {
        fontSize: 16,
        fontWeight: '600',
    },
});
