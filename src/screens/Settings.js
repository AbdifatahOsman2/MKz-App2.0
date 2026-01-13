import React, { useContext } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation } from '@react-navigation/native';
import { LogOut, Moon, Sun, ChevronLeft, User } from 'lucide-react-native';

export default function Settings() {
  const { theme, isDark, toggleTheme } = useTheme();
  const { user, logout } = useContext(UserContext);
  const navigation = useNavigation();

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      // Handle error silently
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <ChevronLeft size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={[theme.typography.h1, { color: theme.primary }]}>Settings</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* User Info */}
      <View style={[styles.card, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
        <View style={[styles.avatar, { backgroundColor: theme.secondaryGreen }]}>
          <User size={24} color={theme.white} />
        </View>
        <View style={styles.userInfo}>
          <Text style={[theme.typography.h2, { color: theme.primary }]}>
            {user?.name || 'User'}
          </Text>
          <Text style={[theme.typography.caption, { color: theme.muted }]}>
            {user?.type?.charAt(0).toUpperCase() + user?.type?.slice(1) || 'Unknown'} Account
          </Text>
        </View>
      </View>

      {/* Settings Options */}
      <View style={styles.section}>
        <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: theme.spacing.md }]}>
          APPEARANCE
        </Text>

        {/* Theme Toggle */}
        <TouchableOpacity
          style={[styles.settingRow, { backgroundColor: theme.card, ...theme.shadows.sm }]}
          onPress={toggleTheme}
          activeOpacity={0.7}
        >
          {isDark ? (
            <Moon size={24} color={theme.primary} />
          ) : (
            <Sun size={24} color={theme.warning} />
          )}
          <Text style={[theme.typography.body, { color: theme.primary, flex: 1, marginLeft: theme.spacing.lg }]}>
            {isDark ? 'Dark Mode' : 'Light Mode'}
          </Text>
          <View style={[styles.toggle, { backgroundColor: isDark ? theme.secondaryGreen : theme.border }]}>
            <View style={[styles.toggleCircle, {
              backgroundColor: theme.white,
              transform: [{ translateX: isDark ? 20 : 0 }]
            }]} />
          </View>
        </TouchableOpacity>
      </View>

      {/* Logout Section */}
      <View style={[styles.section, { marginTop: 'auto', marginBottom: theme.spacing.xxl }]}>
        <TouchableOpacity
          style={[styles.logoutButton, { backgroundColor: theme.error }]}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <LogOut size={24} color={theme.white} />
          <Text style={[theme.typography.body, { color: theme.white, marginLeft: theme.spacing.md }]}>
            Logout
          </Text>
        </TouchableOpacity>

        <Text style={[theme.typography.caption, { color: theme.muted, textAlign: 'center', marginTop: theme.spacing.lg }]}>
          Logged in as {user?.email || 'test user'}
        </Text>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userInfo: {
    marginLeft: 16,
  },
  section: {
    paddingHorizontal: 16,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
  },
  toggle: {
    width: 44,
    height: 24,
    borderRadius: 12,
    padding: 2,
  },
  toggleCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
  },
});
