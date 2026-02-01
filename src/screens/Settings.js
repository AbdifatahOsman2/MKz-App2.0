import React, { useContext, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Platform, Image, Modal, TextInput, Alert, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation } from '@react-navigation/native';
import {
  LogOut,
  Moon,
  Sun,
  User,
  Mail,
  Shield,
  Info,
  ChevronRight,
  BookOpen,
  HelpCircle,
  Key,
  X,
} from 'lucide-react-native';
import { joinClassByCode } from '../services/firebase.js';

export default function Settings() {
  const { theme, isDark, toggleTheme } = useTheme();
  const { user, logout } = useContext(UserContext);
  const navigation = useNavigation();

  // Join Class state (teachers only)
  const [joinClassModalVisible, setJoinClassModalVisible] = useState(false);
  const [classCode, setClassCode] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  const handleJoinClass = async () => {
    if (!classCode.trim()) {
      Alert.alert('Error', 'Please enter a class code');
      return;
    }

    try {
      setIsJoining(true);
      const result = await joinClassByCode({ joinCode: classCode.trim().toUpperCase(), teacherId: user.uid });

      // Clear students cache so the new class's students appear in StudentsTab
      await AsyncStorage.removeItem(`@students_cache_${user.uid}`);
      await AsyncStorage.removeItem(`@students_cache_timestamp_${user.uid}`);

      Alert.alert('Success!', `You now have access to "${result.name}"`);
      setJoinClassModalVisible(false);
      setClassCode('');
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to join class');
    } finally {
      setIsJoining(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      // Handle error silently
    }
  };

  const getUserTypeColor = () => {
    switch (user?.type) {
      case 'admin':
        return theme.error;
      case 'teacher':
        return theme.info;
      case 'parent':
        return theme.secondaryGreen;
      default:
        return theme.muted;
    }
  };

  const getUserTypeLabel = () => {
    if (!user?.type) return 'Unknown';
    return user.type.charAt(0).toUpperCase() + user.type.slice(1);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Logo & Header */}
        <View style={styles.logoSection}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={[styles.appName, { color: theme.primary }]}>Alrahma Academy</Text>
          <Text style={[styles.headerSubtitle, { color: theme.muted }]}>
            Manage your account & preferences
          </Text>
        </View>

        {/* Profile Card */}
        <View style={[styles.profileCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
          <View style={styles.profileHeader}>
            <View style={[styles.avatarLarge, { backgroundColor: getUserTypeColor() }]}>
              <User size={40} color={theme.white} strokeWidth={2} />
            </View>
            <View style={styles.profileInfo}>
              <Text style={[styles.profileName, { color: theme.primary }]}>
                {user?.name || 'User'}
              </Text>
              <View style={[styles.typeBadge, { backgroundColor: getUserTypeColor() + '20' }]}>
                <Shield size={14} color={getUserTypeColor()} />
                <Text style={[styles.typeBadgeText, { color: getUserTypeColor() }]}>
                  {getUserTypeLabel()}
                </Text>
              </View>
            </View>
          </View>

          {/* Email */}
          {user?.email && (
            <View style={[styles.infoRow, { borderTopColor: theme.border }]}>
              <Mail size={18} color={theme.muted} />
              <Text style={[styles.infoText, { color: theme.primary }]}>
                {user.email}
              </Text>
            </View>
          )}

          {/* User ID */}
          {user?.uid && (
            <View style={[styles.infoRow, { borderTopColor: theme.border }]}>
              <Info size={18} color={theme.muted} />
              <Text style={[styles.infoTextSmall, { color: theme.muted }]}>
                ID: {user.uid.substring(0, 20)}...
              </Text>
            </View>
          )}
        </View>

        {/* Appearance Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            APPEARANCE
          </Text>

          <TouchableOpacity
            style={[styles.settingCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}
            onPress={toggleTheme}
            activeOpacity={0.7}
          >
            <View style={styles.settingLeft}>
              <View style={[styles.iconContainer, { backgroundColor: isDark ? theme.primary + '15' : theme.warning + '15' }]}>
                {isDark ? (
                  <Moon size={22} color={theme.primary} />
                ) : (
                  <Sun size={22} color={theme.warning} />
                )}
              </View>
              <View style={styles.settingText}>
                <Text style={[styles.settingTitle, { color: theme.primary }]}>
                  Theme
                </Text>
                <Text style={[styles.settingSubtitle, { color: theme.muted }]}>
                  {isDark ? 'Dark mode enabled' : 'Light mode enabled'}
                </Text>
              </View>
            </View>
            <View style={[styles.toggle, { backgroundColor: isDark ? theme.secondaryGreen : theme.border }]}>
              <View style={[styles.toggleCircle, {
                backgroundColor: theme.white,
                transform: [{ translateX: isDark ? 20 : 0 }]
              }]} />
            </View>
          </TouchableOpacity>
        </View>

        {/* Account Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>
            ACCOUNT
          </Text>

          <TouchableOpacity
            style={[styles.settingCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}
            onPress={() => navigation.navigate('MadrasahRules')}
            activeOpacity={0.7}
          >
            <View style={styles.settingLeft}>
              <View style={[styles.iconContainer, { backgroundColor: theme.secondaryGreen + '15' }]}>
                <BookOpen size={22} color={theme.secondaryGreen} strokeWidth={2} />
              </View>
              <View style={styles.settingText}>
                <Text style={[styles.settingTitle, { color: theme.primary }]}>
                  Madrasah Rules
                </Text>
                <Text style={[styles.settingSubtitle, { color: theme.muted }]}>
                  View guidelines & conduct
                </Text>
              </View>
            </View>
            <ChevronRight size={20} color={theme.muted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.settingCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}
            onPress={() => navigation.navigate('HelpSupport')}
            activeOpacity={0.7}
          >
            <View style={styles.settingLeft}>
              <View style={[styles.iconContainer, { backgroundColor: theme.info + '15' }]}>
                <HelpCircle size={22} color={theme.info} strokeWidth={2} />
              </View>
              <View style={styles.settingText}>
                <Text style={[styles.settingTitle, { color: theme.primary }]}>
                  Help & Support
                </Text>
                <Text style={[styles.settingSubtitle, { color: theme.muted }]}>
                  FAQs & contact us
                </Text>
              </View>
            </View>
            <ChevronRight size={20} color={theme.muted} />
          </TouchableOpacity>

          {/* Join Class - Teachers Only */}
          {user?.type === 'teacher' && (
            <TouchableOpacity
              style={[styles.settingCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}
              onPress={() => setJoinClassModalVisible(true)}
              activeOpacity={0.7}
            >
              <View style={styles.settingLeft}>
                <View style={[styles.iconContainer, { backgroundColor: theme.warning + '15' }]}>
                  <Key size={22} color={theme.warning} strokeWidth={2} />
                </View>
                <View style={styles.settingText}>
                  <Text style={[styles.settingTitle, { color: theme.primary }]}>
                    Join Class
                  </Text>
                  <Text style={[styles.settingSubtitle, { color: theme.muted }]}>
                    Enter a class code to access
                  </Text>
                </View>
              </View>
              <ChevronRight size={20} color={theme.muted} />
            </TouchableOpacity>
          )}



        </View>

        {/* Logout Button */}
        <TouchableOpacity
          style={[styles.logoutButton, { backgroundColor: theme.error }]}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <LogOut size={22} color={theme.white} strokeWidth={2.5} />
          <Text style={[styles.logoutText, { color: theme.white }]}>
            Sign Out
          </Text>
        </TouchableOpacity>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: theme.muted }]}>
            Version 2.0.0
          </Text>
          <Text style={[styles.footerTextSmall, { color: theme.muted }]}>
            © 2024 Alrahma Academy
          </Text>
        </View>
      </ScrollView>

      {/* Join Class Modal */}
      <Modal
        visible={joinClassModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setJoinClassModalVisible(false)}
      >
        <View style={[styles.modalContainer, { backgroundColor: theme.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.primary }]}>Join Class</Text>
            <TouchableOpacity
              onPress={() => {
                setJoinClassModalVisible(false);
                setClassCode('');
              }}
              style={[styles.closeButton, { backgroundColor: theme.muted + '20' }]}
            >
              <X size={20} color={theme.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.modalContent}>
            <Text style={[styles.modalDescription, { color: theme.muted }]}>
              Enter the class code shared by another teacher to gain access to their class and students.
            </Text>

            <View style={[styles.codeInputContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Key size={20} color={theme.muted} />
              <TextInput
                style={[styles.codeInput, { color: theme.primary }]}
                placeholder="Enter class code"
                placeholderTextColor={theme.muted}
                value={classCode}
                onChangeText={(text) => setClassCode(text.toUpperCase())}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={8}
              />
            </View>

            <TouchableOpacity
              style={[styles.joinButton, { backgroundColor: theme.secondaryGreen, opacity: isJoining ? 0.7 : 1 }]}
              onPress={handleJoinClass}
              disabled={isJoining}
              activeOpacity={0.8}
            >
              {isJoining ? (
                <ActivityIndicator color={theme.white} />
              ) : (
                <Text style={[styles.joinButtonText, { color: theme.white }]}>Join Class</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  // Logo & Header
  logoSection: {
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 32,
  },
  logo: {
    width: 120,
    height: 120,
    marginBottom: 16,
    borderRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  appName: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    fontWeight: '500',
  },

  // Profile Card
  profileCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarLarge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
  },
  typeBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 14,
    marginTop: 14,
    borderTopWidth: 1,
    gap: 10,
  },
  infoText: {
    fontSize: 15,
    fontWeight: '500',
  },
  infoTextSmall: {
    fontSize: 13,
    fontWeight: '500',
  },
  // Section
  section: {
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 12,
  },
  // Setting Card
  settingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 14,
    marginBottom: 12,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  settingText: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  settingSubtitle: {
    fontSize: 13,
    fontWeight: '500',
  },
  // Toggle
  toggle: {
    width: 48,
    height: 28,
    borderRadius: 14,
    padding: 2,
  },
  toggleCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 3,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  // Logout Button
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 14,
    marginTop: 12,
    gap: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  logoutText: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  // Footer
  footer: {
    alignItems: 'center',
    paddingTop: 32,
    paddingBottom: 16,
  },
  footerText: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  footerTextSmall: {
    fontSize: 12,
    fontWeight: '500',
  },
  // Modal Styles
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalContent: {
    padding: 20,
  },
  modalDescription: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 24,
  },
  codeInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 24,
    gap: 12,
  },
  codeInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: 2,
  },
  joinButton: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinButtonText: {
    fontSize: 17,
    fontWeight: '700',
  },
});
