import { createContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../services/firebase.js';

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
                // User document not found
                if (firebaseUser.isAnonymous) {
                  // For anonymous users (parents), the document may not exist yet
                  // because ParentLogin creates it AFTER signInAnonymously
                  // Wait a bit and retry before giving up

                  // Retry up to 3 times with 500ms delay
                  let retries = 3;
                  let found = false;

                  while (retries > 0 && !found) {
                    await new Promise(resolve => setTimeout(resolve, 500));
                    const retryDoc = await getDoc(userDocRef);
                    if (retryDoc.exists()) {
                      const userData = retryDoc.data();
                      const userDataWithTimestamp = {
                        ...userData,
                        _cachedAt: Date.now()
                      };
                      setUser(userDataWithTimestamp);
                      await storage.setItem(USER_STORAGE_KEY, JSON.stringify(userDataWithTimestamp));
                      found = true;
                    }
                    retries--;
                  }

                  if (!found) {
                    await signOut(auth);
                    setUser(null);
                    await storage.removeItem(USER_STORAGE_KEY);
                  }
                } else {
                  console.error('[UserContext] User document not found in Firestore');
                  setUser(null);
                  await storage.removeItem(USER_STORAGE_KEY);
                }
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
      await signOut(auth);

      // Clear student cache to prevent cross-user data contamination
      const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith('@students_cache'));
      if (cacheKeys.length > 0) {
        await AsyncStorage.multiRemove(cacheKeys);
      }

      setUser(null);
      await storage.removeItem(USER_STORAGE_KEY); // Keep this line to clear user data
    } catch (error) {
      // Error during logout
      throw error; // Re-throw the error for handling upstream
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
