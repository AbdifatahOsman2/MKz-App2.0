import { createContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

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
        // Check storage for stored user
        const storedUser = await storage.getItem(USER_STORAGE_KEY);
        if (storedUser) {
          setUser(JSON.parse(storedUser));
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
                setUser(userData);
                // Store user in storage
                await storage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
              } else {
                // User document not found in Firestore
              }
            } catch (error) {
              // Error fetching user profile
            }
          } else {
            // User is signed out
            setUser(null);
            await storage.removeItem(USER_STORAGE_KEY);
          }
          setIsLoading(false);
        });
      } catch (error) {
        // Error initializing auth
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
    setUser(null);
      await storage.removeItem(USER_STORAGE_KEY);
    } catch (error) {
      // Error during logout
      throw error;
    }
  };

  const updateUser = async (userData) => {
    setUser(userData);
    await storage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
  };

  return (
    <UserContext.Provider value={{ user, setUser: updateUser, logout, isLoading }}>
      {children}
    </UserContext.Provider>
  );
};
