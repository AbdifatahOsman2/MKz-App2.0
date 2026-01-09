import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  FlatList,
  StyleSheet,
  Dimensions
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const CustomDropdown = ({ 
  label, 
  options, 
  value, 
  onSelect, 
  displayKey = null,
  valueKey = null 
}) => {
  const { theme } = useTheme();
  const [modalVisible, setModalVisible] = useState(false);

  const getDisplayValue = () => {
    if (!value) return 'Select an option';
    
    if (displayKey && valueKey) {
      const selectedOption = options.find(opt => opt[valueKey] === value);
      return selectedOption ? selectedOption[displayKey] : 'Select an option';
    }
    
    return value;
  };

  const renderOption = (item) => {
    const displayText = displayKey ? item[displayKey] : item;
    const optionValue = valueKey ? item[valueKey] : item;

    return (
      <TouchableOpacity
        style={styles.optionItem}
        onPress={() => {
          onSelect(optionValue);
          setModalVisible(false);
        }}
        activeOpacity={0.6}
        delayPressIn={0}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={displayText}
      >
        <Text style={styles.optionText}>{displayText}</Text>
      </TouchableOpacity>
    );
  };

  const screenWidth = Dimensions.get('window').width;

  const styles = StyleSheet.create({
    container: {
      marginBottom: 20,
      width: '100%',
    },
    label: {
      fontSize: 16,
      color: theme.primary,
      fontFamily: 'IBMPlexSans_600SemiBold',
      marginBottom: 6,
    },
    selector: {
      backgroundColor: theme.card,
      padding: 16,
      minHeight: 52,
      width: '100%',
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.border,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    selectedText: {
      color: theme.primary,
      fontFamily: 'IBMPlexSans_400Regular',
      fontSize: 16,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalContent: {
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 24,
      width: screenWidth * 0.8,
      maxHeight: '80%',
    },
    optionItem: {
      paddingVertical: 16,
      paddingHorizontal: 16,
      minHeight: 44,
      justifyContent: 'center',
      borderBottomColor: theme.border,
      borderBottomWidth: 1,
    },
    optionText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
    },
    closeButton: {
      marginTop: 16,
      paddingVertical: 16,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.background,
      borderRadius: 8,
    },
    closeText: {
      color: theme.primary,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
  });

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity
        style={styles.selector}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.6}
        delayPressIn={0}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessible={true}
        accessibilityRole="button"
        accessibilityLabel={`${label}. Current selection: ${getDisplayValue()}`}
        accessibilityHint="Tap to open selection menu"
      >
        <Text style={styles.selectedText}>{getDisplayValue()}</Text>
        <MaterialCommunityIcons name="chevron-down" size={20} color={theme.muted} />
      </TouchableOpacity>

      <Modal 
        visible={modalVisible} 
        transparent 
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
          <View style={styles.modalContent}>
            <FlatList
              data={options}
              keyExtractor={(item, index) => (valueKey ? item[valueKey]?.toString() : item?.toString()) + index}
              renderItem={({ item }) => renderOption(item)}
              showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
            />
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setModalVisible(false)}
                  activeOpacity={0.6}
                  delayPressIn={0}
                  hitSlop={{ top: 10, bottom: 10, left: 20, right: 20 }}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Close selection menu"
            >
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
};

export default CustomDropdown;