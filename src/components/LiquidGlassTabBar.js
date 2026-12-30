import React, { useContext } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, Users, User, BookOpen } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { fonts } from '../theme';

const getTabMeta = (routeName, isAdmin) => {
  switch (routeName) {
    case 'Dashboard':
      return { label: 'Home', Icon: Home };
    case 'Classes':
      return { label: 'Classes', Icon: BookOpen };
    case 'Students':
      return { label: 'Students', Icon: Users };
    case 'Profile':
      return { label: 'Account', Icon: User };
    default:
      return { label: routeName, Icon: Home };
  }
};

const LiquidGlassTabBar = ({ state, navigation }) => {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const { user } = useContext(UserContext);

  const isTeacher = user?.type === 'teacher';
  const isAdmin = user?.type === 'admin';
  const bottomOffset = Math.max(insets.bottom, 14) + 8;

  const activeColor = isDark ? theme.gold : theme.navy;
  const inactiveColor = isDark ? theme.muted : theme.mutedSlate;
  const barBg = isDark ? theme.card : '#FFFFFF';
  const fabRingColor = isDark ? theme.background : '#F5F6FA';

  const onPress = (route, isFocused) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (!isFocused && !event.defaultPrevented) {
      navigation.navigate(route.name);
    }
  };

  // Teacher floating pill with raised center navy+gold Students button (boards 8–16)
  if (isTeacher) {
    const homeRoute = state.routes.find((r) => r.name === 'Dashboard');
    const studentsRoute = state.routes.find((r) => r.name === 'Students');
    const profileRoute = state.routes.find((r) => r.name === 'Profile');

    const isFocused = (route) =>
      route ? state.routes[state.index]?.key === route.key : false;

    const homeFocused = isFocused(homeRoute);
    const studentsFocused = isFocused(studentsRoute);
    const profileFocused = isFocused(profileRoute);

    return (
      <View
        pointerEvents="box-none"
        style={[styles.wrapper, { bottom: bottomOffset }]}
      >
        <View
          style={[
            styles.teacherPill,
            {
              backgroundColor: barBg,
              shadowColor: isDark ? '#000' : '#1F3A6E',
            },
          ]}
        >
          {homeRoute ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={homeFocused ? { selected: true } : {}}
              accessibilityLabel="Home"
              onPress={() => onPress(homeRoute, homeFocused)}
              style={styles.teacherSideTab}
              activeOpacity={0.75}
            >
              <Home
                size={23}
                color={homeFocused ? activeColor : inactiveColor}
                strokeWidth={homeFocused ? 2.2 : 1.8}
              />
              <Text
                style={[
                  styles.label,
                  { color: homeFocused ? activeColor : inactiveColor },
                ]}
              >
                Home
              </Text>
            </TouchableOpacity>
          ) : null}

          <View style={styles.teacherCenterSpacer} />

          {profileRoute ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={profileFocused ? { selected: true } : {}}
              accessibilityLabel="Account"
              onPress={() => onPress(profileRoute, profileFocused)}
              style={styles.teacherSideTab}
              activeOpacity={0.75}
            >
              <User
                size={23}
                color={profileFocused ? activeColor : inactiveColor}
                strokeWidth={profileFocused ? 2.2 : 1.8}
              />
              <Text
                style={[
                  styles.label,
                  { color: profileFocused ? activeColor : inactiveColor },
                ]}
              >
                Account
              </Text>
            </TouchableOpacity>
          ) : null}

          {studentsRoute ? (
            <View pointerEvents="box-none" style={styles.centerFabWrapper}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={studentsFocused ? { selected: true } : {}}
                accessibilityLabel="Students"
                onPress={() => onPress(studentsRoute, studentsFocused)}
                activeOpacity={0.85}
                style={[
                  styles.centerFab,
                  {
                    backgroundColor: theme.navy,
                    borderColor: fabRingColor,
                    shadowColor: '#1F3A6E',
                  },
                ]}
              >
                <Users
                  size={28}
                  color={studentsFocused ? '#FFE9AE' : theme.gold}
                  strokeWidth={1.9}
                />
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      </View>
    );
  }

  // Admin 4-tab pill (board 22) & Parent 2-tab pill
  const horizontalInset = isAdmin ? 18 : 64;
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          bottom: bottomOffset,
          paddingHorizontal: horizontalInset,
        },
      ]}
    >
      <View
        style={[
          styles.standardPill,
          {
            backgroundColor: barBg,
            shadowColor: isDark ? '#000' : '#1F3A6E',
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const { label, Icon } = getTabMeta(route.name, isAdmin);
          const color = focused ? activeColor : inactiveColor;
          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={label}
              onPress={() => onPress(route, focused)}
              style={styles.standardTab}
              activeOpacity={0.75}
            >
              <Icon size={22} color={color} strokeWidth={focused ? 2.2 : 1.8} />
              <Text style={[styles.label, { color }]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 36,
  },
  teacherPill: {
    width: '100%',
    maxWidth: 320,
    height: 64,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 10,
  },
  teacherSideTab: {
    width: 92,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  teacherCenterSpacer: {
    width: 72,
  },
  centerFabWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -26,
    alignItems: 'center',
  },
  centerFab: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 12,
  },
  standardPill: {
    width: '100%',
    height: 68,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 10,
  },
  standardTab: {
    flex: 1,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: {
    fontFamily: fonts.bold,
    fontSize: 11,
    lineHeight: 13,
  },
});

export default LiquidGlassTabBar;
