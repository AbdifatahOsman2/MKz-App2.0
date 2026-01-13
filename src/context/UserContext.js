import { createContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../services/firebase';

// Platform-specific storage
let storage;
if (Platform.OS === 'web') {
  // Web localStorage wrapper to match AsyncStorage API
  storage = {
    getItem: async (key) => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem: async (key, value) => {
      try {
        localStorage.setItem(key, value);
      } catch {
        // Ignore storage errors
      }
    },
    removeItem: async (key) => {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore storage errors
      }
    }
  };
} else {
  // React Native AsyncStorage
  const AsyncStorage = require('@react-native-async-storage/async-storage').default;
  storage = AsyncStorage;
}

export const UserContext = createContext();

const USER_STORAGE_KEY = '@mkz_user';

export const UserProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let unsubscribe;

    const initializeAuth = async () => {
      try {
        // Check storage for stored user with stale data check
        const storedUser = await storage.getItem(USER_STORAGE_KEY);
        if (storedUser) {
          try {
            const parsed = JSON.parse(storedUser);
            const age = Date.now() - (parsed._cachedAt || 0);
            const MAX_AGE = 24 * 60 * 60 * 1000; // 24 hours

            if (age < MAX_AGE) {
              setUser(parsed);
            } else {
              // Cache expired, remove it
              console.log('[UserContext] Cached user expired, removing');
              await storage.removeItem(USER_STORAGE_KEY);
            }
          } catch (parseError) {
            console.error('[UserContext] Error parsing stored user:', parseError);
            await storage.removeItem(USER_STORAGE_KEY);
          }
        }

        // Set up Firebase auth state listener
        unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
          if (firebaseUser) {
            try {
              // User is signed in, get their profile from Firestore
              const userDocRef = doc(db, 'users', firebaseUser.uid);
              const userDoc = await getDoc(userDocRef);

              if (userDoc.exists()) {
                const userData = userDoc.data();
                const userDataWithTimestamp = {
                  ...userData,
                  _cachedAt: Date.now()
                };
                setUser(userDataWithTimestamp);
                // Store user in storage with timestamp
                await storage.setItem(USER_STORAGE_KEY, JSON.stringify(userDataWithTimestamp));
              } else {
                console.error('[UserContext] User document not found in Firestore');
              }
            } catch (error) {
              console.error('[UserContext] Error fetching user profile:', error);
              setUser(null);
              await storage.removeItem(USER_STORAGE_KEY);
            }
          } else {
            // User is signed out
            setUser(null);
            await storage.removeItem(USER_STORAGE_KEY);
          }
          setIsLoading(false);
        });
      } catch (error) {
        console.error('[UserContext] Error initializing auth:', error);
        setIsLoading(false);
      }
    };

    initializeAuth();

    // Cleanup subscription
    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  const logout = async () => {
    try {
      // Only sign out from Firebase if user is authenticated (staff)
      // Parents don't have Firebase auth, so we skip signOut for them
      if (auth.currentUser) {
        await signOut(auth);
      }
      setUser(null);
      await storage.removeItem(USER_STORAGE_KEY);
    } catch (error) {
      // Error during logout
      throw error;
    }
  };

  const updateUser = async (userData) => {
    const userDataWithTimestamp = {
      ...userData,
      _cachedAt: Date.now()
    };
    setUser(userDataWithTimestamp);
    await storage.setItem(USER_STORAGE_KEY, JSON.stringify(userDataWithTimestamp));
  };

  return (
    <UserContext.Provider value={{ user, setUser: updateUser, logout, isLoading }}>
      {children}
    </UserContext.Provider>
  );
};
