import React from 'react';
import {
    Modal,
    View,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
} from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { ModalHeader } from './ModalHeader';

// Centred pop-up (the name is kept so existing screens keep working)
export const BottomSheetModal = ({
    visible,
    onClose,
    title,
    children,
    showHeader = true,
}) => {
    const { theme } = useTheme();

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.keyboardView}
            >
                <TouchableOpacity
                    style={StyleSheet.absoluteFill}
                    activeOpacity={1}
                    onPress={onClose}
                />
                <View style={[styles.content, { backgroundColor: theme.card }]}>
                    {showHeader && <ModalHeader title={title} onClose={onClose} />}
                    {children}
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    keyboardView: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 20,
        backgroundColor: 'rgba(10,14,24,0.6)',
    },
    content: {
        borderRadius: 28,
        maxHeight: '85%',
        overflow: 'hidden',
    },
});
