import React, { useState, useContext, useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, TouchableWithoutFeedback, Keyboard, StyleSheet, Alert, ScrollView, KeyboardAvoidingView, Platform, Animated } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { createClass } from '../firebase';
import { UserContext } from '../context/UserContext';
import FormInput from '../components/FormInput';
import FormSection from '../components/FormSection';
import SubmitButton from '../components/SubmitButton';

const CreateClass = ({ navigation }) => {
  const { user } = useContext(UserContext);
  const { theme } = useTheme();
  const [name, setName] = useState('');
  const [students, setStudents] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [selectedIcon, setSelectedIcon] = useState('school');
  const [selectedColor, setSelectedColor] = useState(theme.secondaryGreen);
  const [errors, setErrors] = useState({});

  // Form refs for keyboard navigation
  const studentsRef = useRef(null);
  
  // Animation refs for button
  const buttonScale = useRef(new Animated.Value(1)).current;
  const buttonOpacity = useRef(new Animated.Value(1)).current;
  const scrollY = useRef(0);
  const isButtonCompact = useRef(false);
  
  // Check if form is complete for animation
  const isFormComplete = name.trim().length >= 3 && students.trim() && !isNaN(students) && parseInt(students) >= 1;
  
  // Animate button based on scroll
  const handleScroll = (event) => {
    const currentScrollY = event.nativeEvent.contentOffset.y;
    const shouldBeCompact = currentScrollY > 100;
    
    if (shouldBeCompact !== isButtonCompact.current) {
      isButtonCompact.current = shouldBeCompact;
      Animated.parallel([
        Animated.spring(buttonScale, {
          toValue: shouldBeCompact ? 0.9 : 1,
          friction: 8,
          tension: 100,
          useNativeDriver: true,
        }),
        Animated.timing(buttonOpacity, {
          toValue: shouldBeCompact ? 0.95 : 1,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start();
    }
    scrollY.current = currentScrollY;
  };
  
  // Subtle haptic feedback on button press
  const triggerHaptic = async (type = 'light') => {
    try {
      if (Platform.OS !== 'web') {
        if (type === 'success') {
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else if (type === 'error') {
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        } else {
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
      }
    } catch (e) {
      // Haptics not available
    }
  };

  // Available icons for Islamic education context (2 rows of 4)
  const availableIcons = [
    // Row 1 - General Education
    { name: 'school', label: 'School' },
    { name: 'book-open-page-variant', label: 'Book' },
    { name: 'library', label: 'Library' },
    { name: 'book-alphabet', label: 'Arabic' },
    // Row 2 - Islamic & Community
    { name: 'mosque', label: 'Mosque' },
    { name: 'star', label: 'Star' },
    { name: 'account-group', label: 'Students' },
    { name: 'home-city', label: 'Community' },
  ];

  // Available colors
  const availableColors = [
    { color: theme.secondaryGreen, label: 'Green' },
    { color: '#2196F3', label: 'Blue' },
    { color: '#9C27B0', label: 'Purple' },
    { color: '#FF9800', label: 'Orange' },
    { color: '#607D8B', label: 'Blue Grey' },
    { color: '#795548', label: 'Brown' },
  ];

  // Validation function
  const validateForm = () => {
    const newErrors = {};

    if (!name.trim()) {
      newErrors.name = 'Class name is required';
    } else if (name.trim().length < 3) {
      newErrors.name = 'Class name must be at least 3 characters';
    }

    if (!students.trim()) {
      newErrors.students = 'Expected number of students is required';
    } else if (isNaN(students) || parseInt(students) < 1 || parseInt(students) > 50) {
      newErrors.students = 'Please enter a valid number (1-50)';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleCreate = async () => {
    triggerHaptic('light');
    
    if (!validateForm()) {
      triggerHaptic('error');
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const joinCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      const meta = {
        lastUpdated: new Date().toISOString(),
        icon: selectedIcon,
        color: selectedColor,
        students: [],
        joinCode,
        createdAt: new Date().toISOString(),
        expectedStudents: parseInt(students),
      };

      await createClass({
        name: name.trim(),
        teacherId: user.email,
        joinCode,
        ...meta,
      });

      setSuccess(true);
      triggerHaptic('success');

      // Show success alert after animation
      setTimeout(() => {
        Alert.alert(
          'Success! 🎉',
          `Class "${name.trim()}" created successfully!\n\nJoin Code: ${joinCode}\n\nShare this code with other teachers to let them join the class.`,
          [
            {
              text: 'Got it!',
              onPress: () => navigation.goBack()
            }
          ]
        );
      }, 1000);

    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to create class');
    } finally {
      setLoading(false);
    }
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingTop: 65,
      paddingBottom: 16,
    },
    backButton: {
      padding: 8,
      borderRadius: 8,
      marginRight: 12,
    },
    headerTitle: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      flex: 1,
    },
    keyboardButton: {
      padding: 8,
      borderRadius: 8,
      backgroundColor: theme.background,
    },
    scrollContent: {
      flexGrow: 1,
      paddingBottom: 120,
    },
    form: {
      paddingHorizontal: 20,
    },

    // Selection Styles
    previewSection: {
      backgroundColor: theme.card,
      padding: 20,
      borderRadius: 20,
      marginBottom: 24,
      alignItems: 'center',
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
      elevation: 4,
    },
    previewIcon: {
      width: 60,
      height: 60,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    },
    previewText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginBottom: 4,
    },
    previewSubtext: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    selectionGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    iconContainer: {
      alignItems: 'center',
      width: '22%',
      marginBottom: 16,
    },
    iconOption: {
      width: '100%',
      aspectRatio: 1,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.card,
      borderWidth: 2,
      borderColor: 'transparent',
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 2,
    },
    iconOptionSelected: {
      borderColor: theme.secondaryGreen,
      backgroundColor: theme.secondaryGreen + '15',
      transform: [{ scale: 1.02 }],
    },
    iconLabel: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      marginTop: 6,
    },
    colorGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: 12,
    },
    colorOption: {
      width: 44,
      height: 44,
      borderRadius: 22,
      borderWidth: 3,
      borderColor: 'transparent',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 4,
      elevation: 3,
    },
    colorOptionSelected: {
      borderColor: theme.primary,
      transform: [{ scale: 1.1 }],
    },
    buttonContainer: {
      position: 'absolute',
      bottom: Platform.OS === 'ios' ? 34 : 20,
      left: 20,
      right: 20,
      borderRadius: 16,
    },
    formCompleteIndicator: {
      position: 'absolute',
      top: -10,
      right: 8,
      backgroundColor: theme.secondaryGreen,
      borderRadius: 12,
      paddingHorizontal: 8,
      paddingVertical: 4,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    formCompleteText: {
      color: '#fff',
      fontSize: 10,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
  });

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create New Class</Text>
        <TouchableOpacity 
          style={styles.keyboardButton}
          onPress={Keyboard.dismiss}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="keyboard-off" size={22} color={theme.muted} />
        </TouchableOpacity>
      </View>

      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <ScrollView 
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onScroll={handleScroll}
          scrollEventThrottle={16}
        >
        <View style={styles.form}>
          {/* Class Details Section */}
          <FormSection 
            title="Class Details" 
            subtitle="Basic information about your new class"
            icon="school"
          >
            <FormInput
              label="Class Name"
              value={name}
              onChangeText={setName}
              error={errors.name}
              hint="Enter a descriptive name for your class"
              leftIcon="book-open-variant"
              required
              validationIcon
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={() => studentsRef.current?.focus()}
            />

            <FormInput
              ref={studentsRef}
              label="Expected Students"
              value={students}
              onChangeText={setStudents}
              error={errors.students}
              hint="How many students do you expect? (1-50)"
              leftIcon="account-group"
              keyboardType="numeric"
              required
              validationIcon
              maxLength={2}
              returnKeyType="done"
            />
          </FormSection>

          {/* Preview Section */}
          <FormSection 
            title="Class Preview" 
            subtitle="See how your class will appear"
            icon="eye"
          >
            <View style={styles.previewSection}>
              <View style={[styles.previewIcon, { backgroundColor: selectedColor }]}>
                <MaterialCommunityIcons name={selectedIcon} size={28} color={theme.primary} />
              </View>
              <Text style={styles.previewText}>{name || 'Your Class Name'}</Text>
              <Text style={styles.previewSubtext}>{students ? `~${students} students expected` : 'Expected class size'}</Text>
            </View>
          </FormSection>

          {/* Icon Selection */}
          <FormSection 
            title="Choose Icon" 
            subtitle="Select an icon that represents your class"
            icon="palette"
          >
            <View style={styles.selectionGrid}>
              {availableIcons.map((icon) => (
                <View key={icon.name} style={styles.iconContainer}>
                  <TouchableOpacity
                    style={[
                      styles.iconOption,
                      selectedIcon === icon.name && styles.iconOptionSelected
                    ]}
                    onPress={() => setSelectedIcon(icon.name)}
                    activeOpacity={0.8}
                  >
                    <MaterialCommunityIcons 
                      name={icon.name} 
                      size={24} 
                      color={selectedIcon === icon.name ? theme.secondaryGreen : theme.primary} 
                    />
                  </TouchableOpacity>
                  <Text style={styles.iconLabel}>{icon.label}</Text>
                </View>
              ))}
            </View>
          </FormSection>

          {/* Color Selection */}
          <FormSection 
            title="Choose Color" 
            subtitle="Pick a color theme for your class"
            icon="format-color-fill"
          >
            <View style={styles.colorGrid}>
              {availableColors.map((color) => (
                <TouchableOpacity
                  key={color.color}
                  style={[
                    styles.colorOption,
                    { backgroundColor: color.color },
                    selectedColor === color.color && styles.colorOptionSelected
                  ]}
                  onPress={() => setSelectedColor(color.color)}
                  activeOpacity={0.8}
                />
              ))}
            </View>
          </FormSection>
        </View>
        </ScrollView>
      </TouchableWithoutFeedback>

      {/* Submit Button */}
      <Animated.View style={[
        styles.buttonContainer,
        {
          transform: [{ scale: buttonScale }],
          opacity: buttonOpacity,
        }
      ]}>
        {isFormComplete && !loading && !success && (
          <View style={styles.formCompleteIndicator}>
            <MaterialCommunityIcons name="check" size={12} color="#fff" />
            <Text style={styles.formCompleteText}>Ready</Text>
          </View>
        )}
        <SubmitButton
          title={isButtonCompact.current ? "Create" : "Create Class"}
          onPress={handleCreate}
          loading={loading}
          success={success}
          icon="plus-circle"
          size="large"
          gradient
        />
      </Animated.View>
    </KeyboardAvoidingView>
  );
};

export default CreateClass;