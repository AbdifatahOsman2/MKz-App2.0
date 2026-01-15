# REBUILD BLUEPRINT - Markaz Al-Najah App

> This document serves as the architectural blueprint for the UI/UX revamp.
> Generated: January 9, 2026
> Last UI Version: 2.1.1

---

## 1. PROJECT IDENTITY

### Expo/EAS Configuration
| Property | Value |
|----------|-------|
| App Name | Markaz Al-Najah |
| Slug | `mkz` |
| Version | 2.1.1 |
| EAS Project ID | `d9f1aad1-1d7e-4c7d-a4c5-a7e89e2aa602` |
| EAS Owner | `hygalac` |
| Runtime Version | 2.1.1 |
| Updates URL | `https://u.expo.dev/16b53029-08fb-4d52-9373-d9cd3059c432` |

### iOS Configuration
| Property | Value |
|----------|-------|
| Bundle Identifier | `com.abdifatah.mkz` |
| Build Number | 2 |
| Apple Team ID | `YTYH5B54ZJ` |
| ASC App ID | `6739194717` |
| Apple ID | `abdifatahosman205@gmail.com` |
| Supports Tablet | Yes |
| Background Modes | remote-notification |

### Android Configuration
| Property | Value |
|----------|-------|
| Edge-to-Edge | Enabled |
| Adaptive Icon BG | #ffffff |

---

## 2. FIREBASE ARCHITECTURE

### Connection Details
| Property | Value |
|----------|-------|
| Initialization File | `/firebase/index.js` |
| Firebase Project ID | `mkz-auth` |
| Auth Domain | `mkz-auth.firebaseapp.com` |
| Storage Bucket | `mkz-auth.appspot.com` |
| Messaging Sender ID | `367788490328` |
| App ID | `1:367788490328:web:1dac407a2a3639ad0b942d` |
| Measurement ID | `G-PS8DZ6W5JT` |
| API Key | `AIzaSyC1nAXz9qN3hj6cIyq1lyl3jzc96VDiKaU` |

### Authentication
- **Method**: Email/Password only
- **Role Types**: `teacher`, `admin`, `parent`
- **Parent Access**: Via 6-character family code (uppercase)
- **Secondary Auth**: Used for user creation without affecting main auth state

### Firestore Collections

#### `users` - Teacher/Admin Profiles
```javascript
{
  uid: string,              // Firebase Auth UID
  email: string,
  name: string,
  phone: string,
  type: 'teacher' | 'admin',
  specialization: string,   // For teachers
  qualifications: string,
  classes: string[],        // Array of class IDs
  status: 'active' | 'inactive',
  mustChangePassword: boolean,
  createdAt: timestamp,
  updatedAt: timestamp
}
```

#### `students` - Student Records
```javascript
{
  id: string,               // Auto-generated
  firstName: string,
  lastName: string,
  name: string,             // Legacy field
  age: number,
  parentName: string,
  parentPhone: string,
  classId: string,
  studyType: 'Quran' | 'Arabic' | 'Both',
  status: 'active' | 'inactive',
  familyCode: string,       // Auto-generated 6-char uppercase

  // Progress Tracking
  lessons: [{
    date: string,
    content: string,
    type: 'Quran' | 'Arabic',
    status: 'completed' | 'in_progress' | 'needs_help'
  }],

  attendance: {
    [dateStr]: {
      status: 'present' | 'absent' | 'excused',
      note: string,
      recordedAt: timestamp
    }
  },

  // Behavior System
  behaviorScore: number,     // 0-100, monthly reset
  behaviorStatus: 'excellent' | 'good' | 'needs_improvement' | 'suspended',
  behaviorMonth: string,     // 'YYYY-MM' format
  suspendedUntil: timestamp | null,

  // Quran Progress
  quranProgress: {
    currentSurah: number,
    currentAyah: number,
    completedSurahs: number[]
  },

  // Arabic Progress
  arabicProgress: {
    letters: 'notStarted' | 'inProgress' | 'completed' | 'needsHelp',
    harakat: 'notStarted' | 'inProgress' | 'completed' | 'needsHelp',
    joiningLetters: 'notStarted' | 'inProgress' | 'completed' | 'needsHelp',
    words: 'notStarted' | 'inProgress' | 'completed' | 'needsHelp',
    sentences: 'notStarted' | 'inProgress' | 'completed' | 'needsHelp',
    tajweedRules: { [ruleId: string]: boolean },
    completedLessons: number[]
  },

  teacherComments: {
    [dateStr]: {
      comment: string,
      recordedAt: timestamp
    }
  },

  createdAt: string,
  updatedAt: string
}
```

#### `classes` - Class Records
```javascript
{
  id: string,
  name: string,
  description: string,
  teacherId: string,
  students: string[],       // Array of student IDs
  joinCode: string,         // 6-char uppercase
  schedule: string,
  status: 'active' | 'inactive',
  expectedStudents: number,
  capacity: number,
  createdAt: string,
  updatedAt: string,
  lastUpdated: timestamp
}
```

#### `behaviorIncidents` - Behavior Tracking
```javascript
{
  id: string,
  studentId: string,
  category: string,         // From behaviorCategories
  pointsDeducted: number,
  description: string,
  month: string,            // 'YYYY-MM' format
  recordedBy: string,       // Teacher/Admin ID
  createdAt: timestamp
}
```

#### `behaviorCategories` - Category Definitions
```javascript
{
  id: string,
  name: string,             // 'fighting', 'disrespect', 'phone', etc.
  label: string,            // Display name
  maxPoints: number,        // Points deducted per incident
  type: 'major' | 'minor',
  enabled: boolean,
  order: number
}

// Default Categories:
// fighting, disrespect, bad_language, phone, talking,
// homework, absent, no_book, other
```

#### `payments` - Manual Payment Tracking
```javascript
{
  id: string,
  familyCode: string,
  period: string,           // 'YYYY-MM' format
  amount: number,
  method: string,           // 'cash', 'card', etc.
  receivedAt: timestamp,
  receivedBy: string,       // Admin ID
  createdAt: timestamp
}
```

#### `familyPaidMarks` - Family Payment Status
```javascript
{
  // Document ID: {familyCode}_{period}
  familyCode: string,
  period: string,
  paid: boolean,
  markedAt: timestamp,
  markedBy: string
}
```

#### `announcements` - School Announcements
```javascript
{
  id: string,
  title: string,
  message: string,
  audience: 'teachers' | 'parents' | 'both',
  priority: 'normal' | 'high' | 'urgent',
  createdBy: string,
  createdAt: timestamp,
  readBy: string[]          // Array of user IDs
}
```

### Key Firebase Functions (Preserved in firebase/index.js)
- **Auth**: createTeacherAccount, createAdminAccount, updateTeacherPassword, deleteUserAccount
- **Classes**: createClass, deleteClass, joinClassByCode, getTeacherClasses
- **Students**: createStudentRecord, updateStudentRecord, deleteStudent, getStudentById, getStudentsByClassId
- **Lessons**: updateStudentLessons, updateSpecificLesson, deleteStudentLesson
- **Attendance**: updateStudentAttendance, deleteStudentAttendanceRecord
- **Behavior**: createBehaviorIncident, getStudentBehaviorSummary, getStudentIncidents, setSuspension, checkAndResetBehaviorScore
- **Payments**: createPayment, getPaymentsByPeriod, setFamilyPaidMark, getPaymentsByFamily
- **Announcements**: createAnnouncement, getAllAnnouncements, markAnnouncementAsRead

---

## 3. LEGACY DESIGN SYSTEM

### Color Palette

#### Light Theme (Primary)
```javascript
const colors = {
  background: '#F8F3E7',    // Warm beige
  primary: '#000000',       // Black text
  secondaryYellow: '#FAD716',
  secondaryGreen: '#7CE995',
  white: '#FFFFFF',
  muted: '#888888',
  card: '#FFFFFF',
  border: '#E5E7EB',
  error: '#EF4444',
  success: '#10B981',
  info: '#3B82F6',
  warning: '#F59E0B',
}
```

#### Dark Theme
```javascript
const darkColors = {
  background: '#0d1117',    // GitHub dark
  card: '#161b22',
  border: '#30363d',
  primary: '#c9d1d9',
  muted: '#8b949e',
  secondaryGreen: '#7CE995',
  success: '#7CE995',
}
```

### Typography

#### Font Family
- **IBM Plex Sans** (loaded via expo-font)
  - `IBMPlexSans_400Regular`
  - `IBMPlexSans_500Medium`
  - `IBMPlexSans_600SemiBold`
  - `IBMPlexSans_700Bold`

#### Font Size Scale
| Size | Usage |
|------|-------|
| 10px | Extra small labels |
| 11px | Small badges |
| 12px | Captions |
| 13px | Labels, hints |
| 14px | Body default |
| 15px | Body medium |
| 16px | Body large, inputs |
| 18px | Subtitles |
| 20px | Section headers |
| 22px | Page headers |
| 24px | Large headings |

### Spacing Scale
| Value | Usage |
|-------|-------|
| 4px | Minimal spacing |
| 6px | Icon spacing |
| 8px | Small gaps |
| 12px | Medium spacing |
| 16px | Card padding |
| 20px | Page horizontal padding |
| 24px | Large section spacing |

### Border Radius
| Value | Usage |
|-------|-------|
| 0 | Flat buttons, inputs |
| 6-8 | Small badges |
| 10-12 | Standard cards |
| 14-16 | Action buttons |
| 20-28 | Pills, rounded buttons |
| 32-40 | Circular elements |

### Shadows
```javascript
// Standard Card Shadow
{
  shadowColor: theme.primary,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.05,
  shadowRadius: 3,
  elevation: 2,
}

// Button Shadow (primary)
{
  shadowColor: theme.secondaryGreen,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.3,
  shadowRadius: 8,
  elevation: 4,
}
```

---

## 4. ROUTE MAP

### Navigation Framework
- **Library**: React Navigation (v7)
- **Type**: Native Stack Navigator
- **Auth Guard**: Role-based conditional rendering

### Unauthenticated Routes
| Route | Screen | Purpose |
|-------|--------|---------|
| FamilyCodeLogin | Parent entry | 6-char family code login |
| Login | Teacher/Admin entry | Email/password login |

### Teacher Routes
| Route | Screen | Purpose |
|-------|--------|---------|
| TeacherDashboard | Initial | Class list, announcements, overview |
| Settings | Config | Theme, logout, account |
| ClassDetail | Class view | Student list, class management |
| StudentDetail | Student view | Full student profile, lessons, behavior |
| CreateClass | Form | Create new class |
| CreateStudent | Form | Enroll new student |
| AddLesson | Form | Record Quran/Arabic lesson |
| AllLessons | List | View all student lessons |
| AttendanceDetail | Detail | Attendance history |
| BehaviorDetail | Detail | Record/view behavior incidents |
| BehaviorHistory | List | Monthly behavior breakdown |
| HelpSupport | Info | FAQ and help |
| MadrasahRules | Info | School rules |

### Admin Routes
All teacher routes plus:
| Route | Screen | Purpose |
|-------|--------|---------|
| AdminDashboard | Initial | System analytics, teacher management |
| BehaviorCategories | Admin | Manage behavior category definitions |

### Parent Routes
| Route | Screen | Purpose |
|-------|--------|---------|
| ParentDashboard | Initial | Children overview (gestureEnabled: false) |
| Settings | Config | Theme, logout |
| ParentStudentDetail | Read-only | Child's progress |
| AllLessons | List | Child's lessons |
| AttendanceDetail | Detail | Child's attendance |
| BehaviorDetail | Read-only | Child's behavior |
| BehaviorHistory | List | Child's behavior history |
| HelpSupport | Info | FAQ and help |
| MadrasahRules | Info | School rules |

---

## 5. PRESERVED FILES REFERENCE

### Core Infrastructure
```
/app.json                    - EAS/Expo configuration
/app.config.js               - Dynamic config
/eas.json                    - Build profiles & Apple submission
/firebase/index.js           - Firebase init & ALL operations
/context/UserContext.js      - Auth state management
/context/ThemeContext.js     - Theme provider
/theme/colors.js             - Color definitions
/utils/quranData.js          - Quran surahs/ayahs data
/package.json                - Dependencies
/package-lock.json           - Locked versions
/index.js                    - Expo entry point
/App.js                      - Navigation structure
```

### Assets (Flag for Update)
```
/assets/MKZlogo.png          - Main logo
/assets/icon.png             - App icon (1024x1024)
/assets/splash-icon.png      - Splash screen
/assets/adaptive-icon.png    - Android adaptive
/assets/favicon.png          - Web favicon
```

---

## 6. KEY DEPENDENCIES

```json
{
  "expo": "~53.0.17",
  "react": "19.0.0",
  "react-native": "0.79.5",
  "firebase": "^11.10.0",
  "@react-navigation/native": "^7.1.14",
  "@react-navigation/native-stack": "^7.3.21",
  "@react-native-async-storage/async-storage": "2.1.2",
  "expo-font": "~13.3.1",
  "@expo-google-fonts/ibm-plex-sans": "^0.2.3",
  "expo-haptics": "~14.1.4"
}
```

---

## 7. BEHAVIOR SCORING ALGORITHM

```javascript
// Behavior Status Thresholds
const BEHAVIOR_STATUS = {
  excellent: score >= 85,
  good: score >= 70 && score < 85,
  needs_improvement: score >= 51 && score < 70,
  suspended: score < 51 || manually suspended
};

// Monthly Reset
// On new month (behaviorMonth !== current YYYY-MM):
// - Reset behaviorScore to 100
// - Update behaviorMonth to current
// - Clear suspension if auto-suspended

// Points Deduction
// Each incident deducts category.maxPoints from behaviorScore
// Score cannot go below 0
```

---

## 8. FAMILY CODE SYSTEM

```javascript
// Generation
const generateFamilyCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

// Usage
// - Auto-generated when creating student
// - Shared with parents for login
// - Links parent to their children
// - Used for payment tracking per family
```

---

## 9. NOTES FOR UI REBUILD

### Critical Constraints
1. **Screen Names**: Must match navigation config in App.js
2. **Firebase Imports**: Use `auth` and `db` from `/firebase/index.js`
3. **Theme Access**: Use `useTheme()` from ThemeContext
4. **User Access**: Use `useContext(UserContext)` for auth state
5. **Function Signatures**: Firebase functions must be called with same parameters

### Removed (Rebuild Fresh)
- LanguageContext (i18n) - implement fresh approach
- All 27 components - redesign from scratch
- All 19 screens - redesign from scratch

### Common Patterns to Recreate
- Floating label inputs
- Role-based conditional rendering
- Platform-aware storage (web vs native)
- Safe area handling with react-native-safe-area-context
- Haptic feedback on button presses

---

*End of Blueprint*
