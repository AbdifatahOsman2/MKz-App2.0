import React from 'react';
import { Modal, View, Platform, StyleSheet } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { ModalHeader } from './ModalHeader';

export const CenteredModal = ({
    visible,
    onClose,
    title,
    children,
    maxWidth = 500,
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
            <View style={styles.overlay}>
                <View
                    style={[
                        styles.content,
                        {
                            backgroundColor: theme.card,
                            maxWidth,
                        },
                    ]}
                >
                    {showHeader && <ModalHeader title={title} onClose={onClose} />}
                    {children}
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    content: {
        borderRadius: 20,
        width: '92%',
        maxHeight: '80%',
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.25,
                shadowRadius: 12,
            },
            android: {
                elevation: 8,
            },
        }),
    },
});
