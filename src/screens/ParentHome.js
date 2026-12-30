import React, { useContext, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Bell, ChevronRight, Clock, X } from 'lucide-react-native';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db, getAllAnnouncements } from '../services/firebase.js';
import { readCacheSync, readCacheStale, writeCache } from '../utils/cacheUtils';
import AlrahmaHeader from '../components/AlrahmaHeader';
import ChildCard from '../components/ChildCard';
import { fonts } from '../theme';
import { withBehaviorScores } from '../services/behaviorScores';

const CHILDREN_CACHE_KEY = '@parent_children_cache_v2';
const ANNOUNCEMENTS_CACHE_KEY = '@parent_announcements_cache';

const formatTodayDate = () =>
  new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

export default function ParentHome() {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const { t } = useTranslation();

  const cacheKey = user?.familyCode ? `${CHILDREN_CACHE_KEY}_${user.familyCode}` : null;
  const cachedChildren = cacheKey ? readCacheSync(cacheKey)?.data : null;
  const [children, setChildren] = useState(cachedChildren || []);
  const [loading, setLoading] = useState(!cachedChildren);
  const [refreshing, setRefreshing] = useState(false);
  const [announcements, setAnnouncements] = useState(
    () => readCacheSync(ANNOUNCEMENTS_CACHE_KEY)?.data || []
  );
  const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);

  const loadChildren = async (forceRefresh = false) => {
    if (!user?.familyCode) {
      setLoading(false);
      return;
    }
    try {
      const cacheKey = `${CHILDREN_CACHE_KEY}_${user.familyCode}`;
      if (!forceRefresh) {
        const cached = await readCacheStale(cacheKey);
        if (cached) {
          setChildren(cached.data);
          setLoading(false);
          if (!cached.isStale) return;
        }
      }
      const studentsRef = collection(db, 'students');
      const q = query(studentsRef, where('familyCode', '==', user.familyCode));
      const snapshot = await getDocs(q);
      const childrenData = await withBehaviorScores(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
      setChildren(childrenData);
      await writeCache(cacheKey, childrenData);
    } catch (error) {
      console.error('Error loading children:', error);
    } finally {
      setLoading(false);
    }
  };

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

  useFocusEffect(
    useCallback(() => {
      loadChildren();
      loadAnnouncements();
    }, [user])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadChildren(true), loadAnnouncements(true)]);
    setRefreshing(false);
  }, [user]);

  const formatAnnouncementDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const sortedChildren = [...children].sort((a, b) =>
    String(a.firstName || a.name || '').localeCompare(String(b.firstName || b.name || ''))
  );
  const latestNews = announcements[0];

  const openAnnouncements = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setAnnouncementModalVisible(true);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.navy} />
        }
      >
        <AlrahmaHeader
          showLogo
          title="Assalamu alaikum"
          subtitle={formatTodayDate()}
          titleSize={24}
          logoSize={54}
          rightContent={
            <TouchableOpacity
              accessibilityLabel="Announcements"
              onPress={openAnnouncements}
              style={[styles.bellButton, { backgroundColor: theme.card }]}
              activeOpacity={0.75}
            >
              <Bell size={20} color={theme.ink} strokeWidth={1.9} />
              {announcements.length > 0 ? (
                <View style={[styles.bellBadge, { backgroundColor: theme.red }]}>
                  <Text style={styles.bellBadgeText}>
                    {announcements.length > 9 ? '9+' : announcements.length}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          }
        />

        {latestNews ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={openAnnouncements}
            accessibilityRole="button"
            style={[styles.news, { backgroundColor: theme.goldSoft }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.newsLabel, { color: theme.goldText }]}>
                {t('parentHome.fromAdmin', 'From Al-Rahma Admin')}
              </Text>
              <Text style={[styles.newsTitle, { color: theme.ink }]} numberOfLines={1}>{latestNews.title}</Text>
            </View>
            <ChevronRight size={18} color={theme.goldText} />
          </TouchableOpacity>
        ) : null}

        <Text style={[styles.sectionTitle, { color: theme.ink }]}>
          {t('parentHome.yourChildren', 'My children')}
        </Text>

        {loading ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="large" color={theme.navy} />
          </View>
        ) : sortedChildren.length === 0 ? (
          <View style={[styles.card, { backgroundColor: theme.card }]}>
            <Text style={[styles.emptyText, { color: theme.muted }]}>
              {t('parentHome.noChildrenFound', 'No children found for your family code.')}
            </Text>
          </View>
        ) : (
          sortedChildren.map((child) => (
            <ChildCard
              key={child.id}
              child={child}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.navigate('ChildView', { studentId: child.id });
              }}
            />
          ))
        )}

        <View style={{ height: 112 }} />
      </ScrollView>

      {/* Announcements Centered Pop-up Modal */}
      <Modal
        visible={announcementModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAnnouncementModalVisible(false)}
      >
        <View style={styles.popupOverlay}>
          <TouchableWithoutFeedback onPress={() => setAnnouncementModalVisible(false)}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={[styles.popupCard, { backgroundColor: theme.card }]}>
            <View style={styles.popupHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: theme.ink }]}>
                  {t('parentHome.announcements', 'Announcements')}
                </Text>
                <Text style={[styles.modalSubtitle, { color: theme.muted }]}>
                  {t('parentHome.fromAdmin', 'From Al-Rahma Admin')}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.closeButton, { backgroundColor: theme.background }]}
                onPress={() => setAnnouncementModalVisible(false)}
              >
                <X size={20} color={theme.ink} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 10, paddingTop: 12, paddingBottom: 4 }}
            >
              {announcements.length > 0 ? (
                announcements.map((a) => (
                  <View key={a.id} style={[styles.announcementCard, { backgroundColor: theme.background, marginBottom: 0 }]}>
                    <Text style={[styles.announcementTitle, { color: theme.ink }]}>{a.title}</Text>
                    <Text style={[styles.announcementBody, { color: theme.muted }]}>{a.message}</Text>
                    <View style={styles.announcementFooter}>
                      <Clock size={12} color={theme.muted} />
                      <Text style={[styles.announcementDate, { color: theme.muted }]}>
                        {formatAnnouncementDate(a.createdAt)}
                      </Text>
                    </View>
                  </View>
                ))
              ) : (
                <View style={styles.noAnnouncements}>
                  <Bell size={40} color={theme.muted} strokeWidth={1.5} />
                  <Text style={[styles.noAnnouncementsText, { color: theme.muted }]}>
                    {t('parentHome.noAnnouncements', 'No announcements yet')}
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    gap: 10,
  },
  bellButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  bellBadgeText: {
    fontFamily: fonts.bold,
    fontSize: 10,
    color: '#FFFFFF',
  },
  sectionTitle: {
    fontFamily: fonts.bold,
    fontSize: 17,
    marginTop: 8,
  },
  news: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 11 },
  newsLabel: { fontFamily: fonts.semiBold, fontSize: 11 },
  newsTitle: { fontFamily: fonts.bold, fontSize: 15, marginTop: 1 },
  loadingState: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  card: {
    borderRadius: 20,
    padding: 16,
  },
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    textAlign: 'center',
  },
  modalTitle: { fontFamily: fonts.bold, fontSize: 22 },
  modalSubtitle: { fontFamily: fonts.regular, fontSize: 13, marginTop: 2 },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  announcementCard: { borderRadius: 20, padding: 16, marginBottom: 10 },
  announcementTitle: { fontFamily: fonts.bold, fontSize: 16, marginBottom: 6 },
  announcementBody: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, marginBottom: 10 },
  announcementFooter: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  announcementDate: { fontFamily: fonts.regular, fontSize: 12 },
  popupOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10,14,24,0.6)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  popupCard: {
    borderRadius: 28,
    padding: 20,
    maxHeight: '78%',
  },
  popupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  noAnnouncements: { alignItems: 'center', paddingVertical: 32, gap: 10 },
  noAnnouncementsText: { fontFamily: fonts.regular, fontSize: 15 },
});
