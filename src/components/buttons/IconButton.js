import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

export const IconButton = ({
    icon,
    onPress,
    variant = 'circular', // 'circular' | 'square'
    size = 'medium', // 'small' | 'medium' | 'large'
    backgroundColor = null,
    style = {},
}) => {
    const { theme } = useTheme();

    const sizeMap = {
        small: 36,
        medium: 44,
        large: 52,
    };

    const buttonSize = sizeMap[size];
    const borderRadius = variant === 'circular' ? buttonSize / 2 : 12;

    return (
        <TouchableOpacity
            style={[
                styles.button,
                {
                    width: buttonSize,
                    height: buttonSize,
                    borderRadius,
                    backgroundColor: backgroundColor || theme.card,
                },
                style,
            ]}
            onPress={onPress}
            activeOpacity={0.7}
        >
            {icon}
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    button: {
        justifyContent: 'center',
        alignItems: 'center',
    },
});
