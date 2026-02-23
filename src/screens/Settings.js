import React, { useContext, useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Image,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  Animated,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation } from '@react-navigation/native';
import { doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '../services/firebase.js';
import {
  LogOut,
  Moon,
  Sun,
  User,
  Mail,
  Shield,
  ChevronRight,
  ChevronDown,
  BookOpen,
  HelpCircle,
  Key,
  X,
  Bell,
  Globe,
  Clock,
} from 'lucide-react-native';
import { joinClassByCode } from '../services/firebase.js';
import { setAppLanguage } from '../i18n/i18n';

// Enable LayoutAnimation for Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function Settings() {
  const { theme, isDark, toggleTheme } = useTheme();
  const { user, logout } = useContext(UserContext);
  const navigation = useNavigation();
  const { t, i18n } = useTranslation();

  // Join Class state (teachers only)
  const [joinClassModalVisible, setJoinClassModalVisible] = useState(false);
  const [classCode, setClassCode] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  // Notification dropdown state
  const [notifExpanded, setNotifExpanded] = useState(false);
  const chevronRotation = useRef(new Animated.Value(0)).current;

  // Notification preferences
  const [notifLessons, setNotifLessons] = useState(true);
  const [notifBehavior, setNotifBehavior] = useState(true);
  const [notifAttendance, setNotifAttendance] = useState(true);
  const [notifAnnouncements, setNotifAnnouncements] = useState(true);
  const [notifMonthly, setNotifMonthly] = useState(true);

  // Load notification preferences from Firestore
  useEffect(() => {
    if (!user?.uid) return;
    (async () => {
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          const prefs = userDoc.data().notificationPrefs || {};
          setNotifLessons(prefs.homework !== false);
          setNotifBehavior(prefs.behavior !== false);
          setNotifAttendance(prefs.attendance !== false);
          setNotifAnnouncements(prefs.announcements !== false);
          setNotifMonthly(prefs.monthlyCheckin !== false);
        }
      } catch (e) {
        console.error('[Settings] Error loading notification prefs:', e);
      }
    })();
  }, [user?.uid]);

  const toggleNotifPref = async (key, currentValue, setter) => {
    const newValue = !currentValue;
    setter(newValue);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        [`notificationPrefs.${key}`]: newValue,
      });
    } catch (e) {
      console.error('[Settings] Error updating notification pref:', e);
      setter(currentValue);
    }
  };

  const toggleNotifDropdown = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const toValue = notifExpanded ? 0 : 1;
    Animated.timing(chevronRotation, {
      toValue,
      duration: 250,
      useNativeDriver: true,
    }).start();
    setNotifExpanded(!notifExpanded);
  };

  const handleJoinClass = async () => {
    if (!classCode.trim()) {
      Alert.alert('Error', 'Please enter a class code');
      return;
    }

    try {
      setIsJoining(true);
      const result = await joinClassByCode({ joinCode: classCode.trim().toUpperCase(), teacherId: user.uid });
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
      case 'admin': return theme.error;
      case 'teacher': return theme.info;
      case 'parent': return theme.secondaryGreen;
      default: return theme.muted;
    }
  };

  const getUserTypeLabel = () => {
    if (!user?.type) return 'Unknown';
    return user.type.charAt(0).toUpperCase() + user.type.slice(1);
  };

  const chevronDeg = chevronRotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  // Compact toggle row component for notifications
  const NotifToggleRow = ({ label, value, onToggle, isLast }) => (
    <TouchableOpacity
      style={[
        styles.notifRow,
        { borderBottomColor: isLast ? 'transparent' : theme.border + '40' },
      ]}
      onPress={onToggle}
      activeOpacity={0.6}
    >
      <Text style={[styles.notifRowLabel, { color: theme.primary }]}>{label}</Text>
      <View style={[styles.miniToggle, { backgroundColor: value ? theme.secondaryGreen : theme.border }]}>
        <View style={[styles.miniToggleCircle, {
          backgroundColor: '#FFFFFF',
          transform: [{ translateX: value ? 14 : 0 }],
        }]} />
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header: Logo + App Name inline */}
        <View style={styles.header}>
          <View style={[styles.logoCircle, { backgroundColor: theme.card, ...theme.shadows.md }]}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
          <View style={styles.headerTextGroup}>
            <Text style={[styles.appName, { color: theme.primary }]}>
              {t('settings.appName')}
            </Text>
            <Text style={[styles.headerSubtitle, { color: theme.muted }]}>
              {t('settings.manageAccount')}
            </Text>
          </View>
        </View>

        {/* Profile Card */}
        <View style={[styles.profileCard, { backgroundColor: theme.card }]}>
          <View style={styles.profileRow}>
            <View style={[styles.avatar, { backgroundColor: getUserTypeColor() }]}>
              <User size={28} color="#FFFFFF" strokeWidth={2} />
            </View>
            <View style={styles.profileInfo}>
              <Text style={[styles.profileName, { color: theme.primary }]}>
                {user?.name || 'User'}
              </Text>
              {user?.email && (
                <Text style={[styles.profileEmail, { color: theme.muted }]} numberOfLines={1}>
                  {user.email}
                </Text>
              )}
            </View>
            <View style={[styles.roleBadge, { backgroundColor: getUserTypeColor() + '15' }]}>
              <Text style={[styles.roleBadgeText, { color: getUserTypeColor() }]}>
                {getUserTypeLabel()}
              </Text>
            </View>
          </View>
        </View>

        {/* Preferences Section */}
        <View style={styles.section}>
          {/* Language */}
          <TouchableOpacity
            style={[styles.settingRow, { backgroundColor: theme.card }]}
            onPress={() => {
              const newLang = i18n.language === 'en' ? 'so' : 'en';
              setAppLanguage(newLang);
            }}
            activeOpacity={0.6}
          >
            <View style={[styles.settingIcon, { backgroundColor: theme.secondaryGreen + '12' }]}>
              <Globe size={20} color={theme.secondaryGreen} />
            </View>
            <View style={styles.settingContent}>
              <Text style={[styles.settingLabel, { color: theme.primary }]}>
                {t('settings.languageLabel')}
              </Text>
            </View>
            <View style={[styles.valueBadge, { backgroundColor: theme.primary + '08' }]}>
              <Text style={[styles.valueBadgeText, { color: theme.primary }]}>
                {i18n.language === 'so' ? 'Soomaali' : 'English'}
              </Text>
            </View>
          </TouchableOpacity>

          {/* Theme Toggle */}
          <TouchableOpacity
            style={[styles.settingRow, { backgroundColor: theme.card }]}
            onPress={toggleTheme}
            activeOpacity={0.6}
          >
            <View style={[styles.settingIcon, { backgroundColor: isDark ? '#6366F1' + '12' : '#F59E0B' + '12' }]}>
              {isDark ? (
                <Moon size={20} color="#6366F1" />
              ) : (
                <Sun size={20} color="#F59E0B" />
              )}
            </View>
            <View style={styles.settingContent}>
              <Text style={[styles.settingLabel, { color: theme.primary }]}>
                {t('settings.theme')}
              </Text>
            </View>
            <View style={[styles.toggle, { backgroundColor: isDark ? theme.secondaryGreen : theme.border }]}>
              <View style={[styles.toggleCircle, {
                backgroundColor: '#FFFFFF',
                transform: [{ translateX: isDark ? 18 : 0 }],
              }]} />
            </View>
          </TouchableOpacity>

          {/* Notifications — dropdown for parents (5 options), simple toggle for teachers/admins (1 option) */}
          {user?.type === 'parent' ? (
            <View style={[styles.notifContainer, { backgroundColor: theme.card }]}>
              <TouchableOpacity
                style={styles.notifHeader}
                onPress={toggleNotifDropdown}
                activeOpacity={0.6}
              >
                <View style={[styles.settingIcon, { backgroundColor: '#8B5CF6' + '12' }]}>
                  <Bell size={20} color="#8B5CF6" />
                </View>
                <View style={styles.settingContent}>
                  <Text style={[styles.settingLabel, { color: theme.primary }]}>
                    {t('settings.notificationsLabel')}
                  </Text>
                </View>
                <View style={styles.notifRight}>
                  <View style={[styles.countBadge, { backgroundColor: theme.secondaryGreen + '15' }]}>
                    <Text style={[styles.countBadgeText, { color: theme.secondaryGreen }]}>
                      {[notifLessons, notifBehavior, notifAttendance, notifAnnouncements, notifMonthly].filter(Boolean).length}/5
                    </Text>
                  </View>
                  <Animated.View style={{ transform: [{ rotate: chevronDeg }] }}>
                    <ChevronDown size={18} color={theme.muted} />
                  </Animated.View>
                </View>
              </TouchableOpacity>

              {notifExpanded && (
                <View style={[styles.notifBody, { borderTopColor: theme.border + '30' }]}>
                  <NotifToggleRow
                    label={t('settings.lessonUpdates')}
                    value={notifLessons}
                    onToggle={() => toggleNotifPref('homework', notifLessons, setNotifLessons)}
                  />
                  <NotifToggleRow
                    label={t('settings.behaviorAlerts')}
                    value={notifBehavior}
                    onToggle={() => toggleNotifPref('behavior', notifBehavior, setNotifBehavior)}
                  />
                  <NotifToggleRow
                    label={t('settings.attendanceAlerts')}
                    value={notifAttendance}
                    onToggle={() => toggleNotifPref('attendance', notifAttendance, setNotifAttendance)}
                  />
                  <NotifToggleRow
                    label={t('settings.announcementsLabel')}
                    value={notifAnnouncements}
                    onToggle={() => toggleNotifPref('announcements', notifAnnouncements, setNotifAnnouncements)}
                  />
                  <NotifToggleRow
                    label={t('settings.monthlyCheckIn')}
                    value={notifMonthly}
                    onToggle={() => toggleNotifPref('monthlyCheckin', notifMonthly, setNotifMonthly)}
                    isLast
                  />
                </View>
              )}
            </View>
          ) : (
            /* Teachers/admins: single inline toggle for announcements */
            <TouchableOpacity
              style={[styles.settingRow, { backgroundColor: theme.card }]}
              onPress={() => toggleNotifPref('announcements', notifAnnouncements, setNotifAnnouncements)}
              activeOpacity={0.6}
            >
              <View style={[styles.settingIcon, { backgroundColor: '#8B5CF6' + '12' }]}>
                <Bell size={20} color="#8B5CF6" />
              </View>
              <View style={styles.settingContent}>
                <Text style={[styles.settingLabel, { color: theme.primary }]}>
                  {t('settings.announcementsLabel')}
                </Text>
              </View>
              <View style={[styles.toggle, { backgroundColor: notifAnnouncements ? theme.secondaryGreen : theme.border }]}>
                <View style={[styles.toggleCircle, {
                  backgroundColor: '#FFFFFF',
                  transform: [{ translateX: notifAnnouncements ? 18 : 0 }],
                }]} />
              </View>
            </TouchableOpacity>
          )}
        </View>

        {/* Quick Links */}
        <View style={styles.section}>
          <TouchableOpacity
            style={[styles.settingRow, { backgroundColor: theme.card }]}
            onPress={() => navigation.navigate('MadrasahRules')}
            activeOpacity={0.6}
          >
            <View style={[styles.settingIcon, { backgroundColor: theme.secondaryGreen + '12' }]}>
              <BookOpen size={20} color={theme.secondaryGreen} />
            </View>
            <View style={styles.settingContent}>
              <Text style={[styles.settingLabel, { color: theme.primary }]}>
                {t('settings.madrasahRules')}
              </Text>
              <Text style={[styles.settingSub, { color: theme.muted }]}>
                {t('settings.viewGuidelines')}
              </Text>
            </View>
            <ChevronRight size={18} color={theme.muted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.settingRow, { backgroundColor: theme.card }]}
            onPress={() => navigation.navigate('HelpSupport')}
            activeOpacity={0.6}
          >
            <View style={[styles.settingIcon, { backgroundColor: theme.info + '12' }]}>
              <HelpCircle size={20} color={theme.info} />
            </View>
            <View style={styles.settingContent}>
              <Text style={[styles.settingLabel, { color: theme.primary }]}>
                {t('settings.helpSupport')}
              </Text>
              <Text style={[styles.settingSub, { color: theme.muted }]}>
                {t('settings.faqContact')}
              </Text>
            </View>
            <ChevronRight size={18} color={theme.muted} />
          </TouchableOpacity>

          {user?.type === 'teacher' && (
            <TouchableOpacity
              style={[styles.settingRow, { backgroundColor: theme.card }]}
              onPress={() => setJoinClassModalVisible(true)}
              activeOpacity={0.6}
            >
              <View style={[styles.settingIcon, { backgroundColor: '#F59E0B' + '12' }]}>
                <Key size={20} color="#F59E0B" />
              </View>
              <View style={styles.settingContent}>
                <Text style={[styles.settingLabel, { color: theme.primary }]}>
                  {t('settings.joinClass')}
                </Text>
                <Text style={[styles.settingSub, { color: theme.muted }]}>
                  {t('settings.enterClassCode')}
                </Text>
              </View>
              <ChevronRight size={18} color={theme.muted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Sign Out */}
        <TouchableOpacity
          style={[styles.logoutButton, { borderColor: theme.error + '30' }]}
          onPress={handleLogout}
          activeOpacity={0.6}
        >
          <LogOut size={20} color={theme.error} strokeWidth={2} />
          <Text style={[styles.logoutText, { color: theme.error }]}>
            {t('settings.signOut')}
          </Text>
        </TouchableOpacity>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: theme.muted }]}>
            {t('settings.version')} · {t('settings.copyright')}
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
            <Text style={[styles.modalTitle, { color: theme.primary }]}>
              {t('settings.joinClass')}
            </Text>
            <TouchableOpacity
              onPress={() => {
                setJoinClassModalVisible(false);
                setClassCode('');
              }}
              style={[styles.closeButton, { backgroundColor: theme.muted + '15' }]}
            >
              <X size={20} color={theme.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.modalBody}>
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
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.joinButtonText}>{t('settings.joinClass')}</Text>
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

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 16,
    paddingBottom: 28,
    gap: 16,
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImage: {
    width: 54,
    height: 54,
    borderRadius: 27,
  },
  headerTextGroup: {
    flex: 1,
  },
  appName: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  headerSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 2,
  },

  // Profile Card
  profileCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  profileEmail: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  roleBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  roleBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  // Section
  section: {
    marginBottom: 20,
    gap: 8,
  },

  // Setting Row
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
  },
  settingIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  settingContent: {
    flex: 1,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  settingSub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },

  // Value Badge (for language)
  valueBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  valueBadgeText: {
    fontSize: 13,
    fontWeight: '600',
  },

  // Toggle
  toggle: {
    width: 44,
    height: 26,
    borderRadius: 13,
    padding: 2,
  },
  toggleCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.12,
        shadowRadius: 2,
      },
      android: { elevation: 2 },
    }),
  },

  // Notification Container
  notifContainer: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  notifHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  notifRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  notifBody: {
    paddingHorizontal: 14,
    paddingBottom: 6,
    borderTopWidth: 1,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingLeft: 50,
    borderBottomWidth: 0.5,
  },
  notifRowLabel: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  miniToggle: {
    width: 36,
    height: 20,
    borderRadius: 10,
    padding: 2,
  },
  miniToggleCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 1,
      },
      android: { elevation: 1 },
    }),
  },

  // Logout
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    gap: 8,
    marginTop: 4,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '600',
  },

  // Footer
  footer: {
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 8,
  },
  footerText: {
    fontSize: 12,
    fontWeight: '500',
  },

  // Modal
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
  modalBody: {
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
    color: '#FFFFFF',
  },
});
