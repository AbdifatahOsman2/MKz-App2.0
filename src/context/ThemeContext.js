import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, darkColors, typography, fonts, fontSizes, spacing, borderRadius, shadows } from '../theme';

// Light theme
const lightTheme = {
  ...colors,
  // Typography system
  typography,
  fonts,
  fontSizes,
  // Layout tokens
  spacing,
  borderRadius,
  shadows,
};

// Dark theme
const darkTheme = {
  ...darkColors,
  // Typography system (same as light - fonts don't change)
  typography,
  fonts,
  fontSizes,
  // Layout tokens
  spacing,
  borderRadius,
  shadows,
};

const themes = {
  light: lightTheme,
  dark: darkTheme,
};

const THEME_STORAGE_KEY = '@mkz_theme';

const ThemeContext = createContext({
  theme: lightTheme,
  isDark: false,
  toggleTheme: () => {},
  setTheme: () => {},
});

export const ThemeProvider = ({ children }) => {
  const [isDark, setIsDark] = useState(false);
  const [currentTheme, setCurrentTheme] = useState('light');
  const [isLoading, setIsLoading] = useState(true);

  const theme = themes[currentTheme];

  // Function to update theme state
  const updateThemeState = (themeName) => {
    setCurrentTheme(themeName);
    setIsDark(themeName === 'dark');
  };

  useEffect(() => {
    const loadTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);

        if (savedTheme === 'dark' || savedTheme === 'light') {
          updateThemeState(savedTheme);
        } else {
          // No valid saved theme, initialize with light theme
          updateThemeState('light');
          await AsyncStorage.setItem(THEME_STORAGE_KEY, 'light');
        }
      } catch (error) {
        // Error loading theme from storage, use light theme as default
        updateThemeState('light');
      } finally {
        setIsLoading(false);
      }
    };

    loadTheme();
  }, []);

  const toggleTheme = async () => {
    try {
      const newTheme = currentTheme === 'light' ? 'dark' : 'light';
      updateThemeState(newTheme);
      await AsyncStorage.setItem(THEME_STORAGE_KEY, newTheme);
    } catch (error) {
      // Error saving theme to storage
    }
  };

  const setTheme = async (themeName) => {
    if (themeName === 'light' || themeName === 'dark') {
      try {
        updateThemeState(themeName);
        await AsyncStorage.setItem(THEME_STORAGE_KEY, themeName);
      } catch (error) {
        // Error saving theme to storage
      }
    }
  };

  const value = {
    theme,
    isDark,
    toggleTheme,
    setTheme,
    currentTheme,
    isLoading,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

export { themes };
