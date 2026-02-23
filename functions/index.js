/**
 * Cloud Functions for MKz Academy
 *
 * Notification triggers:
 *  1. onLessonAdded – fires when a student document is updated with a new lesson
 *  2. onAnnouncementCreated – fires when a new announcement is created
 *  3. onBehaviorIncidentCreated – fires when a behavior incident is recorded
 *  4. monthlyProgressReminder – scheduled monthly reminder for parents
 *
 * All send push notifications via the Expo Push API.
 */

const { setGlobalOptions } = require("firebase-functions");
const { onDocumentUpdated } = require("firebase-functions/v2/firestore");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { getFirestore } = require("firebase-admin/firestore");
const { initializeApp } = require("firebase-admin/app");

initializeApp();
const db = getFirestore();

setGlobalOptions({ maxInstances: 10 });

// ─────────────────────────────────────────────
// Helper: Send push notifications via Expo API
// ─────────────────────────────────────────────
async function sendExpoPushNotifications(messages) {
    if (!messages.length) return;

    const response = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
        },
        body: JSON.stringify(messages),
    });

    const result = await response.json();
    console.log("[Expo Push] Response:", JSON.stringify(result));
    return result;
}

// ─────────────────────────────────────────────
// 1. Notify parents when a new lesson is added
// ─────────────────────────────────────────────
exports.onLessonAdded = onDocumentUpdated(
    "students/{studentId}",
    async (event) => {
        const before = event.data.before.data();
        const after = event.data.after.data();

        // Detect new lesson: lessons array grew
        const beforeLessons = before.lessons || [];
        const afterLessons = after.lessons || [];

        if (afterLessons.length <= beforeLessons.length) {
            // No new lesson was added
            return null;
        }

        // The newest lesson is at index 0 (unshift)
        const newLesson = afterLessons[0];
        const studentName = `${after.firstName || ""} ${after.lastName || ""}`.trim() || "Your child";
        const familyCode = after.familyCode;

        if (!familyCode) {
            console.log("[onLessonAdded] No familyCode on student, skipping");
            return null;
        }

        // Build notification content
        let title = "📚 New Lesson Posted";
        let body = `${studentName} has a new ${newLesson.type || ""} lesson.`;

        const content = newLesson.content || {};
        const surah = content.surah;
        const fromAyah = content.fromAyah;
        const toAyah = content.toAyah;
        const isPassed = newLesson.status === "passed" || content.memorization === "passed";

        if (isPassed) {
            title = "🌟 Lesson Passed!";
            if (surah && fromAyah && toAyah) {
                body = `${studentName} has passed ayahs ${fromAyah}-${toAyah} of surah ${surah}.`;
            } else {
                body = `${studentName} has passed their ${newLesson.type || "recent"} lesson.`;
            }
        }

        if (newLesson.homework?.assigned) {
            title = "📝 New Homework Assigned";
            if (surah && fromAyah && toAyah) {
                body = `${studentName} has new ${newLesson.homework.type || "Quran"} homework: surah ${surah} ayahs ${fromAyah}-${toAyah}.`;
            } else {
                body = `${studentName} has new ${newLesson.homework.type || ""} homework.`;
            }
        }

        // Find parent users with this familyCode who have a push token
        const usersSnap = await db
            .collection("users")
            .where("familyCode", "==", familyCode)
            .where("type", "==", "parent")
            .get();

        const messages = [];
        usersSnap.forEach((userDoc) => {
            const userData = userDoc.data();
            const token = userData.expoPushToken;
            if (!token) return;

            // Check notification preferences
            const prefs = userData.notificationPrefs || {};
            if (newLesson.homework?.assigned && prefs.homework === false) return;

            messages.push({
                to: token,
                sound: "default",
                title,
                body,
                data: {
                    screen: "ChildView",
                    params: { studentId: event.params.studentId },
                },
            });
        });

        if (messages.length) {
            console.log(`[onLessonAdded] Sending ${messages.length} notification(s) for ${studentName}`);
            await sendExpoPushNotifications(messages);
        }

        return null;
    }
);

// ─────────────────────────────────────────────
// 1.5 Notify parents when homework status changes
// ─────────────────────────────────────────────
exports.onHomeworkUpdated = onDocumentUpdated(
    "students/{studentId}",
    async (event) => {
        const before = event.data.before.data();
        const after = event.data.after.data();

        const beforeLessons = before.lessons || [];
        const afterLessons = after.lessons || [];

        // If length changed, it's an addition or deletion, handled elsewhere
        if (afterLessons.length !== beforeLessons.length) {
            return null;
        }

        // Find which lesson's homework status changed
        let updatedLesson = null;
        for (let i = 0; i < afterLessons.length; i++) {
            const beforeHwStatus = beforeLessons[i].homework?.status;
            const afterHwStatus = afterLessons[i].homework?.status;
            if (afterHwStatus && afterHwStatus !== beforeHwStatus) {
                updatedLesson = afterLessons[i];
                break;
            }
        }

        if (!updatedLesson) {
            return null;
        }

        const studentName = `${after.firstName || ""} ${after.lastName || ""}`.trim() || "Your child";
        const familyCode = after.familyCode;
        if (!familyCode) return null;

        const hwStatus = updatedLesson.homework.status;
        if (hwStatus !== "completed" && hwStatus !== "needs_help") {
            return null; // Only notify for these specific statuses
        }

        const content = updatedLesson.content || {};
        const surah = content.surah;
        const fromAyah = content.fromAyah;
        const toAyah = content.toAyah;

        let title = "";
        let body = "";

        if (hwStatus === "completed") {
            title = "🌟 Homework Passed!";
            if (surah && fromAyah && toAyah) {
                body = `${studentName} has passed their ${updatedLesson.homework.type || "Quran"} homework on surah ${surah} ayahs ${fromAyah}-${toAyah}.`;
            } else {
                body = `${studentName} has passed their ${updatedLesson.homework.type || ""} homework.`;
            }
        } else if (hwStatus === "needs_help") {
            title = "⚠️ Homework Needs Help";
            if (surah && fromAyah && toAyah) {
                body = `${studentName} needs help with their ${updatedLesson.homework.type || "Quran"} homework on surah ${surah} ayahs ${fromAyah}-${toAyah}.`;
            } else {
                body = `${studentName} needs help with their ${updatedLesson.homework.type || ""} homework.`;
            }
        }

        const usersSnap = await db
            .collection("users")
            .where("familyCode", "==", familyCode)
            .where("type", "==", "parent")
            .get();

        const messages = [];
        usersSnap.forEach((userDoc) => {
            const userData = userDoc.data();
            const token = userData.expoPushToken;
            if (!token) return;

            const prefs = userData.notificationPrefs || {};
            if (prefs.homework === false) return;

            messages.push({
                to: token,
                sound: "default",
                title,
                body,
                data: {
                    screen: "ChildView",
                    params: { studentId: event.params.studentId },
                },
            });
        });

        if (messages.length) {
            console.log(`[onHomeworkUpdated] Sending ${messages.length} notification(s) for ${studentName}`);
            await sendExpoPushNotifications(messages);
        }
        return null;
    }
);

// ─────────────────────────────────────────────
// 2. Notify users when a new announcement is created
// ─────────────────────────────────────────────
exports.onAnnouncementCreated = onDocumentCreated(
    "announcements/{announcementId}",
    async (event) => {
        const announcement = event.data.data();
        const { title, message, audience } = announcement;

        if (!title) {
            console.log("[onAnnouncementCreated] No title, skipping");
            return null;
        }

        // Determine which user types to notify
        // audience values: 'teachers', 'parents', 'both', 'all'
        let targetTypes = [];
        if (audience === "teachers") {
            targetTypes = ["teacher", "admin"];
        } else if (audience === "parents") {
            targetTypes = ["parent"];
        } else {
            // 'both' or 'all'
            targetTypes = ["teacher", "admin", "parent"];
        }

        // Query users with push tokens matching the target types
        const messages = [];

        for (const userType of targetTypes) {
            const usersSnap = await db
                .collection("users")
                .where("type", "==", userType)
                .get();

            usersSnap.forEach((userDoc) => {
                const userData = userDoc.data();
                const token = userData.expoPushToken;
                if (!token) return;

                // Check notification preferences
                const prefs = userData.notificationPrefs || {};
                if (prefs.announcements === false) return;

                messages.push({
                    to: token,
                    sound: "default",
                    title: `📢 ${title}`,
                    body: message || "",
                    data: {
                        screen: "Dashboard",
                        type: "announcement",
                    },
                });
            });
        }

        if (messages.length) {
            console.log(`[onAnnouncementCreated] Sending ${messages.length} notification(s)`);
            await sendExpoPushNotifications(messages);
        }

        return null;
    }
);

// ─────────────────────────────────────────────
// 3. Notify parents when a behavior incident is recorded
// ─────────────────────────────────────────────
exports.onBehaviorIncidentCreated = onDocumentCreated(
    "behaviorIncidents/{incidentId}",
    async (event) => {
        const incident = event.data.data();
        const { studentId, levelLabel, behaviorLabel, pointsDeducted } = incident;

        if (!studentId) {
            console.log("[onBehaviorIncidentCreated] No studentId, skipping");
            return null;
        }

        // Look up the student to get familyCode and name
        const studentSnap = await db.collection("students").doc(studentId).get();
        if (!studentSnap.exists) {
            console.log("[onBehaviorIncidentCreated] Student not found, skipping");
            return null;
        }

        const student = studentSnap.data();
        const familyCode = student.familyCode;
        const studentName = `${student.firstName || ""} ${student.lastName || ""}`.trim() || "Your child";

        if (!familyCode) {
            console.log("[onBehaviorIncidentCreated] No familyCode on student, skipping");
            return null;
        }

        const title = "⚠️ Behavior Alert";
        const body = `${studentName} received a ${levelLabel || "behavior"} incident: ${behaviorLabel || ""} (-${pointsDeducted || 0} pts)`;

        // Find parent users with this familyCode
        const usersSnap = await db
            .collection("users")
            .where("familyCode", "==", familyCode)
            .where("type", "==", "parent")
            .get();

        const messages = [];
        usersSnap.forEach((userDoc) => {
            const userData = userDoc.data();
            const token = userData.expoPushToken;
            if (!token) return;

            // Check notification preferences
            const prefs = userData.notificationPrefs || {};
            if (prefs.behavior === false) return;

            messages.push({
                to: token,
                sound: "default",
                title,
                body,
                data: {
                    screen: "ChildView",
                    params: { studentId },
                },
            });
        });

        if (messages.length) {
            console.log(`[onBehaviorIncidentCreated] Sending ${messages.length} notification(s) for ${studentName}`);
            await sendExpoPushNotifications(messages);
        }

        return null;
    }
);

// ─────────────────────────────────────────────
// 4. Monthly progress check-in reminder (parents)
//    Runs on the 1st of each month at 10:00 AM CST
// ─────────────────────────────────────────────
exports.monthlyProgressReminder = onSchedule(
    {
        schedule: "0 10 1 * *",
        timeZone: "America/Chicago",
    },
    async () => {
        console.log("[monthlyProgressReminder] Running monthly check-in reminder");

        // Find all parent users with push tokens
        const usersSnap = await db
            .collection("users")
            .where("type", "==", "parent")
            .get();

        const messages = [];
        usersSnap.forEach((userDoc) => {
            const userData = userDoc.data();
            const token = userData.expoPushToken;
            if (!token) return;

            // Respect notification preferences
            const prefs = userData.notificationPrefs || {};
            if (prefs.monthlyCheckin === false) return;

            messages.push({
                to: token,
                sound: "default",
                title: "📊 Monthly Check-In",
                body: "Take a moment to review your child's progress this month!",
                data: {
                    screen: "Dashboard",
                    type: "monthlyCheckin",
                },
            });
        });

        if (messages.length) {
            console.log(`[monthlyProgressReminder] Sending ${messages.length} reminder(s)`);
            await sendExpoPushNotifications(messages);
        }

        return null;
    }
);

// ─────────────────────────────────────────────
// 5. Notify parents of chronic absence (5 consecutive absences)
// ─────────────────────────────────────────────
exports.onChronicAbsence = onDocumentUpdated(
    "students/{studentId}",
    async (event) => {
        const before = event.data.before.data();
        const after = event.data.after.data();

        const beforeAttendance = before.attendance || {};
        const afterAttendance = after.attendance || {};

        // Quick check: attendance map must have grown
        const beforeCount = Object.keys(beforeAttendance).length;
        const afterCount = Object.keys(afterAttendance).length;
        if (afterCount <= beforeCount) return null;

        // Helper: count consecutive recent absences
        const countConsecutiveAbsences = (attendance) => {
            const dates = Object.keys(attendance).sort().reverse(); // newest first
            let streak = 0;
            for (const date of dates) {
                if (attendance[date]?.status === "absent") {
                    streak++;
                } else {
                    break;
                }
            }
            return streak;
        };

        const beforeStreak = countConsecutiveAbsences(beforeAttendance);
        const afterStreak = countConsecutiveAbsences(afterAttendance);

        // Only fire when we cross the 5-absence threshold
        if (afterStreak < 5 || beforeStreak >= 5) return null;

        const studentName =
            `${after.firstName || ""} ${after.lastName || ""}`.trim() || "Your child";
        const familyCode = after.familyCode;

        if (!familyCode) {
            console.log("[onChronicAbsence] No familyCode on student, skipping");
            return null;
        }

        const title = "🚨 Attendance Alert";
        const body = `${studentName} has been absent for ${afterStreak} consecutive classes. Please reach out to the school if you have any concerns.`;

        // Find parent users with this familyCode
        const usersSnap = await db
            .collection("users")
            .where("familyCode", "==", familyCode)
            .where("type", "==", "parent")
            .get();

        const messages = [];
        usersSnap.forEach((userDoc) => {
            const userData = userDoc.data();
            const token = userData.expoPushToken;
            if (!token) return;

            // Respect notification preferences
            const prefs = userData.notificationPrefs || {};
            if (prefs.attendance === false) return;

            messages.push({
                to: token,
                sound: "default",
                title,
                body,
                data: {
                    screen: "ChildView",
                    params: { studentId: event.params.studentId },
                },
            });
        });

        if (messages.length) {
            console.log(
                `[onChronicAbsence] Sending ${messages.length} notification(s) for ${studentName} (${afterStreak} absences)`
            );
            await sendExpoPushNotifications(messages);
        }

        return null;
    }
);
