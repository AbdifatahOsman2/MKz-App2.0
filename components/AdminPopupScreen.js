import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ScrollView,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Dimensions
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import FormInput from './FormInput';
import FormDropdown from './FormDropdown';
import SubmitButton from './SubmitButton';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const AdminPopupScreen = ({ 
  visible, 
  onClose, 
  title, 
  type, // 'teacher', 'class', 'student'
  mode, // 'create', 'edit', 'view'
  data = null,
  onSave,
  onDelete,
  classes = [], // Available classes for student form
  teachers = [] // Available teachers for class assignment
}) => {
  const { theme } = useTheme();
  const [formData, setFormData] = useState({});
  const [loading, setLoading] = useState(false);

  // Initialize form data when modal becomes visible
  useEffect(() => {
    if (visible) {
      if ((mode === 'edit' || mode === 'view') && data) {
        setFormData(data);
      } else {
        const initialData = getInitialFormData(type);
        setFormData(initialData);
      }
    }
  }, [visible, mode, data, type]);

  const getInitialFormData = (type) => {
    switch (type) {
      case 'teacher':
        return {
          name: '',
          email: '',
          password: '',
          phone: '',
          specialization: '',
          qualifications: '',
          hireDate: '',
          emergencyContact: '',
          emergencyPhone: '',
          address: '',
          salary: '',
          status: 'active'
        };
      case 'class':
        return {
          name: '',
          description: '',
          capacity: '',
          teacherId: '',
          schedule: '',
          status: 'active'
        };
      case 'student':
        return {
          firstName: '',
          lastName: '',
          parentName: '',
          age: '',
          gender: '',
          phone: '',
          parentPhone: '',
          familyCode: '',
          schedule: '',
          studyType: 'quran',
          classId: '',
          className: '',
          teacherId: '',
          arabicProgress: '',
          quranProgress: '',
          status: 'active'
        };
      default:
        return {};
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSave = async () => {
    if (!validateForm()) return;
    
    setLoading(true);
    try {
      await onSave(formData, mode);
      onClose();
    } catch (error) {
      Alert.alert('Error', 'Failed to save. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Confirm Delete',
      `Are you sure you want to delete this ${type}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              await onDelete(data);
              onClose();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete. Please try again.');
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  const validateForm = () => {
    const requiredFields = getRequiredFields(type);
    for (const field of requiredFields) {
      if (!formData[field] || formData[field].toString().trim() === '') {
        Alert.alert('Validation Error', `${field} is required`);
        return false;
      }
    }
    return true;
  };

  const getRequiredFields = (type) => {
    switch (type) {
      case 'teacher':
        return mode === 'create' 
          ? ['name', 'email', 'password', 'phone', 'specialization']
          : ['name', 'email', 'phone', 'specialization'];
      case 'class':
        return ['name', 'capacity'];
      case 'student':
        return ['firstName', 'lastName', 'parentName', 'age', 'gender'];
      default:
        return [];
    }
  };

  const renderForm = () => {
    switch (type) {
      case 'teacher':
        return renderTeacherForm();
      case 'class':
        return renderClassForm();
      case 'student':
        return renderStudentForm();
      default:
        return null;
    }
  };

  const renderTeacherForm = () => {
    // View mode - display data in a nice card format
    if (mode === 'view') {
      return (
        <View style={styles.viewContainer}>
          {/* Teacher Name Header */}
          <View style={[styles.viewHeader, { backgroundColor: theme.secondaryGreen + '10' }]}>
            <MaterialCommunityIcons name="account-tie" size={32} color={theme.secondaryGreen} />
            <Text style={[styles.viewHeaderTitle, { color: theme.primary }]}>
              {formData.name || formData.displayName || 'Unnamed Teacher'}
            </Text>
          </View>

          {/* Contact Info Grid */}
          <View style={styles.viewGrid}>
            <View style={[styles.viewGridItem, { backgroundColor: theme.card }]}>
              <MaterialCommunityIcons name="email" size={20} color={theme.secondaryGreen} />
              <Text style={[styles.viewGridLabel, { color: theme.muted }]}>Email</Text>
              <Text style={[styles.viewGridValue, { color: theme.primary, fontSize: 14 }]}>
                {formData.email || 'N/A'}
              </Text>
            </View>

            <View style={[styles.viewGridItem, { backgroundColor: theme.card }]}>
              <MaterialCommunityIcons name="phone" size={20} color={theme.secondaryGreen} />
              <Text style={[styles.viewGridLabel, { color: theme.muted }]}>Phone</Text>
              <Text style={[styles.viewGridValue, { color: theme.primary, fontSize: 14 }]}>
                {formData.phone || 'N/A'}
              </Text>
            </View>
          </View>

          {/* Specialization */}
          <View style={[styles.viewSection, { backgroundColor: theme.card }]}>
            <View style={styles.viewSectionHeader}>
              <MaterialCommunityIcons name="book-open-variant" size={20} color={theme.secondaryGreen} />
              <Text style={[styles.viewSectionLabel, { color: theme.muted }]}>Specialization</Text>
            </View>
            <Text style={[styles.viewSectionValue, { color: theme.primary }]}>
              {formData.specialization || 'Not specified'}
            </Text>
          </View>

          {/* Qualifications */}
          {formData.qualifications && (
            <View style={[styles.viewSection, { backgroundColor: theme.card }]}>
              <View style={styles.viewSectionHeader}>
                <MaterialCommunityIcons name="certificate" size={20} color={theme.secondaryGreen} />
                <Text style={[styles.viewSectionLabel, { color: theme.muted }]}>Qualifications</Text>
              </View>
              <Text style={[styles.viewSectionValue, { color: theme.primary }]}>
                {formData.qualifications}
              </Text>
            </View>
          )}

          {/* Hire Date & Salary Grid */}
          {(formData.hireDate || formData.salary) && (
            <View style={styles.viewGrid}>
              {formData.hireDate && (
                <View style={[styles.viewGridItem, { backgroundColor: theme.card }]}>
                  <MaterialCommunityIcons name="calendar" size={20} color={theme.secondaryGreen} />
                  <Text style={[styles.viewGridLabel, { color: theme.muted }]}>Hire Date</Text>
                  <Text style={[styles.viewGridValue, { color: theme.primary, fontSize: 14 }]}>
                    {formData.hireDate}
                  </Text>
                </View>
              )}

              {formData.salary && (
                <View style={[styles.viewGridItem, { backgroundColor: theme.card }]}>
                  <MaterialCommunityIcons name="currency-usd" size={20} color={theme.secondaryGreen} />
                  <Text style={[styles.viewGridLabel, { color: theme.muted }]}>Salary</Text>
                  <Text style={[styles.viewGridValue, { color: theme.primary, fontSize: 14 }]}>
                    ${formData.salary}
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Emergency Contact */}
          {(formData.emergencyContact || formData.emergencyPhone) && (
            <View style={[styles.viewSection, { backgroundColor: theme.card }]}>
              <View style={styles.viewSectionHeader}>
                <MaterialCommunityIcons name="alert-circle" size={20} color={theme.secondaryGreen} />
                <Text style={[styles.viewSectionLabel, { color: theme.muted }]}>Emergency Contact</Text>
              </View>
              <Text style={[styles.viewSectionValue, { color: theme.primary }]}>
                {formData.emergencyContact || 'N/A'}
              </Text>
              {formData.emergencyPhone && (
                <Text style={[styles.viewSectionValue, { color: theme.muted, fontSize: 14 }]}>
                  {formData.emergencyPhone}
                </Text>
              )}
            </View>
          )}

          {/* Address */}
          {formData.address && (
            <View style={[styles.viewSection, { backgroundColor: theme.card }]}>
              <View style={styles.viewSectionHeader}>
                <MaterialCommunityIcons name="map-marker" size={20} color={theme.secondaryGreen} />
                <Text style={[styles.viewSectionLabel, { color: theme.muted }]}>Address</Text>
              </View>
              <Text style={[styles.viewSectionValue, { color: theme.primary }]}>
                {formData.address}
              </Text>
            </View>
          )}

          {/* Status Badge */}
          <View style={[styles.viewSection, { backgroundColor: theme.card }]}>
            <Text style={[styles.viewSectionLabel, { color: theme.muted }]}>Status</Text>
            <View style={[
              styles.statusBadge,
              { backgroundColor: formData.status === 'active' ? theme.secondaryGreen + '20' : theme.error + '20' }
            ]}>
              <MaterialCommunityIcons 
                name={formData.status === 'active' ? 'check-circle' : 'close-circle'} 
                size={16} 
                color={formData.status === 'active' ? theme.secondaryGreen : theme.error} 
              />
              <Text style={[
                styles.statusBadgeText,
                { color: formData.status === 'active' ? theme.secondaryGreen : theme.error }
              ]}>
                {formData.status === 'active' ? 'Active' : 
                 formData.status === 'on_leave' ? 'On Leave' : 
                 formData.status === 'suspended' ? 'Suspended' : 'Inactive'}
              </Text>
            </View>
          </View>

          {/* Timestamps */}
          {(formData.createdAt || formData.updatedAt) && (
            <View style={[styles.viewTimestamps, { borderTopColor: theme.border }]}>
              {formData.createdAt && (
                <Text style={[styles.viewTimestampText, { color: theme.muted }]}>
                  Created: {new Date(formData.createdAt).toLocaleDateString()}
                </Text>
              )}
              {formData.updatedAt && (
                <Text style={[styles.viewTimestampText, { color: theme.muted }]}>
                  Updated: {new Date(formData.updatedAt).toLocaleDateString()}
                </Text>
              )}
            </View>
          )}
        </View>
      );
    }

    // Create/Edit mode - form inputs
    return (
    <>
      <FormInput
        label="Full Name"
        value={formData.name || ''}
        onChangeText={(value) => handleInputChange('name', value)}
        placeholder="Enter teacher's full name"
          editable={true}
          required={true}
      />
      
      <FormInput
        label="Email Address"
        value={formData.email || ''}
        onChangeText={(value) => handleInputChange('email', value)}
        placeholder="Enter email address"
        keyboardType="email-address"
          editable={mode === 'create'}
          required={true}
        />
        
        {/* Password Generation - Only for Create Mode */}
        {mode === 'create' && (
          <View style={styles.passwordSection}>
            <View style={styles.passwordHeader}>
              <Text style={[styles.formSectionLabel, { color: theme.muted, marginBottom: 0 }]}>
                First-Time Password *
              </Text>
              <TouchableOpacity
                style={[styles.generateButton, { backgroundColor: theme.secondaryGreen + '15' }]}
                onPress={() => {
                  const simplePassword = Math.random().toString(36).slice(-8);
                  handleInputChange('password', simplePassword);
                }}
                activeOpacity={0.6}
                delayPressIn={0}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <MaterialCommunityIcons name="refresh" size={16} color={theme.secondaryGreen} />
                <Text style={[styles.generateButtonText, { color: theme.secondaryGreen }]}>
                  Generate
                </Text>
              </TouchableOpacity>
            </View>
            <FormInput
              label=""
              value={formData.password || ''}
              onChangeText={(value) => handleInputChange('password', value)}
              placeholder="Enter or generate password"
              editable={true}
              required={true}
              secureTextEntry={false}
            />
            <Text style={[styles.passwordHint, { color: theme.muted }]}>
              Teacher will use this password for first login
            </Text>
          </View>
        )}
        
        <View style={styles.rowContainer}>
          <View style={styles.halfWidth}>
      <FormInput
        label="Phone Number"
        value={formData.phone || ''}
        onChangeText={(value) => handleInputChange('phone', value)}
              placeholder="Phone number"
        keyboardType="phone-pad"
              editable={true}
              required={true}
      />
          </View>
      
          <View style={styles.halfWidth}>
      <FormInput
              label="Hire Date"
              value={formData.hireDate || ''}
              onChangeText={(value) => handleInputChange('hireDate', value)}
              placeholder="MM/DD/YYYY"
              editable={true}
            />
          </View>
        </View>
        
        {/* Specialization Toggle */}
        <View style={styles.formSection}>
          <Text style={[styles.formSectionLabel, { color: theme.muted }]}>Specialization *</Text>
          <View style={styles.toggleContainer}>
            <TouchableOpacity
              style={[
                styles.toggleButton,
                formData.specialization === 'Quran' && styles.toggleButtonActive,
                { 
                  backgroundColor: formData.specialization === 'Quran' ? theme.secondaryGreen : theme.card,
                  borderColor: theme.border
                }
              ]}
              onPress={() => handleInputChange('specialization', 'Quran')}
              activeOpacity={0.6}
              delayPressIn={0}
            >
              <MaterialCommunityIcons 
                name="book-open-variant" 
                size={20} 
                color={formData.specialization === 'Quran' ? '#fff' : theme.muted} 
              />
              <Text style={[
                styles.toggleButtonText,
                { color: formData.specialization === 'Quran' ? '#fff' : theme.primary }
              ]}>
                Quran Teaching
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.toggleButton,
                formData.specialization === 'Arabic' && styles.toggleButtonActive,
                { 
                  backgroundColor: formData.specialization === 'Arabic' ? theme.secondaryGreen : theme.card,
                  borderColor: theme.border
                }
              ]}
              onPress={() => handleInputChange('specialization', 'Arabic')}
              activeOpacity={0.6}
              delayPressIn={0}
            >
              <MaterialCommunityIcons 
                name="alphabetical" 
                size={20} 
                color={formData.specialization === 'Arabic' ? '#fff' : theme.muted} 
              />
              <Text style={[
                styles.toggleButtonText,
                { color: formData.specialization === 'Arabic' ? '#fff' : theme.primary }
              ]}>
                Arabic Teaching
              </Text>
            </TouchableOpacity>
          </View>
        </View>
        
        <FormInput
          label="Qualifications"
          value={formData.qualifications || ''}
          onChangeText={(value) => handleInputChange('qualifications', value)}
          placeholder="Educational background and certifications"
          multiline
          numberOfLines={2}
          editable={true}
        />
        
        <FormInput
          label="Address"
          value={formData.address || ''}
          onChangeText={(value) => handleInputChange('address', value)}
          placeholder="Home address"
          multiline
          numberOfLines={2}
          editable={true}
        />
        
        <View style={styles.rowContainer}>
          <View style={styles.halfWidth}>
            <FormInput
              label="Emergency Contact"
              value={formData.emergencyContact || ''}
              onChangeText={(value) => handleInputChange('emergencyContact', value)}
              placeholder="Contact name"
              editable={true}
            />
          </View>
          
          <View style={styles.halfWidth}>
            <FormInput
              label="Emergency Phone"
              value={formData.emergencyPhone || ''}
              onChangeText={(value) => handleInputChange('emergencyPhone', value)}
              placeholder="Contact phone"
              keyboardType="phone-pad"
              editable={true}
            />
          </View>
        </View>
        
        <View style={styles.rowContainer}>
          <View style={styles.halfWidth}>
            <FormInput
              label="Monthly Salary"
              value={formData.salary || ''}
              onChangeText={(value) => handleInputChange('salary', value)}
              placeholder="Salary amount"
              keyboardType="numeric"
              editable={true}
            />
          </View>
          
          <View style={styles.halfWidth}>
      <FormDropdown
        label="Status"
        value={(() => {
          const val = typeof formData.status === 'object' ? formData.status?.value : formData.status;
          const options = [
            { label: 'Active', value: 'active' },
            { label: 'Inactive', value: 'inactive' },
            { label: 'On Leave', value: 'on_leave' },
            { label: 'Suspended', value: 'suspended' }
          ];
          return options.find(opt => opt.value === val) || options[0];
        })()}
        onSelect={(option) => handleInputChange('status', option?.value || option)}
        options={[
          { label: 'Active', value: 'active' },
                { label: 'Inactive', value: 'inactive' },
                { label: 'On Leave', value: 'on_leave' },
                { label: 'Suspended', value: 'suspended' }
        ]}
              disabled={false}
      />
          </View>
        </View>
    </>
  );
  };

  const renderClassForm = () => {
    // View mode - display data in a nice card format
    if (mode === 'view') {
      return (
        <View style={styles.viewContainer}>
          {/* Class Name Header */}
          <View style={[styles.viewHeader, { backgroundColor: theme.secondaryGreen + '10' }]}>
            <MaterialCommunityIcons name="school" size={32} color={theme.secondaryGreen} />
            <Text style={[styles.viewHeaderTitle, { color: theme.primary }]}>
              {formData.name || 'Unnamed Class'}
            </Text>
          </View>

          {/* Description */}
          {formData.description && (
            <View style={[styles.viewSection, { backgroundColor: theme.card }]}>
              <Text style={[styles.viewSectionLabel, { color: theme.muted }]}>Description</Text>
              <Text style={[styles.viewSectionValue, { color: theme.primary }]}>
                {formData.description}
              </Text>
            </View>
          )}

          {/* Key Info Grid */}
          <View style={styles.viewGrid}>
            <View style={[styles.viewGridItem, { backgroundColor: theme.card }]}>
              <MaterialCommunityIcons name="account-group" size={20} color={theme.secondaryGreen} />
              <Text style={[styles.viewGridLabel, { color: theme.muted }]}>Enrolled</Text>
              <Text style={[styles.viewGridValue, { color: theme.primary }]}>
                {formData.students?.length || 0}
              </Text>
              <Text style={[styles.viewGridSubtext, { color: theme.muted }]}>
                (Expected: {formData.expectedStudents || formData.capacity || 'N/A'})
              </Text>
            </View>

            <View style={[styles.viewGridItem, { backgroundColor: theme.card }]}>
              <MaterialCommunityIcons name="key-variant" size={20} color={theme.secondaryGreen} />
              <Text style={[styles.viewGridLabel, { color: theme.muted }]}>Join Code</Text>
              <Text style={[styles.viewGridValue, { color: theme.primary, fontFamily: 'IBMPlexSans_700Bold' }]}>
                {formData.joinCode || 'N/A'}
              </Text>
            </View>
          </View>

          {/* Teacher Info */}
          <View style={[styles.viewSection, { backgroundColor: theme.card }]}>
            <View style={styles.viewSectionHeader}>
              <MaterialCommunityIcons name="account-tie" size={20} color={theme.secondaryGreen} />
              <Text style={[styles.viewSectionLabel, { color: theme.muted }]}>Assigned Teacher</Text>
            </View>
            <Text style={[styles.viewSectionValue, { color: theme.primary }]}>
              {(() => {
                if (!formData.teacherId) return 'Not assigned';
                const teacher = teachers.find(t => t.email === formData.teacherId);
                return teacher ? (teacher.name || teacher.displayName || formData.teacherId) : formData.teacherId;
              })()}
            </Text>
          </View>

          {/* Schedule */}
          {formData.schedule && (
            <View style={[styles.viewSection, { backgroundColor: theme.card }]}>
              <View style={styles.viewSectionHeader}>
                <MaterialCommunityIcons name="clock-outline" size={20} color={theme.secondaryGreen} />
                <Text style={[styles.viewSectionLabel, { color: theme.muted }]}>Schedule</Text>
              </View>
              <Text style={[styles.viewSectionValue, { color: theme.primary }]}>
                {formData.schedule}
              </Text>
            </View>
          )}

          {/* Status Badge */}
          <View style={[styles.viewSection, { backgroundColor: theme.card }]}>
            <Text style={[styles.viewSectionLabel, { color: theme.muted }]}>Status</Text>
            <View style={[
              styles.statusBadge,
              { backgroundColor: formData.status === 'active' ? theme.secondaryGreen + '20' : theme.error + '20' }
            ]}>
              <MaterialCommunityIcons 
                name={formData.status === 'active' ? 'check-circle' : 'close-circle'} 
                size={16} 
                color={formData.status === 'active' ? theme.secondaryGreen : theme.error} 
              />
              <Text style={[
                styles.statusBadgeText,
                { color: formData.status === 'active' ? theme.secondaryGreen : theme.error }
              ]}>
                {formData.status === 'active' ? 'Active' : 'Inactive'}
              </Text>
            </View>
          </View>

          {/* Timestamps */}
          {(formData.createdAt || formData.updatedAt) && (
            <View style={[styles.viewTimestamps, { borderTopColor: theme.border }]}>
              {formData.createdAt && (
                <Text style={[styles.viewTimestampText, { color: theme.muted }]}>
                  Created: {new Date(formData.createdAt).toLocaleDateString()}
                </Text>
              )}
              {formData.updatedAt && (
                <Text style={[styles.viewTimestampText, { color: theme.muted }]}>
                  Updated: {new Date(formData.updatedAt).toLocaleDateString()}
                </Text>
              )}
            </View>
          )}
        </View>
      );
    }

    // Create/Edit mode - form inputs
    return (
    <>
      <FormInput
        label="Class Name"
        value={formData.name || ''}
        onChangeText={(value) => handleInputChange('name', value)}
        placeholder="Enter class name"
          editable={true}
          required={true}
      />
      
      <FormInput
        label="Description"
        value={formData.description || ''}
        onChangeText={(value) => handleInputChange('description', value)}
        placeholder="Brief description of the class"
        multiline
        numberOfLines={3}
          editable={true}
      />
      
        <View style={styles.rowContainer}>
          <View style={styles.halfWidth}>
      <FormInput
        label="Expected Students"
        value={(formData.expectedStudents || formData.capacity)?.toString() || ''}
        onChangeText={(value) => {
          const num = parseInt(value) || 0;
          handleInputChange('expectedStudents', num);
          handleInputChange('capacity', num);
        }}
              placeholder="Suggested class size"
        keyboardType="numeric"
              editable={true}
              required={true}
              hint="This is a suggestion, not a limit"
            />
          </View>
          
          <View style={styles.halfWidth}>
            <FormDropdown
              label="Status"
              value={(() => {
                const val = typeof formData.status === 'object' ? formData.status?.value : formData.status;
                const options = [
                  { label: 'Active', value: 'active' },
                  { label: 'Inactive', value: 'inactive' }
                ];
                return options.find(opt => opt.value === val) || options[0];
              })()}
              onSelect={(option) => handleInputChange('status', option?.value || option)}
              options={[
                { label: 'Active', value: 'active' },
                { label: 'Inactive', value: 'inactive' }
              ]}
              disabled={false}
            />
          </View>
        </View>
      
      <FormDropdown
        label="Assign Teacher"
        value={(() => {
          const teacherEmail = formData.teacherId;
          if (!teacherEmail) return null;
          const teacher = teachers.find(t => t.email === teacherEmail);
          return teacher ? { 
            label: teacher.name || teacher.displayName || teacher.email, 
            value: teacher.email 
          } : { label: teacherEmail, value: teacherEmail };
        })()}
        onSelect={(option) => handleInputChange('teacherId', option?.value || '')}
        options={teachers.map(t => ({
          label: t.name || t.displayName || t.email,
          value: t.email
        }))}
        placeholder="Select a teacher"
        disabled={false}
      />
      
      <FormInput
        label="Schedule"
        value={formData.schedule || ''}
        onChangeText={(value) => handleInputChange('schedule', value)}
        placeholder="e.g., Mon-Wed-Fri 10:00 AM"
          editable={true}
        />
      </>
    );
  };

  const renderStudentForm = () => {
    // View mode - display data in a nice card format
    if (mode === 'view') {
      // Get class info
      const studentClass = classes.find(c => c.id === formData.classId);
      
      return (
        <View style={styles.viewContainer}>
          {/* Student Name Header */}
          <View style={[styles.viewHeader, { backgroundColor: theme.secondaryGreen + '10' }]}>
            <MaterialCommunityIcons name="account" size={32} color={theme.secondaryGreen} />
            <Text style={[styles.viewHeaderTitle, { color: theme.primary }]}>
              {formData.name || 'Unnamed Student'}
            </Text>
          </View>

          {/* Basic Info Grid */}
          <View style={styles.viewGrid}>
            <View style={[styles.viewGridItem, { backgroundColor: theme.card }]}>
              <MaterialCommunityIcons name="cake-variant" size={20} color={theme.secondaryGreen} />
              <Text style={[styles.viewGridLabel, { color: theme.muted }]}>Age</Text>
              <Text style={[styles.viewGridValue, { color: theme.primary }]}>
                {formData.age || 'N/A'}
              </Text>
            </View>

            <View style={[styles.viewGridItem, { backgroundColor: theme.card }]}>
              <MaterialCommunityIcons 
                name={formData.gender === 'Male' ? 'gender-male' : 'gender-female'} 
                size={20} 
                color={theme.secondaryGreen} 
              />
              <Text style={[styles.viewGridLabel, { color: theme.muted }]}>Gender</Text>
              <Text style={[styles.viewGridValue, { color: theme.primary, fontSize: 16 }]}>
                {formData.gender || 'N/A'}
              </Text>
            </View>
          </View>

          {/* Parent Info */}
          <View style={[styles.viewSection, { backgroundColor: theme.card }]}>
            <View style={styles.viewSectionHeader}>
              <MaterialCommunityIcons name="account-supervisor" size={20} color={theme.secondaryGreen} />
              <Text style={[styles.viewSectionLabel, { color: theme.muted }]}>Parent Information</Text>
            </View>
            <Text style={[styles.viewSectionValue, { color: theme.primary }]}>
              {formData.parentName || 'N/A'}
            </Text>
            {formData.parentPhone && (
              <Text style={[styles.viewSectionValue, { color: theme.muted, fontSize: 14 }]}>
                {formData.parentPhone}
              </Text>
            )}
          </View>

          {/* Class Info */}
          {studentClass && (
            <View style={[styles.viewSection, { backgroundColor: theme.card }]}>
              <View style={styles.viewSectionHeader}>
                <MaterialCommunityIcons name="school" size={20} color={theme.secondaryGreen} />
                <Text style={[styles.viewSectionLabel, { color: theme.muted }]}>Class</Text>
              </View>
              <Text style={[styles.viewSectionValue, { color: theme.primary }]}>
                {studentClass.name}
              </Text>
              {studentClass.teacherId && (
                <Text style={[styles.viewSectionValue, { color: theme.muted, fontSize: 14 }]}>
                  Teacher: {(() => {
                    const teacher = teachers.find(t => t.email === studentClass.teacherId);
                    return teacher ? (teacher.name || teacher.displayName || studentClass.teacherId) : studentClass.teacherId;
                  })()}
                </Text>
              )}
            </View>
          )}

          {/* Study Focus & Family Code Grid */}
          <View style={styles.viewGrid}>
            <View style={[styles.viewGridItem, { backgroundColor: theme.card }]}>
              <MaterialCommunityIcons name="book-open-variant" size={20} color={theme.secondaryGreen} />
              <Text style={[styles.viewGridLabel, { color: theme.muted }]}>Study Focus</Text>
              <Text style={[styles.viewGridValue, { color: theme.primary, fontSize: 14 }]}>
                {(() => {
                  const type = typeof formData.studyType === 'object' 
                    ? formData.studyType?.value 
                    : formData.studyType;
                  const normalized = type ? type.toLowerCase() : '';
                  return normalized === 'quran' ? 'Quran' : 
                         normalized === 'arabic' ? 'Arabic' : 'Both';
                })()}
              </Text>
            </View>

            <View style={[styles.viewGridItem, { backgroundColor: theme.card }]}>
              <MaterialCommunityIcons name="key-variant" size={20} color={theme.secondaryGreen} />
              <Text style={[styles.viewGridLabel, { color: theme.muted }]}>Family Code</Text>
              <Text style={[styles.viewGridValue, { color: theme.primary, fontSize: 14, fontFamily: 'IBMPlexSans_700Bold' }]}>
                {formData.familyCode || 'N/A'}
              </Text>
            </View>
          </View>

          {/* Status Badge */}
          <View style={[styles.viewSection, { backgroundColor: theme.card }]}>
            <Text style={[styles.viewSectionLabel, { color: theme.muted }]}>Status</Text>
            <View style={[
              styles.statusBadge,
              { backgroundColor: formData.status === 'active' ? theme.secondaryGreen + '20' : theme.error + '20' }
            ]}>
              <MaterialCommunityIcons 
                name={formData.status === 'active' ? 'check-circle' : 'close-circle'} 
                size={16} 
                color={formData.status === 'active' ? theme.secondaryGreen : theme.error} 
              />
              <Text style={[
                styles.statusBadgeText,
                { color: formData.status === 'active' ? theme.secondaryGreen : theme.error }
              ]}>
                {formData.status === 'active' ? 'Active' : 'Inactive'}
              </Text>
            </View>
          </View>

          {/* Timestamps */}
          {(formData.createdAt || formData.updatedAt) && (
            <View style={[styles.viewTimestamps, { borderTopColor: theme.border }]}>
              {formData.createdAt && (
                <Text style={[styles.viewTimestampText, { color: theme.muted }]}>
                  Created: {new Date(formData.createdAt).toLocaleDateString()}
                </Text>
              )}
              {formData.updatedAt && (
                <Text style={[styles.viewTimestampText, { color: theme.muted }]}>
                  Updated: {new Date(formData.updatedAt).toLocaleDateString()}
                </Text>
              )}
            </View>
          )}
        </View>
      );
    }

    // Create/Edit mode - form inputs
    // Auto-fill teacher email when class is selected
    const handleClassSelect = (classId) => {
      handleInputChange('classId', classId);
      const selectedClass = classes.find(c => c.id === classId);
      if (selectedClass) {
        handleInputChange('className', selectedClass.name);
        handleInputChange('teacherId', selectedClass.teacherId || '');
      }
    };

    return (
    <>
      <View style={styles.rowContainer}>
        <View style={styles.halfWidth}>
      <FormInput
            label="First Name"
            value={formData.firstName || ''}
            onChangeText={(value) => handleInputChange('firstName', value)}
            placeholder="First name"
            editable={true}
            required={true}
          />
        </View>
        <View style={styles.halfWidth}>
          <FormInput
            label="Last Name"
            value={formData.lastName || ''}
            onChangeText={(value) => handleInputChange('lastName', value)}
            placeholder="Last name"
            editable={true}
            required={true}
          />
        </View>
      </View>
      
      <FormInput
        label="Parent Name"
        value={formData.parentName || ''}
        onChangeText={(value) => handleInputChange('parentName', value)}
        placeholder="Enter parent's full name"
          editable={true}
          required={true}
      />
      
      <View style={styles.rowContainer}>
        <View style={styles.halfWidth}>
          <FormInput
            label="Age"
            value={formData.age?.toString() || ''}
            onChangeText={(value) => handleInputChange('age', parseInt(value) || 0)}
              placeholder="Age"
            keyboardType="numeric"
              editable={true}
              required={true}
          />
        </View>
        
        <View style={styles.halfWidth}>
          <FormDropdown
            label="Gender"
            value={(() => {
              const val = typeof formData.gender === 'object' ? formData.gender?.value : formData.gender;
              const options = [
                { label: 'Male', value: 'Male' },
                { label: 'Female', value: 'Female' }
              ];
              return options.find(opt => opt.value === val) || null;
            })()}
            onSelect={(option) => handleInputChange('gender', option?.value || option)}
            options={[
              { label: 'Male', value: 'Male' },
              { label: 'Female', value: 'Female' }
            ]}
              disabled={false}
          />
        </View>
      </View>
      
      <FormInput
        label="Parent Phone"
        value={formData.parentPhone || formData.phone || ''}
        onChangeText={(value) => {
          handleInputChange('parentPhone', value);
            handleInputChange('phone', value);
        }}
        placeholder="Parent's phone number"
        keyboardType="phone-pad"
          editable={true}
          required={true}
      />
      
      <FormInput
        label="Family Code"
        value={formData.familyCode || ''}
        onChangeText={(value) => handleInputChange('familyCode', value)}
        placeholder="Unique family access code"
          editable={true}
        />
        
        {/* Class Selection Dropdown */}
        <FormDropdown
          label="Assign to Class"
          value={typeof formData.classId === 'object' ? formData.classId.value : (formData.classId || '')}
          onSelect={handleClassSelect}
          options={classes.map(cls => {
            const teacher = teachers.find(t => t.email === cls.teacherId);
            const teacherName = teacher ? (teacher.name || teacher.displayName) : cls.teacherId;
            return {
              label: `${cls.name} (${teacherName || 'No teacher'})`,
            value: cls.id
            };
          })}
          placeholder="Select a class"
          disabled={false}
        />
        
        <View style={styles.rowContainer}>
          <View style={styles.halfWidth}>
      <FormDropdown
        label="Study Focus"
        value={(() => {
          let val = typeof formData.studyType === 'object' ? formData.studyType?.value : formData.studyType;
          // Normalize casing for comparison
          if (val) val = val.charAt(0).toUpperCase() + val.slice(1).toLowerCase();
          const options = [
            { label: 'Quran Memorization', value: 'Quran' },
            { label: 'Arabic Learning', value: 'Arabic' },
            { label: 'Both', value: 'Both' }
          ];
          return options.find(opt => opt.value === val) || options[0];
        })()}
        onSelect={(option) => handleInputChange('studyType', option?.value || option)}
        options={[
          { label: 'Quran Memorization', value: 'Quran' },
          { label: 'Arabic Learning', value: 'Arabic' },
          { label: 'Both', value: 'Both' }
        ]}
              disabled={false}
          />
        </View>
        
        <View style={styles.halfWidth}>
      <FormDropdown
        label="Status"
        value={(() => {
          const val = typeof formData.status === 'object' ? formData.status?.value : formData.status;
          const options = [
            { label: 'Active', value: 'active' },
            { label: 'Inactive', value: 'inactive' }
          ];
          return options.find(opt => opt.value === val) || options[0];
        })()}
        onSelect={(option) => handleInputChange('status', option?.value || option)}
        options={[
          { label: 'Active', value: 'active' },
          { label: 'Inactive', value: 'inactive' }
        ]}
              disabled={false}
      />
          </View>
        </View>
    </>
  );
  };

  const getModalTitle = () => {
    const action = mode === 'create' ? 'Add New' : mode === 'edit' ? 'Edit' : 'View';
    const itemType = type.charAt(0).toUpperCase() + type.slice(1);
    return `${action} ${itemType}`;
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView 
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <View style={styles.dragIndicator} />
          
          <View style={styles.headerContent}>
            <TouchableOpacity 
              style={styles.closeButton}
              onPress={onClose}
              activeOpacity={0.6}
              delayPressIn={0}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <MaterialCommunityIcons name="close" size={24} color={theme.muted} />
            </TouchableOpacity>
            
            <Text style={[styles.headerTitle, { color: theme.primary }]}>
              {getModalTitle()}
            </Text>
            
            {/* Keyboard dismiss button */}
            <TouchableOpacity 
              style={styles.keyboardDismissButton}
              onPress={() => Keyboard.dismiss()}
              activeOpacity={0.6}
              delayPressIn={0}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <MaterialCommunityIcons name="keyboard-off" size={22} color={theme.muted} />
            </TouchableOpacity>
          </View>
        </View>

        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <ScrollView 
          style={[styles.content, { backgroundColor: theme.background }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.form}>
            {renderForm()}
          </View>
        </ScrollView>
        </TouchableWithoutFeedback>

        {mode !== 'view' && (
          <View style={[styles.footer, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
            {mode === 'create' ? (
              // Create mode - centered button
              <View style={styles.centerButtonContainer}>
                <SubmitButton
                  title="Create"
                  onPress={handleSave}
                  loading={loading}
                  style={styles.centeredButton}
                />
              </View>
            ) : (
              // Edit mode - delete and save buttons
            <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={[styles.deleteButton, { backgroundColor: theme.error + '20' }]}
                  onPress={handleDelete}
                  activeOpacity={0.6}
                  delayPressIn={0}
                  hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                >
                  <MaterialCommunityIcons name="delete" size={18} color={theme.error} />
                  <Text style={[styles.deleteButtonText, { color: theme.error }]}>Delete</Text>
                </TouchableOpacity>
              
              <SubmitButton
                  title="Save Changes"
                onPress={handleSave}
                loading={loading}
                style={styles.saveButton}
              />
            </View>
            )}
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingTop: 8,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  dragIndicator: {
    width: 36,
    height: 4,
    backgroundColor: '#C0C0C0',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  closeButton: {
    padding: 8,
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontFamily: 'IBMPlexSans_600SemiBold',
    textAlign: 'center',
  },
  keyboardDismissButton: {
    padding: 8,
  },
  content: {
    flex: 1,
  },
  form: {
    padding: 20,
    paddingBottom: 40,
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    gap: 8,
  },
  deleteButtonText: {
    fontSize: 14,
    fontFamily: 'IBMPlexSans_600SemiBold',
  },
  saveButton: {
    flex: 1,
  },
  rowContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  halfWidth: {
    flex: 1,
  },
  centerButtonContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredButton: {
    minWidth: 200,
    maxWidth: 300,
  },
  // View mode styles
  viewContainer: {
    gap: 16,
  },
  viewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 16,
    gap: 16,
  },
  viewHeaderTitle: {
    fontSize: 24,
    fontFamily: 'IBMPlexSans_700Bold',
    flex: 1,
  },
  viewSection: {
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  viewSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  viewSectionLabel: {
    fontSize: 13,
    fontFamily: 'IBMPlexSans_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  viewSectionValue: {
    fontSize: 16,
    fontFamily: 'IBMPlexSans_400Regular',
    lineHeight: 24,
  },
  viewGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  viewGridItem: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    gap: 8,
  },
  viewGridLabel: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  viewGridValue: {
    fontSize: 20,
    fontFamily: 'IBMPlexSans_700Bold',
  },
  viewGridSubtext: {
    fontSize: 11,
    fontFamily: 'IBMPlexSans_400Regular',
    marginTop: -4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  statusBadgeText: {
    fontSize: 14,
    fontFamily: 'IBMPlexSans_600SemiBold',
  },
  viewTimestamps: {
    paddingTop: 16,
    marginTop: 8,
    borderTopWidth: 1,
    gap: 4,
  },
  viewTimestampText: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_400Regular',
  },
  // Toggle button styles
  formSection: {
    marginBottom: 24,
  },
  formSectionLabel: {
    fontSize: 13,
    fontFamily: 'IBMPlexSans_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  toggleContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  toggleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    gap: 8,
  },
  toggleButtonActive: {
    borderWidth: 0,
  },
  toggleButtonText: {
    fontSize: 14,
    fontFamily: 'IBMPlexSans_600SemiBold',
  },
  // Password generation styles
  passwordSection: {
    marginBottom: 24,
  },
  passwordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  generateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 6,
  },
  generateButtonText: {
    fontSize: 13,
    fontFamily: 'IBMPlexSans_600SemiBold',
  },
  passwordHint: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_400Regular',
    marginTop: -16,
    marginBottom: 8,
  },
});

export default AdminPopupScreen;