import React, { useContext, useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Switch, Alert, Modal, FlatList, Platform, ScrollView, ActivityIndicator, Keyboard, TouchableWithoutFeedback } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { UserContext } from '../context/UserContext';
import { getTeacherClasses, deleteClass, getStudentsByClassId } from '../firebase';
import FormInput from '../components/FormInput';
import SubmitButton from '../components/SubmitButton';
import { deleteUserAccount } from '../firebase';
import { auth } from '../firebase';

const Settings = ({ navigation }) => {
  const { theme, isDark, toggleTheme } = useTheme();
  const { t, currentLanguage, changeLanguage } = useLanguage();
  const { logout, user } = useContext(UserContext);
  const [deleteModal, setDeleteModal] = useState(false);
  const [deleteAccountModal, setDeleteAccountModal] = useState(false);
  const [languageModal, setLanguageModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [deleteAccountLoading, setDeleteAccountLoading] = useState(false);
  
  // Export modal state
  const [exportModal, setExportModal] = useState(false);
  const [selectedExportClass, setSelectedExportClass] = useState(null);
  const [exportLoading, setExportLoading] = useState(false);

  const isTeacher = user?.type === 'teacher';
  const isParent = user?.type === 'parent';

  useEffect(() => {
    if (isTeacher) {
      loadClasses();
    }
  }, [isTeacher]);

  const loadClasses = async () => {
    try {
      const classList = await getTeacherClasses(user.email);
      setClasses(classList || []);
    } catch (error) {
      console.warn('Failed to load classes:', error.message);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      t('signOut'),
      'Are you sure you want to sign out?',
      [
        {
          text: t('cancel'),
          style: 'cancel',
        },
        {
          text: t('signOut'),
          style: 'destructive',
          onPress: async () => {
            try {
              await logout();
            } catch (error) {
              Alert.alert('Error', 'Failed to sign out. Please try again.');
            }
          },
        },
      ]
    );
  };

  const handleDeleteClass = async (classId, className) => {
    Alert.alert(
      t('deleteClasses'),
      `Are you sure you want to delete "${className}"? This action cannot be undone.`,
      [
        {
          text: t('cancel'),
          style: 'cancel',
        },
        {
          text: t('delete'),
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              await deleteClass(classId);
              await loadClasses(); // Refresh the class list
              Alert.alert('Success', 'Class deleted successfully');
            } catch (error) {
              Alert.alert('Error', 'Failed to delete class. Please try again.');
            }
            setLoading(false);
          },
        },
      ]
    );
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'DELETE') {
      Alert.alert('Error', 'Please type DELETE to confirm account deletion');
      return;
    }

    setDeleteAccountLoading(true);
    
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('No authenticated user found');
      }

      await deleteUserAccount(currentUser, user);
      
      // Account deletion successful
      Alert.alert(
        'Account Deleted',
        'Your account and all associated data have been permanently deleted.',
        [
          {
            text: 'OK',
            onPress: () => {
              // Navigation will automatically redirect to login since user is deleted
            }
          }
        ]
      );
    } catch (error) {
      let errorMessage = 'Failed to delete account. Please try again.';
      
      if (error.code === 'auth/requires-recent-login') {
        errorMessage = 'For security reasons, please sign out and sign back in before deleting your account.';
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      Alert.alert('Error', errorMessage);
    } finally {
      setDeleteAccountLoading(false);
      setDeleteAccountModal(false);
      setDeleteConfirmText('');
    }
  };

  const handleLanguageToggle = () => {
    const newLanguage = currentLanguage === 'en' ? 'so' : 'en';
    changeLanguage(newLanguage);
    setLanguageModal(false);
  };

  const getDeleteAccountWarning = () => {
    if (isTeacher) {
      return 'This will permanently delete your teacher account, all your classes, and all student data. This action cannot be undone.';
    } else if (isParent) {
      return 'This will permanently delete your parent account and remove your access to student information. This action cannot be undone.';
    }
    return 'This will permanently delete your account and all associated data. This action cannot be undone.';
  };

  // Helper to parse student name into first/last
  const parseStudentName = (student) => {
    if (student.firstName && student.lastName) {
      return { firstName: student.firstName, lastName: student.lastName };
    }
    if (student.name) {
      const parts = student.name.trim().split(' ');
      return {
        firstName: parts[0] || '',
        lastName: parts.slice(1).join(' ') || ''
      };
    }
    return { firstName: '', lastName: '' };
  };

  // Export to CSV
  const exportToCSV = async (students, className) => {
    const header = 'First Name,Last Name,Age,Parent Phone\n';
    const rows = students.map(s => {
      const { firstName, lastName } = parseStudentName(s);
      const age = s.age || 'N/A';
      const phone = s.parentPhone || s.parentContact || 'N/A';
      return `"${firstName}","${lastName}","${age}","${phone}"`;
    }).join('\n');
    
    const csvContent = header + rows;
    const fileName = `${className.replace(/\s+/g, '_')}_students.csv`;
    
    if (Platform.OS === 'web') {
      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      const fileUri = FileSystem.documentDirectory + fileName;
      await FileSystem.writeAsStringAsync(fileUri, csvContent);
      await Sharing.shareAsync(fileUri, { mimeType: 'text/csv' });
    }
  };

  // Export to PDF
  const exportToPDF = async (students, className) => {
    const rows = students.map(s => {
      const { firstName, lastName } = parseStudentName(s);
      const age = s.age || 'N/A';
      const phone = s.parentPhone || s.parentContact || 'N/A';
      return `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #ddd;">${firstName}</td>
          <td style="padding: 8px; border-bottom: 1px solid #ddd;">${lastName}</td>
          <td style="padding: 8px; border-bottom: 1px solid #ddd;">${age}</td>
          <td style="padding: 8px; border-bottom: 1px solid #ddd;">${phone}</td>
        </tr>
      `;
    }).join('');

    const html = `
      <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; }
            h1 { color: #333; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; }
            th { background-color: #4CAF50; color: white; padding: 12px 8px; text-align: left; }
            tr:nth-child(even) { background-color: #f9f9f9; }
          </style>
        </head>
        <body>
          <h1>${className} - Student List</h1>
          <p>Generated on ${new Date().toLocaleDateString()}</p>
          <table>
            <thead>
              <tr>
                <th>First Name</th>
                <th>Last Name</th>
                <th>Age</th>
                <th>Parent Phone</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
          <p style="margin-top: 20px; color: #666;">Total Students: ${students.length}</p>
        </body>
      </html>
    `;

    const { uri } = await Print.printToFileAsync({ html });
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
  };

  // Handle export action
  const handleExport = async (format) => {
    if (!selectedExportClass) {
      Alert.alert('Error', 'Please select a class first');
      return;
    }

    setExportLoading(true);
    try {
      const students = await getStudentsByClassId(selectedExportClass.id);
      
      if (!students || students.length === 0) {
        Alert.alert('No Students', 'This class has no students to export');
        setExportLoading(false);
        return;
      }

      if (format === 'csv') {
        await exportToCSV(students, selectedExportClass.name);
      } else {
        await exportToPDF(students, selectedExportClass.name);
      }
      
      Alert.alert('Success', `Student data exported to ${format.toUpperCase()}`);
      setExportModal(false);
      setSelectedExportClass(null);
    } catch (error) {
      Alert.alert('Error', 'Failed to export student data');
    }
    setExportLoading(false);
  };

  const settingsOptions = useMemo(() => {
    const baseOptions = [
      {
        id: '2',
        title: t('language'),
        icon: 'translate',
        onPress: () => setLanguageModal(true),
      },
      {
        id: '3',
        title: t('madrasahRules'),
        icon: 'mosque',
        onPress: () => navigation.navigate('MadrasahRules'),
      },
      {
        id: '4',
        title: t('helpSupport'),
        icon: 'help-circle-outline',
        onPress: () => navigation.navigate('HelpSupport'),
      },
    ];

    // Add teacher-only options
    if (isTeacher) {
      baseOptions.push({
        id: 'export-data',
        title: 'Export Student Data',
        icon: 'download',
        onPress: () => setExportModal(true),
      });
      baseOptions.push({
        id: '5',
        title: t('deleteClasses'),
        icon: 'delete',
        color: theme.error,
        onPress: () => setDeleteModal(true),
      });
    }

    // Add delete account option for all users
    baseOptions.push({
      id: 'delete-account',
      title: t('deleteAccount'),
      icon: 'account-remove',
      color: theme.error,
      onPress: () => setDeleteAccountModal(true),
    });

    // Add sign out option
    baseOptions.push({
      id: '6',
      title: t('signOut'),
      icon: 'logout',
      color: theme.error,
      onPress: handleLogout,
    });

    return baseOptions;
  }, [t, navigation, isTeacher, theme.error, handleLogout]);

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      paddingTop: 60,
      backgroundColor: theme.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      marginBottom: 30,
    },
    headerTitle: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
      marginLeft: 15,
      color: theme.primary,
    },
    optionsContainer: {
      paddingHorizontal: 20,
    },
    optionItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    optionLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    optionText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      marginLeft: 15,
      flex: 1,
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
      width: '85%',
      maxHeight: '80%',
    },
    modalTitle: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 20,
    },
    classList: {
      maxHeight: '80%',
    },
    classItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 16,
      backgroundColor: theme.background,
      marginBottom: 8,
      borderRadius: 8,
    },
    className: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      flex: 1,
    },
    deleteButton: {
      padding: 8,
    },
    closeButton: {
      marginTop: 16,
      backgroundColor: theme.background,
      padding: 12,
      borderRadius: 8,
      alignItems: 'center',
    },
    closeButtonText: {
      color: theme.primary,
      fontFamily: 'IBMPlexSans_600SemiBold',
      fontSize: 16,
    },
    emptyText: {
      textAlign: 'center',
      color: theme.muted,
      fontFamily: 'IBMPlexSans_400Regular',
      fontStyle: 'italic',
      marginTop: 20,
    },
    languageModalContent: {
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 24,
      width: '85%',
      alignItems: 'center',
    },
    languageText: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      textAlign: 'center',
      marginBottom: 20,
    },
    separator: {
      height: 1,
      backgroundColor: theme.border,
      width: '100%',
      marginBottom: 20,
    },
    somaliText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      marginBottom: 24,
      fontStyle: 'italic',
    },
    languageOption: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 16,
      paddingHorizontal: 20,
      width: '100%',
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    languageOptionLast: {
      borderBottomWidth: 0,
    },
    languageOptionLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    languageOptionText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginLeft: 12,
    },
    currentLanguageIndicator: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: theme.secondaryGreen,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // Delete Account Modal Styles
    deleteAccountModalContent: {
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 24,
      width: '90%',
      maxWidth: 400,
    },
    deleteAccountTitle: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.error,
      marginBottom: 16,
      textAlign: 'center',
    },
    warningIcon: {
      alignSelf: 'center',
      marginBottom: 16,
    },
    deleteAccountWarning: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginBottom: 20,
      lineHeight: 22,
      textAlign: 'center',
    },
    confirmationText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginBottom: 12,
    },
    confirmationInput: {
      backgroundColor: theme.background,
      borderRadius: 8,
      padding: 12,
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginBottom: 24,
      borderWidth: 1,
      borderColor: theme.border,
      textAlign: 'center',
    },
    buttonRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 12,
    },
    cancelButton: {
      flex: 1,
      backgroundColor: theme.background,
      padding: 12,
      borderRadius: 8,
      alignItems: 'center',
    },
    cancelButtonText: {
      color: theme.primary,
      fontFamily: 'IBMPlexSans_600SemiBold',
      fontSize: 16,
    },
    confirmDeleteButton: {
      flex: 1,
      backgroundColor: theme.error,
      padding: 12,
      borderRadius: 8,
      alignItems: 'center',
      opacity: deleteConfirmText === 'DELETE' ? 1 : 0.5,
    },
    confirmDeleteButtonText: {
      color: theme.white,
      fontFamily: 'IBMPlexSans_700Bold',
      fontSize: 16,
    },
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('settings')}</Text>
      </View>

      <View style={styles.optionsContainer}>
        {/* Dark Mode Toggle */}
        <View style={[styles.optionItem, { borderBottomColor: theme.border }]}>
          <View style={styles.optionLeft}>
            <MaterialCommunityIcons 
              name={isDark ? "weather-night" : "weather-sunny"} 
              size={24} 
              color={theme.primary} 
            />
            <Text style={[styles.optionText, { color: theme.primary }]}>
              {t('darkMode')}
            </Text>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleTheme}
            trackColor={{ false: theme.muted, true: theme.secondaryGreen }}
            thumbColor={isDark ? theme.white : theme.card}
          />
        </View>

        {settingsOptions.map((option) => (
          <TouchableOpacity 
            key={option.id} 
            style={[styles.optionItem, { borderBottomColor: theme.border }]}
            onPress={option.onPress}
          >
            <View style={styles.optionLeft}>
              <MaterialCommunityIcons 
                name={option.icon} 
                size={24} 
                color={option.color || theme.primary} 
              />
              <Text style={[
                styles.optionText,
                { color: option.color || theme.primary }
              ]}>
                {option.title}
              </Text>
            </View>
            <MaterialCommunityIcons 
              name="chevron-right" 
              size={20} 
              color={theme.muted} 
            />
          </TouchableOpacity>
        ))}
      </View>

      {/* Language Modal */}
      <Modal visible={languageModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.languageModalContent}>
            <MaterialCommunityIcons 
              name="translate" 
              size={48} 
              color={theme.primary} 
              style={{ marginBottom: 16 }}
            />
            <Text style={styles.languageText}>
              {t('language')}
            </Text>
            <View style={styles.separator} />
            
            {/* English Option */}
            <TouchableOpacity 
              style={[styles.languageOption]}
              onPress={() => {
                changeLanguage('en');
                setLanguageModal(false);
              }}
            >
              <View style={styles.languageOptionLeft}>
                <MaterialCommunityIcons 
                  name="flag" 
                  size={20} 
                  color={theme.primary} 
                />
                <Text style={styles.languageOptionText}>English</Text>
              </View>
              {currentLanguage === 'en' && (
                <View style={styles.currentLanguageIndicator}>
                  <MaterialCommunityIcons name="check" size={12} color={theme.white} />
                </View>
              )}
            </TouchableOpacity>

            {/* Somali Option */}
            <TouchableOpacity 
              style={[styles.languageOption, styles.languageOptionLast]}
              onPress={() => {
                changeLanguage('so');
                setLanguageModal(false);
              }}
            >
              <View style={styles.languageOptionLeft}>
                <MaterialCommunityIcons 
                  name="flag" 
                  size={20} 
                  color={theme.primary} 
                />
                <Text style={styles.languageOptionText}>Af-Soomaali</Text>
              </View>
              {currentLanguage === 'so' && (
                <View style={styles.currentLanguageIndicator}>
                  <MaterialCommunityIcons name="check" size={12} color={theme.white} />
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.closeButton}
              onPress={() => setLanguageModal(false)}
            >
              <Text style={styles.closeButtonText}>{t('close')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Delete Classes Modal - Only for teachers */}
      {isTeacher && (
        <Modal visible={deleteModal} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>{t('deleteClasses')}</Text>
              {classes.length > 0 ? (
                <FlatList
                  data={classes}
                  style={styles.classList}
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => (
                    <View style={styles.classItem}>
                      <Text style={styles.className}>{item.name}</Text>
                      <TouchableOpacity 
                        style={styles.deleteButton}
                        onPress={() => handleDeleteClass(item.id, item.name)}
                        disabled={loading}
                      >
                        <MaterialCommunityIcons 
                          name="delete" 
                          size={24} 
                          color={theme.error} 
                        />
                      </TouchableOpacity>
                    </View>
                  )}
                />
              ) : (
                <Text style={styles.emptyText}>No classes found</Text>
              )}
              <TouchableOpacity 
                style={styles.closeButton}
                onPress={() => setDeleteModal(false)}
              >
                <Text style={styles.closeButtonText}>{t('close')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Export Student Data Modal - Only for teachers */}
      {isTeacher && (
        <Modal visible={exportModal} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { maxHeight: '80%' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
                <MaterialCommunityIcons name="file-export" size={28} color={theme.primary} />
                <Text style={[styles.modalTitle, { marginBottom: 0, marginLeft: 10 }]}>Export Student Data</Text>
              </View>
              
              <Text style={{ color: theme.muted, marginBottom: 16, fontFamily: 'IBMPlexSans_400Regular' }}>
                Select a class and export format
              </Text>

              {/* Class Selection */}
              <Text style={{ color: theme.primary, fontFamily: 'IBMPlexSans_600SemiBold', marginBottom: 8 }}>
                Select Class
              </Text>
              <ScrollView style={{ maxHeight: 200, marginBottom: 16 }}>
                {classes.length > 0 ? classes.map((cls) => (
                  <TouchableOpacity
                    key={cls.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      padding: 12,
                      backgroundColor: selectedExportClass?.id === cls.id ? theme.secondaryGreen + '20' : theme.card,
                      borderRadius: 8,
                      marginBottom: 8,
                      borderWidth: selectedExportClass?.id === cls.id ? 2 : 1,
                      borderColor: selectedExportClass?.id === cls.id ? theme.secondaryGreen : theme.border,
                    }}
                    onPress={() => setSelectedExportClass(cls)}
                  >
                    <MaterialCommunityIcons 
                      name={selectedExportClass?.id === cls.id ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'} 
                      size={20} 
                      color={selectedExportClass?.id === cls.id ? theme.secondaryGreen : theme.muted} 
                    />
                    <Text style={{ 
                      marginLeft: 10, 
                      color: theme.primary, 
                      fontFamily: 'IBMPlexSans_500Medium' 
                    }}>
                      {cls.name}
                    </Text>
                  </TouchableOpacity>
                )) : (
                  <Text style={{ color: theme.muted, textAlign: 'center', padding: 20 }}>
                    No classes found
                  </Text>
                )}
              </ScrollView>

              {/* Export Buttons */}
              {selectedExportClass && (
                <View style={{ marginTop: 8 }}>
                  <Text style={{ color: theme.primary, fontFamily: 'IBMPlexSans_600SemiBold', marginBottom: 8 }}>
                    Export Format
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <TouchableOpacity
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 14,
                        backgroundColor: theme.secondaryGreen,
                        borderRadius: 8,
                        opacity: exportLoading ? 0.7 : 1,
                      }}
                      onPress={() => handleExport('csv')}
                      disabled={exportLoading}
                    >
                      {exportLoading ? (
                        <ActivityIndicator color={theme.white} size="small" />
                      ) : (
                        <>
                          <MaterialCommunityIcons name="file-delimited" size={20} color={theme.white} />
                          <Text style={{ color: theme.white, marginLeft: 8, fontFamily: 'IBMPlexSans_600SemiBold' }}>
                            CSV
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 14,
                        backgroundColor: '#E74C3C',
                        borderRadius: 8,
                        opacity: exportLoading ? 0.7 : 1,
                      }}
                      onPress={() => handleExport('pdf')}
                      disabled={exportLoading}
                    >
                      {exportLoading ? (
                        <ActivityIndicator color={theme.white} size="small" />
                      ) : (
                        <>
                          <MaterialCommunityIcons name="file-pdf-box" size={20} color={theme.white} />
                          <Text style={{ color: theme.white, marginLeft: 8, fontFamily: 'IBMPlexSans_600SemiBold' }}>
                            PDF
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              <TouchableOpacity 
                style={[styles.closeButton, { marginTop: 16 }]}
                onPress={() => {
                  setExportModal(false);
                  setSelectedExportClass(null);
                }}
              >
                <Text style={styles.closeButtonText}>{t('close')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Delete Account Modal */}
      <Modal visible={deleteAccountModal} transparent animationType="fade">
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.deleteAccountModalContent}>
            <MaterialCommunityIcons 
              name="alert-octagon" 
              size={48} 
              color={theme.error}
              style={styles.warningIcon}
            />
            <Text style={styles.deleteAccountTitle}>{t('deleteAccount')}</Text>
            <Text style={styles.deleteAccountWarning}>
              {getDeleteAccountWarning()}
            </Text>
            <Text style={styles.confirmationText}>
              Type DELETE to confirm:
            </Text>
            <FormInput
              label="Confirmation"
              value={deleteConfirmText}
              onChangeText={setDeleteConfirmText}
              hint="Type DELETE to confirm account deletion"
              leftIcon="shield-alert"
              autoCapitalize="characters"
              editable={!deleteAccountLoading}
            />
            <View style={styles.buttonRow}>
              <SubmitButton
                title={t('cancel')}
                onPress={() => {
                  setDeleteAccountModal(false);
                  setDeleteConfirmText('');
                }}
                variant="outline"
                size="medium"
                disabled={deleteAccountLoading}
                style={{ flex: 1, marginRight: 8 }}
              />
              <SubmitButton
                title={t('deleteAccount')}
                onPress={handleDeleteAccount}
                loading={deleteAccountLoading}
                icon="delete"
                variant="danger"
                size="medium"
                disabled={deleteConfirmText !== 'DELETE' || deleteAccountLoading}
                style={{ flex: 1, marginLeft: 8 }}
              />
            </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
};

export default Settings;