// cacheUtils.js — Shared stale-while-revalidate helpers
import AsyncStorage from '@react-native-async-storage/async-storage';

const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Read cached data. Returns null if missing or expired.
 */
export const readCache = async (key) => {
    try {
        const raw = await AsyncStorage.getItem(key);
        if (!raw) return null;
        const { data, timestamp } = JSON.parse(raw);
        if (Date.now() - timestamp > DEFAULT_TTL_MS) return null;
        return data;
    } catch {
        return null;
    }
};

/**
 * Read cached data even if stale (for SWR instant display).
 * Returns { data, isStale } or null if nothing cached.
 */
export const readCacheStale = async (key) => {
    try {
        const raw = await AsyncStorage.getItem(key);
        if (!raw) return null;
        const { data, timestamp } = JSON.parse(raw);
        const isStale = Date.now() - timestamp > DEFAULT_TTL_MS;
        return { data, isStale };
    } catch {
        return null;
    }
};

/**
 * Write data to cache with current timestamp.
 */
export const writeCache = async (key, data) => {
    try {
        await AsyncStorage.setItem(key, JSON.stringify({ data, timestamp: Date.now() }));
    } catch { }
};

/**
 * Clear one or more cache keys.
 */
export const clearCache = async (...keys) => {
    try { await AsyncStorage.multiRemove(keys); } catch { }
};
