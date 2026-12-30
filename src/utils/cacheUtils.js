// cacheUtils.js — L1 in-memory + L2 AsyncStorage stale-while-revalidate cache
import AsyncStorage from '@react-native-async-storage/async-storage';
import { changedSince } from './dataChanges';

const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes
const memoryCache = new Map();

const isOld = (timestamp) => Date.now() - timestamp > DEFAULT_TTL_MS || changedSince(timestamp);

/**
 * Synchronous in-memory read for instant (0ms) initial state on screen mount.
 */
export const readCacheSync = (key) => {
    const entry = memoryCache.get(key);
    if (!entry) return null;
    return {
        data: entry.data,
        isStale: isOld(entry.timestamp),
    };
};

/**
 * Read cached data. Returns null if missing or expired.
 */
export const readCache = async (key) => {
    const mem = memoryCache.get(key);
    if (mem) {
        if (!isOld(mem.timestamp)) return mem.data;
        return null;
    }
    try {
        const raw = await AsyncStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        memoryCache.set(key, parsed);
        if (isOld(parsed.timestamp)) return null;
        return parsed.data;
    } catch {
        return null;
    }
};

/**
 * Read cached data even if stale (for SWR instant display).
 * Returns { data, isStale } or null if nothing cached.
 */
export const readCacheStale = async (key) => {
    const mem = memoryCache.get(key);
    if (mem) {
        return {
            data: mem.data,
            isStale: isOld(mem.timestamp),
        };
    }
    try {
        const raw = await AsyncStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        memoryCache.set(key, parsed);
        return {
            data: parsed.data,
            isStale: isOld(parsed.timestamp),
        };
    } catch {
        return null;
    }
};

/**
 * Write data to both memory and AsyncStorage cache.
 */
export const writeCache = async (key, data, loadedAt = Date.now()) => {
    // loadedAt: when the fetch began, so a save made during the fetch still counts
    const entry = { data, timestamp: loadedAt };
    memoryCache.set(key, entry);
    try {
        await AsyncStorage.setItem(key, JSON.stringify(entry));
    } catch { }
};

/**
 * Clear one or more cache keys from both memory and AsyncStorage.
 */
export const clearCache = async (...keys) => {
    keys.forEach((k) => memoryCache.delete(k));
    try { await AsyncStorage.multiRemove(keys); } catch { }
};

/**
 * Remove every saved copy, so the next person to sign in sees none of it.
 */
export const clearAllCaches = async () => {
    memoryCache.clear();
    try {
        const keys = await AsyncStorage.getAllKeys();
        await AsyncStorage.multiRemove(keys.filter((k) => k.includes('_cache')));
    } catch { }
};
