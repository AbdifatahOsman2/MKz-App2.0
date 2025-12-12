import React, { useContext } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts, IBMPlexSans_400Regular, IBMPlexSans_700Bold } from '@expo-google-fonts/ibm-plex-sans';
import { UserProvider } from './context/UserContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import { colors } from './theme/colors';
import TeacherDashboard from './screens/TeacherDashboard';
import AdminDashboard from './screens/AdminDashboard';
import ParentDashboard from './screens/ParentDashboard';
import { View, ActivityIndicator } from 'react-native';
import Settings from './screens/Settings';
import ClassDetail from './screens/ClassDetail';
import Login from './screens/Login';
import { UserContext } from './context/UserContext';
import StudentDetail from './screens/StudentDetail';
import ParentStudentDetail from './screens/ParentStudentDetail';
import CreateClass from './screens/CreateClass';
import CreateStudent from './screens/CreateStudent';
import AddLesson from './screens/AddLesson';
import AllLessons from './screens/AllLessons';
import AttendanceDetail from './screens/AttendanceDetail';
import BehaviorDetail from './screens/BehaviorDetail';
import BehaviorHistory from './screens/BehaviorHistory';
import BehaviorCategories from './screens/BehaviorCategories';
import FamilyCodeLogin from './screens/FamilyCodeLogin';
import HelpSupport from './screens/HelpSupport';
import MadrasahRules from './screens/MadrasahRules';

const Stack = createNativeStackNavigator();

export default function App() {
  const [fontsLoaded] = useFonts({
    IBMPlexSans_400Regular,
    IBMPlexSans_700Bold,
  });

  if (!fontsLoaded) {
    return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
      <ActivityIndicator color={colors.primary} />
    </View>;
  }

  return (
    <LanguageProvider>
      <ThemeProvider>
    <UserProvider>
      <AppContent />
    </UserProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}

const AppContent = () => {
  const { user, isLoading: userLoading } = useContext(UserContext);
  const { theme, isLoading: themeLoading } = useTheme();

  const isLoading = userLoading || themeLoading;

  if (isLoading) {
    return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background }}>
      <ActivityIndicator color={theme.primary} />
    </View>;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          <>
            <Stack.Screen name="FamilyCodeLogin" component={FamilyCodeLogin} />
          <Stack.Screen name="Login" component={Login} />
          </>
        ) : user.type === 'teacher' ? (
          <>
            <Stack.Screen 
              name="TeacherDashboard" 
              component={TeacherDashboard}
              options={{ headerShown: false }}
            />
            <Stack.Screen name="ParentDashboard" component={ParentDashboard} />
            <Stack.Screen name="Settings" component={Settings} />
            <Stack.Screen name="ClassDetail" component={ClassDetail} />
            <Stack.Screen name="StudentDetail" component={StudentDetail} />
            <Stack.Screen name="CreateClass" component={CreateClass} />
            <Stack.Screen name="CreateStudent" component={CreateStudent} />
            <Stack.Screen name="AddLesson" component={AddLesson} />
            <Stack.Screen name="AllLessons" component={AllLessons} />
            <Stack.Screen name="AttendanceDetail" component={AttendanceDetail} />
            <Stack.Screen name="BehaviorDetail" component={BehaviorDetail} />
            <Stack.Screen name="BehaviorHistory" component={BehaviorHistory} />
            <Stack.Screen name="HelpSupport" component={HelpSupport} />
            <Stack.Screen name="MadrasahRules" component={MadrasahRules} />
          </>
        ) : user.type === 'admin' ? (
          <>
            <Stack.Screen 
              name="AdminDashboard" 
              component={AdminDashboard}
              options={{ headerShown: false }}
            />
            <Stack.Screen name="ParentDashboard" component={ParentDashboard} />
            <Stack.Screen name="Settings" component={Settings} />
            <Stack.Screen name="ClassDetail" component={ClassDetail} />
            <Stack.Screen name="StudentDetail" component={StudentDetail} />
            <Stack.Screen name="CreateClass" component={CreateClass} />
            <Stack.Screen name="CreateStudent" component={CreateStudent} />
            <Stack.Screen name="AddLesson" component={AddLesson} />
            <Stack.Screen name="AllLessons" component={AllLessons} />
            <Stack.Screen name="AttendanceDetail" component={AttendanceDetail} />
            <Stack.Screen name="BehaviorDetail" component={BehaviorDetail} />
            <Stack.Screen name="BehaviorHistory" component={BehaviorHistory} />
            <Stack.Screen name="BehaviorCategories" component={BehaviorCategories} />
            <Stack.Screen name="HelpSupport" component={HelpSupport} />
            <Stack.Screen name="MadrasahRules" component={MadrasahRules} />
          </>
        ) : (
          <>
            <Stack.Screen 
              name="ParentDashboard" 
              component={ParentDashboard}
              options={{ 
                headerShown: false,
                gestureEnabled: false,
              }}
            />
            <Stack.Screen name="Settings" component={Settings} />
            <Stack.Screen name="ParentStudentDetail" component={ParentStudentDetail} />
            <Stack.Screen name="AllLessons" component={AllLessons} />
            <Stack.Screen name="AttendanceDetail" component={AttendanceDetail} />
            <Stack.Screen name="BehaviorDetail" component={BehaviorDetail} />
            <Stack.Screen name="BehaviorHistory" component={BehaviorHistory} />
            <Stack.Screen name="HelpSupport" component={HelpSupport} />
            <Stack.Screen name="MadrasahRules" component={MadrasahRules} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
