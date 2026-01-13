# Migration Scripts

This directory contains database migration scripts for the Markaz Al-Najah app.

## Scripts Overview

### 1. `migrateClassTeacherIds.js`
Converts class `teacherId` from email format to UID format.

**What it does:**
- Finds all classes with `teacherId` stored as email (contains `@`)
- Looks up the corresponding teacher's UID from the users collection
- Updates the class to use UID instead of email

**When to use:**
- After implementing UID-based Firebase security rules
- When you need to match teacherId with auth.uid in security rules

### 2. `reverseClassTeacherIds.js`
Reverses the migration, converting `teacherId` from UID back to email format.

**What it does:**
- Finds all classes with `teacherId` stored as UID (no `@`)
- Looks up the corresponding teacher's email from the users collection
- Updates the class to use email instead of UID

**When to use:**
- If you need to rollback the migration
- For debugging or testing purposes
- If reverting to email-based security rules

## Prerequisites

### 1. Install Dependencies
```bash
npm install firebase-admin
```

### 2. Get Firebase Service Account Key
1. Go to Firebase Console → Project Settings → Service Accounts
2. Click "Generate New Private Key"
3. Save the JSON file as `serviceAccountKey.json` in the project root
4. **IMPORTANT:** Never commit this file to git (it's in .gitignore)

### 3. Project Structure
```
MKz-App2.0-main/
├── scripts/
│   ├── migrateClassTeacherIds.js
│   ├── reverseClassTeacherIds.js
│   └── README.md
├── serviceAccountKey.json  (YOU NEED TO ADD THIS)
└── ...
```

## Usage

### Running the Forward Migration (Email → UID)
```bash
node scripts/migrateClassTeacherIds.js
```

**Expected output:**
```
🔄 Starting migration: Converting teacherId from email to UID...

📚 Found 5 classes to check

👨‍🏫 Teacher email -> UID mapping:
   teacher1@example.com -> abc123xyz
   teacher2@example.com -> def456uvw

✅ Updated class "Morning Class": teacher1@example.com -> abc123xyz
✅ Updated class "Afternoon Class": teacher2@example.com -> def456uvw
⏭️  Skipped class "Evening Class" (already using UID or no teacherId)

============================================================
✨ Migration Complete!
============================================================
✅ Updated: 2 classes
⏭️  Skipped: 3 classes (already correct)
⚠️  Errors: 0 classes (teacher not found)
============================================================
```

### Running the Reverse Migration (UID → Email)
```bash
node scripts/reverseClassTeacherIds.js
```

**Expected output:**
```
🔄 Starting reverse migration: Converting teacherId from UID to email...

📚 Found 5 classes to check

👨‍🏫 Teacher UID -> email mapping:
   abc123xyz -> teacher1@example.com
   def456uvw -> teacher2@example.com

✅ Reversed class "Morning Class": abc123xyz -> teacher1@example.com
✅ Reversed class "Afternoon Class": def456uvw -> teacher2@example.com
⏭️  Skipped class "Evening Class" (already using email or no teacherId)

============================================================
✨ Reverse Migration Complete!
============================================================
✅ Reversed: 2 classes
⏭️  Skipped: 3 classes (already correct)
⚠️  Errors: 0 classes (teacher not found)
============================================================
```

## Safety Features

Both scripts include:
- ✅ Dry-run output showing what will be updated
- ✅ Skip already-correct records
- ✅ Error handling for missing teachers
- ✅ Detailed logging of all changes
- ✅ Update timestamps for audit trail

## Troubleshooting

### Error: Cannot find module '../serviceAccountKey.json'
**Solution:** Download the service account key from Firebase Console and place it in the project root.

### Error: Permission denied
**Solution:** Ensure the service account has the necessary permissions in Firebase Console:
- Cloud Firestore → Read/Write access
- Authentication → User management access

### Warning: "No teacher found for email/UID"
**Reason:** The class references a teacher that doesn't exist in the users collection.
**Solution:**
1. Check if the teacher account was deleted
2. Manually update the class to assign a valid teacher
3. Or delete the class if it's no longer needed

## Best Practices

1. **Backup First:** Always backup your Firestore data before running migrations
2. **Test in Development:** Run the script on a test/staging database first
3. **Review Output:** Check the migration output carefully before proceeding
4. **Keep Service Key Safe:** Never commit `serviceAccountKey.json` to version control
5. **Update Security Rules:** After migration, update Firebase security rules to match the new format

## Firebase Security Rules

### When using UID format (after migrateClassTeacherIds.js):
```javascript
match /classes/{classId} {
  allow read: if request.auth.uid == resource.data.teacherId;
}
```

### When using email format (after reverseClassTeacherIds.js):
```javascript
match /classes/{classId} {
  allow read: if request.auth.token.email == resource.data.teacherId;
}
```

## Related Documentation

- [Firebase Admin SDK](https://firebase.google.com/docs/admin/setup)
- [Firestore Security Rules](https://firebase.google.com/docs/firestore/security/get-started)
- [Cloud Firestore Data Model](https://firebase.google.com/docs/firestore/data-model)
