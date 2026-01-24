# Database Cleanup Scripts

This directory contains critical database maintenance scripts for Alrahma Academy.

## ⚠️ CRITICAL WARNING

These scripts perform **IRREVERSIBLE** database operations. Always verify:
1. You're connected to the correct Firebase project
2. You have a recent backup (if needed)
3. You understand exactly what will be deleted

---

## Clear Student Data Script

**File:** `clearStudentData.js`

### What It Does

This script permanently deletes all academic and behavioral data from student records while preserving the student profiles themselves. Specifically:

✅ **What Gets Deleted:**
- All lesson records (Quran & Arabic progress)
- All attendance records
- All behavior incidents
- Behavior scores (reset to 100)
- Homework assignments
- Student notes
- Current Surah/Ayah progress
- Arabic level and progress data

❌ **What Is Preserved:**
- Student profiles (name, class, family code, etc.)
- Teacher accounts
- Class records
- Announcements
- Family payment records

### When to Use This

Use this script when you want to:
- Start a fresh academic year/term
- Clear all historical data for students
- Reset all progress tracking
- Clean up test data

**DO NOT USE** if you want to preserve any lesson or attendance history.

---

## Prerequisites

### 1. Install Dependencies

Ensure you have `firebase-admin` installed:

```bash
npm install
```

### 2. Firebase Authentication

You need to authenticate with Firebase using one of these methods:

#### Option A: Service Account (Recommended for Production)

1. Go to Firebase Console → Project Settings → Service Accounts
2. Click "Generate New Private Key"
3. Save the JSON file as `serviceAccountKey.json` in the project root
4. Set environment variable:
   ```bash
   export GOOGLE_APPLICATION_CREDENTIALS="./serviceAccountKey.json"
   ```

#### Option B: Application Default Credentials (Development)

```bash
# Login with your Google account
gcloud auth application-default login
```

---

## How to Run

### Method 1: NPM Script (Recommended)

```bash
npm run clear-student-data
```

### Method 2: Direct Execution

```bash
node scripts/clearStudentData.js
```

### Method 3: Make it executable

```bash
chmod +x scripts/clearStudentData.js
./scripts/clearStudentData.js
```

---

## What Happens When You Run It

1. **Warning Display** - Shows a red warning banner
2. **Data Scan** - Counts all records that will be affected
3. **First Confirmation** - Type "yes" to continue
4. **Data Summary** - Shows exactly how many records will be deleted
5. **Second Confirmation** - Type "DELETE ALL DATA"
6. **Final Confirmation** - Type "CONFIRM"
7. **Execution** - Performs the cleanup with progress updates
8. **Results** - Displays summary and creates a log file

### Sample Output

```
╔═══════════════════════════════════════════════════════════════╗
║                                                               ║
║          ⚠️  CRITICAL DATABASE CLEANUP OPERATION ⚠️           ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝

This script will PERMANENTLY DELETE the following data:
  • All student lessons (Quran & Arabic progress)
  • All attendance records
  • All behavior incidents and scores
  • All homework assignments
  • All student notes

📊 Scanning database...

📋 Data Summary:
  Total Students: 45
  Students with data: 42
  Lesson records: 387
  Attendance records: 1,203
  Behavior incidents: 23

This will affect 42 students and delete 1,613 total records.

Type "DELETE ALL DATA" to confirm: 
```

---

## Safety Features

### Multiple Confirmations
- **3 separate confirmations** required before any data is deleted
- Must type exact phrases (case-sensitive)
- Easy to cancel at any point

### Progress Tracking
- Shows real-time progress during deletion
- Processes data in batches to avoid timeouts
- Handles large datasets efficiently

### Automatic Logging
- Creates a detailed JSON log of every operation
- Logs saved to `scripts/logs/` directory
- Includes timestamps and full results summary

### Error Handling
- Graceful error handling with detailed messages
- Partial failures won't corrupt data
- Can be safely re-run if interrupted

---

## Log Files

After each run, a log file is created at:
```
scripts/logs/cleanup_[timestamp].json
```

### Log File Contents

```json
{
  "timestamp": "2026-01-23T22:37:00.000Z",
  "operation": "STUDENT_DATA_CLEANUP",
  "beforeCounts": {
    "students": 45,
    "lessons": 387,
    "attendance": 1203,
    "behaviorIncidents": 23,
    "studentsWithData": 42
  },
  "results": {
    "studentsUpdated": 42,
    "lessonsCleared": 387,
    "attendanceCleared": 1203,
    "behaviorIncidentsDeleted": 23,
    "errors": []
  },
  "success": true
}
```

---

## Troubleshooting

### "Permission Denied" Error

**Problem:** Firebase authentication failed

**Solution:**
```bash
# Check if you're logged in
gcloud auth application-default login

# Or set service account key
export GOOGLE_APPLICATION_CREDENTIALS="./serviceAccountKey.json"
```

### "Firestore Batch Size Exceeded"

**Problem:** Too many operations in a single batch

**Solution:** The script automatically handles this. If you see this error, the script will split operations into smaller batches.

### Script Hangs or Times Out

**Problem:** Large dataset taking too long

**Solution:** 
- The script processes in batches automatically
- If interrupted, you can safely re-run it
- Already cleared data won't be processed again

---

## Best Practices

### Before Running

1. ✅ **Verify Firebase Project**
   ```bash
   # Check which project you're connected to
   firebase projects:list
   ```

2. ✅ **Test in Development First**
   - Run on a dev/staging environment first
   - Verify the results are as expected

3. ✅ **Notify Stakeholders**
   - Inform teachers and admins
   - Schedule during off-hours

4. ✅ **Check Logs Directory Exists**
   ```bash
   mkdir -p scripts/logs
   ```

### After Running

1. ✅ **Review Log File**
   - Verify expected number of records deleted
   - Check for any errors

2. ✅ **Spot Check Database**
   - Open Firebase Console
   - Verify a few student records are clean

3. ✅ **Test App Functionality**
   - Login as different user types
   - Verify app works as expected

---

## Emergency Rollback

### If You Need to Undo

❌ **There is NO automatic undo.**

If you accidentally run this script, your only options are:

1. **Restored from Backup**
   - If you have a Firestore backup, restore from it
   - Contact Firebase support for backup restoration

2. **Manual Recovery**
   - If data is recent, check if there's a cached version
   - Not reliable for complete recovery

**Prevention is key:** Always double-check before confirming!

---

## Support

For issues or questions:
1. Check the log files in `scripts/logs/`
2. Review error messages carefully
3. Verify Firebase authentication
4. Check Firestore security rules

---

## Script Modifications

If you need to customize what gets cleared:

1. **Open** `clearStudentData.js`
2. **Find** the `clearAllStudentData()` function
3. **Modify** the `updateData` object to include/exclude fields
4. **Test** on a single student first

**Common modifications:**
- Keep attendance, clear only lessons
- Keep behavior, clear only academic data
- Clear data for specific date range only

---

*Last Updated: January 23, 2026*
