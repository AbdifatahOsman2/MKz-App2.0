import React from 'react';
import { View, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

export const Card = ({
    children,
    onPress = null,
    padding = 'medium', // 'small' | 'medium' | 'large'
    style = {},
}) => {
    const { theme } = useTheme();

    const paddingMap = {
        small: 12,
        medium: 16,
        large: 20,
    };

    const content = (
        <View
            style={[
                styles.card,
                {
                    backgroundColor: theme.card,
                    padding: paddingMap[padding],
                },
                style,
            ]}
        >
            {children}
        </View>
    );

    if (onPress) {
        return (
            <TouchableOpacity activeOpacity={0.7} onPress={onPress}>
                {content}
            </TouchableOpacity>
        );
    }

    return content;
};

const styles = StyleSheet.create({
    card: {
        borderRadius: 12,
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.1,
                shadowRadius: 4,
            },
            android: {
                elevation: 3,
            },
        }),
    },
});
