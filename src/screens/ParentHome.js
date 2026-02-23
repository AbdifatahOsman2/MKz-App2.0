import React, { useContext, useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation } from '@react-navigation/native';
import { Bell, Users, BookOpen, ChevronRight, Award, Calendar, Clock, X, ClipboardList } from 'lucide-react-native';
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { db, getAllAnnouncements } from '../services/firebase.js';
import { readCacheStale, writeCache } from '../utils/cacheUtils';

const CHILDREN_CACHE_KEY = '@parent_children_cache';
const ANNOUNCEMENTS_CACHE_KEY = '@parent_announcements_cache';

export default function ParentHome() {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const { t } = useTranslation();

  const [children, setChildren] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [announcements, setAnnouncements] = useState([]);
  const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);

  // Get time-based greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return t('greetings.morning');
    if (hour >= 12 && hour < 17) return t('greetings.afternoon');
    return t('greetings.evening');
  };

  // Get time-based illustration
  const getIllustration = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return require('../../assets/morning.png');
    if (hour >= 12 && hour < 17) return require('../../assets/afternoon.png');
    return require('../../assets/evening.png');
  };

  // Load children data (SWR)
  const loadChildren = async (forceRefresh = false) => {
    if (!user?.familyCode) {
      setLoading(false);
      return;
    }

    try {
      const cacheKey = `${CHILDREN_CACHE_KEY}_${user.familyCode}`;

      // Show cached data instantly
      if (!forceRefresh) {
        const cached = await readCacheStale(cacheKey);
        if (cached) {
          setChildren(cached.data);
          setLoading(false);
          if (!cached.isStale) return; // Fresh cache, skip network
        }
      }

      // Fetch fresh from Firebase
      const studentsRef = collection(db, 'students');
      const q = query(studentsRef, where('familyCode', '==', user.familyCode));
      const snapshot = await getDocs(q);

      const childrenData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      setChildren(childrenData);
      await writeCache(cacheKey, childrenData);
    } catch (error) {
      console.error('Error loading children:', error);
    } finally {
      setLoading(false);
    }
  };

  // Load announcements for parents (SWR)
  const loadAnnouncements = async (forceRefresh = false) => {
    try {
      if (!forceRefresh) {
        const cached = await readCacheStale(ANNOUNCEMENTS_CACHE_KEY);
        if (cached) {
          setAnnouncements(cached.data);
          if (!cached.isStale) return;
        }
      }

      const data = await getAllAnnouncements('parents');
      setAnnouncements(data || []);
      await writeCache(ANNOUNCEMENTS_CACHE_KEY, data || []);
    } catch (error) {
      console.error('Error loading announcements:', error);
    }
  };

  useEffect(() => {
    loadChildren();
    loadAnnouncements();
  }, [user]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadChildren(true), loadAnnouncements(true)]);
    setRefreshing(false);
  }, [user]);

  // Calculate behavior score color
  const getScoreColor = (score) => {
    if (score >= 85) return theme.success;
    if (score >= 70) return theme.warning;
    return theme.error;
  };

  // Get last lesson info
  const getLastLessonInfo = (child) => {
    const lessons = child.lessons || [];
    if (lessons.length === 0) return null;
    const lastLesson = lessons[0];
    const date = lastLesson.date?.toDate?.() || new Date(lastLesson.date);
    return {
      type: lastLesson.type || 'Lesson',
      date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      status: lastLesson.status || 'completed'
    };
  };

  // Format announcement date
  const formatAnnouncementDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  // Check if child has pending homework
  const hasPendingHomework = (child) => {
    const lessons = child.lessons || [];
    return lessons.some(lesson =>
      lesson.homework &&
      lesson.homework.status !== 'completed' &&
      lesson.homework.status !== 'needs_help'
    );
  };

  const renderChildCard = (child) => {
    const behaviorScore = child.behaviorScore || 100;
    const studyType = child.studyType || 'Quran';
    const firstName = child.firstName || child.name?.split(' ')[0] || 'Student';
    const age = child.age || '';
    const lastLesson = getLastLessonInfo(child);

    return (
      <TouchableOpacity
        key={child.id}
        style={[styles.childCard, { backgroundColor: theme.card, ...theme.shadows.md }]}
        onPress={() => navigation.navigate('ChildView', { studentId: child.id })}
        activeOpacity={0.7}
      >
        {/* Top Row: Avatar & Name */}
        <View style={styles.childCardTop}>
          <View style={[styles.avatar, { backgroundColor: theme.primary + '15' }]}>
            <Text style={[styles.avatarText, { color: theme.primary }]}>
              {firstName.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.childMainInfo}>
            <Text style={[styles.childName, { color: theme.primary }]}>
              {firstName} {child.lastName || ''}
            </Text>
            {age && (
              <Text style={[styles.childAge, { color: theme.muted }]}>
                {age} {t('common.yearsOld')}
              </Text>
            )}
          </View>
          <View style={styles.cardRightSection}>
            {hasPendingHomework(child) && (
              <View style={[styles.homeworkBadge, {
                backgroundColor: theme.info + '25',
                borderWidth: 1.5,
                borderColor: theme.info
              }]}>
                <ClipboardList size={14} color={theme.info} strokeWidth={2.5} />
                <Text style={[styles.homeworkBadgeText, { color: theme.info }]}>{t('parentHome.homework')}</Text>
              </View>
            )}
            <ChevronRight size={22} color={theme.muted} />
          </View>
        </View>

        {/* Divider */}
        <View style={[styles.cardDivider, { backgroundColor: theme.border }]} />

        {/* Bottom Row: Details */}
        <View style={styles.childCardBottom}>
          {/* Study Type */}
          <View style={styles.detailItem}>
            <View style={[styles.detailIcon, { backgroundColor: studyType === 'Arabic' ? theme.info + '15' : theme.secondaryGreen + '15' }]}>
              <BookOpen size={14} color={studyType === 'Arabic' ? theme.info : theme.secondaryGreen} />
            </View>
            <View>
              <Text style={[styles.detailLabel, { color: theme.muted }]}>{t('parentHome.program')}</Text>
              <Text style={[styles.detailValue, { color: theme.primary }]}>{studyType}</Text>
            </View>
          </View>

          {/* Behavior Score */}
          <View style={styles.detailItem}>
            <View style={[styles.detailIcon, { backgroundColor: getScoreColor(behaviorScore) + '15' }]}>
              <Award size={14} color={getScoreColor(behaviorScore)} />
            </View>
            <View>
              <Text style={[styles.detailLabel, { color: theme.muted }]}>{t('parentHome.behavior')}</Text>
              <Text style={[styles.detailValue, { color: getScoreColor(behaviorScore) }]}>{behaviorScore}/100</Text>
            </View>
          </View>

          {/* Last Lesson */}
          {lastLesson && (
            <View style={styles.detailItem}>
              <View style={[styles.detailIcon, { backgroundColor: theme.warning + '15' }]}>
                <Calendar size={14} color={theme.warning} />
              </View>
              <View>
                <Text style={[styles.detailLabel, { color: theme.muted }]}>{t('parentHome.lastLesson')}</Text>
                <Text style={[styles.detailValue, { color: theme.primary }]}>{lastLesson.date}</Text>
              </View>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.appIcon}
              resizeMode="contain"
            />
            <View>
              <Text style={[styles.greetingText, { color: theme.primary }]}>
                {getGreeting()}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={() => setAnnouncementModalVisible(true)}
            style={[styles.bellButton, { backgroundColor: theme.card }]}
            activeOpacity={0.7}
          >
            <Bell size={22} color={theme.primary} />
            {announcements.length > 0 && (
              <View style={[styles.bellBadge, { backgroundColor: theme.error }]}>
                <Text style={styles.bellBadgeText}>{announcements.length > 9 ? '9+' : announcements.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Time-Based Illustration */}
        <View style={styles.illustrationContainer}>
          <Image
            source={getIllustration()}
            style={styles.illustrationImage}
            resizeMode="cover"
          />
        </View>

        {/* Children Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Users size={18} color={theme.primary} />
            <Text style={[styles.sectionTitle, { color: theme.primary }]}>
              {t('parentHome.yourChildren')}
            </Text>
            <View style={[styles.countBadge, { backgroundColor: theme.primary + '15' }]}>
              <Text style={[styles.countText, { color: theme.primary }]}>
                {children.length}
              </Text>
            </View>
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={theme.primary} />
            </View>
          ) : children.length > 0 ? (
            <View style={styles.childrenList}>
              {children.map(renderChildCard)}
            </View>
          ) : (
            <View style={[styles.emptyState, { backgroundColor: theme.card }]}>
              <Users size={32} color={theme.muted} />
              <Text style={[styles.emptyText, { color: theme.muted }]}>
                {t('parentHome.noChildrenFound')}
              </Text>
            </View>
          )}
        </View>

        {/* Bottom spacing */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Announcements Modal */}
      <Modal
        visible={announcementModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setAnnouncementModalVisible(false)}
      >
        <View style={[styles.modalContainer, { backgroundColor: theme.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
            <View>
              <Text style={[styles.modalTitle, { color: theme.primary }]}>{t('parentHome.announcements')}</Text>
              <Text style={[styles.modalSubtitle, { color: theme.muted }]}>{t('parentHome.fromAdmin')}</Text>
            </View>
            <TouchableOpacity
              style={[styles.closeButton, { backgroundColor: theme.muted + '20' }]}
              onPress={() => setAnnouncementModalVisible(false)}
            >
              <X size={24} color={theme.primary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
            {announcements.length > 0 ? (
              announcements.map((announcement) => (
                <View
                  key={announcement.id}
                  style={[styles.announcementCard, { backgroundColor: theme.card, borderColor: theme.border }]}
                >
                  <Text style={[styles.announcementTitle, { color: theme.primary }]}>
                    {announcement.title}
                  </Text>
                  <Text style={[styles.announcementBody, { color: theme.primary }]}>
                    {announcement.message}
                  </Text>
                  <View style={styles.announcementFooter}>
                    <Clock size={12} color={theme.muted} />
                    <Text style={[styles.announcementDate, { color: theme.muted }]}>
                      {formatAnnouncementDate(announcement.createdAt)}
                    </Text>
                  </View>
                </View>
              ))
            ) : (
              <View style={styles.noAnnouncements}>
                <Bell size={48} color={theme.muted} strokeWidth={1.5} />
                <Text style={[styles.noAnnouncementsText, { color: theme.muted }]}>
                  {t('parentHome.noAnnouncements')}
                </Text>
              </View>
            )}
            <View style={{ height: 40 }} />
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  appIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
  },
  greetingText: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700',
  },
  // Illustration
  illustrationContainer: {
    marginHorizontal: 20,
    marginBottom: 24,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  illustrationImage: {
    width: '100%',
    height: 180,
  },
  // Section
  section: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    flex: 1,
  },
  countBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  countText: {
    fontSize: 13,
    fontWeight: '700',
  },
  // Children
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  childrenList: {
    gap: 16,
  },
  childCard: {
    borderRadius: 20,
    padding: 18,
  },
  childCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardRightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  homeworkBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    gap: 5,
  },
  homeworkBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: {
    fontSize: 24,
    fontWeight: '700',
  },
  childMainInfo: {
    flex: 1,
  },
  childName: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 2,
  },
  childAge: {
    fontSize: 13,
    fontWeight: '500',
  },
  cardDivider: {
    height: 1,
    marginVertical: 16,
  },
  childCardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: '28%',
  },
  detailIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailLabel: {
    fontSize: 11,
    fontWeight: '500',
    marginBottom: 2,
    flexShrink: 1,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  emptyState: {
    padding: 32,
    borderRadius: 16,
    alignItems: 'center',
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
  // Modal
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  modalSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    flex: 1,
    padding: 20,
  },
  announcementCard: {
    padding: 16,
    borderRadius: 14,
    marginBottom: 12,
    borderWidth: 1,
  },
  announcementTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  announcementBody: {
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 12,
  },
  announcementFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  announcementDate: {
    fontSize: 12,
  },
  noAnnouncements: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  noAnnouncementsText: {
    fontSize: 15,
    marginTop: 16,
  },
});
