import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';

export const ModalHeader = ({
    title,
    onClose,
    showBorder = true,
    rightAction = null,
}) => {
    const { theme } = useTheme();

    return (
        <View
            style={[
                styles.header,
                {
                    borderBottomColor: theme.border,
                    borderBottomWidth: showBorder ? 1 : 0,
                },
            ]}
        >
            <Text style={[styles.title, { color: theme.primary }]}>{title}</Text>
            {rightAction || (
                <TouchableOpacity
                    onPress={onClose}
                    style={[styles.closeButton, { backgroundColor: theme.background }]}
                    activeOpacity={0.7}
                >
                    <X size={20} color={theme.primary} />
                </TouchableOpacity>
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
        paddingVertical: 16,
    },
    title: {
        fontSize: 20,
        fontWeight: '700',
        flex: 1,
        letterSpacing: -0.3,
    },
    closeButton: {
        padding: 8,
        borderRadius: 20,
    },
});
