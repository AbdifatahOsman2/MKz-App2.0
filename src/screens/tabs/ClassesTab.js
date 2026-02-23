import React, { useContext, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../context/ThemeContext';
import { UserContext } from '../../context/UserContext';
import { getTeacherClasses, getAllClasses } from '../../services/firebase.js';
import { Plus, Users, BookOpen, Calendar, Key, Copy, CheckCircle } from 'lucide-react-native';
import * as Clipboard from 'expo-clipboard';
import { readCacheStale, writeCache } from '../../utils/cacheUtils';

const CLASSES_CACHE_KEY = '@classes_tab_cache';

export default function ClassesTab() {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    React.useCallback(() => {
      loadClasses();
    }, [user])
  );

  const loadClasses = async (forceRefresh = false) => {
    try {
      const cacheKey = `${CLASSES_CACHE_KEY}_${user?.uid || 'anon'}`;

      // Show cached data instantly
      if (!forceRefresh) {
        const cached = await readCacheStale(cacheKey);
        if (cached) {
          setClasses(cached.data);
          setLoading(false);
          if (!cached.isStale) return;
        }
      }

      setLoading(prev => forceRefresh ? prev : true);
      let classesData = [];

      if (user?.type === 'teacher') {
        classesData = await getTeacherClasses(user.uid);
      } else if (user?.type === 'admin') {
        classesData = await getAllClasses();
      }

      setClasses(classesData);
      await writeCache(cacheKey, classesData);
    } catch (error) {
      // Handle error silently
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await loadClasses(true);
    setRefreshing(false);
  }, [user]);

  const handleCopyJoinCode = async (code, classId) => {
    await Clipboard.setStringAsync(code);
    setCopiedCode(classId);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const renderClassItem = ({ item }) => {
    const enrollmentCount = item.students?.length || 0;
    const expectedCount = item.expectedStudents || item.capacity || 20;
    const enrollmentProgress = expectedCount > 0 ? enrollmentCount / expectedCount : 0;

    return (
      <TouchableOpacity
        style={[styles.classCard, { backgroundColor: theme.card, ...theme.shadows.md }]}
        onPress={() => navigation.navigate('ClassView', { classId: item.id })}
        activeOpacity={0.7}
      >
        {/* Header Section */}
        <View style={styles.classHeader}>
          <View style={[styles.classIcon, { backgroundColor: theme.secondaryGreen + '20' }]}>
            <BookOpen size={28} color={theme.secondaryGreen} />
          </View>
          <View style={styles.classHeaderInfo}>
            <View style={{ flex: 1 }}>
              <Text style={[theme.typography.h2, { color: theme.primary }]} numberOfLines={2}>
                {item.name}
              </Text>
              {item.status === 'active' && (
                <View style={[styles.statusBadge, { backgroundColor: theme.success + '20' }]}>
                  <Text style={[theme.typography.caption, { color: theme.success, fontSize: 10 }]}>
                    ACTIVE
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Description */}
        {item.description && (
          <Text
            style={[theme.typography.caption, { color: theme.muted, marginTop: 12, marginBottom: 16 }]}
            numberOfLines={2}
          >
            {item.description}
          </Text>
        )}

        {/* Information Section */}
        <View style={styles.infoSection}>
          {/* Schedule */}
          <View style={styles.infoRow}>
            <Calendar size={18} color={theme.primary} />
            <Text style={[theme.typography.body, { color: theme.primary, marginLeft: 8, flex: 1 }]}>
              {item.schedule || 'No schedule set'}
            </Text>
          </View>

          {/* Enrollment */}
          <View style={styles.infoRow}>
            <Users size={18} color={theme.primary} />
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={[theme.typography.body, { color: theme.primary }]}>
                {enrollmentCount}/{expectedCount} students
              </Text>
              <View style={[styles.enrollmentProgress, { backgroundColor: theme.border }]}>
                <View
                  style={[
                    styles.enrollmentFill,
                    {
                      backgroundColor: theme.secondaryGreen,
                      width: `${Math.min(enrollmentProgress * 100, 100)}%`
                    }
                  ]}
                />
              </View>
            </View>
          </View>

          {/* Join Code */}
          {item.joinCode && (
            <View style={styles.infoRow}>
              <Key size={18} color={theme.primary} />
              <View style={[styles.joinCodeContainer, { backgroundColor: theme.background }]}>
                <Text style={[styles.joinCodeText, { color: theme.primary }]}>
                  {item.joinCode}
                </Text>
                <TouchableOpacity
                  style={styles.copyButton}
                  onPress={() => handleCopyJoinCode(item.joinCode, item.id)}
                  activeOpacity={0.7}
                >
                  {copiedCode === item.id ? (
                    <CheckCircle size={20} color={theme.success} />
                  ) : (
                    <Copy size={20} color={theme.muted} />
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[theme.typography.h1, { color: theme.primary }]}>Classes</Text>
      </View>

      {/* Classes List */}
      {classes.length > 0 ? (
        <FlatList
          data={classes}
          renderItem={renderClassItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[theme.primary]}
              tintColor={theme.primary}
            />
          }
        />
      ) : (
        <View style={styles.emptyState}>
          <BookOpen size={64} color={theme.muted} />
          <Text style={[theme.typography.h3, { color: theme.muted, marginTop: 16 }]}>
            No classes yet
          </Text>
          <Text style={[theme.typography.body, { color: theme.muted, marginTop: 8 }]}>
            {user?.type === 'admin'
              ? 'Create your first class to get started'
              : 'You are not assigned to any classes yet'}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 60,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  addButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  classCard: {
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
    minHeight: 180,
  },
  classHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  classIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  classHeaderInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  infoSection: {
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  enrollmentProgress: {
    height: 6,
    borderRadius: 3,
    marginTop: 6,
    overflow: 'hidden',
  },
  enrollmentFill: {
    height: '100%',
    borderRadius: 3,
  },
  joinCodeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flex: 1,
    marginLeft: 8,
    padding: 12,
    borderRadius: 12,
  },
  joinCodeText: {
    fontFamily: 'IBMPlexSans_500Medium',
    fontSize: 16,
    letterSpacing: 2,
    fontWeight: '600',
  },
  copyButton: {
    padding: 8,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
});
