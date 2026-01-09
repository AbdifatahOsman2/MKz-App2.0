# MKZ Islamic Academy App

A comprehensive React Native mobile application for managing Islamic education at MKZ Madrasah. The app serves three user types: **Administrators**, **Teachers**, and **Parents/Families**, providing tooxls for student management, progress tracking, attendance, behavior monitoring, and communication.

---

## Table of Contents

1. [App Overview](#app-overview)
2. [Screens by User Type](#screens-by-user-type)
3. [Components Reference](#components-reference)
4. [How Screens Work Together](#how-screens-work-together)
5. [Bottom Tab Navigation Recommendations](#bottom-tab-navigation-recommendations)

---

## App Overview

MKZ Islamic Academy App is designed to streamline the management of Islamic education programs, specifically focusing on:

- **Arabic Language Learning**: Track student progress through letters, harakat, joining letters, words, and sentences
- **Quran Memorization**: Monitor surah-by-surah memorization progress with ayah-level tracking
- **Attendance Management**: Daily attendance tracking with present/absent/excused statuses
- **Behavior System**: Point-based behavior tracking with rewards and consequences
- **Family Communication**: Parents can view their children's progress using family codes
- **Administrative Oversight**: Full system management including teachers, classes, students, and announcements

### Technology Stack

- **Framework**: React Native with Expo
- **Navigation**: React Navigation (Native Stack Navigator)
- **Backend**: Firebase (Authentication & Firestore)
- **Styling**: Custom theme system with dark/light mode support
- **Fonts**: IBM Plex Sans

---

## Screens by User Type

### Authentication Screens (All Users)

| Screen | File | Description |
|--------|------|-------------|
| Family Code Login | `FamilyCodeLogin.js` | Entry point for parents to log in using their family code |
| Teacher Login | `Login.js` | Email/password authentication for teachers and admins |

---

### Admin Screens

| Screen | File | Description |
|--------|------|-------------|
| **Admin Dashboard** | `AdminDashboard.js` | Central hub with system overview, stats, announcements, behavior management, and financial reports |
| Settings | `Settings.js` | App settings, theme toggle, language selection, account management |
| Class Detail | `ClassDetail.js` | View class roster, manage students, quick attendance marking |
| Student Detail | `StudentDetail.js` | Full student profile with progress, attendance, and behavior (full CRUD access) |
| Create Class | `CreateClass.js` | Form to create new classes with icon/color customization |
| Create Student | `CreateStudent.js` | Form to add new students to a class |
| Add Lesson | `AddLesson.js` | Record Arabic or Quran lessons for students |
| All Lessons | `AllLessons.js` | View complete lesson history for a student |
| Attendance Detail | `AttendanceDetail.js` | Detailed attendance history and statistics |
| Behavior Detail | `BehaviorDetail.js` | Manage student behavior points, add/remove points |
| Behavior History | `BehaviorHistory.js` | View behavior point transaction history |
| Behavior Categories | `BehaviorCategories.js` | Configure behavior point categories (admin only) |
| Help & Support | `HelpSupport.js` | FAQ and support information |
| Madrasah Rules | `MadrasahRules.js` | Display school rules and policies |

---

### Teacher Screens

| Screen | File | Description |
|--------|------|-------------|
| **Teacher Dashboard** | `TeacherDashboard.js` | Overview of assigned classes, quick actions, recent activity |
| Settings | `Settings.js` | App settings, theme toggle, language selection |
| Class Detail | `ClassDetail.js` | View class roster, manage students, quick attendance |
| Student Detail | `StudentDetail.js` | Full student profile with progress, attendance, behavior (full CRUD access) |
| Create Class | `CreateClass.js` | Form to create new classes |
| Create Student | `CreateStudent.js` | Form to add new students |
| Add Lesson | `AddLesson.js` | Record Arabic or Quran lessons |
| All Lessons | `AllLessons.js` | View complete lesson history |
| Attendance Detail | `AttendanceDetail.js` | Detailed attendance history |
| Behavior Detail | `BehaviorDetail.js` | Manage student behavior points |
| Behavior History | `BehaviorHistory.js` | View behavior transaction history |
| Help & Support | `HelpSupport.js` | FAQ and support |
| Madrasah Rules | `MadrasahRules.js` | School rules and policies |

---

### Parent/Family Screens

| Screen | File | Description |
|--------|------|-------------|
| **Parent Dashboard** | `ParentDashboard.js` | View all children linked to family code, announcements |
| Settings | `Settings.js` | App settings, theme toggle, language selection |
| Parent Student Detail | `ParentStudentDetail.js` | View-only student profile (no edit capabilities) |
| All Lessons | `AllLessons.js` | View child's lesson history |
| Attendance Detail | `AttendanceDetail.js` | View attendance history |
| Behavior Detail | `BehaviorDetail.js` | View behavior score and history (read-only) |
| Behavior History | `BehaviorHistory.js` | View behavior transaction history |
| Help & Support | `HelpSupport.js` | FAQ and support |
| Madrasah Rules | `MadrasahRules.js` | School rules and policies |

---

## Components Reference

### Form Components

| Component | File | Used In |
|-----------|------|---------|
| FormInput | `FormInput.js` | Login, FamilyCodeLogin, CreateClass, CreateStudent, AddLesson, StudentDetail, Settings, ClassDetail, TeacherDashboard, AdminDashboard |
| FormDropdown | `FormDropdown.js` | CreateStudent, AddLesson |
| FormSection | `FormSection.js` | Login, FamilyCodeLogin, CreateClass, CreateStudent, AddLesson |
| CustomDropdown | `CustomDropdown.js` | AdminPopupScreen |
| SubmitButton | `SubmitButton.js` | Login, FamilyCodeLogin, CreateClass, CreateStudent, AddLesson, StudentDetail, Settings, TeacherDashboard |

### Layout Components

| Component | File | Used In |
|-----------|------|---------|
| PageHeader | `PageHeader.js` | (Legacy - being phased out) |
| ScreenHeader | `ScreenHeader.js` | Various screens |
| LogoHeader | `LogoHeader.js` | Login, FamilyCodeLogin, CreateStudent |
| DividerWithText | `DividerWithText.js` | Login, FamilyCodeLogin |
| InfoCard | `InfoCard.js` | Dashboard screens |
| InfoRow | `InfoRow.js` | Detail screens |

### Dashboard Components

| Component | File | Used In |
|-----------|------|---------|
| DashboardStatCard | `DashboardStatCard.js` | AdminDashboard |
| LoadingOverlay | `LoadingOverlay.js` | AdminDashboard |

### Admin-Specific Components

| Component | File | Used In |
|-----------|------|---------|
| AdminPopupScreen | `AdminPopupScreen.js` | AdminDashboard |
| AdminListScreen | `AdminListScreen.js` | AdminDashboard |
| AdminModal | `AdminModal.js` | AdminDashboard |
| TeacherCredentialsModal | `TeacherCredentialsModal.js` | AdminDashboard |

### Student/Progress Components

| Component | File | Used In |
|-----------|------|---------|
| StudentListItem | `StudentListItem.js` | ClassDetail, TeacherDashboard |
| QuranProgressSection | `QuranProgressSection.js` | StudentDetail, ParentStudentDetail, AllLessons |
| BehaviorScoreBadge | `BehaviorScoreBadge.js` | StudentDetail, ParentStudentDetail, BehaviorDetail, BehaviorHistory, TeacherDashboard, AdminDashboard |

### Utility Components

| Component | File | Used In |
|-----------|------|---------|
| EmptyState | `EmptyState.js` | Various screens when no data |
| ConfirmationModal | `ConfirmationModal.js` | Delete confirmations |
| SearchBar | `SearchBar.js` | List screens |
| TouchDebugger | `TouchDebugger.js` | Development debugging |

---

## How Screens Work Together

### Authentication Flow

```
FamilyCodeLogin (Entry Point)
    │
    ├── [Family Code] → ParentDashboard
    │
    └── [Teacher/Admin Login] → Login
            │
            ├── [Teacher] → TeacherDashboard
            └── [Admin] → AdminDashboard
```

### Admin Flow

```
AdminDashboard
    │
    ├── System Overview Cards → Overview Modals (Classes/Teachers/Students)
    │       └── View All → AdminListScreen → StudentDetail/ClassDetail
    │
    ├── Announcements → Announcement Modal (Create/View/Delete)
    │
    ├── Behavior Management → Behavior Modal → BehaviorCategories
    │
    ├── Financial Overview → Families Report Modal (Payment tracking)
    │
    ├── Quick Actions
    │       ├── Add Teacher → AdminPopupScreen (Create Teacher)
    │       ├── Add Class → AdminPopupScreen (Create Class)
    │       └── Add Student → AdminPopupScreen (Create Student)
    │
    └── Settings → Settings Screen
```

### Teacher Flow

```
TeacherDashboard
    │
    ├── My Classes Section
    │       └── Class Card → ClassDetail
    │               │
    │               ├── Student Card → StudentDetail
    │               │       ├── Progress Card → AllLessons
    │               │       ├── Add Lesson → AddLesson
    │               │       ├── Attendance Card → AttendanceDetail
    │               │       └── Behavior Card → BehaviorDetail → BehaviorHistory
    │               │
    │               └── Add Student → CreateStudent
    │
    ├── Quick Actions
    │       ├── Create Class → CreateClass
    │       └── Mark Attendance (inline)
    │
    └── Settings → Settings Screen
```

### Parent Flow

```
ParentDashboard
    │
    ├── Children Section
    │       └── Child Card → ParentStudentDetail
    │               ├── Progress Section → AllLessons
    │               ├── Attendance Section → AttendanceDetail
    │               └── Behavior Section → BehaviorDetail → BehaviorHistory
    │
    ├── Announcements Section (View Only)
    │
    └── Settings → Settings Screen
```

### Shared Utility Screens

```
Settings
    ├── Theme Toggle (Dark/Light)
    ├── Language Selection
    ├── Account Management
    └── Logout

HelpSupport
    └── FAQ, Contact Info, Support Resources

MadrasahRules
    └── School Policies and Guidelines
```

---

## Bottom Tab Navigation Recommendations

### Current State

The app currently uses a **Stack Navigator only**, meaning all navigation is push/pop based. This works but can feel cumbersome for frequently accessed features.

### Recommended Tab Structure

#### Admin User - 5 Tabs

```
┌──────────────────────────────────────────────────────────────────┐
│                         ADMIN TABS                                │
├──────────┬──────────┬──────────┬──────────┬──────────────────────┤
│  Home    │ Classes  │ Teachers │ Students │  More                │
│  🏠      │  🏫      │  👨‍🏫      │  👨‍🎓      │  ⋯                   │
└──────────┴──────────┴──────────┴──────────┴──────────────────────┘
```

**Tab Breakdown:**

1. **Home Tab** (AdminDashboard)
   - System overview stats
   - Announcements management
   - Behavior overview
   - Financial reports
   - Quick actions
   - Performance alerts

2. **Classes Tab** (New Screen: ClassesListScreen)
   - List of all classes
   - Search/filter classes
   - Create new class (FAB button)
   - Navigate to ClassDetail → StudentDetail

3. **Teachers Tab** (New Screen: TeachersListScreen)
   - List of all teachers
   - Search/filter teachers
   - Create new teacher (FAB button)
   - View/edit teacher details

4. **Students Tab** (New Screen: StudentsListScreen)
   - List of all students across all classes
   - Search/filter students
   - Navigate directly to StudentDetail
   - Quick attendance overview

5. **More Tab** (New Screen: MoreScreen)
   - Settings
   - Behavior Categories
   - Help & Support
   - Madrasah Rules
   - Logout

**Stack Screens within Tabs:**
- ClassDetail, StudentDetail, CreateClass, CreateStudent, AddLesson, AllLessons, AttendanceDetail, BehaviorDetail, BehaviorHistory, BehaviorCategories

---

#### Teacher User - 4 Tabs

```
┌────────────────────────────────────────────────────────────┐
│                       TEACHER TABS                          │
├────────────┬────────────┬────────────┬────────────────────┤
│   Home     │  Classes   │ Attendance │   More             │
│   🏠       │   🏫       │   📋       │   ⋯                │
└────────────┴────────────┴────────────┴────────────────────┘
```

**Tab Breakdown:**

1. **Home Tab** (TeacherDashboard - Simplified)
   - Today's overview
   - Quick stats (students, classes, etc.)
   - Recent activity feed
   - Announcements from admin
   - Quick actions

2. **Classes Tab** (TeacherDashboard - Classes Section OR New ClassesTab)
   - My assigned classes
   - Class cards with student count
   - Navigate to ClassDetail
   - Create new class (if permitted)

3. **Attendance Tab** (New Screen: AttendanceOverviewScreen)
   - Today's attendance across all classes
   - Quick mark present/absent for all students
   - Attendance statistics
   - Filter by class/date

4. **More Tab**
   - Settings
   - Help & Support
   - Madrasah Rules
   - Logout

**Stack Screens within Tabs:**
- ClassDetail, StudentDetail, CreateClass, CreateStudent, AddLesson, AllLessons, AttendanceDetail, BehaviorDetail, BehaviorHistory

---

#### Parent User - 3 Tabs

```
┌──────────────────────────────────────────────────┐
│                   PARENT TABS                     │
├────────────────┬────────────────┬────────────────┤
│    Home        │   Progress     │   More         │
│    🏠          │   📈          │   ⋯            │
└────────────────┴────────────────┴────────────────┘
```

**Tab Breakdown:**

1. **Home Tab** (ParentDashboard)
   - Children overview cards
   - Announcements from school
   - Quick behavior summary
   - Upcoming events (if implemented)

2. **Progress Tab** (New Screen: ProgressOverviewScreen)
   - Combined progress view for all children
   - Arabic learning milestones
   - Quran memorization progress
   - Recent lessons
   - Attendance summary

3. **More Tab**
   - Settings
   - Help & Support
   - Madrasah Rules
   - Logout

**Stack Screens within Tabs:**
- ParentStudentDetail, AllLessons, AttendanceDetail, BehaviorDetail, BehaviorHistory

---

### Implementation Recommendations

#### Option A: Bottom Tab Navigator with Nested Stacks (Recommended)

```javascript
// Navigation Structure
<Tab.Navigator>
  <Tab.Screen name="HomeTab">
    <Stack.Navigator>
      <Stack.Screen name="Dashboard" />
      <Stack.Screen name="StudentDetail" />
      // ... other stack screens
    </Stack.Navigator>
  </Tab.Screen>
  <Tab.Screen name="ClassesTab">
    <Stack.Navigator>
      <Stack.Screen name="ClassesList" />
      <Stack.Screen name="ClassDetail" />
      // ... other stack screens
    </Stack.Navigator>
  </Tab.Screen>
  // ... more tabs
</Tab.Navigator>
```

**Pros:**
- Clear separation of concerns
- Familiar mobile UX pattern
- Quick access to primary functions

**Cons:**
- Requires new wrapper screens
- State management across tabs needs consideration

---

#### Option B: Hybrid Approach (Quick Implementation)

Keep the current stack navigation but add a floating bottom bar for quick navigation to key screens.

```javascript
// Custom Bottom Bar Component
<FloatingBottomBar>
  <TabButton icon="home" onPress={() => navigation.navigate('Dashboard')} />
  <TabButton icon="school" onPress={() => navigation.navigate('ClassesList')} />
  <TabButton icon="plus" onPress={() => showQuickActions()} /> // FAB
  <TabButton icon="cog" onPress={() => navigation.navigate('Settings')} />
</FloatingBottomBar>
```

**Pros:**
- Minimal refactoring
- Works with existing stack structure
- Quick to implement

**Cons:**
- Not true tab navigation
- May have navigation state issues

---

#### Option C: Drawer + Tabs Combination

For admins with many screens, combine a drawer for less-frequent actions with tabs for primary navigation.

```
┌─────────────────────────────────────────────┐
│ ☰ Admin Dashboard                    ⚙️    │
├─────────────────────────────────────────────┤
│                                             │
│          [Main Content Area]                │
│                                             │
├──────────┬──────────┬──────────┬───────────┤
│  Home    │ Classes  │ Students │   More    │
└──────────┴──────────┴──────────┴───────────┘
```

**Drawer Contains:**
- Teachers Management
- Announcements
- Financial Reports
- Behavior Categories
- System Settings

**Tabs Contain:**
- Frequently used features

---

### New Screens to Create for Tab Navigation

1. **ClassesListScreen** - Standalone classes list for tab navigation
2. **TeachersListScreen** - Admin teachers management list
3. **StudentsListScreen** - All students searchable list
4. **AttendanceOverviewScreen** - Teacher's daily attendance hub
5. **ProgressOverviewScreen** - Parent's combined progress view
6. **MoreScreen** - Hub for Settings, Help, Rules, etc.

---

### Tab Bar Design Recommendations

1. **Icons**: Use MaterialCommunityIcons consistently
2. **Labels**: Always show labels for clarity
3. **Active State**: Use `secondaryGreen` color for active tab
4. **Badge Support**: Add badges for notifications/announcements
5. **Safe Area**: Ensure proper padding for device notches/home indicators
6. **Animation**: Subtle scale/color animation on press

```javascript
// Suggested Tab Bar Styling
tabBarStyle: {
  backgroundColor: theme.card,
  borderTopWidth: 1,
  borderTopColor: theme.border,
  paddingTop: 8,
  paddingBottom: Platform.OS === 'ios' ? 24 : 8,
  height: Platform.OS === 'ios' ? 88 : 64,
}

tabBarLabelStyle: {
  fontFamily: 'IBMPlexSans_600SemiBold',
  fontSize: 11,
}

tabBarActiveTintColor: theme.secondaryGreen,
tabBarInactiveTintColor: theme.muted,
```

---

### Migration Path

1. **Phase 1**: Create new list screens (ClassesList, TeachersList, etc.)
2. **Phase 2**: Implement Tab Navigator alongside existing Stack
3. **Phase 3**: Move screens into appropriate tab stacks
4. **Phase 4**: Add badges, animations, and polish
5. **Phase 5**: Remove redundant navigation and optimize

---

## File Structure

```
MKz-App2.0-main/
├── App.js                    # Entry point, navigation setup
├── firebase/
│   └── index.js              # Firebase configuration and API functions
├── context/
│   ├── UserContext.js        # User authentication state
│   ├── ThemeContext.js       # Dark/light theme management
│   └── LanguageContext.js    # Internationalization
├── theme/
│   └── colors.js             # Color definitions
├── utils/
│   └── quranData.js          # Quran surah data and helpers
├── screens/                  # All screen components (19 screens)
├── components/               # Reusable components (25 components)
└── assets/                   # Images, fonts, etc.
```

---

## Getting Started

```bash
# Install dependencies
npm install

# Start Expo development server
npx expo start

# Run on iOS
npx expo run:ios

# Run on Android
npx expo run:android
```

---

## License

Private - MKZ Islamic Academy
