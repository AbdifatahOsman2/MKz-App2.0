// i18n.js — Internationalization setup
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';

import en from './en.json';
import so from './so.json';

const LANGUAGE_KEY = '@app_language';

// Detect saved language or fall back to device locale → 'en'
const getInitialLanguage = () => {
    // Will be overridden by AsyncStorage value in loadSavedLanguage()
    const deviceLocale = Localization.getLocales()?.[0]?.languageCode || 'en';
    return ['en', 'so'].includes(deviceLocale) ? deviceLocale : 'en';
};

i18n.use(initReactI18next).init({
    resources: {
        en: { translation: en },
        so: { translation: so },
    },
    lng: getInitialLanguage(),
    fallbackLng: 'en',
    interpolation: {
        escapeValue: false,
    },
    compatibilityJSON: 'v4',
});

// Load saved preference (called after AsyncStorage is ready)
export const loadSavedLanguage = async () => {
    try {
        const saved = await AsyncStorage.getItem(LANGUAGE_KEY);
        if (saved && ['en', 'so'].includes(saved)) {
            await i18n.changeLanguage(saved);
        }
    } catch {
        // Use default
    }
};

// Save language preference and switch
export const setAppLanguage = async (lang) => {
    try {
        await AsyncStorage.setItem(LANGUAGE_KEY, lang);
        await i18n.changeLanguage(lang);
    } catch {
        // Fail silently
    }
};

export default i18n;
