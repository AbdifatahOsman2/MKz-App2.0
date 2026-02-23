/**
 * notificationService.js
 *
 * Handles:
 *  - Requesting notification permissions from the OS
 *  - Reading the Expo push token
 *  - Saving the token to Firestore so Cloud Functions can use it
 *  - Registering a foreground notification handler
 */

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { db } from './firebase.js';

// Controls how notifications appear when the app is open
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
    }),
});

/**
 * Requests push notification permissions and writes the Expo push token
 * to the parent's user document in Firestore.
 *
 * Should be called after login for parent accounts.
 *
 * @param {string} userId - The Firebase Auth UID of the current user
 * @returns {string|null} The Expo push token, or null if permission denied
 */
export async function registerForPushNotifications(userId) {
    // Push tokens only work on real devices
    if (!Device.isDevice) {
        return null;
    }

    try {
        // Check / request permission
        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== 'granted') {
            const { status } = await Notifications.requestPermissionsAsync();
            finalStatus = status;
        }

        if (finalStatus !== 'granted') {
            return null;
        }

        // Android requires a notification channel
        if (Platform.OS === 'android') {
            await Notifications.setNotificationChannelAsync('default', {
                name: 'Academy Updates',
                importance: Notifications.AndroidImportance.MAX,
                vibrationPattern: [0, 250, 250, 250],
                lightColor: '#2D6A4F',
            });
        }

        // Get push token (uses Expo's push service)
        const tokenData = await Notifications.getExpoPushTokenAsync({
            projectId: 'd9f1aad1-1d7e-4c7d-a4c5-a7e89e2aa602', // from app.config.js extra.eas.projectId
        });
        const token = tokenData.data;

        // Persist to Firestore so Cloud Functions can read it
        if (userId && token) {
            // Use merge so we don't overwrite existing notificationPrefs toggles
            const userRef = doc(db, 'users', userId);
            const updateData = { expoPushToken: token };

            // Only set default prefs if they don't exist yet
            const userSnap = await getDoc(userRef);
            if (userSnap.exists() && !userSnap.data().notificationPrefs) {
                updateData.notificationPrefs = {
                    homework: true,
                    behavior: true,
                    announcements: true,
                    monthlyCheckin: true,
                    attendance: true,
                };
            }

            await setDoc(userRef, updateData, { merge: true });
        }

        return token;
    } catch (error) {
        console.error('[Notifications] Registration error:', error);
        return null;
    }
}

/**
 * Sets up a listener that shows a banner/alert when a notification
 * arrives while the app is in the foreground.
 *
 * Returns an unsubscribe function — call it on cleanup.
 */
export function setupForegroundNotificationHandler(onNotification) {
    const subscription = Notifications.addNotificationReceivedListener((notification) => {
        if (onNotification) onNotification(notification);
    });

    return () => subscription.remove();
}

/**
 * Sets up a listener for when the user taps a notification.
 * Returns an unsubscribe function.
 */
export function setupNotificationResponseHandler(onResponse) {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
        if (onResponse) onResponse(response);
    });

    return () => subscription.remove();
}
