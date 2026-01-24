# 🚨 QUICK START: Clear Student Academic Data

## What This Does
Permanently deletes lessons and behavior data from ALL students.

**Attendance records are PRESERVED.**

## ⚠️ WARNING
**This CANNOT be undone!** Student profiles and attendance stay, but academic progress is deleted.

---

## How to Run

### Step 1: Run the script

```bash
npm run clear-student-data
```

### Step 2: Login with admin credentials

The script will ask for your **admin email and password**.

### Step 3: Follow the prompts

The script will ask you to confirm **3 times** before deleting anything:

1. Type: `yes`
2. Type: `DELETE ALL DATA`
3. Type: `CONFIRM`

---

## What Gets Deleted

✅ **Deleted:**
- Lessons (Quran & Arabic)
- Behavior incidents
- Behavior scores (reset to 100)
- Homework
- Notes
- Progress tracking

❌ **Kept:**
- Student profiles
- **Attendance records**
- Classes
- Teachers
- Announcements

---

## After Running

Check the log file created in:
```
scripts/logs/cleanup_[timestamp].json
```

---

## Need Help?

See full documentation: `scripts/README.md`
