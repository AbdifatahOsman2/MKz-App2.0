import React, { useState, useContext } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { collection, query, where, getDocs, doc, setDoc } from 'firebase/firestore';
import { signInAnonymously, signOut } from 'firebase/auth';
import { db, auth } from '../services/firebase.js';
import { Key, AlertCircle } from 'lucide-react-native';

export default function ParentLogin() {
  const { theme } = useTheme();
  const { setUser } = useContext(UserContext);
  const navigation = useNavigation();

  const [familyCode, setFamilyCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Validation
    if (!familyCode) {
      setError('Please enter your family code');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // 1. Sign in anonymously first to get permission to read
      // We need to be authenticated to query the students collection based on security rules
      const userCredential = await signInAnonymously(auth);
      const user = userCredential.user;

      // 2. Validate family code against students collection
      const studentsRef = collection(db, 'students');
      const q = query(studentsRef, where('familyCode', '==', familyCode.toUpperCase()));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        setError('Invalid family code. Please check and try again.');
        // Cleanup: sign out since validation failed
        try {
          await signOut(auth);
        } catch (e) {
          console.error('Error signing out:', e);
        }
        setLoading(false);
        return;
      }

      // 3. Get student data to extract parent name
      const firstStudent = querySnapshot.docs[0].data();
      const parentName = firstStudent.parentName || 'Parent';

      // 4. Create/Update parent user document in Firestore
      const parentUser = {
        uid: user.uid,
        name: parentName,
        type: 'parent',
        familyCode: familyCode.toUpperCase(),
        studentCount: querySnapshot.docs.length,
        isAnonymous: true,
        createdAt: new Date().toISOString(),
      };

      await setDoc(doc(db, 'users', user.uid), parentUser);

      // 5. Update application state
      await setUser(parentUser);

    } catch (error) {
      console.error('Login error:', error);
      setError('Login failed. Please try again.');
      // Attempt to sign out if we managed to sign in but failed elsewhere
      try {
        await signOut(auth);
      } catch (e) { }
    } finally {
      if (loading) setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Logo */}
        <View style={styles.logoContainer}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        {/* Title */}
        <Text style={[theme.typography.h1, { color: theme.primary, textAlign: 'center', marginBottom: 8 }]}>
          Parent Login
        </Text>
        <Text style={[theme.typography.body, { color: theme.muted, textAlign: 'center', marginBottom: 40 }]}>
          Enter your family code to access your children's progress
        </Text>

        {/* Login Card */}
        <View style={[styles.card, { backgroundColor: theme.card, ...theme.shadows.md }]}>
          {/* Error Message */}
          {error ? (
            <View style={[styles.errorContainer, { backgroundColor: theme.error + '10', borderColor: theme.error }]}>
              <AlertCircle size={18} color={theme.error} />
              <Text style={[theme.typography.caption, { color: theme.error, marginLeft: 8, flex: 1 }]}>
                {error}
              </Text>
            </View>
          ) : null}

          {/* Family Code Input */}
          <View style={styles.inputGroup}>
            <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 8, fontWeight: '600' }]}>
              Family Code
            </Text>
            <View style={[styles.inputContainer, { backgroundColor: theme.background, borderColor: theme.border }]}>
              <Key size={20} color={theme.muted} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { color: theme.primary }]}
                placeholder="Enter your code"
                placeholderTextColor={theme.muted}
                value={familyCode}
                onChangeText={(text) => {
                  setFamilyCode(text);
                  setError('');
                }}
                autoCapitalize="characters"
                autoCorrect={false}
                editable={!loading}
                onSubmitEditing={handleLogin}
              />
            </View>
          </View>

          {/* Login Button */}
          <TouchableOpacity
            style={[
              styles.loginButton,
              {
                backgroundColor: loading ? theme.muted : theme.secondaryGreen,
                ...theme.shadows.sm,
              },
            ]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color={theme.primary} />
            ) : (
              <Text style={[theme.typography.body, { color: theme.primary, fontWeight: '700' }]}>
                Access Dashboard
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <TouchableOpacity
          style={styles.footerButton}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.navigate('StaffLogin');
          }}
          activeOpacity={0.7}
        >
          <Text style={[theme.typography.caption, { color: theme.muted }]}>
            Are you a staff member?{' '}
            <Text style={{ color: theme.secondaryGreen, fontWeight: '600' }}>
              Staff Login
            </Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 40,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 32,
    marginTop: 20,
  },
  logo: {
    width: 120,
    height: 120,
    borderRadius: 30,
  },
  card: {
    borderRadius: 16,
    padding: 24,
    marginBottom: 24,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 50,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'IBMPlexSans_400Regular',
  },
  loginButton: {
    height: 50,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  footerButton: {
    alignItems: 'center',
    paddingVertical: 12,
  },
});
