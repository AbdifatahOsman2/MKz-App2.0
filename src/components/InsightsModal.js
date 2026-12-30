import React from 'react';
import { View, Text, Modal, ScrollView, TouchableOpacity, TouchableWithoutFeedback, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import InsightsReport from './InsightsReport';
import { fonts } from '../theme';

// AI insights as a pop-up in the middle of the screen. Children go under the summary.
export default function InsightsModal({ visible, onClose, load, scope, audience, children }) {
  const { theme } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {visible ? (
        <View style={styles.overlay}>
          <TouchableWithoutFeedback onPress={onClose}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={[styles.popup, { backgroundColor: theme.background }]}>
            <View style={styles.header}>
              <Text style={[styles.title, { color: theme.ink }]}>AI insights</Text>
              <TouchableOpacity accessibilityLabel="Close" onPress={onClose} style={[styles.close, { backgroundColor: theme.card }]}>
                <X size={20} color={theme.ink} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.body} contentContainerStyle={{ gap: 10 }} showsVerticalScrollIndicator={false}>
              <InsightsReport load={load} scope={scope} audience={audience} />
              {children}
            </ScrollView>
          </View>
        </View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', paddingHorizontal: 20, backgroundColor: 'rgba(10,14,24,0.6)' },
  popup: { borderRadius: 28, padding: 16, maxHeight: '78%', width: '100%', maxWidth: 440, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  title: { flex: 1, fontFamily: fonts.bold, fontSize: 20, letterSpacing: -0.4 },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  body: { flexShrink: 1, flexGrow: 0 },
});
