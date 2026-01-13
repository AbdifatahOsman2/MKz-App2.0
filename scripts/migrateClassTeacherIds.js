/**
 * One-time migration script to convert class teacherId from email to UID
 *
 * Run this once to fix existing classes:
 * node scripts/migrateClassTeacherIds.js
 */

const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json'); // You'll need to download this from Firebase Console

// Initialize Firebase Admin
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function migrateTeacherIds() {
  console.log('🔄 Starting migration: Converting teacherId from email to UID...\n');

  try {
    // Step 1: Get all classes
    const classesSnapshot = await db.collection('classes').get();
    console.log(`📚 Found ${classesSnapshot.size} classes to check\n`);

    // Step 2: Get all teacher users to map email -> UID
    const teachersSnapshot = await db.collection('users')
      .where('type', '==', 'teacher')
      .get();

    const emailToUidMap = {};
    teachersSnapshot.forEach(doc => {
      const data = doc.data();
      if (data.email) {
        emailToUidMap[data.email.toLowerCase()] = doc.id;
      }
    });

    console.log('👨‍🏫 Teacher email -> UID mapping:');
    Object.entries(emailToUidMap).forEach(([email, uid]) => {
      console.log(`   ${email} -> ${uid}`);
    });
    console.log();

    // Step 3: Update classes
    let updatedCount = 0;
    let skippedCount = 0;
    let errorCount = 0;

    for (const classDoc of classesSnapshot.docs) {
      const classData = classDoc.data();
      const currentTeacherId = classData.teacherId;

      // Check if teacherId looks like an email (contains @)
      if (currentTeacherId && currentTeacherId.includes('@')) {
        const uid = emailToUidMap[currentTeacherId.toLowerCase()];

        if (uid) {
          // Update to UID
          await classDoc.ref.update({
            teacherId: uid,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
          });
          console.log(`✅ Updated class "${classData.name}": ${currentTeacherId} -> ${uid}`);
          updatedCount++;
        } else {
          console.log(`⚠️  No teacher found for email: ${currentTeacherId} in class "${classData.name}"`);
          errorCount++;
        }
      } else {
        console.log(`⏭️  Skipped class "${classData.name}" (already using UID or no teacherId)`);
        skippedCount++;
      }
    }

    console.log('\n' + '='.repeat(60));
    console.log('✨ Migration Complete!');
    console.log('='.repeat(60));
    console.log(`✅ Updated: ${updatedCount} classes`);
    console.log(`⏭️  Skipped: ${skippedCount} classes (already correct)`);
    console.log(`⚠️  Errors: ${errorCount} classes (teacher not found)`);
    console.log('='.repeat(60));

  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }

  process.exit(0);
}

// Run migration
migrateTeacherIds();
