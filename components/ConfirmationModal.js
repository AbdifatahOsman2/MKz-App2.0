import React, { useState } from 'react';
import { 
  View, 
  Text, 
  Modal, 
  TouchableOpacity, 
  TextInput,
  StyleSheet,
  ScrollView 
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const ConfirmationModal = ({
  visible,
  onClose,
  title,
  message,
  icon = 'alert-circle',
  iconColor,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
  requireTextConfirmation = false,
  confirmationPlaceholder = 'Type DELETE to confirm',
  confirmationKeyword = 'DELETE',
  loading = false,
  children,
  style,
}) => {
  const { theme } = useTheme();
  const [confirmationText, setConfirmationText] = useState('');

  const handleClose = () => {
    setConfirmationText('');
    if (onCancel) {
      onCancel();
    } else {
      onClose();
    }
  };

  const handleConfirm = () => {
    if (requireTextConfirmation && confirmationText !== confirmationKeyword) {
      return;
    }
    setConfirmationText('');
    onConfirm();
  };

  const isConfirmDisabled = loading || (requireTextConfirmation && confirmationText !== confirmationKeyword);

  const styles = StyleSheet.create({
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 20,
    },
    modalContent: {
      backgroundColor: theme.card,
      borderRadius: 20,
      padding: 24,
      maxWidth: 400,
      width: '100%',
      maxHeight: '80%',
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.15,
      shadowRadius: 20,
      elevation: 8,
      ...style,
    },
    modalHeader: {
      alignItems: 'center',
      marginBottom: 20,
    },
    modalIcon: {
      marginBottom: 12,
    },
    modalTitle: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      textAlign: 'center',
    },
    modalMessage: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      textAlign: 'center',
      lineHeight: 24,
      marginBottom: 20,
    },
    confirmationInput: {
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      padding: 12,
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginBottom: 20,
      textAlign: 'center',
    },
    buttonRow: {
      flexDirection: 'row',
      gap: 12,
      marginTop: 20,
    },
    button: {
      flex: 1,
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderRadius: 12,
      alignItems: 'center',
    },
    cancelButton: {
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
    },
    confirmButton: {
      backgroundColor: theme.error,
    },
    confirmButtonPrimary: {
      backgroundColor: theme.secondaryGreen,
    },
    buttonText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    cancelText: {
      color: theme.primary,
    },
    confirmText: {
      color: theme.primary,
    },
    buttonDisabled: {
      opacity: 0.5,
    },
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <MaterialCommunityIcons 
              name={icon} 
              size={48} 
              color={iconColor || theme.primary}
              style={styles.modalIcon}
            />
            <Text style={styles.modalTitle}>{title}</Text>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {message && <Text style={styles.modalMessage}>{message}</Text>}
            
            {children}

            {requireTextConfirmation && (
              <TextInput
                style={styles.confirmationInput}
                placeholder={confirmationPlaceholder}
                placeholderTextColor={theme.muted}
                value={confirmationText}
                onChangeText={setConfirmationText}
                autoCapitalize="characters"
                editable={!loading}
              />
            )}
          </ScrollView>

          <View style={styles.buttonRow}>
            <TouchableOpacity 
              style={[styles.button, styles.cancelButton]}
              onPress={handleClose}
              disabled={loading}
            >
              <Text style={[styles.buttonText, styles.cancelText]}>{cancelText}</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[
                styles.button, 
                iconColor === theme.error ? styles.confirmButton : styles.confirmButtonPrimary,
                isConfirmDisabled && styles.buttonDisabled
              ]}
              onPress={handleConfirm}
              disabled={isConfirmDisabled}
            >
              <Text style={[styles.buttonText, styles.confirmText]}>
                {loading ? 'Please wait...' : confirmText}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default ConfirmationModal;
