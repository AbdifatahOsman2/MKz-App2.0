import React, { useContext, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Constants from 'expo-constants';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation } from '@react-navigation/native';
import { doc, getDoc } from 'firebase/firestore';
import { updateDoc } from '../services/firestoreWrites';
import { X } from 'lucide-react-native';
import { db, joinClassByCode } from '../services/firebase.js';
import { setAppLanguage } from '../i18n/i18n';
import AlrahmaHeader from '../components/AlrahmaHeader';
import { fonts } from '../theme';

const TogglePill = ({ value, onPress, label }) => {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      activeOpacity={0.8}
      style={[
        styles.toggleTrack,
        {
          backgroundColor: value ? theme.green : theme.switchOff,
          alignItems: value ? 'flex-end' : 'flex-start',
        },
      ]}
    >
      <View style={styles.toggleThumb} />
    </TouchableOpacity>
  );
};

export default function Settings() {
  const { theme, isDark, toggleTheme } = useTheme();
  const { user, logout } = useContext(UserContext);
  const navigation = useNavigation();
  const { t, i18n } = useTranslation();

  const [joinClassModalVisible, setJoinClassModalVisible] = useState(false);
  const [classCode, setClassCode] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  const [notifLessons, setNotifLessons] = useState(true);
  const [notifBehavior, setNotifBehavior] = useState(true);
  const [notifAttendance, setNotifAttendance] = useState(true);
  const [notifAnnouncements, setNotifAnnouncements] = useState(true);
  const [notifMonthly, setNotifMonthly] = useState(true);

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
      setter(currentValue);
    }
  };

  const handleJoinClass = async () => {
    if (!classCode.trim()) {
      Alert.alert('Error', 'Please enter a class code');
      return;
    }
    try {
      setIsJoining(true);
      const result = await joinClassByCode({
        joinCode: classCode.trim().toUpperCase(),
        teacherId: user.uid,
      });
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

  const roleLabel = user?.type
    ? user.type.charAt(0).toUpperCase() + user.type.slice(1)
    : 'Member';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <AlrahmaHeader
          showLogo
          title={t('settings.appName', 'Alrahma Academy')}
          subtitle={t('settings.manageAccount', 'Manage your account and preferences')}
          titleSize={24}
          logoSize={56}
        />

        {/* Profile identity card */}
        <View style={[styles.card, { backgroundColor: theme.card }]}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.profileName, { color: theme.ink }]}>
                {user?.name || 'User'}
              </Text>
              {user?.email ? (
                <Text style={[styles.subText, { color: theme.muted }]} numberOfLines={1}>
                  {user.email}
                </Text>
              ) : null}
            </View>
            <Text style={[styles.roleText, { color: theme.navy }]}>{roleLabel}</Text>
          </View>
        </View>

        {/* Language */}
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setAppLanguage(i18n.language === 'en' ? 'so' : 'en');
          }}
          style={[styles.rowCard, { backgroundColor: theme.card }]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: theme.ink }]}>
              {t('settings.languageLabel', 'Language')}
            </Text>
            <Text style={[styles.subText, { color: theme.muted }]}>App language</Text>
          </View>
          <Text style={[styles.valueText, { color: theme.ink }]}>
            {i18n.language === 'so' ? 'Soomaali' : 'English'}
          </Text>
        </TouchableOpacity>

        {/* Dark theme */}
        <View style={[styles.switchCard, { backgroundColor: theme.card }]}>
          <Text style={[styles.rowTitle, { color: theme.ink }]}>
            {t('settings.theme', 'Dark theme')}
          </Text>
          <TogglePill value={isDark} onPress={toggleTheme} label="Dark theme" />
        </View>

        {/* Announcements */}
        <View style={[styles.switchCard, { backgroundColor: theme.card }]}>
          <Text style={[styles.rowTitle, { color: theme.ink }]}>
            {t('settings.announcementsLabel', 'Announcements')}
          </Text>
          <TogglePill
            value={notifAnnouncements}
            onPress={() =>
              toggleNotifPref('announcements', notifAnnouncements, setNotifAnnouncements)
            }
            label="Announcements"
          />
        </View>

        {/* Extra parent notification toggles */}
        {user?.type === 'parent' ? (
          <>
            <View style={[styles.switchCard, { backgroundColor: theme.card }]}>
              <Text style={[styles.rowTitle, { color: theme.ink }]}>
                {t('settings.lessonUpdates', 'Lesson updates')}
              </Text>
              <TogglePill
                value={notifLessons}
                onPress={() => toggleNotifPref('homework', notifLessons, setNotifLessons)}
                label="Lesson updates"
              />
            </View>
            <View style={[styles.switchCard, { backgroundColor: theme.card }]}>
              <Text style={[styles.rowTitle, { color: theme.ink }]}>
                {t('settings.behaviorAlerts', 'Behavior alerts')}
              </Text>
              <TogglePill
                value={notifBehavior}
                onPress={() => toggleNotifPref('behavior', notifBehavior, setNotifBehavior)}
                label="Behavior alerts"
              />
            </View>
            <View style={[styles.switchCard, { backgroundColor: theme.card }]}>
              <Text style={[styles.rowTitle, { color: theme.ink }]}>
                {t('settings.attendanceAlerts', 'Attendance alerts')}
              </Text>
              <TogglePill
                value={notifAttendance}
                onPress={() =>
                  toggleNotifPref('attendance', notifAttendance, setNotifAttendance)
                }
                label="Attendance alerts"
              />
            </View>
            <View style={[styles.switchCard, { backgroundColor: theme.card }]}>
              <Text style={[styles.rowTitle, { color: theme.ink }]}>
                {t('settings.monthlyCheckIn', 'Monthly check-in')}
              </Text>
              <TogglePill
                value={notifMonthly}
                onPress={() =>
                  toggleNotifPref('monthlyCheckin', notifMonthly, setNotifMonthly)
                }
                label="Monthly check-in"
              />
            </View>
          </>
        ) : null}

        {/* Links */}
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => navigation.navigate('MadrasahRules')}
          style={[styles.rowCard, { backgroundColor: theme.card }]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: theme.ink }]}>
              {t('settings.madrasahRules', 'Madrasah rules')}
            </Text>
            <Text style={[styles.subText, { color: theme.muted }]}>
              {t('settings.viewGuidelines', 'View guidelines and conduct')}
            </Text>
          </View>
          <Text style={[styles.chevron, { color: theme.ink }]}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => navigation.navigate('HelpSupport')}
          style={[styles.rowCard, { backgroundColor: theme.card }]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: theme.ink }]}>
              {t('settings.helpSupport', 'Help and support')}
            </Text>
            <Text style={[styles.subText, { color: theme.muted }]}>
              {t('settings.faqContact', 'FAQs and contact us')}
            </Text>
          </View>
          <Text style={[styles.chevron, { color: theme.ink }]}>›</Text>
        </TouchableOpacity>

        {user?.type === 'teacher' ? (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setJoinClassModalVisible(true)}
            style={[styles.rowCard, { backgroundColor: theme.card }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: theme.ink }]}>
                {t('settings.joinClass', 'Join class')}
              </Text>
              <Text style={[styles.subText, { color: theme.muted }]}>
                {t('settings.enterClassCode', 'Enter a class code to access')}
              </Text>
            </View>
            <Text style={[styles.chevron, { color: theme.ink }]}>›</Text>
          </TouchableOpacity>
        ) : null}

        {/* Sign out pill */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            logout();
          }}
          style={[styles.signOutPill, { backgroundColor: theme.card }]}
        >
          <Text style={[styles.signOutText, { color: theme.red }]}>
            {t('settings.signOut', 'Sign out')}
          </Text>
        </TouchableOpacity>

        <Text style={[styles.footerText, { color: theme.muted }]}>
          Version {Constants.expoConfig?.version} · © 2026 Alrahma Academy
        </Text>

        <View style={{ height: 112 }} />
      </ScrollView>

      {/* Join Class Modal */}
      <Modal
        visible={joinClassModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setJoinClassModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.popupOverlay}
        >
        <View style={[styles.popupCard, { backgroundColor: theme.background }]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: theme.ink }]}>Join class</Text>
            <TouchableOpacity
              onPress={() => {
                setJoinClassModalVisible(false);
                setClassCode('');
              }}
              style={[styles.closeButton, { backgroundColor: theme.card }]}
            >
              <X size={20} color={theme.ink} />
            </TouchableOpacity>
          </View>
          <View style={{ paddingHorizontal: 18, gap: 14 }}>
            <Text style={[styles.subText, { color: theme.muted, fontSize: 14 }]}>
              Enter the class code shared by another teacher to access their class and students.
            </Text>
            <TextInput
              style={[
                styles.codeInput,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                  color: theme.ink,
                },
              ]}
              placeholder="e.g. KTH13Z"
              placeholderTextColor={theme.muted}
              value={classCode}
              onChangeText={(txt) => setClassCode(txt.toUpperCase())}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={8}
            />
            <TouchableOpacity
              onPress={handleJoinClass}
              disabled={isJoining}
              activeOpacity={0.85}
              style={[styles.joinBtn, { backgroundColor: theme.navy }]}
            >
              {isJoining ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.joinBtnText}>Join class</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  popupOverlay: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(10,14,24,0.6)',
  },
  popupCard: {
    borderRadius: 28,
    paddingBottom: 20,
  },
  container: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 12,
  },
  card: {
    borderRadius: 22,
    padding: 16,
  },
  rowCard: {
    borderRadius: 22,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  switchCard: {
    borderRadius: 22,
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  profileName: {
    fontFamily: fonts.bold,
    fontSize: 18,
  },
  roleText: {
    fontFamily: fonts.bold,
    fontSize: 12,
  },
  rowTitle: {
    fontFamily: fonts.bold,
    fontSize: 15,
  },
  subText: {
    fontFamily: fonts.regular,
    fontSize: 13,
    marginTop: 2,
  },
  valueText: {
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  chevron: {
    fontFamily: fonts.bold,
    fontSize: 20,
    lineHeight: 22,
  },
  toggleTrack: {
    width: 56,
    height: 32,
    borderRadius: 99,
    padding: 3,
    justifyContent: 'center',
  },
  toggleThumb: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
  },
  signOutPill: {
    minHeight: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutText: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  footerText: {
    fontFamily: fonts.regular,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 18,
  },
  modalTitle: { fontFamily: fonts.bold, fontSize: 22 },
  closeButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeInput: {
    height: 54,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontFamily: fonts.bold,
    fontSize: 18,
    letterSpacing: 3,
  },
  joinBtn: {
    minHeight: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinBtnText: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
});
