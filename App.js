import React, { useContext } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, ActivityIndicator } from 'react-native';

// Fonts - Sans for UI & Body
import { useFonts, IBMPlexSans_400Regular, IBMPlexSans_500Medium } from '@expo-google-fonts/ibm-plex-sans';
// Fonts - Serif for Headers
import { IBMPlexSerif_600SemiBold, IBMPlexSerif_700Bold } from '@expo-google-fonts/ibm-plex-serif';

// Context
import { UserProvider, UserContext } from './src/context/UserContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { colors } from './src/theme/colors';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// Components
import LiquidGlassTabBar from './src/components/LiquidGlassTabBar';

// Auth Screens
import ParentLogin from './src/screens/ParentLogin';
import StaffLogin from './src/screens/StaffLogin';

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
import ChildView from './src/screens/ChildView';

// Lesson Screens
import LessonForm from './src/screens/LessonForm';
import LessonList from './src/screens/LessonList';
import AllLessons from './src/screens/AllLessons';

// Tracking Screens
import AttendanceView from './src/screens/AttendanceView';
import BehaviorView from './src/screens/BehaviorView';
import BehaviorHistory from './src/screens/BehaviorHistory';
import BehaviorSettings from './src/screens/BehaviorSettings';

// Settings & Info Screens
import Help from './src/screens/Help';
import Rules from './src/screens/Rules';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

export default function App() {
  const [fontsLoaded] = useFonts({
    // Sans for UI & Body
    IBMPlexSans_400Regular,
    IBMPlexSans_500Medium,
    // Serif for Headers
    IBMPlexSerif_600SemiBold,
    IBMPlexSerif_700Bold,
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
      {user?.type === 'parent' && (
        <Tab.Screen
          name="Children"
          component={StudentsTab}
          options={{
            tabBarIcon: { name: 'figure.2.and.child.holdinghands' },
          }}
        />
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
  const { theme, isLoading: themeLoading } = useTheme();

  const isLoading = userLoading || themeLoading;

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background }}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          // Auth Stack
          <>
            <Stack.Screen name="ParentLogin" component={ParentLogin} />
            <Stack.Screen name="StaffLogin" component={StaffLogin} />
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
            <Stack.Screen name="ChildView" component={ChildView} />
            <Stack.Screen name="LessonForm" component={LessonForm} />
            <Stack.Screen name="LessonList" component={LessonList} />
            <Stack.Screen name="AllLessons" component={AllLessons} />
            <Stack.Screen name="AttendanceView" component={AttendanceView} />
            <Stack.Screen name="BehaviorView" component={BehaviorView} />
            <Stack.Screen name="BehaviorHistory" component={BehaviorHistory} />
            {user.type === 'admin' && (
              <Stack.Screen name="BehaviorSettings" component={BehaviorSettings} />
            )}
            <Stack.Screen name="Help" component={Help} />
            <Stack.Screen name="Rules" component={Rules} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
