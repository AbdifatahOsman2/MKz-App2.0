import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Light theme (current colors)
const lightTheme = {
  background: '#F8F3E7',
  card: '#ffffff',
  primary: '#2d3436',
  secondaryGreen: '#00b894',
  muted: '#636e72',
  border: '#ddd',
  error: '#d63031',
  success: '#00b894',
  info: '#0984e3',
  warning: '#fdcb6e',
  white: '#ffffff',
};

// Dark theme (based on provided colors)
const darkTheme = {
  background: '#0d1117',
  card: '#161b22',
  primary: '#c9d1d9',
  secondaryGreen: '#00b894',
  muted: '#8b949e',
  border: '#30363d',
  error: '#f85149',
  success: '#238636',
  info: '#1f6feb',
  warning: '#d29922',
  white: '#f0f6fc',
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