#!/usr/bin/env node

/**
 * CRITICAL: Student Data Cleanup Script (Web SDK Version)
 * 
 * This script will permanently delete:
 * - All student lessons (Quran & Arabic progress)
 * - All behavior incidents and scores
 * - Student homework assignments
 * - Student notes
 * 
 * Attendance records will be PRESERVED.
 * 
 * USE WITH EXTREME CAUTION!
 * This operation cannot be undone.
 */

const readline = require('readline');
const fs = require('fs');
const path = require('path');

// Import Firebase from the existing project setup
const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, doc, updateDoc, deleteDoc, writeBatch } = require('firebase/firestore');
const { getAuth, signInWithEmailAndPassword } = require('firebase/auth');

// Initialize readline for user input
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

// Firebase configuration (from your existing app)
const firebaseConfig = {
    apiKey: "AIzaSyC1nAXz9qN3hj6cIyq1lyl3jzc96VDiKaU",
    authDomain: "mkz-auth.firebaseapp.com",
    projectId: "mkz-auth",
    storageBucket: "mkz-auth.appspot.com",
    messagingSenderId: "367788490328",
    appId: "1:367788490328:web:1dac407a2a3639ad0b942d"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// ANSI color codes for terminal output
const colors = {
    reset: '\x1b[0m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
    white: '\x1b[37m',
    bold: '\x1b[1m'
};

// Helper function to ask questions
function ask(question) {
    return new Promise((resolve) => {
        rl.question(question, (answer) => {
            resolve(answer);
        });
    });
}

// Display warning banner
function displayWarning() {
    console.log('\n');
    console.log(colors.red + colors.bold + '╔═══════════════════════════════════════════════════════════════╗' + colors.reset);
    console.log(colors.red + colors.bold + '║                                                               ║' + colors.reset);
    console.log(colors.red + colors.bold + '║          ⚠️  CRITICAL DATABASE CLEANUP OPERATION ⚠️           ║' + colors.reset);
    console.log(colors.red + colors.bold + '║                                                               ║' + colors.reset);
    console.log(colors.red + colors.bold + '╚═══════════════════════════════════════════════════════════════╝' + colors.reset);
    console.log('\n');
    console.log(colors.yellow + 'This script will PERMANENTLY DELETE the following data:' + colors.reset);
    console.log(colors.red + '  • All student lessons (Quran & Arabic progress)' + colors.reset);
    console.log(colors.red + '  • All behavior incidents and scores' + colors.reset);
    console.log(colors.red + '  • All homework assignments' + colors.reset);
    console.log(colors.red + '  • All student notes' + colors.reset);
    console.log('\n');
    console.log(colors.green + 'Attendance records will be PRESERVED.' + colors.reset);
    console.log('\n');
    console.log(colors.bold + 'Student profiles, classes, and teachers will NOT be deleted.' + colors.reset);
    console.log('\n');
}

// Authenticate admin user
async function authenticateAdmin() {
    console.log(colors.cyan + '\n🔐 Admin Authentication Required\n' + colors.reset);
    console.log(colors.yellow + 'Please log in with an ADMIN account to proceed.\n' + colors.reset);

    const email = await ask('Admin Email: ');
    const password = await ask('Admin Password: ');

    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);

        // Verify the user is an admin by checking Firestore
        const userDoc = await getDocs(collection(db, 'users'));
        const adminUser = userDoc.docs.find(doc =>
            doc.data().email === email && doc.data().type === 'admin'
        );

        if (!adminUser) {
            throw new Error('User is not an admin. This operation requires admin privileges.');
        }

        console.log(colors.green + '\n✓ Authenticated as admin: ' + email + colors.reset);
        return userCredential.user;
    } catch (error) {
        console.error(colors.red + '\n❌ Authentication failed: ' + error.message + colors.reset);
        throw error;
    }
}

// Count documents before deletion
async function countDocuments() {
    console.log(colors.cyan + '\n📊 Scanning database...\n' + colors.reset);

    const counts = {
        students: 0,
        lessons: 0,
        behaviorIncidents: 0,
        studentsWithData: 0
    };

    try {
        // Count students
        const studentsSnapshot = await getDocs(collection(db, 'students'));
        counts.students = studentsSnapshot.size;

        // Count lessons and data per student
        studentsSnapshot.docs.forEach(doc => {
            const studentData = doc.data();
            let hasData = false;

            // Count lessons
            if (studentData.lessons && studentData.lessons.length > 0) {
                counts.lessons += studentData.lessons.length;
                hasData = true;
            }

            if (hasData) {
                counts.studentsWithData++;
            }
        });

        // Count behavior incidents
        const incidentsSnapshot = await getDocs(collection(db, 'behaviorIncidents'));
        counts.behaviorIncidents = incidentsSnapshot.size;

        return counts;
    } catch (error) {
        console.error(colors.red + 'Error counting documents:' + colors.reset, error);
        throw error;
    }
}

// Display data summary
function displaySummary(counts) {
    console.log(colors.bold + '📋 Data Summary:' + colors.reset);
    console.log(colors.white + '  Total Students: ' + colors.cyan + counts.students + colors.reset);
    console.log(colors.white + '  Students with data: ' + colors.yellow + counts.studentsWithData + colors.reset);
    console.log(colors.white + '  Lesson records: ' + colors.magenta + counts.lessons + colors.reset);
    console.log(colors.white + '  Behavior incidents: ' + colors.red + counts.behaviorIncidents + colors.reset);
    console.log('\n');
}

// Clear student data
async function clearAllStudentData() {
    console.log(colors.green + '\n🔄 Starting cleanup process...\n' + colors.reset);

    const results = {
        studentsUpdated: 0,
        lessonsCleared: 0,
        behaviorIncidentsDeleted: 0,
        errors: []
    };

    try {
        // Step 1: Clear student data (lessons, attendance, behavior scores, homework, notes)
        console.log(colors.cyan + '📝 Clearing student records...' + colors.reset);
        const studentsSnapshot = await getDocs(collection(db, 'students'));

        // Process in batches to avoid hitting Firestore limits
        const BATCH_SIZE = 500;
        let currentBatch = writeBatch(db);
        let operationCount = 0;

        for (const docSnapshot of studentsSnapshot.docs) {
            const studentData = docSnapshot.data();
            const updateData = {};

            // Track what we're clearing
            if (studentData.lessons && studentData.lessons.length > 0) {
                results.lessonsCleared += studentData.lessons.length;
                updateData.lessons = [];
            }

            // NOTE: Attendance is intentionally preserved - do not clear it

            // Reset behavior score to default
            updateData.behaviorScore = 100;

            // Clear homework
            updateData.homework = {};

            // Clear notes
            updateData.notes = '';

            // Clear Quran progress fields
            updateData.currentSurah = '';
            updateData.currentAyah = '';
            updateData.memorizationLevel = '';

            // Clear Arabic progress fields
            updateData.arabicLevel = '';
            updateData.arabicProgress = {};

            // Add to batch
            currentBatch.update(doc(db, 'students', docSnapshot.id), updateData);
            operationCount++;
            results.studentsUpdated++;

            // Commit batch if we hit the limit
            if (operationCount >= BATCH_SIZE) {
                await currentBatch.commit();
                console.log(colors.green + `  ✓ Processed ${results.studentsUpdated} students...` + colors.reset);
                currentBatch = writeBatch(db);
                operationCount = 0;
            }
        }

        // Commit remaining updates
        if (operationCount > 0) {
            await currentBatch.commit();
        }

        console.log(colors.green + `  ✓ Updated ${results.studentsUpdated} students` + colors.reset);

        // Step 2: Delete all behavior incidents
        console.log(colors.cyan + '\n🚨 Deleting behavior incidents...' + colors.reset);
        const incidentsSnapshot = await getDocs(collection(db, 'behaviorIncidents'));

        if (incidentsSnapshot.size > 0) {
            let deleteBatch = writeBatch(db);
            let deleteCount = 0;

            for (const docSnapshot of incidentsSnapshot.docs) {
                deleteBatch.delete(doc(db, 'behaviorIncidents', docSnapshot.id));
                deleteCount++;
                results.behaviorIncidentsDeleted++;

                if (deleteCount >= BATCH_SIZE) {
                    await deleteBatch.commit();
                    console.log(colors.green + `  ✓ Deleted ${results.behaviorIncidentsDeleted} incidents...` + colors.reset);
                    deleteBatch = writeBatch(db);
                    deleteCount = 0;
                }
            }

            if (deleteCount > 0) {
                await deleteBatch.commit();
            }
        }

        console.log(colors.green + `  ✓ Deleted ${results.behaviorIncidentsDeleted} behavior incidents` + colors.reset);

        return results;

    } catch (error) {
        console.error(colors.red + '\n❌ Error during cleanup:' + colors.reset, error);
        results.errors.push(error.message);
        throw error;
    }
}

// Create backup log
function createBackupLog(counts, results) {
    const logData = {
        timestamp: new Date().toISOString(),
        operation: 'STUDENT_DATA_CLEANUP',
        beforeCounts: counts,
        results: results,
        success: results.errors.length === 0
    };

    const logDir = path.join(__dirname, 'logs');
    if (!fs.existsSync(logDir)) {
        fs.mkdirSync(logDir, { recursive: true });
    }

    const logFile = path.join(logDir, `cleanup_${Date.now()}.json`);
    fs.writeFileSync(logFile, JSON.stringify(logData, null, 2));

    console.log(colors.green + '\n📄 Cleanup log saved to:' + colors.reset);
    console.log(colors.cyan + `   ${logFile}` + colors.reset);
}

// Main execution
async function main() {
    try {
        displayWarning();

        // Authenticate admin
        await authenticateAdmin();

        // First confirmation
        const confirm1 = await ask(colors.yellow + '\nAre you absolutely sure you want to proceed? (yes/no): ' + colors.reset);
        if (confirm1.toLowerCase() !== 'yes') {
            console.log(colors.green + '\n✓ Operation cancelled. No data was deleted.' + colors.reset);
            rl.close();
            process.exit(0);
        }

        // Count and display data
        const counts = await countDocuments();
        displaySummary(counts);

        // Second confirmation with exact count
        console.log(colors.red + colors.bold + 'This will affect ' + counts.studentsWithData + ' students and delete ' +
            (counts.lessons + counts.behaviorIncidents) + ' total records.' + colors.reset);
        const confirm2 = await ask(colors.yellow + '\nType "DELETE ALL DATA" to confirm: ' + colors.reset);

        if (confirm2 !== 'DELETE ALL DATA') {
            console.log(colors.green + '\n✓ Operation cancelled. No data was deleted.' + colors.reset);
            rl.close();
            process.exit(0);
        }

        // Third and final confirmation
        const confirm3 = await ask(colors.red + colors.bold + '\nFINAL WARNING: This cannot be undone. Type "CONFIRM" to proceed: ' + colors.reset);

        if (confirm3 !== 'CONFIRM') {
            console.log(colors.green + '\n✓ Operation cancelled. No data was deleted.' + colors.reset);
            rl.close();
            process.exit(0);
        }

        // Execute cleanup
        console.log(colors.yellow + '\n⏳ Executing cleanup...' + colors.reset);
        const results = await clearAllStudentData();

        // Display results
        console.log(colors.green + colors.bold + '\n✅ Cleanup completed successfully!\n' + colors.reset);
        console.log(colors.white + '📊 Results:' + colors.reset);
        console.log(colors.green + `  ✓ Students updated: ${results.studentsUpdated}` + colors.reset);
        console.log(colors.green + `  ✓ Lessons cleared: ${results.lessonsCleared}` + colors.reset);
        console.log(colors.green + `  ✓ Behavior incidents deleted: ${results.behaviorIncidentsDeleted}` + colors.reset);
        console.log(colors.cyan + `  ℹ️  Attendance records preserved (not deleted)` + colors.reset);

        if (results.errors.length > 0) {
            console.log(colors.red + `  ⚠️  Errors: ${results.errors.length}` + colors.reset);
        }

        // Create backup log
        createBackupLog(counts, results);

        console.log(colors.green + '\n🎉 All student data has been cleared. Students now have a fresh start!' + colors.reset);
        console.log('\n');

    } catch (error) {
        console.error(colors.red + '\n💥 Fatal error:' + colors.reset, error.message);
        process.exit(1);
    } finally {
        rl.close();
        process.exit(0);
    }
}

// Run the script
main();
