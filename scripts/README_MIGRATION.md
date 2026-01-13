# Class Teacher ID Migration

This script converts `teacherId` fields in your classes from email addresses to UIDs.

## Prerequisites

1. **Download Firebase Service Account Key:**
   - Go to [Firebase Console](https://console.firebase.google.com/)
   - Select your project
   - Go to **Project Settings** (gear icon) → **Service Accounts**
   - Click **"Generate New Private Key"**
   - Save the JSON file as `serviceAccountKey.json` in the project root
   - **IMPORTANT:** Add this file to `.gitignore` - never commit it!

2. **Install firebase-admin:**
   ```bash
   npm install firebase-admin
   ```

## Running the Migration

1. Make sure `serviceAccountKey.json` is in the project root
2. Run the script:
   ```bash
   node scripts/migrateClassTeacherIds.js
   ```

## What It Does

The script will:
1. ✅ Find all classes with `teacherId` as email addresses
2. ✅ Look up the corresponding UID for each teacher email
3. ✅ Update the `teacherId` field to use the UID
4. ✅ Skip classes already using UIDs
5. ✅ Report any errors (e.g., email not found in users collection)

## Example Output

```
🔄 Starting migration: Converting teacherId from email to UID...

📚 Found 3 classes to check

👨‍🏫 Teacher email -> UID mapping:
   abdifatahosman205@gmail.com -> ISXg9VWRufavGkEoeOQef6MCrS03
   teacher@email.com -> vTjm2PxkHbSp...

✅ Updated class "Advanced Quran Studies": abdifatahosman205@gmail.com -> ISXg9VWRufavGkEoeOQef6MCrS03
✅ Updated class "Beginner Arabic": abdifatahosman205@gmail.com -> ISXg9VWRufavGkEoeOQef6MCrS03
⏭️  Skipped class "Intermediate Quran" (already using UID)

============================================================
✨ Migration Complete!
============================================================
✅ Updated: 2 classes
⏭️  Skipped: 1 classes (already correct)
⚠️  Errors: 0 classes (teacher not found)
============================================================
```

## After Migration

1. Test teacher login: `abdifatahosman205@gmail.com` should now see their classes
2. The script can be run multiple times safely (it skips already-migrated classes)
3. Keep the script for reference, but you won't need it again

## Troubleshooting

**Error: "No teacher found for email"**
- The class has a `teacherId` email that doesn't exist in the `users` collection
- Check Firebase Console to verify the teacher account exists

**Error: "Cannot find module 'firebase-admin'"**
- Run: `npm install firebase-admin`

**Error: "serviceAccountKey.json not found"**
- Download the service account key from Firebase Console (see Prerequisites)
