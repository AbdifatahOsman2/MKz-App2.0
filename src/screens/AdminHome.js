import React, { useContext } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation } from '@react-navigation/native';
import { Settings, BookOpen, Users, GraduationCap, DollarSign, Bell, Shield } from 'lucide-react-native';

export default function AdminHome() {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.appIcon}
            resizeMode="contain"
          />
          <View>
            <Text style={[theme.typography.caption, { color: theme.muted }]}>Admin Dashboard</Text>
            <Text style={[theme.typography.h1, { color: theme.primary }]}>
              {user?.name || 'Admin'}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={() => navigation.navigate('Settings')}
          style={[styles.settingsButton, { backgroundColor: theme.card, ...theme.shadows.sm }]}
        >
          <Settings size={24} color={theme.primary} />
        </TouchableOpacity>
      </View>

      {/* Admin Badge */}
      <View style={[styles.adminBadge, { backgroundColor: theme.secondaryGreen + '20' }]}>
        <Shield size={20} color={theme.secondaryGreen} />
        <Text style={[theme.typography.caption, { color: theme.secondaryGreen, marginLeft: theme.spacing.sm }]}>
          Administrator Access
        </Text>
      </View>

      {/* Quick Stats */}
      <View style={styles.statsRow}>
        <View style={[styles.statCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
          <GraduationCap size={24} color={theme.info} />
          <Text style={[theme.typography.h1, { color: theme.primary, marginTop: theme.spacing.sm }]}>0</Text>
          <Text style={[theme.typography.caption, { color: theme.muted }]}>Teachers</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
          <Users size={24} color={theme.secondaryGreen} />
          <Text style={[theme.typography.h1, { color: theme.primary, marginTop: theme.spacing.sm }]}>0</Text>
          <Text style={[theme.typography.caption, { color: theme.muted }]}>Students</Text>
        </View>
      </View>

      {/* Menu Grid */}
      <View style={styles.menuGrid}>
        <TouchableOpacity
          style={[styles.menuItem, { backgroundColor: theme.card, ...theme.shadows.sm }]}
          onPress={() => navigation.navigate('ClassView')}
        >
          <View style={[styles.menuIcon, { backgroundColor: theme.info + '20' }]}>
            <BookOpen size={28} color={theme.info} />
          </View>
          <Text style={[theme.typography.body, { color: theme.primary, marginTop: theme.spacing.md }]}>Classes</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.menuItem, { backgroundColor: theme.card, ...theme.shadows.sm }]}
          onPress={() => navigation.navigate('StudentView')}
        >
          <View style={[styles.menuIcon, { backgroundColor: theme.secondaryGreen + '20' }]}>
            <Users size={28} color={theme.secondaryGreen} />
          </View>
          <Text style={[theme.typography.body, { color: theme.primary, marginTop: theme.spacing.md }]}>Students</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.menuItem, { backgroundColor: theme.card, ...theme.shadows.sm }]}
          onPress={() => navigation.navigate('BehaviorSettings')}
        >
          <View style={[styles.menuIcon, { backgroundColor: theme.warning + '20' }]}>
            <GraduationCap size={28} color={theme.warning} />
          </View>
          <Text style={[theme.typography.body, { color: theme.primary, marginTop: theme.spacing.md }]}>Teachers</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.menuItem, { backgroundColor: theme.card, ...theme.shadows.sm }]}
          onPress={() => {}}
        >
          <View style={[styles.menuIcon, { backgroundColor: theme.error + '20' }]}>
            <DollarSign size={28} color={theme.error} />
          </View>
          <Text style={[theme.typography.body, { color: theme.primary, marginTop: theme.spacing.md }]}>Payments</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  appIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  settingsButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginHorizontal: 20,
    marginBottom: 24,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 16,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  menuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    gap: 16,
  },
  menuItem: {
    width: '47%',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  menuIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
