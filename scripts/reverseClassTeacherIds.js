/**
 * Reverse migration script to convert class teacherId from UID back to email
 *
 * This script reverses the changes made by migrateClassTeacherIds.js
 * Run this to restore teacherId fields to email format:
 * node scripts/reverseClassTeacherIds.js
 */

const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json'); // You'll need to download this from Firebase Console

// Initialize Firebase Admin
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function reverseTeacherIds() {
  console.log('🔄 Starting reverse migration: Converting teacherId from UID to email...\n');

  try {
    // Step 1: Get all classes
    const classesSnapshot = await db.collection('classes').get();
    console.log(`📚 Found ${classesSnapshot.size} classes to check\n`);

    // Step 2: Get all teacher users to map UID -> email
    const teachersSnapshot = await db.collection('users')
      .where('type', '==', 'teacher')
      .get();

    const uidToEmailMap = {};
    teachersSnapshot.forEach(doc => {
      const data = doc.data();
      if (data.email) {
        uidToEmailMap[doc.id] = data.email;
      }
    });

    console.log('👨‍🏫 Teacher UID -> email mapping:');
    Object.entries(uidToEmailMap).forEach(([uid, email]) => {
      console.log(`   ${uid} -> ${email}`);
    });
    console.log();

    // Step 3: Update classes
    let updatedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    for (const classDoc of classesSnapshot.docs) {
      const classData = classDoc.data();
      const currentTeacherId = classData.teacherId;

      // Check if teacherId looks like a UID (doesn't contain @)
      if (currentTeacherId && !currentTeacherId.includes('@')) {
        const email = uidToEmailMap[currentTeacherId];

        if (email) {
          // Update to email
          await classDoc.ref.update({
            teacherId: email,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          });
          console.log(`✅ Reversed class "${classData.name}": ${currentTeacherId} -> ${email}`);
          updatedCount++;
        } else {
          console.log(`⚠️  No teacher found for UID: ${currentTeacherId} in class "${classData.name}"`);
          errorCount++;
        }
      } else {
        console.log(`⏭️  Skipped class "${classData.name}" (already using email or no teacherId)`);
        skippedCount++;
      }
    }

    console.log('\n' + '='.repeat(60));
    console.log('✨ Reverse Migration Complete!');
    console.log('='.repeat(60));
    console.log(`✅ Reversed: ${updatedCount} classes`);
    console.log(`⏭️  Skipped: ${skippedCount} classes (already correct)`);
    console.log(`⚠️  Errors: ${errorCount} classes (teacher not found)`);
    console.log('='.repeat(60));

  } catch (error) {
    console.error('❌ Reverse migration failed:', error);
    process.exit(1);
  }

  process.exit(0);
}

// Run reverse migration
reverseTeacherIds();
