import React from 'react';
import { View, Text, Modal, ScrollView, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const AdminModal = ({
  visible,
  onClose,
  title,
  children,
  footer,
  maxBodyHeight = 600,
  animationType = 'slide',
  width = '96%',
}) => {
  const { theme } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType={animationType}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { backgroundColor: theme.card, width, maxHeight: '90%' }]}>
          <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.primary }]}>
              {title}
            </Text>
            <TouchableOpacity 
              style={[styles.closeButton, { backgroundColor: theme.background }]}
              onPress={onClose}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="close" size={24} color={theme.muted} />
            </TouchableOpacity>
          </View>
          
          <ScrollView 
            style={[styles.modalBody, { maxHeight: maxBodyHeight }]} 
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
          
          {footer && (
            <View style={[styles.modalFooter, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
              {footer}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    borderRadius: 16,
    margin: 12,
    marginTop: 40,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 24,
    elevation: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 22,
    fontFamily: 'IBMPlexSans_700Bold',
    flex: 1,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    maxHeight: 600,
  },
  modalFooter: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    paddingVertical: 20,
    gap: 16,
    borderTopWidth: 1,
  },
});

export default AdminModal;

