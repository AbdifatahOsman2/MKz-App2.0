import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  FlatList,
  StyleSheet,
  TouchableWithoutFeedback,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { ChevronDown, Check, X } from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { fonts } from '../../theme';

export function FormCard({ title, icon, iconBg, children }) {
  const { theme } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.card }]}>
      <View style={styles.cardHeader}>
        {icon ? (
          <View style={[styles.iconBox, { backgroundColor: iconBg || theme.navySoft }]}>
            {icon}
          </View>
        ) : null}
        <Text style={[styles.cardTitle, { color: theme.ink }]}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

export function FormField({
  label,
  required,
  value,
  onChangeText,
  placeholder,
  error,
  hint,
  keyboardType,
  autoCapitalize,
  autoCorrect = true,
  multiline = false,
  height,
}) {
  const { theme, isDark } = useTheme();
  const labelColor = isDark ? theme.muted : '#3D4742';
  const borderColor = error ? theme.red : isDark ? theme.border : '#D9DEEA';

  return (
    <View style={styles.fieldGroup}>
      <Text style={[styles.label, { color: labelColor }]}>
        {label}
        {required ? ' *' : ''}
      </Text>
      <TextInput
        style={[
          styles.input,
          {
            backgroundColor: isDark ? theme.background : '#FFFFFF',
            borderColor,
            color: theme.ink,
            height: height || (multiline ? 110 : 50),
            paddingVertical: multiline ? 14 : 0,
            textAlignVertical: multiline ? 'top' : 'center',
          },
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.muted}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        multiline={multiline}
      />
      {error ? (
        <Text style={[styles.errorText, { color: theme.red }]}>{error}</Text>
      ) : hint ? (
        <Text style={[styles.hintText, { color: theme.muted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function FormPhoneInput({ label, required, value, onChangeText, placeholder, error, hint }) {
  const { theme, isDark } = useTheme();
  const labelColor = isDark ? theme.muted : '#3D4742';
  const borderColor = error ? theme.red : isDark ? theme.border : '#D9DEEA';

  return (
    <View style={styles.fieldGroup}>
      <Text style={[styles.label, { color: labelColor }]}>
        {label}
        {required ? ' *' : ''}
      </Text>
      <View
        style={[
          styles.phoneWrap,
          {
            backgroundColor: isDark ? theme.background : '#FFFFFF',
            borderColor,
          },
        ]}
      >
        <View style={[styles.phonePrefix, { borderRightColor: isDark ? theme.border : '#D9DEEA' }]}>
          <Text style={[styles.prefixText, { color: theme.ink }]}>+1</Text>
        </View>
        <TextInput
          style={[styles.phoneInput, { color: theme.ink }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder || '(555) 123-4567'}
          placeholderTextColor={theme.muted}
          keyboardType="phone-pad"
        />
      </View>
      {error ? (
        <Text style={[styles.errorText, { color: theme.red }]}>{error}</Text>
      ) : hint ? (
        <Text style={[styles.hintText, { color: theme.muted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function FormSelect({ label, required, value, options = [], onValueChange, placeholder = 'Select...', error, hint }) {
  const { theme, isDark } = useTheme();
  const [open, setOpen] = useState(false);
  const labelColor = isDark ? theme.muted : '#3D4742';
  const borderColor = error ? theme.red : isDark ? theme.border : '#D9DEEA';

  const selectedOption = options.find((o) => String(o.value) === String(value));

  return (
    <View style={styles.fieldGroup}>
      <Text style={[styles.label, { color: labelColor }]}>
        {label}
        {required ? ' *' : ''}
      </Text>
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setOpen(true);
        }}
        style={[
          styles.selectBox,
          {
            backgroundColor: isDark ? theme.background : '#FFFFFF',
            borderColor,
          },
        ]}
      >
        <Text
          style={[
            styles.selectText,
            { color: selectedOption ? theme.ink : theme.muted },
          ]}
          numberOfLines={1}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </Text>
        <ChevronDown size={18} color={theme.muted} />
      </TouchableOpacity>
      {error ? (
        <Text style={[styles.errorText, { color: theme.red }]}>{error}</Text>
      ) : hint ? (
        <Text style={[styles.hintText, { color: theme.muted }]}>{hint}</Text>
      ) : null}

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback onPress={() => setOpen(false)}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={[styles.modalSheet, { backgroundColor: theme.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.ink }]}>{label}</Text>
              <TouchableOpacity
                onPress={() => setOpen(false)}
                style={[styles.closeBtn, { backgroundColor: theme.background }]}
              >
                <X size={18} color={theme.ink} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={options}
              keyExtractor={(item, idx) => `${String(item.value)}-${idx}`}
              style={{ maxHeight: 340 }}
              renderItem={({ item }) => {
                const active = String(item.value) === String(value);
                return (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      onValueChange(item.value);
                      setOpen(false);
                    }}
                    style={[
                      styles.optionRow,
                      {
                        backgroundColor: active ? theme.navySoft : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        { color: active ? theme.navy : theme.ink },
                      ]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                    {active ? <Check size={18} color={theme.navy} strokeWidth={2.5} /> : null}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function FormSubmitButton({ label, onPress, loading, disabled, icon }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        styles.submitBtn,
        {
          backgroundColor: theme.navy,
          opacity: disabled || loading ? 0.65 : 1,
        },
      ]}
    >
      {icon}
      <Text style={styles.submitText}>{loading ? 'Saving...' : label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontFamily: fonts.bold,
    fontSize: 17,
  },
  fieldGroup: {
    gap: 5,
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontFamily: fonts.medium,
    fontSize: 16,
  },
  phoneWrap: {
    height: 50,
    borderWidth: 1,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  phonePrefix: {
    paddingHorizontal: 14,
    height: '100%',
    justifyContent: 'center',
    borderRightWidth: 1,
  },
  prefixText: {
    fontFamily: fonts.bold,
    fontSize: 15,
  },
  phoneInput: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 14,
    fontFamily: fonts.medium,
    fontSize: 16,
  },
  selectBox: {
    height: 50,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 16,
  },
  hintText: {
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 1,
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    marginTop: 1,
  },
  submitBtn: {
    height: 54,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    shadowColor: '#1F3A6E',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 6,
    marginTop: 4,
  },
  submitText: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10,14,24,0.55)',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  modalSheet: {
    borderRadius: 24,
    padding: 16,
    maxHeight: '72%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalTitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginBottom: 2,
  },
  optionText: {
    flex: 1,
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
});
