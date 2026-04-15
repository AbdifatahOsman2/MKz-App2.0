// Firebase configuration and initialization
import { initializeApp, getApps, getApp } from "firebase/app";
import { Platform } from 'react-native';
import { getFirestore, doc, updateDoc, arrayUnion, arrayRemove, getDoc, Timestamp, serverTimestamp, deleteField, deleteDoc, writeBatch, collection, query, where, getDocs, addDoc, setDoc } from 'firebase/firestore';
import { deleteUser, createUserWithEmailAndPassword, updatePassword, signOut, initializeAuth, getReactNativePersistence, getAuth } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: "AIzaSyC1nAXz9qN3hj6cIyq1lyl3jzc96VDiKaU",
  authDomain: "mkz-auth.firebaseapp.com",
  projectId: "mkz-auth",
  storageBucket: "mkz-auth.appspot.com",
  messagingSenderId: "367788490328",
  appId: "1:367788490328:web:1dac407a2a3639ad0b942d",
  measurementId: "G-PS8DZ6W5JT"
};

const app = initializeApp(firebaseConfig);

// Platform-specific auth initialization
let auth;
let secondaryAuth; // Secondary auth for creating users without affecting main auth state

if (Platform.OS === 'web') {
  // Web-specific auth initialization
  auth = getAuth(app);

  // Create secondary app for user creation (doesn't affect main auth state)
  let secondaryApp;
  try {
    secondaryApp = getApps().find(a => a.name === 'secondary') || initializeApp(firebaseConfig, 'secondary');
  } catch (e) {
    secondaryApp = getApp('secondary');
  }
  secondaryAuth = getAuth(secondaryApp);
} else {
  // React Native specific auth initialization with AsyncStorage persistence
  // We must use initializeAuth for first initialization, getAuth for subsequent
  try {
    // First try to initialize with persistence (will fail if already initialized)
    auth = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage)
    });
  } catch (e) {
    // If already initialized, get existing instance
    auth = getAuth(app);
  }

  // Create secondary app for user creation (doesn't affect main auth state)
  let secondaryApp;
  try {
    secondaryApp = getApps().find(a => a.name === 'secondary') || initializeApp(firebaseConfig, 'secondary');
  } catch (e) {
    secondaryApp = getApp('secondary');
  }

  // Secondary auth with AsyncStorage persistence as well
  try {
    // First try to initialize with persistence
    secondaryAuth = initializeAuth(secondaryApp, {
      persistence: getReactNativePersistence(AsyncStorage)
    });
  } catch (e) {
    // If already initialized, get existing instance
    secondaryAuth = getAuth(secondaryApp);
  }
}

export { auth };
export const db = getFirestore(app);

// Generate secure random password
const generateSecurePassword = (length = 8) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};

// Classes functions
export async function createClass({ name, teacherId, ...meta }) {
  const docRef = await addDoc(collection(db, "classes"), {
    name,
    teacherId,
    ...meta,
  });
  return { id: docRef.id, name, ...meta };
}

export async function deleteClass(classId) {
  if (!classId) throw new Error('Class ID is required');
  try {
    await deleteDoc(doc(db, "classes", classId));
    return true;
  } catch (error) {
    throw error;
  }
}

export async function joinClassByCode({ joinCode, teacherId }) {
  const q = query(collection(db, "classes"), where("joinCode", "==", joinCode));
  const querySnapshot = await getDocs(q);
  if (querySnapshot.empty) throw new Error("Class not found");

  const classDoc = querySnapshot.docs[0];
  const classData = classDoc.data();

  // Check if teacher is already the primary owner
  if (classData.teacherId === teacherId) {
    throw new Error("You are already the owner of this class");
  }

  // Check if teacher is already in sharedWith
  if (classData.sharedWith && classData.sharedWith.includes(teacherId)) {
    throw new Error("You already have access to this class");
  }

  // Add teacher to sharedWith array
  await updateDoc(doc(db, "classes", classDoc.id), {
    sharedWith: arrayUnion(teacherId)
  });

  return { id: classDoc.id, ...classData };
}

// Update all students in a family
export const updateFamilyNameByCode = async (familyCode, newFamilyName) => {
  if (!familyCode || !newFamilyName) return;

  try {
    const q = query(
      collection(db, 'students'),
      where('familyCode', '==', familyCode)
    );
    const snapshot = await getDocs(q);

    // Using batch for atomic updates
    const batch = writeBatch(db);

    snapshot.docs.forEach((docSnap) => {
      const studentRef = doc(db, 'students', docSnap.id);
      batch.update(studentRef, {
        familyName: newFamilyName,
        updatedAt: serverTimestamp()
      });
    });

    await batch.commit();
    return true;
  } catch (error) {
    console.error('Error updating family name:', error);
    throw error;
  }
};

export async function getTeacherClasses(teacherId) {
  // Get classes where teacher is the primary owner
  const ownedQuery = query(collection(db, "classes"), where("teacherId", "==", teacherId));
  const ownedSnapshot = await getDocs(ownedQuery);
  const ownedClasses = ownedSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), isOwner: true }));

  // Get classes shared with this teacher
  const sharedQuery = query(collection(db, "classes"), where("sharedWith", "array-contains", teacherId));
  const sharedSnapshot = await getDocs(sharedQuery);
  const sharedClasses = sharedSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), isOwner: false }));

  // Combine and return unique classes
  const allClasses = [...ownedClasses, ...sharedClasses];
  return allClasses;
}

// Leave a shared class (remove teacher from sharedWith array)
export async function leaveSharedClass(classId, teacherId) {
  await updateDoc(doc(db, "classes", classId), {
    sharedWith: arrayRemove(teacherId)
  });
}

// Students functions
export const deleteUserAccount = async (user, userData) => {
  if (!user) throw new Error('No user provided for deletion');

  try {
    const batch = writeBatch(db);

    if (userData?.type === 'teacher' && userData?.email) {
      const classesRef = collection(db, 'classes');
      const classQuery = query(classesRef, where('teacherEmail', '==', userData.email));
      const classesSnapshot = await getDocs(classQuery);

      for (const classDoc of classesSnapshot.docs) {
        const classData = classDoc.data();

        if (classData.students && classData.students.length > 0) {
          for (const studentId of classData.students) {
            const studentRef = doc(db, 'students', studentId);
            batch.delete(studentRef);
          }
        }

        batch.delete(classDoc.ref);
      }
    }

    if (userData?.type === 'parent' && userData?.familyCode) {
      const studentsRef = collection(db, 'students');
      const studentQuery = query(studentsRef, where('familyCode', '==', userData.familyCode));
      const studentsSnapshot = await getDocs(studentQuery);

      for (const studentDoc of studentsSnapshot.docs) {
        const studentRef = doc(db, 'students', studentDoc.id);
        batch.update(studentRef, {
          familyCode: deleteField()
        });
      }
    }

    const userDocRef = doc(db, 'users', user.uid);
    batch.delete(userDocRef);

    await batch.commit();

    await deleteUser(user);

    return true;

  } catch (error) {
    throw error;
  }
};

const updateClassTimestamp = async (classId) => {
  if (!classId) return;

  try {
    const classRef = doc(db, 'classes', classId);
    await updateDoc(classRef, {
      lastUpdated: new Date().toISOString()
    });
  } catch (error) {
    // Error updating class timestamp
  }
};

const updateStudentTimestamp = async (studentId, classId = null) => {
  if (!studentId) return;

  try {
    const studentRef = doc(db, 'students', studentId);
    const studentDoc = await getDoc(studentRef);

    if (studentDoc.exists()) {
      await updateDoc(studentRef, {
        lastUpdated: new Date().toISOString()
      });

      const studentData = studentDoc.data();
      const studentClassId = classId || studentData?.classId;

      if (studentClassId) {
        await updateClassTimestamp(studentClassId);
      }
    }
  } catch (error) {
    // Error updating student timestamp
  }
};

export const updateStudentDetails = async (studentId, updates) => {
  try {
    const studentRef = doc(db, 'students', studentId);
    await updateDoc(studentRef, updates);
    await updateStudentTimestamp(studentId);
    return true;
  } catch (error) {
    throw error;
  }
};

export const deleteStudent = async (studentId, classId) => {
  try {
    // Use a batch operation for atomic deletion
    const batch = writeBatch(db);

    // Delete the student document
    const studentRef = doc(db, 'students', studentId);
    batch.delete(studentRef);

    // Remove student from class if classId is provided
    if (classId) {
      const classRef = doc(db, 'classes', classId);
      const classDoc = await getDoc(classRef);

      if (classDoc.exists()) {
        const currentStudents = classDoc.data().students || [];
        const updatedStudents = currentStudents.filter(id => id !== studentId);

        batch.update(classRef, {
          students: updatedStudents,
          lastUpdated: new Date().toISOString()
        });
      }
    }

    // If no classId provided, find and remove from all classes that might contain this student
    if (!classId) {
      const classesRef = collection(db, 'classes');
      const allClassesSnapshot = await getDocs(classesRef);

      for (const classDoc of allClassesSnapshot.docs) {
        const classData = classDoc.data();
        if (classData.students && classData.students.includes(studentId)) {
          const updatedStudents = classData.students.filter(id => id !== studentId);
          batch.update(classDoc.ref, {
            students: updatedStudents,
            lastUpdated: new Date().toISOString()
          });
        }
      }
    }

    // Delete associated behavior incidents
    const incidentsRef = collection(db, 'behaviorIncidents');
    const incidentsQuery = query(incidentsRef, where('studentId', '==', studentId));
    const incidentsSnapshot = await getDocs(incidentsQuery);

    incidentsSnapshot.docs.forEach((incidentDoc) => {
      batch.delete(incidentDoc.ref);
    });

    // Commit all changes atomically
    await batch.commit();

    return true;
  } catch (error) {
    throw error;
  }
};

export const updateStudentLessons = async (studentId, lessonData) => {
  try {
    const studentRef = doc(db, 'students', studentId);

    // Get current student data
    const studentSnap = await getDoc(studentRef);
    if (!studentSnap.exists()) {
      throw new Error('Student not found');
    }

    const currentData = studentSnap.data();
    const lessons = currentData.lessons || [];

    // Add new lesson to beginning of array (most recent first)
    lessons.unshift(lessonData);

    // Prepare update object
    const updateData = {
      lessons: lessons,
      updatedAt: serverTimestamp()
    };

    // If Arabic lesson Stage 5 is complete, update hasCompletedArabic flag
    if (lessonData.type === 'Arabic' &&
      lessonData.content?.arabicProgressLevel === 'Stage 5' &&
      lessonData.status === 'complete') {
      updateData.hasCompletedArabic = true;
    }

    // Update student document
    await updateDoc(studentRef, updateData);

    return true;
  } catch (error) {
    console.error('Error updating student lessons:', error);
    throw error;
  }
};

export const deleteStudentLesson = async (studentId, lesson) => {
  try {
    const studentRef = doc(db, 'students', studentId);
    await updateDoc(studentRef, {
      lessons: arrayRemove(lesson)
    });
    await updateStudentTimestamp(studentId);
    return true;
  } catch (error) {
    throw error;
  }
};

export const deleteAllStudentLessons = async (studentId) => {
  try {
    const studentRef = doc(db, 'students', studentId);
    await updateDoc(studentRef, {
      lessons: []
    });
    await updateStudentTimestamp(studentId);
    return true;
  } catch (error) {
    throw error;
  }
};

export const getStudentById = async (studentId) => {
  try {
    const studentRef = doc(db, 'students', studentId);
    const studentSnap = await getDoc(studentRef);

    if (studentSnap.exists()) {
      return { id: studentSnap.id, ...studentSnap.data() };
    } else {
      throw new Error('Student not found');
    }
  } catch (error) {
    throw error;
  }
};

export const updateStudentAttendance = async (studentId, dateStr, status, note = '') => {
  try {
    const studentRef = doc(db, 'students', studentId);
    const attendanceUpdate = {
      [`attendance.${dateStr}`]: {
        status,
        note,
        recordedAt: Timestamp.now()
      }
    };

    await updateDoc(studentRef, attendanceUpdate);
    await updateStudentTimestamp(studentId);
    return true;
  } catch (error) {
    throw error;
  }
};

export const deleteStudentAttendanceRecord = async (studentId, dateStr) => {
  try {
    const studentRef = doc(db, 'students', studentId);
    await updateDoc(studentRef, {
      [`attendance.${dateStr}`]: deleteField()
    });
    await updateStudentTimestamp(studentId);
    return true;
  } catch (error) {
    throw error;
  }
};

export const deleteAllStudentAttendance = async (studentId) => {
  try {
    const studentRef = doc(db, 'students', studentId);
    await updateDoc(studentRef, {
      attendance: {}
    });
    await updateStudentTimestamp(studentId);
    return true;
  } catch (error) {
    throw error;
  }
};

export const setStudentBehaviorRecord = async (studentId, dateStr, category, note) => {
  try {
    const studentRef = doc(db, 'students', studentId);
    const behaviorUpdate = {
      [`behavior.${dateStr}`]: {
        category,
        note,
        recordedAt: Timestamp.now()
      }
    };

    await updateDoc(studentRef, behaviorUpdate);
    await updateStudentTimestamp(studentId);
    return true;
  } catch (error) {
    throw error;
  }
};

export const updateStudentBehavior = async (studentId, dateStr, category, note) => {
  return setStudentBehaviorRecord(studentId, dateStr, category, note);
};

// Admin account creation function
export const createAdminAccount = async (email, password, adminData = {}) => {
  try {
    // Create Firebase Auth account
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // Create admin profile in Firestore
    const adminProfile = {
      uid: user.uid,
      email: email,
      type: 'admin',
      name: adminData.name || 'Admin User',
      phone: adminData.phone || '',
      madrasahName: adminData.madrasahName || 'Markaz Al-Najah',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      permissions: {
        canCreateTeachers: true,
        canManageClasses: true,
        canViewReports: true,
        canDeleteData: true,
        fullAccess: true
      }
    };

    // Save to Firestore
    await setDoc(doc(db, 'users', user.uid), adminProfile);

    return { user, profile: adminProfile };
  } catch (error) {
    throw error;
  }
};

export const deleteStudentBehaviorRecord = async (studentId, dateStr) => {
  try {
    const studentRef = doc(db, 'students', studentId);
    await updateDoc(studentRef, {
      [`behavior.${dateStr}`]: deleteField()
    });
    await updateStudentTimestamp(studentId);
    return true;
  } catch (error) {
    throw error;
  }
};

export const deleteAllStudentBehaviorRecords = async (studentId) => {
  try {
    const studentRef = doc(db, 'students', studentId);
    await updateDoc(studentRef, {
      behavior: {}
    });
    await updateStudentTimestamp(studentId);
    return true;
  } catch (error) {
    throw error;
  }
};

export const setTeacherCommentRecord = async (studentId, commentText, dateStr = null) => {
  try {
    const finalDateStr = dateStr || new Date().toISOString().split('T')[0];
    const studentRef = doc(db, 'students', studentId);
    const commentUpdate = {
      [`teacherComments.${finalDateStr}`]: {
        comment: commentText,
        recordedAt: Timestamp.now()
      }
    };

    await updateDoc(studentRef, commentUpdate);
    await updateStudentTimestamp(studentId);
    return true;
  } catch (error) {
    throw error;
  }
};

export const deleteTeacherCommentRecord = async (studentId, dateStr) => {
  try {
    const studentRef = doc(db, 'students', studentId);
    await updateDoc(studentRef, {
      [`teacherComments.${dateStr}`]: deleteField()
    });
    await updateStudentTimestamp(studentId);
    return true;
  } catch (error) {
    throw error;
  }
};

export const deleteAllTeacherComments = async (studentId) => {
  try {
    const studentRef = doc(db, 'students', studentId);
    await updateDoc(studentRef, {
      teacherComments: {}
    });
    await updateStudentTimestamp(studentId);
    return true;
  } catch (error) {
    throw error;
  }
};

export const updateSpecificLesson = async (studentId, targetLesson, updates) => {
  try {
    // Get current student data
    const currentStudent = await getStudentById(studentId);

    // Find and update the specific lesson
    const updatedLessons = currentStudent.lessons.map(lesson => {
      // Convert dates for comparison
      const lessonDate = lesson.date instanceof Date
        ? lesson.date.getTime()
        : new Date(lesson.date.seconds * 1000).getTime();

      const targetDate = targetLesson.date instanceof Date
        ? targetLesson.date.getTime()
        : new Date(targetLesson.date.seconds * 1000).getTime();

      // Compare content - handle both string and object content
      const contentMatch = typeof lesson.content === 'object' && typeof targetLesson.content === 'object'
        ? JSON.stringify(lesson.content) === JSON.stringify(targetLesson.content)
        : lesson.content === targetLesson.content;

      // Match by date, content, and type to find the exact lesson
      if (lessonDate === targetDate &&
        contentMatch &&
        lesson.type === targetLesson.type) {

        const updatedLesson = {
          ...lesson,
          ...updates
        };

        // If status is being updated, also update the content to reflect the new status
        // Only for legacy string content format
        if (updates.status && lesson.type === 'Quran' && typeof lesson.content === 'string') {
          const contentMatch = lesson.content.match(/^(.*)\((.+)\)$/);
          if (contentMatch) {
            const baseContent = contentMatch[1].trim();
            const statusMap = {
              'completed': 'passed',
              'pending': 'in progress',
              'needs help': 'needs help'
            };
            const contentStatus = statusMap[updates.status] || updates.status;
            updatedLesson.content = `${baseContent} (${contentStatus})`;
          }
        }

        return updatedLesson;
      }
      return lesson;
    });

    // Update the student document
    const studentRef = doc(db, 'students', studentId);
    await updateDoc(studentRef, {
      lessons: updatedLessons,
      lastUpdated: new Date().toISOString()
    });

    await updateStudentTimestamp(studentId);
    return true;
  } catch (error) {
    throw error;
  }
};

/**
 * Mark ALL pending homework lessons in a SINGLE read + write.
 * Avoids the stale-cache overwrite bug that occurs when calling
 * updateSpecificLesson in a loop (each call reads stale Firestore data).
 *
 * @param {string} studentId
 * @param {Array}  pendingLessons  - array of lesson objects with pending homework
 * @param {string} status          - 'completed' | 'needs_help'
 */
export const markAllPendingHomeworks = async (studentId, pendingLessons, status) => {
  try {
    // ONE read — get the current (latest) lessons array
    const studentRef = doc(db, 'students', studentId);
    const studentSnap = await getDoc(studentRef);
    if (!studentSnap.exists()) throw new Error('Student not found');

    const currentLessons = studentSnap.data().lessons || [];

    // Build a Set of unique keys for fast look-up
    // Key = "<date_ms>|<type>"  (date alone is enough since lessons are timestamped)
    const pendingKeys = new Set(
      pendingLessons.map(pl => {
        const ms = pl.date instanceof Date
          ? pl.date.getTime()
          : new Date(pl.date.seconds * 1000).getTime();
        return `${ms}|${pl.type}`;
      })
    );

    const homeworkUpdate = {
      status,
      ...(status === 'completed' && { completedAt: Timestamp.now() }),
    };

    // ONE pass — update every matched lesson
    const updatedLessons = currentLessons.map(lesson => {
      const ms = lesson.date instanceof Date
        ? lesson.date.getTime()
        : new Date(lesson.date.seconds * 1000).getTime();
      const key = `${ms}|${lesson.type}`;

      if (!pendingKeys.has(key)) return lesson;

      const updated = {
        ...lesson,
        homework: { ...lesson.homework, ...homeworkUpdate },
      };

      // Also flip the memorization status on the lesson itself
      if (status === 'completed' && lesson.type === 'Quran' && lesson.content) {
        updated.content = { ...lesson.content, memorization: 'passed' };
        updated.status = 'passed';
      }
      if (status === 'needs_help' && lesson.type === 'Quran' && lesson.content) {
        updated.content = { ...lesson.content, memorization: 'needs help' };
        updated.status = 'needs help';
      }

      return updated;
    });

    // ONE write — commit all changes atomically
    await updateDoc(studentRef, {
      lessons: updatedLessons,
      lastUpdated: new Date().toISOString(),
    });

    await updateStudentTimestamp(studentId);
    return true;
  } catch (error) {
    throw error;
  }
};

// Admin functions for system management
export const getAllTeachers = async () => {
  try {
    const q = query(collection(db, 'users'), where('type', '==', 'teacher'));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    return [];
  }
};

export const updateTeacherProfile = async (teacherId, data) => {
  try {
    const teacherRef = doc(db, 'users', teacherId);
    await updateDoc(teacherRef, data);
    return true;
  } catch (error) {
    throw error;
  }
};

export const deleteTeacher = async (teacherId) => {
  try {
    const teacherRef = doc(db, 'users', teacherId);
    await deleteDoc(teacherRef);
    return true;
  } catch (error) {
    throw error;
  }
};

export const getAllStudents = async () => {
  try {
    const querySnapshot = await getDocs(collection(db, 'students'));
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    return [];
  }
};

/**
 * Find students by parent phone number (digits-only comparison)
 * @param {string} phoneDigits - 10 digit phone number (digits only)
 * @returns {Array} Matching students with {name, familyCode, parentName}
 */
export const getStudentsByPhone = async (phoneDigits) => {
  try {
    const querySnapshot = await getDocs(collection(db, 'students'));
    const matches = [];
    querySnapshot.docs.forEach(doc => {
      const data = doc.data();
      const storedDigits = (data.parentPhone || '').replace(/\D/g, '');
      if (storedDigits === phoneDigits && phoneDigits.length >= 10) {
        matches.push({
          id: doc.id,
          name: data.name || `${data.firstName || ''} ${data.lastName || ''}`.trim(),
          familyCode: data.familyCode || '',
          parentName: data.parentName || '',
        });
      }
    });
    return matches;
  } catch (error) {
    console.error('[Firebase] Error querying students by phone:', error);
    return [];
  }
};

export const getAllClasses = async () => {
  try {
    const querySnapshot = await getDocs(collection(db, 'classes'));
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    return [];
  }
};

/**
 * One-time migration: update familyCode from last-4-digits to full phone digits.
 * Only updates students whose familyCode is 4 chars or fewer (old format).
 * Safe to run multiple times — already-migrated students are skipped.
 * @returns {{ migrated: number, skipped: number, errors: number }}
 */
export const migrateAllFamilyCodes = async () => {
  const results = { migrated: 0, skipped: 0, errors: 0 };
  try {
    const querySnapshot = await getDocs(collection(db, 'students'));
    const batch = writeBatch(db);
    let batchCount = 0;

    querySnapshot.docs.forEach(docSnap => {
      const data = docSnap.data();
      const currentCode = data.familyCode || '';
      const phoneDigits = (data.parentPhone || '').replace(/\D/g, '');

      // Only migrate if code is old format (≤4 chars) AND we have a valid phone
      if (currentCode.length <= 4 && phoneDigits.length >= 10) {
        batch.update(doc(db, 'students', docSnap.id), {
          familyCode: phoneDigits,
        });
        batchCount++;
        results.migrated++;
      } else {
        results.skipped++;
      }
    });

    if (batchCount > 0) {
      await batch.commit();
    }

    return results;
  } catch (error) {
    console.error('[Migration] Error migrating family codes:', error);
    results.errors++;
    return results;
  }
};

/**
 * Get all students for a specific class
 * @param {string} classId - Class ID
 * @returns {Array} Array of student objects
 */
export const getStudentsByClassId = async (classId) => {
  try {
    // Get the class document to find student IDs
    const classRef = doc(db, 'classes', classId);
    const classSnap = await getDoc(classRef);

    if (!classSnap.exists()) {
      return [];
    }

    const classData = classSnap.data();
    const studentIds = classData.students || [];

    if (studentIds.length === 0) {
      return [];
    }

    // OPTIMIZATION: Fetch all students in parallel instead of sequentially
    const studentPromises = studentIds.map(studentId => {
      const studentRef = doc(db, 'students', studentId);
      return getDoc(studentRef).catch(err => {
        console.error(`Error fetching student ${studentId}:`, err);
        return null; // Return null for failed fetches
      });
    });

    const studentSnaps = await Promise.all(studentPromises);

    // Filter out null values (failed fetches) and non-existent documents
    const students = studentSnaps
      .filter(snap => snap && snap.exists())
      .map(snap => ({ id: snap.id, ...snap.data() }));

    return students;
  } catch (error) {
    console.error('Error in getStudentsByClassId:', error);
    return [];
  }
};

// ==========================================
// PAYMENTS (Manual tracking)
// ==========================================

/**
 * Create a manual payment for a familyCode and period
 * @param {{ familyCode: string, period: string, amount: number, method?: string, note?: string, receivedBy?: string }} payment
 */
export const createPayment = async (payment) => {
  try {
    const payload = {
      familyCode: (payment.familyCode || '').toUpperCase(),
      period: payment.period, // YYYY-MM
      amount: Number(payment.amount) || 0,
      method: payment.method || 'cash',
      note: payment.note || '',
      receivedBy: payment.receivedBy || 'admin',
      receivedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const docRef = await addDoc(collection(db, 'payments'), payload);
    return { id: docRef.id, ...payload };
  } catch (error) {
    throw error;
  }
};

/**
 * Get payments for a given period (YYYY-MM). If familyCode provided, filter further.
 */
export const getPaymentsByPeriod = async (period, familyCode = null) => {
  try {
    let qRef = query(collection(db, 'payments'), where('period', '==', period));
    const snap = await getDocs(qRef);
    let items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (familyCode) {
      const code = familyCode.toUpperCase();
      items = items.filter(p => (p.familyCode || '').toUpperCase() === code);
    }
    return items;
  } catch (error) {
    return [];
  }
};

/**
 * Set or update a family's paid mark for a given period (YYYY-MM)
 * Uses deterministic document ID (familyCode_period) to ensure updates not duplicates
 */
export const setFamilyPaidMark = async ({ familyCode, period, paid = true, markedBy = 'admin' }) => {
  try {
    const normalizedFamilyCode = (familyCode || '').toUpperCase();
    const docId = `${normalizedFamilyCode}_${period}`;
    const payload = {
      familyCode: normalizedFamilyCode,
      period,
      paid: !!paid,
      markedAt: new Date().toISOString(),
      markedBy,
      updatedAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'familyPaidMarks', docId), payload, { merge: true });
    return { id: docId, ...payload };
  } catch (error) {
    throw error;
  }
};

/**
 * Get paid marks for a period. Returns array of { familyCode, paid, markedAt }
 */
export const getFamilyPaidMarks = async (period) => {
  try {
    const qRef = query(collection(db, 'familyPaidMarks'), where('period', '==', period));
    const snap = await getDocs(qRef);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    return [];
  }
};

/**
 * Get all payments for a family (optionally filtered by period). Newest first.
 */
export const getPaymentsByFamily = async (familyCode, period = null) => {
  try {
    let payments = [];
    if (period) {
      payments = await getPaymentsByPeriod(period, familyCode);
    } else {
      // Fetch all periods for this family by scanning payments collection (kept simple)
      const snap = await getDocs(collection(db, 'payments'));
      payments = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(p => (p.familyCode || '').toUpperCase() === (familyCode || '').toUpperCase());
    }
    payments.sort((a, b) => new Date(b.receivedAt || b.createdAt) - new Date(a.receivedAt || a.createdAt));
    return payments;
  } catch (error) {
    return [];
  }
};

export const createTeacherAccount = async (teacherData) => {
  try {
    // Generate a secure one-time password
    const tempPassword = teacherData.password || generateSecurePassword(8);

    // Create Firebase Auth user using SECONDARY auth (prevents admin logout)
    const userCredential = await createUserWithEmailAndPassword(secondaryAuth, teacherData.email, tempPassword);
    const user = userCredential.user;

    // Sign out from secondary auth immediately (cleanup)
    await signOut(secondaryAuth);

    // Create teacher profile in Firestore
    const teacherProfile = {
      uid: user.uid,
      email: teacherData.email,
      type: 'teacher',
      name: teacherData.name,
      phone: teacherData.phone || '',
      specialization: teacherData.specialization || '',
      qualifications: teacherData.qualifications || '',
      hireDate: teacherData.hireDate || new Date().toISOString().split('T')[0],
      emergencyContact: teacherData.emergencyContact || '',
      emergencyPhone: teacherData.emergencyPhone || '',
      address: teacherData.address || '',
      salary: teacherData.salary || '',
      status: 'active', // Always active on creation
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: 'admin', // Indicate this was created by admin
      firstLogin: true, // Flag to force password change on first login
      classes: [], // Array to track assigned classes
      performanceNotes: {} // Object to store performance evaluations
    };

    await setDoc(doc(db, 'users', user.uid), teacherProfile);

    return { user, profile: teacherProfile, tempPassword };
  } catch (error) {
    throw error;
  }
};

export const updateTeacherAccount = async (teacherId, teacherData) => {
  try {
    const teacherRef = doc(db, 'users', teacherId);
    const updateData = {
      ...teacherData,
      updatedAt: new Date().toISOString()
    };

    await updateDoc(teacherRef, updateData);
    return true;
  } catch (error) {
    throw error;
  }
};

/**
 * Update teacher password and mark firstLogin as false
 * @param {Object} user - Firebase Auth user object (currently logged in)
 * @param {string} newPassword - New password to set
 * @returns {boolean} Success status
 */
export const updateTeacherPassword = async (user, newPassword) => {
  try {
    // Update Firebase Auth password
    await updatePassword(user, newPassword);

    // Update Firestore to mark firstLogin as false
    const userRef = doc(db, 'users', user.uid);
    await updateDoc(userRef, {
      firstLogin: false,
      passwordChangedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    return true;
  } catch (error) {
    throw error;
  }
};

export const deleteTeacherAccount = async (teacherData) => {
  try {
    // Delete from Firestore
    await deleteDoc(doc(db, 'users', teacherData.uid));

    // Note: Deleting from Firebase Auth requires admin SDK on backend
    // For now, just mark as deleted in Firestore
    return true;
  } catch (error) {
    throw error;
  }
};

export const createClassRecord = async (classData) => {
  try {
    const newClass = {
      name: classData.name,
      description: classData.description || '',
      // Use expectedStudents as a suggestion, not a hard limit
      expectedStudents: parseInt(classData.expectedStudents || classData.capacity) || 20,
      // Keep capacity for backward compatibility but it's not enforced
      capacity: parseInt(classData.expectedStudents || classData.capacity) || 20,
      teacherId: classData.teacherId || '',
      schedule: classData.schedule || '',
      status: 'active', // Always active on creation
      students: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      joinCode: Math.random().toString(36).substring(2, 8).toUpperCase()
    };

    const docRef = await addDoc(collection(db, 'classes'), newClass);
    return { id: docRef.id, ...newClass };
  } catch (error) {
    throw error;
  }
};

export const updateClassRecord = async (classId, classData) => {
  try {
    const classRef = doc(db, 'classes', classId);
    // Use expectedStudents as the primary field, capacity for backward compatibility
    const expectedValue = parseInt(classData.expectedStudents || classData.capacity);
    const updateData = {
      ...classData,
      expectedStudents: expectedValue || undefined,
      capacity: expectedValue || undefined,
      updatedAt: new Date().toISOString()
    };

    await updateDoc(classRef, updateData);
    return true;
  } catch (error) {
    throw error;
  }
};

export const deleteClassRecord = async (classData) => {
  try {
    await deleteDoc(doc(db, 'classes', classData.id));
    return true;
  } catch (error) {
    throw error;
  }
};

export const createStudentRecord = async (studentData) => {
  try {
    const newStudent = {
      firstName: (studentData.firstName || '').trim(),
      lastName: (studentData.lastName || '').trim(),
      // Keep legacy 'name' for backward compatibility
      name: `${(studentData.firstName || '').trim()}${studentData.lastName ? ' ' : ''}${(studentData.lastName || '').trim()}` || (studentData.name || ''),
      age: parseInt(studentData.age) || 0,
      parentName: studentData.parentName || '',
      parentPhone: studentData.parentPhone || '',
      classId: studentData.classId || '',
      teacherId: studentData.teacherId || '', // Required for Firebase security rules
      studyType: studentData.studyType || 'Quran',
      schedule: studentData.schedule || 'morning',
      gender: studentData.gender || 'Male',
      status: 'active', // Always set new students as active
      lessons: [],
      attendance: {},
      behavior: {},
      quranProgress: {
        currentSurah: 1,
        currentAyah: 1,
        completedSurahs: []
      },
      arabicProgress: {
        basicLetters: 'notStarted',
        mixedBasicLetters: 'notStarted',
        harakatLetters: 'notStarted',
        mixedHarakatLetters: 'notStarted',
        tanweenLesson: 'notStarted',
        sukoonLesson: 'notStarted',
        continuedSukoon: 'notStarted',
        fathahWawSukoon: 'notStarted',
        fathahYaSukoon: 'notStarted',
        longVowels: 'notStarted',
        shortLongComparison: 'notStarted',
        shamsQamar: 'notStarted'
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      // Use passed familyCode (from phone) or generate random if not provided
      familyCode: studentData.familyCode || Math.random().toString(36).substring(2, 8).toUpperCase()
    };

    const docRef = await addDoc(collection(db, 'students'), newStudent);

    // Add student to class if classId is provided
    if (studentData.classId) {
      const classRef = doc(db, 'classes', studentData.classId);
      await updateDoc(classRef, {
        students: arrayUnion(docRef.id),
        updatedAt: new Date().toISOString()
      });
    }

    return { id: docRef.id, ...newStudent };
  } catch (error) {
    throw error;
  }
};

export const updateStudentRecord = async (studentId, studentData) => {
  try {
    const studentRef = doc(db, 'students', studentId);
    const updateData = {
      ...studentData,
      ...(studentData.firstName !== undefined ? { firstName: (studentData.firstName || '').trim() } : {}),
      ...(studentData.lastName !== undefined ? { lastName: (studentData.lastName || '').trim() } : {}),
      // Keep legacy 'name' in sync if either first/last provided
      ...(studentData.firstName !== undefined || studentData.lastName !== undefined
        ? {
          name: `${(studentData.firstName || '').trim()}${studentData.lastName ? ' ' : ''}${(studentData.lastName || '').trim()}`.trim()
        }
        : {}),
      ...(studentData.age !== undefined ? { age: parseInt(studentData.age) } : {}),
      updatedAt: new Date().toISOString()
    };

    await updateDoc(studentRef, updateData);
    await updateStudentTimestamp(studentId);
    return true;
  } catch (error) {
    throw error;
  }
};

export const deleteStudentRecord = async (studentData) => {
  try {
    // Remove student from class if they belong to one
    if (studentData.classId) {
      const classRef = doc(db, 'classes', studentData.classId);
      await updateDoc(classRef, {
        students: arrayRemove(studentData.id),
        updatedAt: new Date().toISOString()
      });
    }

    // Delete associated behavior incidents
    const incidentsRef = collection(db, 'behaviorIncidents');
    const incidentsQuery = query(incidentsRef, where('studentId', '==', studentData.id));
    const incidentsSnapshot = await getDocs(incidentsQuery);

    // We can use a batch here for the incidents + student delete
    const batch = writeBatch(db);
    incidentsSnapshot.docs.forEach((incidentDoc) => {
      batch.delete(incidentDoc.ref);
    });

    // Delete student document
    batch.delete(doc(db, 'students', studentData.id));

    await batch.commit();

    return true;
  } catch (error) {
    throw error;
  }
};

// Enhanced teacher management functions
export const getTeacherById = async (teacherId) => {
  try {
    const teacherRef = doc(db, 'users', teacherId);
    const teacherSnap = await getDoc(teacherRef);

    if (teacherSnap.exists()) {
      return { id: teacherSnap.id, ...teacherSnap.data() };
    } else {
      throw new Error('Teacher not found');
    }
  } catch (error) {
    throw error;
  }
};

export const assignTeacherToClass = async (teacherId, classId) => {
  try {
    const batch = writeBatch(db);

    // Update teacher's classes array
    const teacherRef = doc(db, 'users', teacherId);
    batch.update(teacherRef, {
      classes: arrayUnion(classId),
      updatedAt: new Date().toISOString()
    });

    // Update class's teacherId
    const classRef = doc(db, 'classes', classId);
    batch.update(classRef, {
      teacherId: teacherId,
      updatedAt: new Date().toISOString()
    });

    await batch.commit();
    return true;
  } catch (error) {
    throw error;
  }
};

export const removeTeacherFromClass = async (teacherId, classId) => {
  try {
    const batch = writeBatch(db);

    // Remove class from teacher's classes array
    const teacherRef = doc(db, 'users', teacherId);
    batch.update(teacherRef, {
      classes: arrayRemove(classId),
      updatedAt: new Date().toISOString()
    });

    // Remove teacherId from class
    const classRef = doc(db, 'classes', classId);
    batch.update(classRef, {
      teacherId: '',
      updatedAt: new Date().toISOString()
    });

    await batch.commit();
    return true;
  } catch (error) {
    throw error;
  }
};

export const addTeacherPerformanceNote = async (teacherId, note, rating = null) => {
  try {
    const teacherRef = doc(db, 'users', teacherId);
    const dateStr = new Date().toISOString().split('T')[0];

    const performanceUpdate = {
      [`performanceNotes.${dateStr}`]: {
        note,
        rating,
        recordedAt: new Date().toISOString(),
        recordedBy: 'admin' // Could be dynamic based on current user
      }
    };

    await updateDoc(teacherRef, performanceUpdate);
    return true;
  } catch (error) {
    throw error;
  }
};

export const getTeacherStatistics = async (teacherId) => {
  try {
    // Get teacher data
    const teacher = await getTeacherById(teacherId);

    // Get teacher's classes
    const teacherClasses = await getTeacherClasses(teacherId);

    // Calculate statistics
    let totalStudents = 0;
    for (const classItem of teacherClasses) {
      totalStudents += classItem.students ? classItem.students.length : 0;
    }

    return {
      totalClasses: teacherClasses.length,
      totalStudents,
      averageStudentsPerClass: teacherClasses.length > 0 ? Math.round(totalStudents / teacherClasses.length) : 0,
      hireDate: teacher.hireDate,
      status: teacher.status,
      lastUpdated: teacher.updatedAt
    };
  } catch (error) {
    throw error;
  }
};

// ==========================================
// ANNOUNCEMENTS FUNCTIONS
// ==========================================

/**
 * Create a new announcement
 * @param {Object} announcementData - { title, message, audience, createdBy, priority }
 * @returns {Object} Created announcement with ID
 */
export const createAnnouncement = async (announcementData) => {
  try {
    const newAnnouncement = {
      title: announcementData.title,
      message: announcementData.message,
      audience: announcementData.audience || 'teachers', // 'teachers', 'parents', 'both'
      priority: announcementData.priority || 'normal', // 'normal', 'high', 'urgent'
      createdBy: announcementData.createdBy || 'admin',
      createdAt: new Date().toISOString(),
      read: false,
      readBy: [] // Array of user IDs who have read this
    };

    const docRef = await addDoc(collection(db, 'announcements'), newAnnouncement);
    return { id: docRef.id, ...newAnnouncement };
  } catch (error) {
    throw error;
  }
};

/**
 * Get all announcements (optionally filtered by audience)
 * @param {string} audience - Filter by audience ('teachers', 'parents', or null for all)
 * @returns {Array} Array of announcements
 */
export const getAllAnnouncements = async (audience = null) => {
  try {
    let q;
    if (audience) {
      // Include announcements targeted at specific audience, 'both', or 'all'
      q = query(
        collection(db, 'announcements'),
        where('audience', 'in', [audience, 'both', 'all'])
      );
    } else {
      q = collection(db, 'announcements');
    }

    const querySnapshot = await getDocs(q);
    const announcements = querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    // Sort by creation date (newest first)
    announcements.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return announcements;
  } catch (error) {
    console.error('[getAllAnnouncements] Error fetching announcements:', error);
    return [];
  }
};

/**
 * Get recent announcements (last N announcements)
 * @param {number} limit - Number of announcements to fetch
 * @param {string} audience - Filter by audience
 * @returns {Array} Array of recent announcements
 */
export const getRecentAnnouncements = async (limit = 5, audience = null) => {
  try {
    const allAnnouncements = await getAllAnnouncements(audience);
    return allAnnouncements.slice(0, limit);
  } catch (error) {
    return [];
  }
};

/**
 * Delete an announcement
 * @param {string} announcementId - ID of announcement to delete
 */
export const deleteAnnouncement = async (announcementId) => {
  try {
    await deleteDoc(doc(db, 'announcements', announcementId));
    return true;
  } catch (error) {
    throw error;
  }
};

/**
 * Mark announcement as read by a user
 * @param {string} announcementId - ID of announcement
 * @param {string} userId - ID of user who read it
 */
export const markAnnouncementAsRead = async (announcementId, userId) => {
  try {
    const announcementRef = doc(db, 'announcements', announcementId);
    await updateDoc(announcementRef, {
      readBy: arrayUnion(userId)
    });
    return true;
  } catch (error) {
    throw error;
  }
};

/**
 * Get unread announcements count for a user
 * @param {string} userId - User ID
 * @param {string} audience - User's audience type
 * @returns {number} Count of unread announcements
 */
export const getUnreadAnnouncementsCount = async (userId, audience = 'teachers') => {
  try {
    const announcements = await getAllAnnouncements(audience);
    const unread = announcements.filter(ann => !ann.readBy?.includes(userId));
    return unread.length;
  } catch (error) {
    return 0;
  }
};

// ==========================================
// BEHAVIOR TRACKING SYSTEM
// ==========================================

/**
 * Default behavior categories with max points
 */
export const DEFAULT_BEHAVIOR_CATEGORIES = [
  { name: 'fighting', label: 'Fighting', maxPoints: 25, type: 'major', enabled: true, order: 1 },
  { name: 'disrespect', label: 'Disrespect Teacher', maxPoints: 20, type: 'major', enabled: true, order: 2 },
  { name: 'bad_language', label: 'Bad Language', maxPoints: 20, type: 'major', enabled: true, order: 3 },
  { name: 'phone', label: 'Using Phone', maxPoints: 10, type: 'moderate', enabled: true, order: 4 },
  { name: 'talking', label: 'Conversations/Talking', maxPoints: 10, type: 'moderate', enabled: true, order: 5 },
  { name: 'homework', label: 'Incomplete Homework', maxPoints: 10, type: 'moderate', enabled: true, order: 6 },
  { name: 'absent', label: 'Absent', maxPoints: 10, type: 'moderate', enabled: true, order: 7 },
  { name: 'no_book', label: 'No Kitaab/Book', maxPoints: 5, type: 'minor', enabled: true, order: 8 },
  { name: 'other', label: 'Other', maxPoints: 100, type: 'other', enabled: true, order: 9 }
];

/**
 * Get behavior status based on score
 * @param {number} score - Current behavior score (0-100)
 * @returns {string} Status: 'excellent', 'good', 'needs_improvement', 'suspended'
 */
export const getBehaviorStatus = (score) => {
  if (score >= 85) return 'excellent';
  if (score >= 70) return 'good';
  if (score >= 51) return 'needs_improvement';
  return 'suspended';
};

/**
 * Get current month in YYYY-MM format
 */
export const getCurrentBehaviorMonth = () => {
  return new Date().toISOString().slice(0, 7);
};

/**
 * Seed default behavior categories if collection is empty
 */
export const seedBehaviorCategories = async () => {
  try {
    const categoriesRef = collection(db, 'behaviorCategories');
    const snapshot = await getDocs(categoriesRef);

    if (snapshot.empty) {
      const batch = writeBatch(db);

      for (const category of DEFAULT_BEHAVIOR_CATEGORIES) {
        const docRef = doc(categoriesRef, category.name);
        batch.set(docRef, {
          ...category,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
      }

      await batch.commit();
      return true;
    }

    return false; // Already seeded
  } catch (error) {
    throw error;
  }
};

/**
 * Get all behavior categories (enabled only by default)
 * @param {boolean} includeDisabled - Include disabled categories
 * @returns {Array} Array of behavior categories
 */
export const getBehaviorCategories = async (includeDisabled = false) => {
  try {
    // First ensure categories are seeded
    await seedBehaviorCategories();

    const categoriesRef = collection(db, 'behaviorCategories');
    const snapshot = await getDocs(categoriesRef);

    let categories = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    if (!includeDisabled) {
      categories = categories.filter(c => c.enabled);
    }

    // Sort by order
    categories.sort((a, b) => (a.order || 0) - (b.order || 0));

    return categories;
  } catch (error) {
    return DEFAULT_BEHAVIOR_CATEGORIES;
  }
};

/**
 * Update a behavior category (admin only)
 * @param {string} categoryId - Category ID (name)
 * @param {Object} data - Updated data { maxPoints, enabled, label }
 */
export const updateBehaviorCategory = async (categoryId, data) => {
  try {
    const categoryRef = doc(db, 'behaviorCategories', categoryId);
    await updateDoc(categoryRef, {
      ...data,
      updatedAt: new Date().toISOString()
    });
    return true;
  } catch (error) {
    throw error;
  }
};

/**
 * Calculate behavior score from incidents
 * @param {Array} incidents - Array of incidents for the month
 * @returns {number} Score (100 - total deductions, min 0)
 */
export const calculateBehaviorScore = (incidents) => {
  const totalDeductions = incidents.reduce((sum, incident) => sum + (incident.pointsDeducted || 0), 0);
  return Math.max(0, 100 - totalDeductions);
};

/**
 * Create a new behavior incident and update student score
 * @param {Object} incident - Incident data
 * @returns {Object} Created incident with ID
 */
export const createBehaviorIncident = async (incident) => {
  try {
    const currentMonth = getCurrentBehaviorMonth();

    // Validate points don't exceed category max (except 'other')
    if (incident.category !== 'other') {
      const categories = await getBehaviorCategories();
      const category = categories.find(c => c.name === incident.category);
      if (category && incident.pointsDeducted > category.maxPoints) {
        throw new Error(`Points cannot exceed ${category.maxPoints} for ${category.label}`);
      }
    }

    const newIncident = {
      studentId: incident.studentId,
      teacherId: incident.teacherId,
      teacherName: incident.teacherName || '',
      classId: incident.classId || '',
      category: incident.category,
      categoryLabel: incident.categoryLabel || incident.category,
      pointsDeducted: Number(incident.pointsDeducted) || 0,
      description: incident.description || '',
      month: currentMonth,
      createdAt: new Date().toISOString()
    };

    // Create incident
    const docRef = await addDoc(collection(db, 'behaviorIncidents'), newIncident);

    // Get all incidents for this month to recalculate score
    const monthIncidents = await getStudentIncidents(incident.studentId, currentMonth);
    const newScore = calculateBehaviorScore([...monthIncidents, newIncident]);
    const newStatus = getBehaviorStatus(newScore);

    // Update student's behavior score
    const studentRef = doc(db, 'students', incident.studentId);
    await updateDoc(studentRef, {
      behaviorScore: newScore,
      behaviorStatus: newStatus,
      behaviorMonth: currentMonth,
      lastBehaviorUpdate: new Date().toISOString()
    });

    return { id: docRef.id, ...newIncident, newScore, newStatus };
  } catch (error) {
    throw error;
  }
};

/**
 * Get incidents for a student in a specific month
 * @param {string} studentId - Student ID
 * @param {string} month - Month in YYYY-MM format (optional, defaults to current)
 * @returns {Array} Array of incidents
 */
export const getStudentIncidents = async (studentId, month = null) => {
  try {
    const targetMonth = month || getCurrentBehaviorMonth();

    const q = query(
      collection(db, 'behaviorIncidents'),
      where('studentId', '==', studentId),
      where('month', '==', targetMonth)
    );

    const snapshot = await getDocs(q);
    const incidents = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    // Sort by date (newest first)
    incidents.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return incidents;
  } catch (error) {
    return [];
  }
};

/**
 * Get behavior summary for a student
 * @param {string} studentId - Student ID
 * @param {string} month - Month in YYYY-MM format (optional)
 * @returns {Object} Summary with score, status, breakdown
 */
export const getStudentBehaviorSummary = async (studentId, month = null) => {
  try {
    const targetMonth = month || getCurrentBehaviorMonth();
    const incidents = await getStudentIncidents(studentId, targetMonth);

    // Calculate breakdown by category
    const breakdown = {};
    incidents.forEach(incident => {
      const cat = incident.category;
      if (!breakdown[cat]) {
        breakdown[cat] = {
          label: incident.categoryLabel || cat,
          count: 0,
          totalPoints: 0
        };
      }
      breakdown[cat].count += 1;
      breakdown[cat].totalPoints += incident.pointsDeducted || 0;
    });

    const score = calculateBehaviorScore(incidents);
    const status = getBehaviorStatus(score);

    // Get student data for suspension info
    const student = await getStudentById(studentId);

    return {
      studentId,
      month: targetMonth,
      score,
      status,
      totalIncidents: incidents.length,
      totalDeductions: 100 - score,
      breakdown,
      suspendedUntil: student.suspendedUntil || null,
      incidents
    };
  } catch (error) {
    return {
      studentId,
      score: 100,
      status: 'excellent',
      totalIncidents: 0,
      totalDeductions: 0,
      breakdown: {},
      incidents: []
    };
  }
};

/**
 * Set or clear suspension for a student
 * @param {string} studentId - Student ID
 * @param {Date|string|null} suspendUntil - Suspension end date or null to clear
 */
export const setSuspension = async (studentId, suspendUntil) => {
  try {
    const studentRef = doc(db, 'students', studentId);

    const updateData = {
      suspendedUntil: suspendUntil ? (typeof suspendUntil === 'string' ? suspendUntil : suspendUntil.toISOString()) : null,
      behaviorStatus: suspendUntil ? 'suspended' : getBehaviorStatus(100),
      updatedAt: new Date().toISOString()
    };

    await updateDoc(studentRef, updateData);
    return true;
  } catch (error) {
    throw error;
  }
};

/**
 * Check and reset behavior score if new month
 * Call this when loading student data
 * @param {string} studentId - Student ID
 * @returns {boolean} True if reset was performed
 */
export const checkAndResetBehaviorScore = async (studentId) => {
  try {
    const currentMonth = getCurrentBehaviorMonth();
    const student = await getStudentById(studentId);

    // If behaviorMonth doesn't exist or is different from current month
    if (!student.behaviorMonth || student.behaviorMonth !== currentMonth) {
      const studentRef = doc(db, 'students', studentId);
      await updateDoc(studentRef, {
        behaviorScore: 100,
        behaviorStatus: 'excellent',
        behaviorMonth: currentMonth,
        lastBehaviorReset: new Date().toISOString()
      });

      return true;
    }

    return false;
  } catch (error) {
    return false;
  }
};

/**
 * Admin: Reset all students' behavior scores (manual monthly reset)
 */
export const adminResetAllBehavior = async () => {
  try {
    const currentMonth = getCurrentBehaviorMonth();
    const students = await getAllStudents();
    const batch = writeBatch(db);

    for (const student of students) {
      const studentRef = doc(db, 'students', student.id);
      batch.update(studentRef, {
        behaviorScore: 100,
        behaviorStatus: 'excellent',
        behaviorMonth: currentMonth,
        lastBehaviorReset: new Date().toISOString()
      });
    }

    await batch.commit();
    return { resetCount: students.length, month: currentMonth };
  } catch (error) {
    throw error;
  }
};

/**
 * Admin: Set all students to active status
 * This updates all students in the database to have status: 'active'
 */
export const adminSetAllStudentsActive = async () => {
  try {
    const students = await getAllStudents();
    const batch = writeBatch(db);
    let updatedCount = 0;

    for (const student of students) {
      // Only update if not already active
      if (student.status !== 'active') {
        const studentRef = doc(db, 'students', student.id);
        batch.update(studentRef, {
          status: 'active',
          updatedAt: new Date().toISOString()
        });
        updatedCount++;
      }
    }

    if (updatedCount > 0) {
      await batch.commit();
    }

    return {
      totalStudents: students.length,
      updatedCount,
      message: updatedCount > 0
        ? `${updatedCount} student(s) set to active`
        : 'All students were already active'
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Admin: Cleanup student studyType values
 * Fixes any students that have studyType stored as an object instead of a string
 * Also normalizes casing to 'Quran' or 'Arabic'
 */
export const cleanupStudentStudyTypes = async () => {
  try {
    const students = await getAllStudents();
    const batch = writeBatch(db);
    let fixedCount = 0;

    for (const student of students) {
      let needsUpdate = false;
      let newStudyType = student.studyType;

      // Check if studyType is an object and extract the value
      if (typeof student.studyType === 'object' && student.studyType !== null) {
        newStudyType = student.studyType.value || student.studyType.label || 'Quran';
        needsUpdate = true;
      }

      // Normalize casing if it's a string
      if (typeof newStudyType === 'string') {
        const normalized = newStudyType.charAt(0).toUpperCase() + newStudyType.slice(1).toLowerCase();
        // Ensure it's one of the valid values
        if (normalized !== 'Quran' && normalized !== 'Arabic' && normalized !== 'Both') {
          newStudyType = 'Quran'; // Default to Quran if invalid
          needsUpdate = true;
        } else if (newStudyType !== normalized) {
          newStudyType = normalized;
          needsUpdate = true;
        }
      }

      if (needsUpdate) {
        const studentRef = doc(db, 'students', student.id);
        batch.update(studentRef, {
          studyType: newStudyType,
          updatedAt: new Date().toISOString()
        });
        fixedCount++;
      }
    }

    if (fixedCount > 0) {
      await batch.commit();
    }

    return {
      totalStudents: students.length,
      fixedCount,
      message: fixedCount > 0
        ? `Fixed studyType for ${fixedCount} student(s)`
        : 'All students have valid studyType values'
    };
  } catch (error) {
    console.error('Error cleaning up studyTypes:', error);
    throw error;
  }
};

/**
 * Admin: Override a student's behavior score
 * @param {string} studentId - Student ID
 * @param {number} newScore - New score (0-100)
 * @param {string} reason - Reason for override
 */
export const adminOverrideScore = async (studentId, newScore, reason = '') => {
  try {
    const score = Math.max(0, Math.min(100, Number(newScore)));
    const status = getBehaviorStatus(score);
    const currentMonth = getCurrentBehaviorMonth();

    const studentRef = doc(db, 'students', studentId);
    await updateDoc(studentRef, {
      behaviorScore: score,
      behaviorStatus: status,
      behaviorMonth: currentMonth,
      lastBehaviorUpdate: new Date().toISOString()
    });

    // Log the override as a special incident
    await addDoc(collection(db, 'behaviorIncidents'), {
      studentId,
      teacherId: 'admin',
      teacherName: 'Admin Override',
      category: 'admin_override',
      categoryLabel: 'Admin Score Override',
      pointsDeducted: 0,
      description: `Score manually set to ${score}. Reason: ${reason || 'No reason provided'}`,
      month: currentMonth,
      isOverride: true,
      newScore: score,
      createdAt: new Date().toISOString()
    });

    return { studentId, newScore: score, status };
  } catch (error) {
    throw error;
  }
};

/**
 * Delete a behavior incident and recalculate score
 * @param {string} incidentId - Incident ID
 * @param {string} studentId - Student ID (for recalculation)
 */
export const deleteBehaviorIncident = async (incidentId, studentId) => {
  try {
    // Delete the incident
    await deleteDoc(doc(db, 'behaviorIncidents', incidentId));

    // Recalculate score
    const currentMonth = getCurrentBehaviorMonth();
    const incidents = await getStudentIncidents(studentId, currentMonth);
    const newScore = calculateBehaviorScore(incidents);
    const newStatus = getBehaviorStatus(newScore);

    // Update student score
    const studentRef = doc(db, 'students', studentId);
    await updateDoc(studentRef, {
      behaviorScore: newScore,
      behaviorStatus: newStatus,
      lastBehaviorUpdate: new Date().toISOString()
    });

    return { newScore, newStatus };
  } catch (error) {
    throw error;
  }
};

/**
 * Get behavior summary for an entire class
 * @param {string} classId - Class ID
 * @returns {Object} Class behavior summary
 */
export const getClassBehaviorSummary = async (classId) => {
  try {
    const currentMonth = getCurrentBehaviorMonth();

    // Get class data
    const classRef = doc(db, 'classes', classId);
    const classSnap = await getDoc(classRef);

    if (!classSnap.exists()) {
      throw new Error('Class not found');
    }

    const classData = classSnap.data();
    const studentIds = classData.students || [];

    if (studentIds.length === 0) {
      return {
        classId,
        className: classData.name,
        totalStudents: 0,
        averageScore: 100,
        suspendedCount: 0,
        needsImprovementCount: 0,
        excellentCount: 0,
        students: []
      };
    }

    // Get all students' behavior data
    const studentSummaries = [];
    let totalScore = 0;
    let suspendedCount = 0;
    let needsImprovementCount = 0;
    let excellentCount = 0;

    for (const studentId of studentIds) {
      try {
        const student = await getStudentById(studentId);

        // Check for monthly reset
        await checkAndResetBehaviorScore(studentId);

        const score = student.behaviorScore ?? 100;
        const status = student.behaviorStatus || getBehaviorStatus(score);

        totalScore += score;

        if (status === 'suspended') suspendedCount++;
        else if (status === 'needs_improvement') needsImprovementCount++;
        else if (status === 'excellent') excellentCount++;

        studentSummaries.push({
          id: studentId,
          name: student.name || `${student.firstName} ${student.lastName}`.trim(),
          score,
          status,
          suspendedUntil: student.suspendedUntil
        });
      } catch (e) {
        // Skip invalid students
      }
    }

    // Sort by score (lowest first to highlight problems)
    studentSummaries.sort((a, b) => a.score - b.score);

    return {
      classId,
      className: classData.name,
      month: currentMonth,
      totalStudents: studentSummaries.length,
      averageScore: studentSummaries.length > 0 ? Math.round(totalScore / studentSummaries.length) : 100,
      suspendedCount,
      needsImprovementCount,
      excellentCount,
      goodCount: studentSummaries.length - suspendedCount - needsImprovementCount - excellentCount,
      students: studentSummaries
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Get school-wide behavior statistics (for admin dashboard)
 */
export const getSchoolBehaviorStats = async () => {
  try {
    const currentMonth = getCurrentBehaviorMonth();
    const students = await getAllStudents();

    let totalScore = 0;
    let suspendedCount = 0;
    let needsImprovementCount = 0;
    let excellentCount = 0;
    let goodCount = 0;

    const suspendedStudents = [];

    for (const student of students) {
      const score = student.behaviorScore ?? 100;
      const status = student.behaviorStatus || getBehaviorStatus(score);

      totalScore += score;

      if (status === 'suspended') {
        suspendedCount++;
        suspendedStudents.push({
          id: student.id,
          name: student.name || `${student.firstName} ${student.lastName}`.trim(),
          score,
          suspendedUntil: student.suspendedUntil,
          classId: student.classId
        });
      } else if (status === 'needs_improvement') {
        needsImprovementCount++;
      } else if (status === 'excellent') {
        excellentCount++;
      } else {
        goodCount++;
      }
    }

    return {
      month: currentMonth,
      totalStudents: students.length,
      averageScore: students.length > 0 ? Math.round(totalScore / students.length) : 100,
      suspendedCount,
      needsImprovementCount,
      goodCount,
      excellentCount,
      suspendedStudents
    };
  } catch (error) {
    return {
      totalStudents: 0,
      averageScore: 100,
      suspendedCount: 0,
      suspendedStudents: []
    };
  }
}; 