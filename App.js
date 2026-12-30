import React, { useContext, useState, useEffect, useRef } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';

// Notifications
import {
  registerForPushNotifications,
  setupForegroundNotificationHandler,
  setupNotificationResponseHandler,
} from './src/services/notificationService';

// Fonts — Figtree (Alrahma Academy Design System)
import {
  useFonts,
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
} from '@expo-google-fonts/figtree';

// Context
import { UserProvider, UserContext } from './src/context/UserContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { colors } from './src/theme/colors';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// i18n — must import before screens
import './src/i18n/i18n';
import { loadSavedLanguage } from './src/i18n/i18n';

// Components
import LiquidGlassTabBar from './src/components/LiquidGlassTabBar';

// Auth Screens
import ParentLogin from './src/screens/ParentLogin';
import StaffLogin from './src/screens/StaffLogin';
import ForgotPassword from './src/screens/ForgotPassword';
import OnboardingScreen from './src/screens/OnboardingScreen';

// Tab Screens
import DashboardTab from './src/screens/tabs/DashboardTab';
import ClassesTab from './src/screens/tabs/ClassesTab';
import StudentsTab from './src/screens/tabs/StudentsTab';
import ProfileTab from './src/screens/tabs/ProfileTab';

// Class & Student Screens
import ClassView from './src/screens/ClassView';
import ClassForm from './src/screens/ClassForm';
import StudentView from './src/screens/StudentView';
import StudentForm from './src/screens/StudentForm';
import TeacherForm from './src/screens/TeacherForm';
import ChildView from './src/screens/ChildView';

// Lesson Screens
import LessonForm from './src/screens/LessonForm';
import LessonList from './src/screens/LessonList';
import AllLessons from './src/screens/AllLessons';

// Tracking Screens
import AttendanceView from './src/screens/AttendanceView';
import ClassAttendance from './src/screens/ClassAttendance';
import BehaviorView from './src/screens/BehaviorView';
import BehaviorHistory from './src/screens/BehaviorHistory';
import BehaviorSettings from './src/screens/BehaviorSettings';

// Settings & Info Screens
import Help from './src/screens/Help';
import Rules from './src/screens/Rules';
import MadrasahRules from './src/screens/MadrasahRules';
import HelpSupport from './src/screens/HelpSupport';
import PaymentTracking from './src/screens/PaymentTracking';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

export default function App() {
  const [fontsLoaded] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <UserProvider>
          <AppContent />
        </UserProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

// Main Tabs Navigator
const MainTabs = () => {
  const { user } = useContext(UserContext);

  return (
    <Tab.Navigator
      tabBar={(props) => <LiquidGlassTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        lazy: true,
        freezeOnBlur: true,
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardTab}
        options={{
          tabBarIcon: { name: 'house.fill' },
        }}
      />
      {(user?.type === 'teacher' || user?.type === 'admin') && (
        <>
          <Tab.Screen
            name="Classes"
            component={ClassesTab}
            options={{
              tabBarIcon: { name: 'book.fill' },
            }}
          />
          <Tab.Screen
            name="Students"
            component={StudentsTab}
            options={{
              tabBarIcon: { name: 'person.2.fill' },
            }}
          />
        </>
      )}
      <Tab.Screen
        name="Profile"
        component={ProfileTab}
        options={{
          tabBarIcon: { name: 'person.crop.circle.fill' },
        }}
      />
    </Tab.Navigator>
  );
};

const AppContent = () => {
  const { user, isLoading: userLoading } = useContext(UserContext);
  const { theme, isDark, isLoading: themeLoading } = useTheme();
  const [isFirstLaunch, setIsFirstLaunch] = useState(null);
  const navigationRef = useRef(null);

  useEffect(() => {
    AsyncStorage.getItem('@has_seen_onboarding').then(value => {
      setIsFirstLaunch(value === null);
    });
    loadSavedLanguage();
  }, []);

  // Register push notifications & set up listeners when user is logged in
  useEffect(() => {
    if (!user?.uid) return;

    // Register push token (saves to Firestore for Cloud Functions to read)
    registerForPushNotifications(user.uid);

    // Show banner when notification arrives while app is open
    const unsubForeground = setupForegroundNotificationHandler((notification) => {
      // Intentionally left empty
    });

    // Handle notification taps — navigate to relevant screen
    const unsubResponse = setupNotificationResponseHandler((response) => {
      const data = response.notification.request.content.data;
      if (navigationRef.current && data?.screen) {
        navigationRef.current.navigate(data.screen, data.params || {});
      }
    });

    return () => {
      unsubForeground();
      unsubResponse();
    };
  }, [user?.uid]);

  const isLoading = userLoading || themeLoading || isFirstLaunch === null;

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background }}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <NavigationContainer ref={navigationRef}>
        <Stack.Navigator
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            gestureEnabled: true,
          }}
        >
          {!user ? (
            // Auth Stack
            <>
              {isFirstLaunch && (
                <Stack.Screen name="Onboarding" component={OnboardingScreen} />
              )}
              <Stack.Screen name="ParentLogin" component={ParentLogin} />
              <Stack.Screen name="StaffLogin" component={StaffLogin} />
              <Stack.Screen name="ForgotPassword" component={ForgotPassword} />
            </>
          ) : (
            // Main App with Tabs
            <>
              <Stack.Screen name="MainTabs" component={MainTabs} />
              {/* Detail Screens (pushed on top of tabs) */}
              <Stack.Screen name="ClassView" component={ClassView} />
              <Stack.Screen name="ClassForm" component={ClassForm} />
              <Stack.Screen name="StudentView" component={StudentView} />
              <Stack.Screen name="StudentForm" component={StudentForm} />
              <Stack.Screen name="TeacherForm" component={TeacherForm} />
              <Stack.Screen name="ChildView" component={ChildView} />
              <Stack.Screen name="LessonForm" component={LessonForm} />
              <Stack.Screen name="LessonList" component={LessonList} />
              <Stack.Screen name="AllLessons" component={AllLessons} />
              <Stack.Screen name="AttendanceView" component={AttendanceView} />
              <Stack.Screen name="ClassAttendance" component={ClassAttendance} />
              <Stack.Screen name="BehaviorView" component={BehaviorView} />
              <Stack.Screen name="BehaviorHistory" component={BehaviorHistory} />
              {user.type === 'admin' && (
                <>
                  <Stack.Screen name="BehaviorSettings" component={BehaviorSettings} />
                  <Stack.Screen name="PaymentTracking" component={PaymentTracking} />
                </>
              )}
              <Stack.Screen name="Help" component={Help} />
              <Stack.Screen name="Rules" component={Rules} />
              <Stack.Screen name="MadrasahRules" component={MadrasahRules} />
              <Stack.Screen name="HelpSupport" component={HelpSupport} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </>
  );
};
