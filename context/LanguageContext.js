import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LANGUAGE_STORAGE_KEY = '@mkz_language';

// Translation strings
const translations = {
  en: {
    // Settings screen
    settings: 'Settings',
    darkMode: 'Dark Mode',
    notifications: 'Notifications',
    language: 'Language',
    madrasahRules: 'Madrasah/Dugsi Rules',
    helpSupport: 'Help & Support',
    deleteClasses: 'Delete Classes',
    deleteAccount: 'Delete Account',
    signOut: 'Sign Out',
    
    // Language modal
    somaliComingSoon: 'Somali language coming soon',
    close: 'Close',
    
    // Common
    cancel: 'Cancel',
    delete: 'Delete',
    confirm: 'Confirm',
    yes: 'Yes',
    no: 'No',
    success: 'Success',
    error: 'Error',
    note: 'Note',
    
    // All Lessons
    allLessons: 'All Lessons',
    noLessonsFound: 'No lessons found',
    deleteLesson: 'Delete Lesson',
    deleteLessonConfirm: 'Are you sure you want to delete this lesson? This action cannot be undone.',
    lessonDeletedSuccess: 'Lesson deleted successfully',
    lessonNotFound: 'Could not find the lesson to delete',
    lessonDeleteError: 'Failed to delete lesson: ',
    failedToLoadLessons: 'Failed to load lessons',
    
    // Parent Dashboard & Student Detail - Missing translations
    currentLearning: 'Current Learning',
    quranMemorization: 'Quran Memorization',
    arabicReading: 'Arabic Reading',
    classesStartingSoon: 'Classes starting soon',
    present: 'Present',
    outOf: 'out of',
    welcomeFamilyDashboard: 'Welcome to Your Family Dashboard',
    childrenWillAppear: 'Your children will appear here once they start their classes. Please check back soon!',
    totalLessons: 'Total Lessons',
    whatLearning: 'What {name} is Learning',
    verse: 'Verse',
    howDoing: 'How {name} is Doing',
    attendanceRecord: '{name}\'s Attendance',
    mostRecent: 'Most recent',
    attendanceTrackingStarts: 'Attendance tracking starts when classes begin',
    progressReport: 'Progress Report',
    
    // AllLessons screen
    allLessons: 'All Lessons',
    noLessonsFound: 'No lessons found',
    
    // AttendanceDetail screen  
    attendanceTitle: 'Attendance',
    noAttendanceRecords: 'No attendance records yet',
    present: 'Present',
    absent: 'Absent',
    excused: 'Excused',
    goBack: 'Go Back',
    
    // Parent Student Detail
    parentView: 'Parent View',
    studentInformation: 'Student Information',
    name: 'Name',
    familyCode: 'Family Code',
    class: 'Class',
    quranProgress: 'Quran Progress',
    attendance: 'Attendance',
    behavior: 'Behavior',
    teacherNotes: 'Teacher Notes',
    noQuranLessons: 'No Quran lessons started yet',
    noAttendanceRecords: 'No attendance records yet',
    noBehaviorRecords: 'No behavior records yet',
    noTeacherNotes: 'No teacher notes yet',
    recent: 'Recent',
    completed: 'Completed',
    learning: 'Learning',
    viewProgress: 'You can view your child\'s progress here. Contact the teacher for questions or updates.',
    passedAyahs: 'Passed Ayahs',
    noAyahsRecorded: 'No ayahs recorded yet',
    learningArabic: 'Learning Arabic',
    noLessonsStarted: 'No lessons started yet',
    
    // Teacher Dashboard
    welcomeTeacher: 'Welcome Macalin',
    createNewClass: '+ Create New Class',
    loadingClasses: 'Loading classes...',
    noClassesFound: 'No classes found. Create a new class!',
    students: 'Students',
    joinCode: 'Join Code',
    lastUpdated: 'Last updated',
    neverUpdated: 'Never updated',
    justNow: 'Just now',
    minAgo: 'min ago',
    minsAgo: 'mins ago',
    hourAgo: 'hour ago',
    hoursAgo: 'hours ago',
    dayAgo: 'day ago',
    daysAgo: 'days ago',
    weekAgo: 'week ago',
    weeksAgo: 'weeks ago',
    
    // Parent Dashboard
    welcomeFamily: 'Welcome Family',
    latestProgress: 'Latest Progress',
    learningProgress: 'Learning Progress',
    noLessonsRecorded: 'No lessons recorded yet',
    recentNotes: 'Recent Notes',
    noRecentNotes: 'No recent notes',
    noStudentsFound: 'No students found for this family code',
    
    // Arabic lesson simplification
    vowelMarks: 'vowel marks',
    connectingLetters: 'connecting letters',
    needsPractice: 'needs practice',
    
    // Class Detail
    searchStudents: 'Search students...',
    age: 'Age',
    currentSurah: 'Current Surah',
    
    // Student Detail
    studentProfile: 'Student Profile',
    basicInformation: 'Basic Information',
    gender: 'Gender',
    parentPhone: 'Parent Phone',
    schedule: 'Schedule',
    progress: 'Progress',
    welcomeNewStudent: 'Welcome New Student!',
    startTracking: 'Start tracking progress by adding the first lesson in the All Lessons section.',
    addArabicLessons: '📚 Add Arabic lessons to track reading progress',
    addQuranLessons: '🕌 Add Quran lessons to track memorization',
    arabicLearningProgress: 'Arabic Learning Progress',
    letters: 'Letters',
    harakat: 'Harakat',
    joining: 'Joining',
    words: 'Words',
    sentences: 'Sentences',
    readingAchievements: 'Reading Achievements',
    canReadLetters: 'Can read letters',
    canReadHarakat: 'Can read with harakat',
    canJoinLetters: 'Can join letters',
    canReadWords: 'Can read simple words',
    canReadFluently: 'Can read fluently',
    readyForQuran: 'Ready to Start Quran Learning! 🎉',
    quranMemorization: 'Quran Memorization Progress',
    surahsCompleted: 'Surahs Completed',
    lastReview: 'Last Review',
    recentStatus: 'Recent Status',
    recentCategory: 'Recent Category',
    
    // Madrasah Rules
    madrasahRulesTitle: 'Madrasah Rules',
    welcomeToMadrasah: 'Welcome to Our Madrasah',
    madrasahDescription: 'These guidelines help create a respectful learning environment where everyone can grow in their Islamic knowledge and character.',
    behaviorConduct: 'Behavior & Conduct',
    attendancePunctuality: 'Attendance & Punctuality',
    dressCode: 'Dress Code',
    foodRefreshments: 'Food & Refreshments',
    learningMaterials: 'Learning Materials',
    disciplinaryActions: 'Disciplinary Actions',
    guideline: 'guideline',
    guidelines: 'guidelines',
    barakallahu: 'Barakallahu feekum',
    footerMessage: 'May Allah bless you. Together we create a positive learning environment for all students.',
  },
  so: {
    // Settings screen
    settings: 'Habaynta',
    darkMode: 'Hab Madow',
    notifications: 'Ogeysiisyo',
    language: 'Luqadda',
    madrasahRules: 'Xeerarka Dugsi/Madrasah',
    helpSupport: 'Caawimaad & Taageero',
    deleteClasses: 'Tirtir Fasallo',
    deleteAccount: 'Tirtir Koonto',
    signOut: 'Ka Bax',
    
    // Language modal
    somaliComingSoon: 'Luqadda Soomaaliga ayaa dhawaan lagu dari doonaa',
    close: 'Xir',
    
    // Common
    cancel: 'Jooji',
    delete: 'Tirtir',
    confirm: 'Xaqiiji',
    yes: 'Haa',
    no: 'Maya',
    success: 'Guul',
    error: 'Qalad',
    note: 'Fiiro',
    
    // All Lessons
    allLessons: 'Dhammaan Casharrada',
    noLessonsFound: 'Ma jiraan casharrado',
    deleteLesson: 'Tirtir Cashar',
    deleteLessonConfirm: 'Ma hubtaa inaad tirtiri rabto casharkan? Falkan ma dib u celin karo.',
    lessonDeletedSuccess: 'Cashar si guul leh loo tirtiray',
    lessonNotFound: 'Lama helin casharkaas la tirtiri rabo',
    lessonDeleteError: 'Lama tirtiri karin casharkaas: ',
    failedToLoadLessons: 'Lama soo qaadi karin casharrada',
    
    // Parent Dashboard & Student Detail - Missing translations
    currentLearning: 'Barashada Hadda Socota',
    quranMemorization: 'Xaafidka Quraanka',
    arabicReading: 'Akhris Carbeed',
    classesStartingSoon: 'Casharrada dhawaan bilaabmaya',
    present: 'Joogay',
    outOf: 'ee ka mid ah',
    welcomeFamilyDashboard: 'Ku Soo Dhawoow Barnamijkaaga Qoyska',
    childrenWillAppear: 'Carruurtaadu waxay halkan ka muuqan doonaan marka casharradoodu bilaabmaan. Fadlan dib u soo eeg!',
    totalLessons: 'Tirada Casharrada',
    whatLearning: 'Wixii {name} baranayo',
    verse: 'Aayad',
    howDoing: 'Sidee u Socodaa {name}',
    attendanceRecord: 'Soo Joogitaanka {name}',
    mostRecent: 'Ugu dambeeya',
    attendanceTrackingStarts: 'Diiwaanka soo joogitaanka wuxuu bilaabmayaa marka casharradii bilaabmaan',
    progressReport: 'Warbixinta Horumarka',
    
    // AllLessons screen
    allLessons: 'Dhammaan Casharrada',
    noLessonsFound: 'Ma jiraan casharrado',
    
    // AttendanceDetail screen
    attendanceTitle: 'Soo Joogitaanka',
    noAttendanceRecords: 'Weli ma jiraan diiwaanno soo joogitaan',
    present: 'Joogay',
    absent: 'Maqnaa',
    excused: 'Fasax',
    goBack: 'Dib u noqo',
    
    // Parent Student Detail
    parentView: 'Aragtida Waalidka',
    studentInformation: 'Macluumaadka Ardayga',
    name: 'Magaca',
    familyCode: 'Koodka Qoyska',
    class: 'Fasalka',
    quranProgress: 'Horumarka Quraanka',
    attendance: 'Soo Joogitaanka',
    behavior: 'Dhaqanka',
    teacherNotes: 'Qoraalada Macallinka',
    noQuranLessons: 'Weli lama bilaaban casharrada Quraanka',
    noAttendanceRecords: 'Weli ma jiraan diiwaanno soo joogitaan',
    noBehaviorRecords: 'Weli ma jiraan diiwaanno dhaqan',
    noTeacherNotes: 'Weli ma jiraan qoraalada macallinka',
    recent: 'Dhawaan',
    completed: 'La Dhammaystiray',
    learning: 'Weli la baranayo',
    viewProgress: 'Halkan waxaad ka arki kartaa horumarka cunugaaga. Wixii kale macallinka la xiriir.',
    passedAyahs: 'Aayaha la gudbay',
    noAyahsRecorded: 'Weli ma jiraan aayado diiwaan gashan',
    learningArabic: 'Barashada Carbeed',
    noLessonsStarted: 'Weli lama bilaaban casharrado',
    
    // Teacher Dashboard
    welcomeTeacher: 'Soo dhawoow Macalin',
    createNewClass: '+ Samee Fasal Cusub',
    loadingClasses: 'Waa la raadinayaa fasallo...',
    noClassesFound: 'Ma jiraan fasallo. Samee fasal cusub!',
    students: 'Ardayda',
    joinCode: 'Lambarka Galitaanka',
    lastUpdated: 'Cusboonaysiinta u dambeysa',
    neverUpdated: 'Weligeed lama cusboonaysiin',
    justNow: 'Hadda',
    minAgo: 'daqiiqad ka hor',
    minsAgo: 'daqiiqado ka hor',
    hourAgo: 'saacad ka hor',
    hoursAgo: 'saacado ka hor',
    dayAgo: 'maalin ka hor',
    daysAgo: 'maalmood ka hor',
    weekAgo: 'usbuuc ka hor',
    weeksAgo: 'usbuuco ka hor',
    
    // Parent Dashboard
    welcomeFamily: 'Soo dhawoow Qoyska',
    latestProgress: 'Horumarka Ugu Dambeeya',
    learningProgress: 'Horumarka Waxbarashada',
    noLessonsRecorded: 'Weli ma jiraan casharrado la diiwaan geliyay',
    recentNotes: 'Qoraalka Dhawaan',
    noRecentNotes: 'Ma jiraan qoraal dhawaan',
    noStudentsFound: 'Lama helin ardayda qoyskaan',
    
    // Arabic lesson simplification
    vowelMarks: 'calaamadaha codka',
    connectingLetters: 'xarfaha la isku xidho',
    needsPractice: 'waa in dib loo celcesho',
    
    // Class Detail
    searchStudents: 'Raadi ardayda...',
    age: 'Da\'da',
    currentSurah: 'Suuradda Hadda',
    
    // Student Detail
    studentProfile: 'Taliska Ardayga',
    basicInformation: 'Macluumaadka Aasaasiga',
    gender: 'Jinsiga',
    parentPhone: 'Telefanka Waalidka',
    schedule: 'Jadwalka',
    progress: 'Horumarka',
    welcomeNewStudent: 'Soo dhawoow Ardayga Cusub!',
    startTracking: 'Bilow raadinta horumarka adoo ku daraya casharka koowaad qybta Dhammaan Casharrada.',
    addArabicLessons: '📚 Ku dar casharrada Carbeed si aad u raadsato horumarka akhriska',
    addQuranLessons: '🕌 Ku dar casharrada Quraanka si aad u raadsato xifidka',
    arabicLearningProgress: 'Horumarka Barashada Carbeed',
    letters: 'Xarfaha',
    harakat: 'Dhaqdhaqaaqa',
    joining: 'Isku xidhka',
    words: 'Erayo',
    sentences: 'Weedho',
    readingAchievements: 'Guulaha Akhriska',
    canReadLetters: 'Wuu akhrin karaa xarfaha',
    canReadHarakat: 'Wuu akhrin karaa oo harakat leh',
    canJoinLetters: 'Wuu isku xidhi karaa xarfaha',
    canReadWords: 'Wuu akhrin karaa erayo fudud',
    canReadFluently: 'Si fiican ayuu u akhrin karaa',
    readyForQuran: 'Diyaar u ah Barashada Quraanka! 🎉',
    quranMemorization: 'Horumarka Xifidka Quraanka',
    surahsCompleted: 'Suuradaha la Dhammeeyay',
    lastReview: 'Dib-u-eegista Ugu Dambeysa',
    recentStatus: 'Xaaladda Dhawaan',
    recentCategory: 'Qaybta Dhawaan',
    
    // Madrasah Rules
    madrasahRulesTitle: 'Xeerarka Dugsi',
    welcomeToMadrasah: 'Soo dhawoow Dugsigayaga',
    madrasahDescription: 'Tilmaamahani waxay ka caawiyaan in la abuuro jawi waxbarasho ah oo qof walba ku kori karo aqoontiisa Islaamiga iyo dabeecaddiisa.',
    behaviorConduct: 'Dhaqanka & Hab-dhaqanka',
    attendancePunctuality: 'Soo Galitaanka & Wadnaanta',
    dressCode: 'Qaabka Dharka',
    foodRefreshments: 'Cuntada & Dheergarka',
    learningMaterials: 'Agabka Waxbarashada',
    disciplinaryActions: 'Tallaabooyinka Edbinta',
    guideline: 'tilmaam',
    guidelines: 'tilmaamo',
    barakallahu: 'Barakallahu feekum',
    footerMessage: 'Allah ha idin barakeeyo. Si wada jir ah ayaan u abuuraa jawi waxbarasho oo wanaagsan dhammaan ardayda.',
  }
};

const LanguageContext = createContext();

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

export const LanguageProvider = ({ children }) => {
  const [currentLanguage, setCurrentLanguage] = useState('en');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadLanguage();
  }, []);

  const loadLanguage = async () => {
    try {
      const savedLanguage = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (savedLanguage && (savedLanguage === 'en' || savedLanguage === 'so')) {
        setCurrentLanguage(savedLanguage);
      }
    } catch (error) {
      // Error loading language
    } finally {
      setIsLoading(false);
    }
  };

  const changeLanguage = async (language) => {
    try {
      if (language === 'en' || language === 'so') {
        setCurrentLanguage(language);
        await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, language);
      }
    } catch (error) {
      // Error saving language
    }
  };

  const t = (key) => {
    return translations[currentLanguage]?.[key] || translations.en[key] || key;
  };

  const value = {
    currentLanguage,
    changeLanguage,
    t,
    isLoading,
    isEnglish: currentLanguage === 'en',
    isSomali: currentLanguage === 'so',
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

export default LanguageContext; 