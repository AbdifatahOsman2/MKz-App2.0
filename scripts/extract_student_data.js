const admin = require('firebase-admin');
const fs = require('fs');

const serviceAccount = require('../serviceAccountKey.json');

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

// Helper to convert Firestore dates to ISO strings for MongoDB
const convertDate = (date) => {
    if (!date) return null;
    if (date._seconds) {
        return new Date(date._seconds * 1000).toISOString();
    }
    if (date.toDate) {
        return date.toDate().toISOString();
    }
    return new Date(date).toISOString(); // Handle potential string/number dates
};

// Helper to convert map to array
const mapToArray = (mapObj) => {
    if (!mapObj) return [];
    return Object.entries(mapObj).map(([key, value]) => ({
        ...value,
        date: key, // Assuming key is a date string or ID
        recordedAt: convertDate(value.recordedAt) // Convert internal timestamps
    }));
};

const extractData = async () => {
    try {
        console.log('Starting data extraction (excluding attendance)...');

        // 1. Fetch all classes to map class IDs to names if needed
        const classesSnapshot = await db.collection('classes').get();
        const classesMap = {};
        classesSnapshot.forEach(doc => {
            classesMap[doc.id] = doc.data();
        });
        console.log(`Fetched ${Object.keys(classesMap).length} classes.`);

        // 2. Fetch all students
        const studentsSnapshot = await db.collection('students').get();
        const students = [];

        studentsSnapshot.forEach(doc => {
            const data = doc.data();

            // Transform data to match MongoDB schema
            const student = {
                firebaseId: doc.id,
                firstName: data.firstName,
                lastName: data.lastName,
                age: Number(data.age),
                gender: data.gender,

                contactInfo: {
                    parentName: data.parentName,
                    phone: data.parentPhone,
                    familyCode: data.familyCode,
                    familyName: data.familyName
                },

                status: data.status || 'active',
                suspendedUntil: convertDate(data.suspendedUntil),

                studyProgram: {
                    type: data.studyType,
                    schedule: data.schedule,
                    classId: data.classId,
                    className: classesMap[data.classId]?.name || data.className || 'Unassigned',
                    hasCompletedArabic: data.hasCompletedArabic || false
                },

                // attendance: mapToArray(data.attendance), // REMOVED as per user request

                behavior: mapToArray(data.behavior).map(b => ({
                    ...b,
                    date: b.date,
                    category: b.category,
                    note: b.note,
                    recordedAt: b.recordedAt
                })),

                teacherComments: mapToArray(data.teacherComments).map(c => ({
                    date: c.date,
                    comment: c.comment,
                    recordedAt: c.recordedAt
                })),

                lessons: (data.lessons || []).map(l => ({
                    type: l.type,
                    date: convertDate(l.date),
                    status: l.status,
                    content: l.content, // Keep raw content object for flexibility
                    teacherId: l.teacherId
                })),

                quranProgress: {
                    currentSurah: data.quranProgress?.currentSurah,
                    currentAyah: data.quranProgress?.currentAyah,
                    completedSurahs: data.quranProgress?.completedSurahs || [],
                    memorizedPortions: data.quranMemorization || []
                },

                arabicProgress: data.arabicProgress || {},

                meta: {
                    createdAt: convertDate(data.createdAt),
                    updatedAt: convertDate(data.updatedAt),
                    lastUpdated: convertDate(data.lastUpdated)
                }
            };

            students.push(student);
        });

        console.log(`Processed ${students.length} students.`);

        // 3. Write to JSON file
        fs.writeFileSync('student_data_export.json', JSON.stringify(students, null, 2));
        console.log('Data successfully exported to student_data_export.json');

    } catch (error) {
        console.error('Error extracting data:', error);
    } finally {
        // Process exits automatically after script finishes
    }
};

extractData();
