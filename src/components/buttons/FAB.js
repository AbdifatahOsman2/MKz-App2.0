import React from 'react';
import { TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

export const FAB = ({
    icon,
    onPress,
    position = 'bottomRight', // 'bottomRight' | 'bottomLeft' | 'topRight' | 'topLeft'
    offset = 20,
    style = {},
}) => {
    const { theme } = useTheme();

    const positionStyles = {
        bottomRight: { bottom: offset, right: offset },
        bottomLeft: { bottom: offset, left: offset },
        topRight: { top: offset, right: offset },
        topLeft: { top: offset, left: offset },
    };

    return (
        <TouchableOpacity
            style={[
                styles.fab,
                {
                    backgroundColor: theme.secondaryGreen,
                    ...positionStyles[position],
                },
                style,
            ]}
            onPress={onPress}
            activeOpacity={0.8}
        >
            {icon}
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    fab: {
        position: 'absolute',
        width: 56,
        height: 56,
        borderRadius: 28,
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 999,
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.3,
                shadowRadius: 8,
            },
            android: {
                elevation: 8,
            },
        }),
    },
});
