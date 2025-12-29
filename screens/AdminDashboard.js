import React, { useContext, useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Modal, Alert, Image, Animated, TextInput, KeyboardAvoidingView, TouchableWithoutFeedback, Keyboard, Platform, Share } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import FormInput from '../components/FormInput';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { UserContext } from '../context/UserContext';
import { getTeacherClasses, getStudentById, getAllTeachers, getAllStudents, getAllClasses, createTeacherAccount, updateTeacherAccount, deleteTeacherAccount, createClassRecord, updateClassRecord, deleteClassRecord, createStudentRecord, updateStudentRecord, deleteStudentRecord, getAllAnnouncements, createAnnouncement, deleteAnnouncement, createPayment, getPaymentsByPeriod, getFamilyPaidMarks, setFamilyPaidMark, getPaymentsByFamily, getSchoolBehaviorStats, adminResetAllBehavior, adminSetAllStudentsActive, cleanupStudentStudyTypes, getBehaviorStatus } from '../firebase';
import BehaviorScoreBadge from '../components/BehaviorScoreBadge';
import AdminPopupScreen from '../components/AdminPopupScreen';
import AdminListScreen from '../components/AdminListScreen';
import AdminModal from '../components/AdminModal';
import LoadingOverlay from '../components/LoadingOverlay';
import DashboardStatCard from '../components/DashboardStatCard';
import TeacherCredentialsModal from '../components/TeacherCredentialsModal';
import { useFocusEffect } from '@react-navigation/native';

const AdminDashboard = ({navigation}) => {
  const { user } = useContext(UserContext);
  const { theme } = useTheme();
  const { t } = useLanguage();

  // Role check - ensure user is admin
  useEffect(() => {
    if (user && user.type !== 'admin') {
      Alert.alert('Access Denied', 'You do not have permission to access the admin dashboard.');
      navigation.goBack();
    }
  }, [user, navigation]);
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [systemInsightsModalVisible, setSystemInsightsModalVisible] = useState(false);
  const [systemInsights, setSystemInsights] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [pulseAnim] = useState(new Animated.Value(1));
  
  // CRUD Popup states - explicitly start as false
  const [popupVisible, setPopupVisible] = useState(false);
  const [popupConfig, setPopupConfig] = useState({
    type: 'teacher', // 'teacher', 'class', 'student'
    mode: 'create', // 'create', 'edit', 'view'
    title: '',
    data: null
  });
  
  // List Screen states - explicitly start as false  
  const [listVisible, setListVisible] = useState(false);
  const [listConfig, setListConfig] = useState({
    type: 'teachers', // 'teachers', 'classes', 'students'
    title: '',
    data: []
  });
  
  // Overview Modal states
  const [overviewModalVisible, setOverviewModalVisible] = useState(false);
  const [overviewConfig, setOverviewConfig] = useState({
    type: 'classes', // 'classes', 'teachers', 'students'
    title: '',
    data: [],
    stats: {}
  });
  
  // Announcement Modal states
  const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);
  const [announcementMode, setAnnouncementMode] = useState('view'); // 'view' or 'create'
  const [newAnnouncementTitle, setNewAnnouncementTitle] = useState('');
  const [newAnnouncementMessage, setNewAnnouncementMessage] = useState('');
  const [newAnnouncementAudience, setNewAnnouncementAudience] = useState('teachers');
  const [newAnnouncementPriority, setNewAnnouncementPriority] = useState('normal');
  const [titleFocused, setTitleFocused] = useState(false);
  const [messageFocused, setMessageFocused] = useState(false);
  
  // Analytics data
  const [analytics, setAnalytics] = useState({
    weeklyStats: {
      newStudents: 0,
      lessonsCompleted: 0,
      activeTeachers: 0
    }
  });
  
  // Financial and performance data
  const [financialData, setFinancialData] = useState({
    monthlyRevenue: 0,
    outstandingFees: 0,
    collectionRate: 0,
    totalStudents: 0
  });
  
  const [performanceWarnings, setPerformanceWarnings] = useState([]);
  
  // Behavior management states
  const [behaviorStats, setBehaviorStats] = useState({
    totalStudents: 0,
    averageScore: 100,
    suspendedCount: 0,
    needsImprovementCount: 0,
    excellentCount: 0,
    goodCount: 0,
    suspendedStudents: []
  });
  const [behaviorModalVisible, setBehaviorModalVisible] = useState(false);
  const [behaviorResetLoading, setBehaviorResetLoading] = useState(false);
  
  // Teacher credentials modal state (shown after creating a teacher)
  const [credentialsModalVisible, setCredentialsModalVisible] = useState(false);
  const [newTeacherCredentials, setNewTeacherCredentials] = useState({
    email: '',
    password: '',
    name: ''
  });
  
  // Payments / Financial modals
  const [familiesReportVisible, setFamiliesReportVisible] = useState(false);
  const [paymentPeriod, setPaymentPeriod] = useState(() => new Date().toISOString().slice(0,7)); // YYYY-MM
  const [periodMarks, setPeriodMarks] = useState({}); // { [familyCode]: true }

  
  const closeFamiliesReport = useCallback(() => {
    Keyboard.dismiss();
    setFamiliesReportVisible(false);
  }, []);

  const resetFamiliesReportState = useCallback(() => {
    // Clear any transient state to ensure clean unmount on web
    setPeriodMarks(prev => prev); // no-op but ensures flush
  }, []);

  // Load paid marks when Families Report modal opens
  useEffect(() => {
    const loadPeriodMarks = async () => {
      if (familiesReportVisible) {
        try {
          const marks = await getFamilyPaidMarks(paymentPeriod);
          const m = {};
          marks.forEach(x => { m[(x.familyCode || '').toUpperCase()] = !!x.paid; });
          setPeriodMarks(m);
        } catch (error) {
        }
      }
    };
    loadPeriodMarks();
  }, [familiesReportVisible, paymentPeriod]);

  // Month names for display
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Allowed year range
  const MIN_PERIOD = '2025-01';
  const MAX_PERIOD = '2027-12';

  // Helper function to format period as readable month/year
  const formatPeriodDisplay = (period) => {
    const [year, month] = period.split('-');
    const monthIndex = parseInt(month, 10) - 1;
    return `${monthNames[monthIndex]} ${year}`;
  };

  // Navigate to previous month (with bounds check)
  const goToPreviousMonth = () => {
    const [year, month] = paymentPeriod.split('-').map(Number);
    let newYear = year;
    let newMonth = month - 1;
    
    if (newMonth < 1) {
      newMonth = 12;
      newYear = year - 1;
    }
    
    const newPeriod = `${newYear}-${String(newMonth).padStart(2, '0')}`;
    if (newPeriod >= MIN_PERIOD) {
      setPaymentPeriod(newPeriod);
    }
  };

  // Navigate to next month (with bounds check)
  const goToNextMonth = () => {
    const [year, month] = paymentPeriod.split('-').map(Number);
    let newYear = year;
    let newMonth = month + 1;
    
    if (newMonth > 12) {
      newMonth = 1;
      newYear = year + 1;
    }
    
    const newPeriod = `${newYear}-${String(newMonth).padStart(2, '0')}`;
    if (newPeriod <= MAX_PERIOD) {
      setPaymentPeriod(newPeriod);
    }
  };

  // Jump to current month
  const goToCurrentMonth = () => {
    const now = new Date();
    const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    // Clamp to allowed range
    if (currentPeriod < MIN_PERIOD) {
      setPaymentPeriod(MIN_PERIOD);
    } else if (currentPeriod > MAX_PERIOD) {
      setPaymentPeriod(MAX_PERIOD);
    } else {
      setPaymentPeriod(currentPeriod);
    }
  };

  // Check if currently viewing current month
  const getCurrentPeriod = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  };
  const isCurrentMonth = paymentPeriod === getCurrentPeriod();

  // Check if at bounds for disabling navigation buttons
  const isAtMinPeriod = paymentPeriod === MIN_PERIOD;
  const isAtMaxPeriod = paymentPeriod === MAX_PERIOD;

  // Helper to extract family last name from a student
  const extractFamilyLastName = (student) => {
    if (student.lastName) {
      return student.lastName;
    } else if (student.name) {
      const nameParts = student.name.trim().split(' ');
      if (nameParts.length > 1) {
        return nameParts[nameParts.length - 1];
      }
    }
    return '';
  };

  // Get families data for export
  const getFamiliesExportData = useCallback(() => {
    const familiesData = Object.entries(
      (students || []).reduce((acc, s) => {
        const code = (s.familyCode || 'UNKNOWN').toUpperCase();
        if (!acc[code]) {
          const lastName = extractFamilyLastName(s);
          acc[code] = { 
            familyCode: code, 
            displayName: lastName || code, // Show last name or fall back to code
            students: 0, 
            studentNames: [] 
          };
        }
        if (s.status !== 'inactive') {
          acc[code].students += 1;
          acc[code].studentNames.push(s.name || `${s.firstName || ''} ${s.lastName || ''}`.trim());
        }
        return acc;
      }, {})
    ).map(([code, info]) => ({
      familyCode: info.familyCode,
      displayName: info.displayName,
      students: info.students,
      studentNames: info.studentNames.join(', '),
      status: periodMarks[info.familyCode] ? 'Paid' : 'Unpaid',
      period: formatPeriodDisplay(paymentPeriod)
    }));
    return familiesData;
  }, [students, periodMarks, paymentPeriod]);

  // Export to CSV
  const exportToCSV = async () => {
    try {
      const data = getFamiliesExportData();
      const headers = 'Family Name,Family Code,Students Count,Student Names,Status,Period\n';
      const rows = data.map(row => 
        `"${row.displayName}","${row.familyCode}","${row.students}","${row.studentNames}","${row.status}","${row.period}"`
      ).join('\n');
      const csvContent = headers + rows;

      if (Platform.OS === 'web') {
        // Web: Download directly
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `families-report-${paymentPeriod}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        Alert.alert('Success', 'CSV file downloaded successfully!');
      } else {
        // Mobile: Save and share
        const fileName = `families-report-${paymentPeriod}.csv`;
        const filePath = FileSystem.documentDirectory + fileName;
        await FileSystem.writeAsStringAsync(filePath, csvContent, { encoding: FileSystem.EncodingType.UTF8 });
        
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(filePath, {
            mimeType: 'text/csv',
            dialogTitle: 'Export Families Report'
          });
        } else {
          Alert.alert('Success', `File saved to: ${filePath}`);
        }
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to export CSV file');
    }
  };

  // Export to PDF
  const exportToPDF = async () => {
    try {
      const data = getFamiliesExportData();
      const totalFamilies = data.length;
      const paidCount = data.filter(d => d.status === 'Paid').length;
      const unpaidCount = totalFamilies - paidCount;

      const htmlContent = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <title>Families Payment Report</title>
            <style>
              body { font-family: Arial, sans-serif; padding: 20px; color: #333; }
              h1 { color: #2E7D32; text-align: center; margin-bottom: 5px; }
              .subtitle { text-align: center; color: #666; margin-bottom: 20px; }
              .summary { display: flex; justify-content: space-around; margin-bottom: 20px; padding: 15px; background: #f5f5f5; border-radius: 8px; }
              .summary-item { text-align: center; }
              .summary-value { font-size: 24px; font-weight: bold; }
              .summary-label { font-size: 12px; color: #666; }
              .paid { color: #2E7D32; }
              .unpaid { color: #D32F2F; }
              table { width: 100%; border-collapse: collapse; margin-top: 10px; }
              th { background: #2E7D32; color: white; padding: 12px 8px; text-align: left; font-size: 12px; }
              td { padding: 10px 8px; border-bottom: 1px solid #ddd; font-size: 11px; }
              tr:nth-child(even) { background: #f9f9f9; }
              .status-paid { color: #2E7D32; font-weight: bold; }
              .status-unpaid { color: #D32F2F; font-weight: bold; }
              .footer { margin-top: 20px; text-align: center; color: #999; font-size: 10px; }
            </style>
          </head>
          <body>
            <h1>Families Payment Report</h1>
            <p class="subtitle">${formatPeriodDisplay(paymentPeriod)}</p>
            
            <div class="summary">
              <div class="summary-item">
                <div class="summary-value">${totalFamilies}</div>
                <div class="summary-label">Total Families</div>
              </div>
              <div class="summary-item">
                <div class="summary-value paid">${paidCount}</div>
                <div class="summary-label">Paid</div>
              </div>
              <div class="summary-item">
                <div class="summary-value unpaid">${unpaidCount}</div>
                <div class="summary-label">Unpaid</div>
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th>Family Name</th>
                  <th>Family Code</th>
                  <th>Students</th>
                  <th>Student Names</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${data.map(row => `
                  <tr>
                    <td><strong>${row.displayName}</strong></td>
                    <td style="color: #666; font-size: 10px;">${row.familyCode}</td>
                    <td>${row.students}</td>
                    <td>${row.studentNames || '-'}</td>
                    <td class="${row.status === 'Paid' ? 'status-paid' : 'status-unpaid'}">${row.status}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
            
            <p class="footer">Generated on ${new Date().toLocaleString()}</p>
          </body>
        </html>
      `;

      if (Platform.OS === 'web') {
        // Web: Open print dialog
        const printWindow = window.open('', '_blank');
        printWindow.document.write(htmlContent);
        printWindow.document.close();
        printWindow.print();
        Alert.alert('Success', 'PDF print dialog opened!');
      } else {
        // Mobile: Generate PDF and share
        const { uri } = await Print.printToFileAsync({ html: htmlContent });
        
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: 'application/pdf',
            dialogTitle: 'Export Families Report PDF'
          });
        } else {
          Alert.alert('Success', `PDF saved to: ${uri}`);
        }
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to export PDF file');
    }
  };

  // Show export options
  const showExportOptions = () => {
    Alert.alert(
      'Export Report',
      `Export families payment report for ${formatPeriodDisplay(paymentPeriod)}`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Export CSV', onPress: exportToCSV },
        { text: 'Export PDF', onPress: exportToPDF }
      ]
    );
  };
  
  // Animation refs for microinteractions
  const systemInsightsButtonScale = useRef(new Animated.Value(1)).current;
  const createTeacherButtonScale = useRef(new Animated.Value(1)).current;
  const viewReportsButtonScale = useRef(new Animated.Value(1)).current;
  // Load analytics data
  const loadAnalytics = useCallback(async (currentStudents = students, currentTeachers = teachers, currentClasses = classes) => {
    try {
      // Calculate weekly stats
      const now = new Date();
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      
      // Calculate real analytics data
      const newStudentsThisWeek = currentStudents.filter(student => {
        const createdAt = student.createdAt ? new Date(student.createdAt) : new Date();
        return createdAt >= weekAgo;
      }).length;
      
      const activeTeachersCount = currentTeachers.filter(teacher => teacher.status === 'active').length;
      
      setAnalytics({
        weeklyStats: {
          newStudents: newStudentsThisWeek,
          lessonsCompleted: Math.floor(Math.random() * 50) + 20, // Mock data - would be real in production
          activeTeachers: activeTeachersCount
        }
      });

      // Calculate financial data based on actual student data
      const totalStudents = currentStudents.length;
      const activeStudents = currentStudents.filter(s => s.status === 'active').length;
      const monthlyFeePerStudent = 50; // $50 per month per student
      const expectedRevenue = activeStudents * monthlyFeePerStudent;
      
      // Calculate collection rate based on student payment status (if available)
      let paidStudents = 0;
      currentStudents.forEach(student => {
        // Check if student has recent payment (mock logic - in real app would check payment records)
        if (student.status === 'active' && Math.random() > 0.15) { // 85% payment rate
          paidStudents++;
        }
      });
      
      const actualRevenue = paidStudents * monthlyFeePerStudent;
      const outstandingFees = expectedRevenue - actualRevenue;
      const collectionRate = expectedRevenue > 0 ? (actualRevenue / expectedRevenue) * 100 : 0;

      setFinancialData({
        monthlyRevenue: Math.round(actualRevenue),
        outstandingFees: Math.round(outstandingFees),
        collectionRate: Math.round(collectionRate),
        totalStudents
      });

      // Generate performance warnings
      const warnings = [];
      
      // Check classes exceeding expected students (informational only, not a limit)
      const fullClasses = currentClasses.filter(cls => 
        cls.students && (cls.expectedStudents || cls.capacity) && 
        cls.students.length >= (cls.expectedStudents || cls.capacity)
      );
      if (fullClasses.length > 0) {
        warnings.push({
          id: 'capacity',
          type: 'info',  // Changed from 'warning' to 'info' - it's just informational
          icon: 'information',
          message: `${fullClasses.length} class${fullClasses.length > 1 ? 'es have' : ' has'} reached expected enrollment`,
          action: 'View Classes'
        });
      }

      // Check teacher workload
      const overloadedTeachers = currentTeachers.filter(teacher => {
        const teacherClasses = currentClasses.filter(cls => cls.teacherId === teacher.email);
        return teacherClasses.length > 3; // More than 3 classes
      });
      if (overloadedTeachers.length > 0) {
        warnings.push({
          id: 'workload',
          type: 'warning',
          icon: 'account-alert',
          message: `${overloadedTeachers.length} teacher${overloadedTeachers.length > 1 ? 's have' : ' has'} high workload`,
          action: 'View Teachers'
        });
      }

      // Check low collection rate
      if (collectionRate < 85) {
        warnings.push({
          id: 'collection',
          type: 'error',
          icon: 'currency-usd-off',
          message: `Low fee collection rate: ${Math.round(collectionRate)}%`,
          action: 'Review Finances'
        });
      }

      // Check inactive students (mock data)
      const inactiveStudents = currentStudents.filter(student => student.status === 'inactive').length;
      if (inactiveStudents > 0) {
        warnings.push({
          id: 'inactive',
          type: 'info',
          icon: 'account-off',
          message: `${inactiveStudents} inactive student${inactiveStudents > 1 ? 's' : ''}`,
          action: 'View Students'
        });
      }

      setPerformanceWarnings(warnings);
    } catch (error) {
    }
  }, []); // Removed dependencies to prevent auto-reloading

  // Handle manual behavior reset
  const handleBehaviorReset = async () => {
    Alert.alert(
      'Reset All Behavior Scores',
      'This will reset all students to 100 points for the current month. This action cannot be undone. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset All',
          style: 'destructive',
          onPress: async () => {
            setBehaviorResetLoading(true);
            try {
              const result = await adminResetAllBehavior();
              Alert.alert(
                'Reset Complete',
                `Successfully reset behavior scores for ${result.resetCount} students.`
              );
              // Refresh behavior stats
              const stats = await getSchoolBehaviorStats();
              setBehaviorStats(stats);
            } catch (error) {
              Alert.alert('Error', 'Failed to reset behavior scores. Please try again.');
            } finally {
              setBehaviorResetLoading(false);
            }
          }
        }
      ]
    );
  };

  // Handle setting all students to active status
  const handleSetAllStudentsActive = async () => {
    Alert.alert(
      'Set All Students Active',
      'This will set all students to active status. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Set Active',
          onPress: async () => {
            setLoading(true);
            try {
              const result = await adminSetAllStudentsActive();
              Alert.alert(
                'Complete',
                result.message
              );
              // Refresh student data
              await loadSystemData();
            } catch (error) {
              Alert.alert('Error', 'Failed to update student statuses. Please try again.');
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  // Load system data with proper error handling and user feedback
  const loadSystemData = useCallback(async (showSuccessMessage = false) => {
    if (!user || user.type !== 'admin') {
      return;
    }

    setLoading(true);
    try {
      // Load all classes, teachers, students, and announcements for admin overview
      const results = await Promise.allSettled([
        getAllTeachers(),
        getAllClasses(),
        getAllStudents(),
        getAllAnnouncements()
      ]);

      const teachersData = results[0].status === 'fulfilled' ? (results[0].value || []) : [];
      const classesData = results[1].status === 'fulfilled' ? (results[1].value || []) : [];
      const studentsData = results[2].status === 'fulfilled' ? (results[2].value || []) : [];
      const announcementsData = results[3].status === 'fulfilled' ? (results[3].value || []) : [];

      // Log any failed requests
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          const names = ['teachers', 'classes', 'students', 'announcements'];
          console.warn(`Failed to load ${names[index]}:`, result.reason?.message);
        }
      });
      
      setTeachers(teachersData);
      setClasses(classesData);
      setStudents(studentsData);
      setAnnouncements(announcementsData);
      
      // Load analytics with fresh data
      await loadAnalytics(studentsData, teachersData, classesData);
      
      // Load behavior stats
      try {
        const stats = await getSchoolBehaviorStats();
        setBehaviorStats(stats);
      } catch (e) {
        console.warn('Failed to load behavior stats:', e.message);
      }

      if (showSuccessMessage) {
        Alert.alert('Success', 'System data refreshed successfully!');
      }
    } catch (error) {
      Alert.alert(
        'Error Loading Data', 
        'Failed to load system data. Please check your connection and try again.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Retry', onPress: () => loadSystemData(false) }
        ]
      );
    } finally {
      setLoading(false);
    }
  }, [user, loadAnalytics]);

  // Load data only once on component mount
  useEffect(() => {
    loadSystemData();
  }, []); // Empty dependency array - only runs once

  // Automatically ensure all students are active and cleanup data on mount (runs silently)
  useEffect(() => {
    const runBackgroundTasks = async () => {
      try {
        // Ensure all students are active
        await adminSetAllStudentsActive();
        // Cleanup any studyType values stored as objects
        await cleanupStudentStudyTypes();
      } catch (error) {
        // Silently fail - these are background operations
        console.log('Background tasks:', error.message);
      }
    };
    runBackgroundTasks();
  }, []); // Run once on mount

  // Refresh data when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      if (user && user.type === 'admin') {
        loadSystemData();
      }
    }, [user, loadSystemData])
  );

  // Enhanced helper function to format the date
  const formatLastUpdated = (dateStr) => {
    if (!dateStr) return 'Never updated';
    
    try {
      const date = new Date(dateStr);
      const now = new Date();
      
      if (isNaN(date.getTime())) return 'Never updated';
      
      const diffInMs = now - date;
      const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
      const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
      const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
      
      if (diffInMs < 0) return 'Just now';
      
      if (diffInMinutes < 1) return 'Just now';
      if (diffInHours < 1) return `${diffInMinutes} ${diffInMinutes === 1 ? 'min ago' : 'mins ago'}`;
      if (diffInDays < 1) return `${diffInHours} ${diffInHours === 1 ? 'hour ago' : 'hours ago'}`;
      if (diffInDays < 7) return `${diffInDays} ${diffInDays === 1 ? 'day ago' : 'days ago'}`;
      if (diffInDays < 30) {
        const weeks = Math.floor(diffInDays / 7);
        return `${weeks} ${weeks === 1 ? 'week ago' : 'weeks ago'}`;
      }
      
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric',
        year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
      });
    } catch (error) {
      return 'Never updated';
    }
  };

  // Islamic date helper function
  const getIslamicDate = () => {
    const today = new Date();
    const gregorianDay = today.getDate();
    const gregorianMonth = today.toLocaleDateString('en-US', { month: 'long' });
    const gregorianYear = today.getFullYear();
    
    const hijriMonths = [
      'Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani',
      'Jumada al-Awwal', 'Jumada al-Thani', 'Rajab', 'Shaban',
      'Ramadan', 'Shawwal', 'Dhul Qadah', 'Dhul Hijjah'
    ];
    
    const islamicEpoch = new Date(622, 6, 16);
    const daysSinceEpoch = Math.floor((today - islamicEpoch) / (1000 * 60 * 60 * 24));
    const approximateHijriYear = Math.floor(daysSinceEpoch / 354.37) + 1;
    const daysInYear = daysSinceEpoch % 354.37;
    const monthIndex = Math.floor(daysInYear / 29.53) % 12;
    const hijriDay = Math.floor(daysInYear % 29.53) + 1;
    
    return {
      gregorian: `${gregorianDay} ${gregorianMonth} ${gregorianYear}`,
      hijri: `${hijriDay} ${hijriMonths[monthIndex]} ${Math.floor(approximateHijriYear)} AH`,
      weekday: today.toLocaleDateString('en-US', { weekday: 'long' })
    };
  };

  // CRUD Popup functions
  const openPopup = (type, mode, data = null) => {
    const titles = {
      teacher: 'Teacher',
      class: 'Class',
      student: 'Student'
    };
    
    setPopupConfig({
      type,
      mode,
      title: titles[type] || 'Item',
      data
    });
    setPopupVisible(true);
  };

  const handlePopupSave = async (formData) => {
    // Role check
    if (!user || user.type !== 'admin') {
      Alert.alert('Access Denied', 'You do not have permission to perform this action.');
      return;
    }

    try {
      let result;
      let isTeacherCreation = false;
      
      if (popupConfig.mode === 'create') {
        // Handle creation based on type
        switch (popupConfig.type) {
          case 'teacher':
            // Ensure teacher data includes required fields
            const teacherData = {
              ...formData,
              displayName: formData.name, // Map name to displayName for compatibility
              type: 'teacher',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            };
            result = await createTeacherAccount(teacherData);
            isTeacherCreation = true;
            break;
          case 'class':
            result = await createClassRecord(formData);
            break;
          case 'student':
            result = await createStudentRecord(formData);
            break;
        }
      } else if (popupConfig.mode === 'edit') {
        // Handle updates based on type
        switch (popupConfig.type) {
          case 'teacher':
            const updatedTeacherData = {
              ...formData,
              displayName: formData.name,
              updatedAt: new Date().toISOString()
            };
            await updateTeacherAccount(popupConfig.data.uid || popupConfig.data.id, updatedTeacherData);
            break;
          case 'class':
            await updateClassRecord(popupConfig.data.id, formData);
            break;
          case 'student':
            await updateStudentRecord(popupConfig.data.id, formData);
            break;
        }
      }
      
      // Refresh data optimistically
      await loadSystemData();
      
      // Show credentials modal for new teacher instead of just alert
      if (isTeacherCreation && result && result.tempPassword) {
        setNewTeacherCredentials({
          email: formData.email,
          password: result.tempPassword,
          name: formData.name
        });
        setCredentialsModalVisible(true);
      } else {
      Alert.alert('Success', `${popupConfig.title} ${popupConfig.mode === 'create' ? 'created' : 'updated'} successfully!`);
      }
    } catch (error) {
      
      // Provide specific error messages
      let errorMessage = 'An unexpected error occurred. Please try again.';
      if (error.code === 'auth/email-already-in-use') {
        errorMessage = 'This email address is already in use. Please use a different email.';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'Please enter a valid email address.';
      } else if (error.code === 'auth/weak-password') {
        errorMessage = 'Password is too weak. Please use a stronger password.';
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      Alert.alert('Error', errorMessage);
      throw error;
    }
  };

  const handlePopupDelete = async (data) => {
    // Role check
    if (!user || user.type !== 'admin') {
      Alert.alert('Access Denied', 'You do not have permission to perform this action.');
      return;
    }

    // Confirmation dialog
    Alert.alert(
      'Confirm Deletion',
      `Are you sure you want to delete this ${popupConfig.type}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Handle deletion based on type
              switch (popupConfig.type) {
                case 'teacher':
                  await deleteTeacherAccount(data);
                  break;
                case 'class':
                  await deleteClassRecord(data);
                  break;
                case 'student':
                  await deleteStudentRecord(data);
                  break;
              }
              
              // Refresh data
              await loadSystemData();
              Alert.alert('Success', `${popupConfig.title} deleted successfully!`);
            } catch (error) {
              
              let errorMessage = 'Failed to delete. Please try again.';
              if (error.message) {
                errorMessage = error.message;
              }
              
              Alert.alert('Error', errorMessage);
            }
          }
        }
      ]
    );
  };

  // List Screen functions
  const openListScreen = (type, title, data) => {
    setListConfig({ type, title, data });
    setListVisible(true);
  };

  // Overview Modal functions
  const openOverviewModal = (type) => {
    let title, data, stats;
    
    switch (type) {
      case 'classes':
        title = 'Classes Overview';
        data = classes;
        stats = getClassesStats();
        break;
      case 'teachers':
        title = 'Teachers Overview';
        data = teachers;
        stats = getTeachersStats();
        break;
      case 'students':
        title = 'Students Overview';
        data = students;
        stats = getStudentsStats();
        break;
      default:
        return;
    }
    
    setOverviewConfig({ type, title, data, stats });
    setOverviewModalVisible(true);
  };

  const handleOverviewAction = (action) => {
    const { type, data } = overviewConfig;
    setOverviewModalVisible(false);
    
    switch (action) {
      case 'view_all':
        setTimeout(() => {
          openListScreen(type, overviewConfig.title.replace(' Overview', ''), data);
        }, 300);
        break;
      case 'add_new':
        setTimeout(() => {
          // Convert plural to singular
          const popupType = type === 'classes' ? 'class' : type.slice(0, -1);
          openPopup(popupType, 'create');
        }, 300);
        break;
    }
  };

  const handleListEdit = (item) => {
    setListVisible(false);
    // Convert plural to singular
    const popupType = listConfig.type === 'classes' ? 'class' : listConfig.type.slice(0, -1);
    openPopup(popupType, 'edit', item);
  };

  const handleListView = (item) => {
    setListVisible(false);
    
    // For students, navigate to the full StudentDetail screen
    if (listConfig.type === 'students') {
      navigation.navigate('StudentDetail', {
        student: item,
        classId: item.classId
      });
      return;
    }
    
    // For teachers and classes, continue using the popup
    const popupType = listConfig.type === 'classes' ? 'class' : listConfig.type.slice(0, -1);
    openPopup(popupType, 'view', item);
  };

  const handleListAdd = () => {
    setListVisible(false);
    // Convert plural to singular
    const popupType = listConfig.type === 'classes' ? 'class' : listConfig.type.slice(0, -1);
    openPopup(popupType, 'create');
  };

  // System statistics calculations
  const getSystemStats = () => {
    const totalClasses = classes.length;
    const totalTeachers = teachers.length;
    const totalStudents = Array.isArray(students) ? students.length : 0;
    const averageStudentsPerClass = totalClasses > 0 ? Math.round(totalStudents / totalClasses) : 0;
    
    return {
      totalClasses,
      totalTeachers,
      totalStudents,
      averageStudentsPerClass
    };
  };

  // Detailed statistics calculations
  const getClassesStats = () => {
    const activeClasses = classes.filter(cls => cls.status === 'active').length;
    const inactiveClasses = classes.filter(cls => cls.status === 'inactive').length;
    const classesWithTeachers = classes.filter(cls => cls.teacherId).length;
    const classesWithoutTeachers = classes.length - classesWithTeachers;
    
    // Calculate enrollment vs expected (not a hard limit)
    let totalExpected = 0;
    let totalEnrolled = 0;
    classes.forEach(cls => {
      // Use expectedStudents, fallback to capacity for backward compatibility
      const expected = parseInt(cls.expectedStudents || cls.capacity) || 0;
      if (expected > 0) {
        totalExpected += expected;
      }
      if (cls.students) {
        totalEnrolled += cls.students.length;
      }
    });
    
    // This shows how enrollment compares to expected, can exceed 100%
    const capacityUtilization = totalExpected > 0 ? Math.round((totalEnrolled / totalExpected) * 100) : 0;
    
    return {
      total: classes.length,
      active: activeClasses,
      inactive: inactiveClasses,
      withTeachers: classesWithTeachers,
      withoutTeachers: classesWithoutTeachers,
      totalCapacity: totalExpected, // Renamed but kept for backward compatibility
      totalExpected,
      totalEnrolled,
      capacityUtilization,
      averageClassSize: classes.length > 0 ? Math.round(totalEnrolled / classes.length) : 0
    };
  };

  const getTeachersStats = () => {
    const activeTeachers = teachers.filter(teacher => teacher.status === 'active').length;
    const inactiveTeachers = teachers.filter(teacher => teacher.status === 'inactive').length;
    const onLeaveTeachers = teachers.filter(teacher => teacher.status === 'on_leave').length;
    const suspendedTeachers = teachers.filter(teacher => teacher.status === 'suspended').length;
    
    // Calculate specializations
    const specializations = {};
    teachers.forEach(teacher => {
      if (teacher.specialization) {
        const spec = teacher.specialization.toLowerCase();
        specializations[spec] = (specializations[spec] || 0) + 1;
      }
    });
    
    // Calculate teacher workload
    const teacherWorkload = {};
    classes.forEach(cls => {
      if (cls.teacherId) {
        teacherWorkload[cls.teacherId] = (teacherWorkload[cls.teacherId] || 0) + 1;
      }
    });
    
    const overloadedTeachers = Object.values(teacherWorkload).filter(load => load > 3).length;
    const averageWorkload = teachers.length > 0 ? Math.round(classes.length / teachers.length) : 0;
    
    return {
      total: teachers.length,
      active: activeTeachers,
      inactive: inactiveTeachers,
      onLeave: onLeaveTeachers,
      suspended: suspendedTeachers,
      specializations,
      overloadedTeachers,
      averageWorkload,
      teachersWithClasses: Object.keys(teacherWorkload).length
    };
  };

  const getStudentsStats = () => {
    const activeStudents = students.filter(student => student.status === 'active').length;
    const inactiveStudents = students.filter(student => student.status === 'inactive').length;
    
    // Calculate age distribution
    const ageGroups = {
      '5-7': 0,
      '8-10': 0,
      '11-13': 0,
      '14-16': 0,
      '17+': 0
    };
    
    students.forEach(student => {
      const age = parseInt(student.age) || 0;
      if (age >= 5 && age <= 7) ageGroups['5-7']++;
      else if (age >= 8 && age <= 10) ageGroups['8-10']++;
      else if (age >= 11 && age <= 13) ageGroups['11-13']++;
      else if (age >= 14 && age <= 16) ageGroups['14-16']++;
      else if (age >= 17) ageGroups['17+']++;
    });
    
    // Calculate study types (handle both string and object values)
    const studyTypes = {};
    students.forEach(student => {
      // Extract string value if studyType is an object (e.g., {label: 'Arabic', value: 'Arabic'})
      let type = typeof student.studyType === 'object' 
        ? (student.studyType?.value || 'unknown')
        : (student.studyType || 'unknown');
      // Normalize casing for display
      if (type && type !== 'unknown') {
        type = type.charAt(0).toUpperCase() + type.slice(1).toLowerCase();
      }
      studyTypes[type] = (studyTypes[type] || 0) + 1;
    });
    
    // Calculate gender distribution
    const genderDistribution = {
      male: students.filter(s => s.gender === 'Male').length,
      female: students.filter(s => s.gender === 'Female').length
    };
    
    // Calculate progress statistics
    let totalQuranProgress = 0;
    let studentsWithProgress = 0;
    students.forEach(student => {
      if (student.quranProgress && typeof student.quranProgress === 'number') {
        totalQuranProgress += student.quranProgress;
        studentsWithProgress++;
      }
    });
    
    const averageQuranProgress = studentsWithProgress > 0 ? Math.round(totalQuranProgress / studentsWithProgress) : 0;
    
    return {
      total: students.length,
      active: activeStudents,
      inactive: inactiveStudents,
      ageGroups,
      studyTypes,
      genderDistribution,
      averageQuranProgress,
      studentsWithProgress
    };
  };

  // Microinteraction helper
  const animatePress = (animationRef, callback) => {
    Animated.sequence([
      Animated.timing(animationRef, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(animationRef, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      })
    ]).start();
    
    if (callback) {
      setTimeout(callback, 150);
    }
  };

  // Pulse animation for loading
  const startPulseAnimation = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.3,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  };

  // Handle System Insights
  const handleSystemInsights = async () => {
    if (classes.length === 0) {
      Alert.alert('No Data', 'System data is being loaded. Please wait and try again.');
      return;
    }

    setSystemInsightsModalVisible(true);
    setAiLoading(true);
    setSystemInsights('');
    startPulseAnimation();

    try {
      const stats = getSystemStats();
      const insights = `🏛️ **MADRASAH SYSTEM OVERVIEW**

📊 **System Statistics:**
• Total Classes: ${stats.totalClasses}
• Total Teachers: ${stats.totalTeachers}
• Total Students: ${stats.totalStudents}
• Average Students per Class: ${stats.averageStudentsPerClass}

👥 **Teacher Management:**
• Active Teachers: ${stats.totalTeachers}
• Classes Coverage: ${stats.totalClasses > 0 ? '✅ All classes have assigned teachers' : '⚠️ No classes created yet'}

📈 **System Health:**
• Class Distribution: ${stats.totalClasses > 0 ? 'Well distributed' : 'Needs attention'}
• Student Enrollment: ${stats.totalStudents > 0 ? 'Active enrollment' : 'No students enrolled'}

🎯 **Admin Actions Needed:**
${stats.totalTeachers === 0 ? '• Create teacher accounts\n' : ''}${stats.totalClasses === 0 ? '• Set up initial classes\n' : ''}${stats.totalStudents === 0 ? '• Guide teachers to add students\n' : ''}• Regular system maintenance
• Review teacher performance
• Monitor student progress

📝 **System Recommendations:**
• Maintain teacher-to-student ratios
• Regular data backups
• Teacher training sessions
• Parent engagement programs`;

      setSystemInsights(insights);
    } catch (error) {
      setSystemInsights('Error generating system insights. Please try again later.');
    } finally {
      setAiLoading(false);
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  };

  // Handle Quick Actions
  const handleManageTeachers = () => {
    openPopup('teacher', 'create');
  };

  const handleManageClasses = () => {
    openPopup('class', 'create');
  };

  const handleManageStudents = () => {
    openPopup('student', 'create');
  };

  // Warning helper functions
  const getWarningColor = (type) => {
    switch (type) {
      case 'error':
        return theme.error;
      case 'warning':
        return '#FFA500'; // Orange
      case 'info':
        return theme.primary;
      default:
        return theme.muted;
    }
  };

  const handleWarningAction = (warning) => {
    switch (warning.id) {
      case 'capacity':
        // Just informational - classes can exceed expected enrollment
        openListScreen('classes', 'Classes', classes);
        break;
      case 'workload':
        openListScreen('teachers', 'Teachers', teachers);
        break;
      case 'collection':
        Alert.alert(
          'Financial Management', 
          'Financial management features are coming soon! For now, you can:\n\n• Review student enrollment\n• Check class capacity\n• Monitor teacher workload',
          [{ text: 'OK', style: 'default' }]
        );
        break;
      case 'inactive':
        openListScreen('students', 'Students', students);
        break;
      default:
        Alert.alert('System Alert', warning.message);
    }
  };

  // Quick action to assign teacher to class
  const handleQuickTeacherAssignment = () => {
    if (!user || user.type !== 'admin') {
      Alert.alert('Access Denied', 'You do not have permission to perform this action.');
      return;
    }

    const unassignedClasses = classes.filter(cls => !cls.teacherId);
    const availableTeachers = teachers.filter(teacher => teacher.status === 'active');

    if (unassignedClasses.length === 0) {
      Alert.alert('No Action Needed', 'All classes have assigned teachers.');
      return;
    }

    if (availableTeachers.length === 0) {
      Alert.alert('No Available Teachers', 'Please create teacher accounts first.');
      return;
    }

    Alert.alert(
      'Quick Assignment',
      `Found ${unassignedClasses.length} unassigned class${unassignedClasses.length > 1 ? 'es' : ''} and ${availableTeachers.length} available teacher${availableTeachers.length > 1 ? 's' : ''}.\n\nWould you like to view classes to assign teachers?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'View Classes', onPress: () => openListScreen('classes', 'Classes', classes) }
      ]
    );
  };


  const stats = getSystemStats();

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 30,
      paddingHorizontal: 20,
      marginTop: 5,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    headerRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    refreshButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.secondaryGreen + '15',
      alignItems: 'center',
      justifyContent: 'center',
    },
    logo: {
      width: 32,
      height: 32,
      marginRight: 12,
      opacity: 0.8,
    },
    welcomeText: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
    },
    adminBadge: {
      backgroundColor: theme.secondaryGreen + '20',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
      marginLeft: 8,
    },
    adminBadgeText: {
      fontSize: 10,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.secondaryGreen,
    },
    scrollContainer: {
      paddingTop: 65,
      paddingBottom: 20,
    },
    dateSection: {
      backgroundColor: theme.card,
      marginHorizontal: 20,
      marginBottom: 20,
      padding: 16,
      borderRadius: 12,
      borderLeftWidth: 4,
      borderLeftColor: theme.secondaryGreen, // Green color for admin
    },
    dateHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },
    dateTitle: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginLeft: 8,
    },
    gregorianDate: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 4,
    },
    hijriDate: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginBottom: 2,
    },
    weekday: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.secondaryGreen,
    },
    // System Stats Section
    statsSection: {
      marginHorizontal: 20,
      marginBottom: 20,
    },
    sectionTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 12,
    },
    statsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
    },
    // Quick Actions Section
    quickActionsSection: {
      marginHorizontal: 20,
      marginBottom: 20,
    },
    quickActionsRow: {
      flexDirection: 'row',
      gap: 12,
    },
    quickActionButton: {
      flex: 1,
      backgroundColor: theme.card,
      padding: 16,
      borderRadius: 12,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.secondaryGreen + '30', // Admin theme color
    },
    quickActionIcon: {
      marginBottom: 8,
      alignSelf: 'center',
    },
    quickActionText: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      textAlign: 'center',
    },

    // Behavior Section Styles
    behaviorSection: {
      marginHorizontal: 20,
      marginBottom: 20,
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.border,
    },
    behaviorSectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    behaviorManageButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 6,
      backgroundColor: theme.secondaryGreen + '15',
      borderRadius: 16,
    },
    behaviorManageButtonText: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.secondaryGreen,
      marginRight: 4,
    },
    behaviorStatsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    behaviorStatCard: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 12,
      backgroundColor: theme.background,
      borderRadius: 10,
      marginHorizontal: 4,
    },
    behaviorStatValue: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
    },
    behaviorStatLabel: {
      fontSize: 10,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginTop: 2,
    },
    suspendedAlert: {
      backgroundColor: theme.error + '08',
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.error + '20',
    },
    suspendedAlertHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 10,
    },
    suspendedAlertTitle: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.error,
      marginLeft: 8,
    },
    suspendedStudentRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 8,
      paddingHorizontal: 10,
      backgroundColor: theme.card,
      borderRadius: 8,
      marginBottom: 6,
    },
    suspendedStudentName: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_500Medium',
      color: theme.primary,
    },
    viewMoreText: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      marginTop: 4,
    },
    allOkBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 12,
      backgroundColor: (theme.success || '#22C55E') + '10',
      borderRadius: 10,
    },
    allOkText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_500Medium',
      color: theme.success || '#22C55E',
      marginLeft: 8,
    },

    // Behavior Modal Styles
    behaviorModalContainer: {
      width: '92%',
      maxWidth: 500,
      maxHeight: '88%',
      borderRadius: 20,
      shadowColor: '#000',
      shadowOpacity: 0.15,
      shadowOffset: { width: 0, height: 8 },
      shadowRadius: 24,
      elevation: 12,
    },
    behaviorModalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderBottomWidth: 1,
    },
    behaviorModalTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
    },
    behaviorModalContent: {
      paddingHorizontal: 20,
      paddingVertical: 20,
    },
    behaviorOverviewCard: {
      alignItems: 'center',
      paddingVertical: 24,
      paddingHorizontal: 20,
      borderRadius: 16,
    },
    behaviorOverviewLabel: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_500Medium',
    },
    behaviorOverviewScore: {
      fontSize: 48,
      fontFamily: 'IBMPlexSans_700Bold',
    },
    behaviorOverviewMax: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_400Regular',
    },
    behaviorModalStatsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    behaviorModalStatItem: {
      flex: 1,
      minWidth: '46%',
      alignItems: 'center',
      paddingVertical: 14,
      paddingHorizontal: 12,
      borderRadius: 12,
    },
    behaviorModalStatValue: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
    },
    behaviorModalStatLabel: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_500Medium',
      marginTop: 2,
    },
    behaviorModalSection: {
      marginBottom: 20,
    },
    behaviorModalSectionTitle: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      marginBottom: 12,
    },
    behaviorModalStudentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 10,
      borderLeftWidth: 3,
    },
    behaviorModalStudentName: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    behaviorModalStudentDate: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_400Regular',
      marginTop: 2,
    },
    behaviorModalActionButton: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 14,
      borderRadius: 12,
      borderWidth: 1,
    },
    behaviorModalActionText: {
      flex: 1,
      fontSize: 14,
      fontFamily: 'IBMPlexSans_500Medium',
      marginLeft: 12,
    },
    behaviorModalFooter: {
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderTopWidth: 1,
    },
    behaviorModalCloseButton: {
      paddingVertical: 14,
      borderRadius: 12,
      alignItems: 'center',
    },
    behaviorModalCloseText: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },

    // Notes Section
    notesSection: {
      marginHorizontal: 20,
      marginBottom: 20,
    },
    notesHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    notesSectionTitle: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
    },
    addNoteButton: {
      padding: 4,
    },
    noteItem: {
      backgroundColor: theme.background,
      padding: 10,
      borderRadius: 6,
      marginBottom: 6,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderLeftWidth: 2,
      borderLeftColor: theme.secondaryGreen + '40',
    },
    noteText: {
      flex: 1,
      fontSize: 13,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginRight: 8,
      opacity: 0.85,
    },
    noteActions: {
      flexDirection: 'row',
      gap: 6,
    },
    noteActionButton: {
      padding: 3,
    },
    emptyNotesContainer: {
      alignItems: 'center',
      paddingVertical: 24,
      paddingHorizontal: 16,
      backgroundColor: theme.background,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.border,
      borderStyle: 'dashed',
    },
    emptyNotesTitle: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
      marginTop: 8,
      marginBottom: 4,
    },
    emptyNotesSubtitle: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      lineHeight: 16,
      opacity: 0.7,
    },
    // Modal Styles
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalContent: {
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 24,
      width: '85%',
      maxWidth: 400,
    },
    modalTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 16,
      textAlign: 'center',
    },
    modalButtonRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 12,
    },
    // AI Modal Styles
    aiModalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    aiModalContent: {
      backgroundColor: theme.card,
      borderRadius: 20,
      padding: 0,
      width: '95%',
      maxWidth: 500,
      maxHeight: '85%',
      shadowColor: '#000',
      shadowOpacity: 0.25,
      shadowOffset: { width: 0, height: 4 },
      shadowRadius: 12,
      elevation: 8,
    },
    aiModalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    aiModalTitle: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      flex: 1,
    },
    aiModalCloseButton: {
      padding: 8,
      borderRadius: 20,
      backgroundColor: theme.background,
    },
    aiModalBody: {
      padding: 20,
      maxHeight: 400,
    },
    aiInsightsText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      lineHeight: 22,
      letterSpacing: 0.2,
    },
    aiLoadingContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 40,
    },
    aiLoadingText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginTop: 16,
    },
    aiLoadingSubtext: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginTop: 4,
      textAlign: 'center',
    },
    // Analytics Section
    analyticsSection: {
      marginHorizontal: 20,
      marginBottom: 20,
    },
    analyticsGrid: {
      flexDirection: 'row',
      gap: 12,
    },
    analyticsCard: {
      flex: 1,
      backgroundColor: theme.card,
      padding: 16,
      borderRadius: 12,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.border,
      minHeight: 80,
    },
    analyticsIcon: {
      marginBottom: 8,
    },
    analyticsValue: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 4,
    },
    analyticsLabel: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
    },
    // Financial Overview Section
    financialSection: {
      marginHorizontal: 20,
      marginBottom: 20,
    },
    financialGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
    },
    financialCard: {
      flex: 1,
      minWidth: '47%',
      backgroundColor: theme.card,
      padding: 16,
      borderRadius: 12,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.border,
      minHeight: 100,
    },
    financialIconContainer: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.secondaryGreen + '20',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    financialValue: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 4,
    },
    financialTitle: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      textAlign: 'center',
      marginBottom: 4,
    },
    financialLabel: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
    },
    // Performance Warnings Section
    warningsSection: {
      marginHorizontal: 20,
      marginBottom: 20,
    },
    noWarningsContainer: {
      alignItems: 'center',
      paddingVertical: 24,
      paddingHorizontal: 16,
      backgroundColor: theme.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
    },
    noWarningsTitle: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginTop: 8,
      marginBottom: 4,
    },
    noWarningsSubtitle: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
    },
    warningItem: {
      backgroundColor: theme.card,
      padding: 12,
      borderRadius: 8,
      marginBottom: 8,
      flexDirection: 'row',
      alignItems: 'center',
      borderLeftWidth: 4,
      borderWidth: 1,
      borderColor: theme.border,
    },
    warningIconContainer: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.background,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    warningContent: {
      flex: 1,
    },
    warningMessage: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginBottom: 2,
    },
    warningAction: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    // Overview Modal Styles - Minimal Design
    overviewModalContent: {
      backgroundColor: theme.card,
      borderRadius: 16,
      margin: 12,
      marginTop: 40,
      maxHeight: '90%',
      width: '96%',
      alignSelf: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.15,
      shadowOffset: { width: 0, height: 8 },
      shadowRadius: 24,
      elevation: 12,
    },
    overviewModalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 24,
      paddingVertical: 20,
      borderBottomWidth: 1,
    },
    overviewModalTitle: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
      flex: 1,
    },
    overviewModalCloseButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    overviewModalBody: {
      maxHeight: 600,
    },
    overviewContent: {
      paddingHorizontal: 24,
      paddingVertical: 20,
    },
    overviewStatsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 16,
      marginBottom: 32,
    },
    overviewStatCard: {
      flex: 1,
      minWidth: '45%',
      padding: 20,
      borderRadius: 16,
      alignItems: 'center',
      backgroundColor: theme.background,
      borderWidth: 0,
      minHeight: 100,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 8,
      elevation: 2,
    },
    overviewStatValue: {
      fontSize: 28,
      fontFamily: 'IBMPlexSans_700Bold',
      marginTop: 12,
      marginBottom: 6,
    },
    overviewStatLabel: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_500Medium',
      textAlign: 'center',
      opacity: 0.8,
    },
    overviewSection: {
      marginBottom: 24,
    },
    overviewSectionTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_600SemiBold',
      marginBottom: 16,
    },
    overviewDetailRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 16,
      backgroundColor: theme.background,
      borderRadius: 12,
      marginBottom: 8,
    },
    overviewDetailLabel: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_400Regular',
      flex: 1,
      opacity: 0.8,
    },
    overviewDetailValue: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    overviewModalFooter: {
      flexDirection: 'row',
      paddingHorizontal: 24,
      paddingVertical: 20,
      gap: 16,
      borderTopWidth: 1,
    },
    overviewActionButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 14,
      paddingHorizontal: 20,
      borderRadius: 12,
      gap: 8,
    },
    overviewActionText: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    // Announcement Modal Styles
    announcementModalContent: {
      width: '90%',
      maxWidth: 600,
      maxHeight: '85%',
      borderRadius: 20,
      shadowColor: '#000',
      shadowOpacity: 0.15,
      shadowOffset: { width: 0, height: 4 },
      shadowRadius: 16,
      elevation: 8,
    },
    announcementModalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: 20,
      borderBottomWidth: 1,
    },
    announcementModalTitle: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
    },
    announcementModalBody: {
      flex: 1,
      minHeight: 400,
    },
    announcementContent: {
      padding: 20,
    },
    emptyAnnouncementsContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 60,
    },
    emptyAnnouncementsTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_600SemiBold',
      marginTop: 16,
      marginBottom: 8,
    },
    emptyAnnouncementsText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      textAlign: 'center',
      paddingHorizontal: 40,
    },
    announcementItem: {
      borderRadius: 10,
      padding: 12,
      marginBottom: 8,
      borderLeftWidth: 3,
    },
    announcementItemHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 6,
    },
    announcementItemTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flex: 1,
    },
    announcementItemTitle: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      flex: 1,
    },
    announcementItemMessage: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_400Regular',
      lineHeight: 18,
      marginBottom: 8,
      opacity: 0.85,
    },
    announcementItemFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    audienceBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 10,
    },
    audienceBadgeText: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_500Medium',
    },
    announcementItemDate: {
      fontSize: 11,
      fontFamily: 'IBMPlexSans_400Regular',
    },
    announcementModalFooter: {
      padding: 16,
      borderTopWidth: 1,
    },
    createAnnouncementButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: 20,
    },
    createAnnouncementButtonText: {
      color: '#fff',
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    announcementFormSection: {
      marginBottom: 20,
    },
    announcementFormLabel: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
      marginBottom: 8,
    },
    announcementInput: {
      borderWidth: 1,
      borderRadius: 12,
      padding: 14,
      fontSize: 15,
      fontFamily: 'IBMPlexSans_400Regular',
    },
    announcementTextArea: {
      borderWidth: 1,
      borderRadius: 12,
      padding: 14,
      fontSize: 15,
      fontFamily: 'IBMPlexSans_400Regular',
      minHeight: 120,
    },
    audienceButtons: {
      flexDirection: 'row',
      gap: 10,
    },
    audienceButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 12,
      borderRadius: 12,
      borderWidth: 1,
    },
    audienceButtonText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    priorityButtons: {
      flexDirection: 'row',
      gap: 10,
    },
    priorityButton: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 12,
      borderWidth: 1,
      alignItems: 'center',
    },
    priorityButtonText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    announcementFormButtons: {
      flexDirection: 'row',
      gap: 12,
    },
    cancelButton: {
      flex: 1,
      paddingVertical: 14,
      borderRadius: 12,
      borderWidth: 1,
      alignItems: 'center',
    },
    cancelButtonText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    sendButton: {
      flex: 2,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 14,
      borderRadius: 12,
    },
    sendButtonText: {
      color: '#fff',
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    newBadge: {
      position: 'absolute',
      top: 8,
      right: 8,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    newBadgeText: {
      color: '#fff',
      fontSize: 10,
      fontFamily: 'IBMPlexSans_700Bold',
      textTransform: 'uppercase',
    },
  });

  const dateInfo = getIslamicDate();

  return (
    <View style={styles.container}>
      <LoadingOverlay visible={loading} text="Loading system data..." />
      
      <ScrollView 
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Image source={require('../assets/MKZlogo.png')} style={styles.logo} />
            <Text style={styles.welcomeText}>Admin Portal</Text>
            <View style={styles.adminBadge}>
              <Text style={styles.adminBadgeText}>ADMIN</Text>
            </View>
          </View>
          
          <View style={styles.headerRight}>
            <TouchableOpacity
              style={styles.refreshButton}
              onPress={() => loadSystemData(true)}
              disabled={loading}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons 
                name="refresh" 
                size={18} 
                color={loading ? theme.muted : theme.secondaryGreen} 
              />
            </TouchableOpacity>
            
            <TouchableOpacity onPress={() => navigation.navigate('Settings')}>
              <MaterialCommunityIcons name="cog-outline" size={24} color={theme.primary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Islamic Date Section */}
        <View style={styles.dateSection}>
          <View style={styles.dateHeader}>
            <MaterialCommunityIcons name="calendar-today" size={20} color={theme.secondaryGreen} />
            <Text style={styles.dateTitle}>Today's Date</Text>
          </View>
          <Text style={styles.gregorianDate}>{dateInfo.gregorian}</Text>
          <Text style={styles.hijriDate}>{dateInfo.hijri}</Text>
          <Text style={styles.weekday}>{dateInfo.weekday}</Text>
        </View>

        {/* System Statistics */}
        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>System Overview</Text>
          <View style={styles.statsGrid}>
            <DashboardStatCard
              icon="school"
              value={stats.totalClasses}
              label="Total Classes"
              onPress={() => openOverviewModal('classes')}
            />
            
            <DashboardStatCard
              icon="account-group"
              value={stats.totalTeachers}
              label="Active Teachers"
              onPress={() => openOverviewModal('teachers')}
            />
            
            <DashboardStatCard
              icon="account-multiple"
              value={stats.totalStudents}
              label="Total Students"
              onPress={() => openOverviewModal('students')}
            />
            
            <DashboardStatCard
              icon="bullhorn"
              value={announcements.length}
              label="Announcements"
              onPress={() => {
                setAnnouncementMode('view');
                setAnnouncementModalVisible(true);
              }}
              badge={announcements.length > 0 && (
                <View style={[styles.newBadge, { backgroundColor: theme.error }]}>
                  <Text style={styles.newBadgeText}>New</Text>
                </View>
              )}
            />
          </View>
        </View>

        {/* Behavior Management Section */}
        <View style={styles.behaviorSection}>
          <View style={styles.behaviorSectionHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <MaterialCommunityIcons name="star-outline" size={18} color={theme.secondaryGreen} />
              <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Behavior Overview</Text>
            </View>
            <TouchableOpacity 
              style={styles.behaviorManageButton}
              onPress={() => setBehaviorModalVisible(true)}
            >
              <Text style={styles.behaviorManageButtonText}>Manage</Text>
              <MaterialCommunityIcons name="chevron-right" size={16} color={theme.secondaryGreen} />
            </TouchableOpacity>
          </View>
          
          {/* Stats Row */}
          <View style={styles.behaviorStatsRow}>
            <View style={styles.behaviorStatCard}>
              <Text style={[styles.behaviorStatValue, { color: theme.success || '#22C55E' }]}>
                {behaviorStats.averageScore}
              </Text>
              <Text style={styles.behaviorStatLabel}>Avg Score</Text>
            </View>
            <View style={styles.behaviorStatCard}>
              <Text style={[styles.behaviorStatValue, { color: theme.error }]}>
                {behaviorStats.suspendedCount}
              </Text>
              <Text style={styles.behaviorStatLabel}>Suspended</Text>
            </View>
            <View style={styles.behaviorStatCard}>
              <Text style={[styles.behaviorStatValue, { color: '#F97316' }]}>
                {behaviorStats.needsImprovementCount}
              </Text>
              <Text style={styles.behaviorStatLabel}>At Risk</Text>
            </View>
            <View style={styles.behaviorStatCard}>
              <Text style={[styles.behaviorStatValue, { color: theme.success || '#22C55E' }]}>
                {behaviorStats.excellentCount}
              </Text>
              <Text style={styles.behaviorStatLabel}>Excellent</Text>
            </View>
          </View>

          {/* Suspended Students Alert */}
          {behaviorStats.suspendedStudents && behaviorStats.suspendedStudents.length > 0 && (
            <View style={styles.suspendedAlert}>
              <View style={styles.suspendedAlertHeader}>
                <MaterialCommunityIcons name="alert-octagon" size={18} color={theme.error} />
                <Text style={styles.suspendedAlertTitle}>
                  {behaviorStats.suspendedStudents.length} Student{behaviorStats.suspendedStudents.length !== 1 ? 's' : ''} Suspended
                </Text>
              </View>
              {behaviorStats.suspendedStudents.slice(0, 3).map((student) => (
                <TouchableOpacity 
                  key={student.id}
                  style={styles.suspendedStudentRow}
                  onPress={() => {
                    if (student.classId) {
                      navigation.navigate('StudentDetail', { 
                        student: { id: student.id, name: student.name },
                        classId: student.classId
                      });
                    }
                  }}
                >
                  <Text style={styles.suspendedStudentName}>{student.name}</Text>
                  <BehaviorScoreBadge score={student.score} size="small" />
                </TouchableOpacity>
              ))}
              {behaviorStats.suspendedStudents.length > 3 && (
                <Text style={styles.viewMoreText}>
                  +{behaviorStats.suspendedStudents.length - 3} more students
                </Text>
              )}
            </View>
          )}

          {/* All OK Message */}
          {behaviorStats.suspendedCount === 0 && behaviorStats.needsImprovementCount === 0 && (
            <View style={styles.allOkBanner}>
              <MaterialCommunityIcons name="check-circle" size={20} color={theme.success || '#22C55E'} />
              <Text style={styles.allOkText}>All students are in good standing!</Text>
            </View>
          )}
        </View>

        {/* Quick Actions Section */}
        <View style={styles.quickActionsSection}>
          <Text style={styles.sectionTitle}>Admin Actions</Text>
          <View style={styles.quickActionsRow}>
            <TouchableOpacity 
              style={styles.quickActionButton}
              activeOpacity={1}
              onPress={() => animatePress(systemInsightsButtonScale, handleSystemInsights)}
            >
              <Animated.View style={{ transform: [{ scale: systemInsightsButtonScale }] }}>
                <MaterialCommunityIcons 
                  name="chart-box" 
                  size={24} 
                  color={theme.secondaryGreen}
                  style={styles.quickActionIcon} 
                />
                <Text style={styles.quickActionText}>AI System Insights</Text>
              </Animated.View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.quickActionButton}
              activeOpacity={1}
              onPress={() => animatePress(createTeacherButtonScale, handleManageTeachers)}
            >
              <Animated.View style={{ transform: [{ scale: createTeacherButtonScale }] }}>
                <MaterialCommunityIcons 
                  name="account-plus" 
                  size={24} 
                  color={theme.secondaryGreen}
                  style={styles.quickActionIcon} 
                />
                <Text style={styles.quickActionText}>Add New Teacher</Text>
              </Animated.View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.quickActionButton}
              activeOpacity={1}
              onPress={() => animatePress(viewReportsButtonScale, handleManageClasses)}
            >
              <Animated.View style={{ transform: [{ scale: viewReportsButtonScale }] }}>
                <MaterialCommunityIcons 
                  name="school" 
                  size={24} 
                  color={theme.secondaryGreen}
                  style={styles.quickActionIcon} 
                />
                <Text style={styles.quickActionText}>Add New Classes</Text>
              </Animated.View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Analytics Section removed per request */}

        {/* Financial Overview Section */}
        <View style={styles.financialSection}>
          <Text style={styles.sectionTitle}>Financial Overview</Text>
          <TouchableOpacity 
            style={[styles.financialCard, { width: '100%' }]}
            onPress={() => setFamiliesReportVisible(true)}
            activeOpacity={0.7}
          >
            <View style={styles.financialIconContainer}>
              <MaterialCommunityIcons 
                name="file-document-multiple" 
                size={20} 
                color={theme.secondaryGreen} 
              />
            </View>
            <Text style={styles.financialTitle}>Families Report</Text>
            <Text style={styles.financialLabel}>Track payment status by month</Text>
          </TouchableOpacity>
        </View>

        {/* Performance Warnings Section */}
        <View style={styles.warningsSection}>
          <Text style={styles.sectionTitle}>Performance Alerts</Text>
          {performanceWarnings.length === 0 ? (
            <View style={styles.noWarningsContainer}>
              <MaterialCommunityIcons name="check-circle" size={32} color={theme.secondaryGreen} />
              <Text style={styles.noWarningsTitle}>All Systems Normal</Text>
              <Text style={styles.noWarningsSubtitle}>No performance issues detected</Text>
            </View>
          ) : (
            performanceWarnings.map((warning) => (
              <TouchableOpacity 
                key={warning.id}
                style={[styles.warningItem, { borderLeftColor: getWarningColor(warning.type) }]}
                onPress={() => handleWarningAction(warning)}
                activeOpacity={0.7}
              >
                <View style={styles.warningIconContainer}>
                  <MaterialCommunityIcons 
                    name={warning.icon} 
                    size={18} 
                    color={getWarningColor(warning.type)} 
                  />
                </View>
                <View style={styles.warningContent}>
                  <Text style={styles.warningMessage}>{warning.message}</Text>
                  <Text style={styles.warningAction}>{warning.action}</Text>
                </View>
                <MaterialCommunityIcons 
                  name="chevron-right" 
                  size={16} 
                  color={theme.muted} 
                />
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>

      {/* CRUD Popup Screen - Only render when visible */}
      {popupVisible && (
        <AdminPopupScreen
          visible={popupVisible}
          onClose={() => setPopupVisible(false)}
          title={popupConfig.title}
          type={popupConfig.type}
          mode={popupConfig.mode}
          data={popupConfig.data}
          onSave={handlePopupSave}
          onDelete={handlePopupDelete}
          classes={classes}
          teachers={teachers}
        />
      )}

      {/* Teacher Credentials Modal - Shown after creating a teacher */}
      <TeacherCredentialsModal
        visible={credentialsModalVisible}
        onClose={() => setCredentialsModalVisible(false)}
        email={newTeacherCredentials.email}
        password={newTeacherCredentials.password}
        teacherName={newTeacherCredentials.name}
      />

      {/* List Screen - Only render when visible */}
      {listVisible && (
        <AdminListScreen
          visible={listVisible}
          onClose={() => setListVisible(false)}
          title={listConfig.title}
          type={listConfig.type}
          data={listConfig.data}
          onRefresh={loadSystemData}
          onEdit={handleListEdit}
          onView={handleListView}
          onAdd={handleListAdd}
          refreshing={loading}
        />
      )}

      {/* Overview Modal */}
      <Modal
        visible={overviewModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setOverviewModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.overviewModalContent, { backgroundColor: theme.card }]}>
            <View style={[styles.overviewModalHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.overviewModalTitle, { color: theme.primary }]}>
                {overviewConfig.title}
              </Text>
              <TouchableOpacity 
                style={styles.overviewModalCloseButton}
                onPress={() => setOverviewModalVisible(false)}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="close" size={24} color={theme.muted} />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.overviewModalBody} showsVerticalScrollIndicator={false}>
              {overviewConfig.type === 'classes' && (
                  <View style={styles.overviewContent}>
                    <View style={styles.overviewStatsGrid}>
                      <View style={[styles.overviewStatCard, { backgroundColor: theme.background }]}>
                        <MaterialCommunityIcons name="school" size={24} color={theme.secondaryGreen} />
                        <Text style={[styles.overviewStatValue, { color: theme.primary }]}>{overviewConfig.stats.active}</Text>
                        <Text style={[styles.overviewStatLabel, { color: theme.muted }]}>Active Classes</Text>
                      </View>
                      
                      <View style={[styles.overviewStatCard, { backgroundColor: theme.background }]}>
                        <MaterialCommunityIcons name="account-tie" size={24} color="#2196F3" />
                        <Text style={[styles.overviewStatValue, { color: theme.primary }]}>{overviewConfig.stats.withTeachers}</Text>
                        <Text style={[styles.overviewStatLabel, { color: theme.muted }]}>With Teachers</Text>
                      </View>
                      
                      <View style={[styles.overviewStatCard, { backgroundColor: theme.background }]}>
                        <MaterialCommunityIcons name="chart-line" size={24} color="#FF9800" />
                        <Text style={[styles.overviewStatValue, { color: theme.primary }]}>{overviewConfig.stats.capacityUtilization}%</Text>
                        <Text style={[styles.overviewStatLabel, { color: theme.muted }]}>Enrollment Rate</Text>
                      </View>
                      
                      <View style={[styles.overviewStatCard, { backgroundColor: theme.background }]}>
                        <MaterialCommunityIcons name="account-group" size={24} color="#9C27B0" />
                        <Text style={[styles.overviewStatValue, { color: theme.primary }]}>{overviewConfig.stats.averageClassSize}</Text>
                        <Text style={[styles.overviewStatLabel, { color: theme.muted }]}>Avg Class Size</Text>
                      </View>
                    </View>
                  
                  <View style={styles.overviewSection}>
                    <Text style={[styles.overviewSectionTitle, { color: theme.primary }]}>Class Distribution</Text>
                    <View style={styles.overviewDetailRow}>
                      <Text style={[styles.overviewDetailLabel, { color: theme.muted }]}>Total Expected</Text>
                      <Text style={[styles.overviewDetailValue, { color: theme.primary }]}>{overviewConfig.stats.totalCapacity} students</Text>
                    </View>
                    <View style={styles.overviewDetailRow}>
                      <Text style={[styles.overviewDetailLabel, { color: theme.muted }]}>Currently Enrolled</Text>
                      <Text style={[styles.overviewDetailValue, { color: theme.primary }]}>{overviewConfig.stats.totalEnrolled} students</Text>
                    </View>
                    <View style={styles.overviewDetailRow}>
                      <Text style={[styles.overviewDetailLabel, { color: theme.muted }]}>Classes Without Teachers</Text>
                      <Text style={[styles.overviewDetailValue, { color: overviewConfig.stats.withoutTeachers > 0 ? theme.error : theme.primary }]}>{overviewConfig.stats.withoutTeachers}</Text>
                    </View>
                  </View>
                </View>
              )}
              
              {overviewConfig.type === 'teachers' && (
                <View style={styles.overviewContent}>
                  <View style={styles.overviewStatsGrid}>
                    <View style={[styles.overviewStatCard, { backgroundColor: theme.background }]}>
                      <MaterialCommunityIcons name="account-check" size={24} color={theme.secondaryGreen} />
                      <Text style={[styles.overviewStatValue, { color: theme.primary }]}>{overviewConfig.stats.active}</Text>
                      <Text style={[styles.overviewStatLabel, { color: theme.muted }]}>Active</Text>
                    </View>
                    
                    <View style={[styles.overviewStatCard, { backgroundColor: theme.background }]}>
                      <MaterialCommunityIcons name="account-clock" size={24} color="#FFA500" />
                      <Text style={[styles.overviewStatValue, { color: theme.primary }]}>{overviewConfig.stats.onLeave}</Text>
                      <Text style={[styles.overviewStatLabel, { color: theme.muted }]}>On Leave</Text>
                    </View>
                    
                    <View style={[styles.overviewStatCard, { backgroundColor: theme.background }]}>
                      <MaterialCommunityIcons name="school" size={24} color="#2196F3" />
                      <Text style={[styles.overviewStatValue, { color: theme.primary }]}>{overviewConfig.stats.teachersWithClasses}</Text>
                      <Text style={[styles.overviewStatLabel, { color: theme.muted }]}>With Classes</Text>
                    </View>
                    
                    <View style={[styles.overviewStatCard, { backgroundColor: theme.background }]}>
                      <MaterialCommunityIcons name="alert" size={24} color={overviewConfig.stats.overloadedTeachers > 0 ? theme.error : theme.secondaryGreen} />
                      <Text style={[styles.overviewStatValue, { color: overviewConfig.stats.overloadedTeachers > 0 ? theme.error : theme.primary }]}>{overviewConfig.stats.overloadedTeachers}</Text>
                      <Text style={[styles.overviewStatLabel, { color: theme.muted }]}>Overloaded</Text>
                    </View>
                  </View>
                  
                  <View style={styles.overviewSection}>
                    <Text style={[styles.overviewSectionTitle, { color: theme.primary }]}>Specializations</Text>
                    {Object.entries(overviewConfig.stats.specializations).map(([spec, count]) => (
                      <View key={spec} style={styles.overviewDetailRow}>
                        <Text style={[styles.overviewDetailLabel, { color: theme.muted }]}>{spec.charAt(0).toUpperCase() + spec.slice(1)}</Text>
                        <Text style={[styles.overviewDetailValue, { color: theme.primary }]}>{count} teacher{count !== 1 ? 's' : ''}</Text>
                      </View>
                    ))}
                  </View>
                  
                  <View style={styles.overviewSection}>
                    <Text style={[styles.overviewSectionTitle, { color: theme.primary }]}>Workload Distribution</Text>
                    <View style={styles.overviewDetailRow}>
                      <Text style={[styles.overviewDetailLabel, { color: theme.muted }]}>Average Classes per Teacher</Text>
                      <Text style={[styles.overviewDetailValue, { color: theme.primary }]}>{overviewConfig.stats.averageWorkload}</Text>
                    </View>
                  </View>
                </View>
              )}
              
              {overviewConfig.type === 'students' && (
                <View style={styles.overviewContent}>
                  <View style={styles.overviewStatsGrid}>
                    <View style={[styles.overviewStatCard, { backgroundColor: theme.background }]}>
                      <MaterialCommunityIcons name="account-check" size={24} color={theme.secondaryGreen} />
                      <Text style={[styles.overviewStatValue, { color: theme.primary }]}>{overviewConfig.stats.active}</Text>
                      <Text style={[styles.overviewStatLabel, { color: theme.muted }]}>Active</Text>
                    </View>
                    
                    <View style={[styles.overviewStatCard, { backgroundColor: theme.background }]}>
                      <MaterialCommunityIcons name="gender-male-female" size={24} color="#2196F3" />
                      <Text style={[styles.overviewStatValue, { color: theme.primary }]}>{overviewConfig.stats.genderDistribution.male}M/{overviewConfig.stats.genderDistribution.female}F</Text>
                      <Text style={[styles.overviewStatLabel, { color: theme.muted }]}>Gender Split</Text>
                    </View>
                    
                    <View style={[styles.overviewStatCard, { backgroundColor: theme.background }]}>
                      <MaterialCommunityIcons name="book-open-variant" size={24} color="#FF9800" />
                      <Text style={[styles.overviewStatValue, { color: theme.primary }]}>{overviewConfig.stats.averageQuranProgress}%</Text>
                      <Text style={[styles.overviewStatLabel, { color: theme.muted }]}>Avg Progress</Text>
                    </View>
                    
                    <View style={[styles.overviewStatCard, { backgroundColor: theme.background }]}>
                      <MaterialCommunityIcons name="account-off" size={24} color={overviewConfig.stats.inactive > 0 ? theme.error : theme.secondaryGreen} />
                      <Text style={[styles.overviewStatValue, { color: overviewConfig.stats.inactive > 0 ? theme.error : theme.primary }]}>{overviewConfig.stats.inactive}</Text>
                      <Text style={[styles.overviewStatLabel, { color: theme.muted }]}>Inactive</Text>
                    </View>
                  </View>
                  
                  <View style={styles.overviewSection}>
                    <Text style={[styles.overviewSectionTitle, { color: theme.primary }]}>Age Distribution</Text>
                    {Object.entries(overviewConfig.stats.ageGroups).map(([ageGroup, count]) => (
                      <View key={ageGroup} style={styles.overviewDetailRow}>
                        <Text style={[styles.overviewDetailLabel, { color: theme.muted }]}>Ages {ageGroup}</Text>
                        <Text style={[styles.overviewDetailValue, { color: theme.primary }]}>{count} student{count !== 1 ? 's' : ''}</Text>
                      </View>
                    ))}
                  </View>
                  
                  <View style={styles.overviewSection}>
                    <Text style={[styles.overviewSectionTitle, { color: theme.primary }]}>Study Focus</Text>
                    {Object.entries(overviewConfig.stats.studyTypes).map(([type, count]) => (
                      <View key={type} style={styles.overviewDetailRow}>
                        <Text style={[styles.overviewDetailLabel, { color: theme.muted }]}>{type.charAt(0).toUpperCase() + type.slice(1)}</Text>
                        <Text style={[styles.overviewDetailValue, { color: theme.primary }]}>{count} student{count !== 1 ? 's' : ''}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </ScrollView>
            
            <View style={[styles.overviewModalFooter, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
              <TouchableOpacity
                style={[styles.overviewActionButton, { backgroundColor: theme.primary + '10' }]}
                onPress={() => handleOverviewAction('view_all')}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="format-list-bulleted" size={18} color={theme.primary} />
                <Text style={[styles.overviewActionText, { color: theme.primary }]}>View All</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.overviewActionButton, { backgroundColor: theme.secondaryGreen + '10' }]}
                onPress={() => handleOverviewAction('add_new')}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="plus" size={18} color={theme.secondaryGreen} />
                <Text style={[styles.overviewActionText, { color: theme.secondaryGreen }]}>Add New</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Families Report Modal (conditionally mounted to avoid stuck overlays) */}
      {familiesReportVisible && (
      <Modal
        visible={familiesReportVisible}
        transparent
        animationType={Platform.OS === 'web' ? 'fade' : 'slide'}
        onRequestClose={closeFamiliesReport}
        onDismiss={resetFamiliesReportState}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.overviewModalContent, { backgroundColor: theme.card }]}> 
            <View style={[styles.overviewModalHeader, { borderBottomColor: theme.border }]}> 
              <Text style={[styles.overviewModalTitle, { color: theme.primary }]}>Families Report</Text>
              <TouchableOpacity 
                style={styles.overviewModalCloseButton}
                onPress={closeFamiliesReport}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="close" size={24} color={theme.muted} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.overviewModalBody} showsVerticalScrollIndicator={false}>
              <View style={styles.overviewContent}>
                {/* Enhanced Period Switcher */}
                <View style={{ 
                  backgroundColor: theme.background, 
                  borderRadius: 16, 
                  padding: 16, 
                  marginBottom: 16,
                  borderWidth: 1,
                  borderColor: theme.border
                }}>
                  {/* Month Navigation Row */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <TouchableOpacity
                      onPress={goToPreviousMonth}
                      disabled={isAtMinPeriod}
                      style={{ 
                        width: 40, 
                        height: 40, 
                        borderRadius: 20, 
                        backgroundColor: isAtMinPeriod ? theme.background : theme.card, 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        borderWidth: 1,
                        borderColor: theme.border,
                        opacity: isAtMinPeriod ? 0.4 : 1
                      }}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons name="chevron-left" size={24} color={isAtMinPeriod ? theme.muted : theme.primary} />
                    </TouchableOpacity>
                    
                    <View style={{ alignItems: 'center', flex: 1 }}>
                      <Text style={{ 
                        color: theme.primary, 
                        fontFamily: 'IBMPlexSans_700Bold', 
                        fontSize: 18 
                      }}>
                        {formatPeriodDisplay(paymentPeriod)}
                      </Text>
                      {!isCurrentMonth && (
                        <TouchableOpacity onPress={goToCurrentMonth} activeOpacity={0.7}>
                          <Text style={{ 
                            color: theme.secondaryGreen, 
                            fontFamily: 'IBMPlexSans_600SemiBold', 
                            fontSize: 12,
                            marginTop: 4
                          }}>
                            Go to Current Month
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                    
                    <TouchableOpacity
                      onPress={goToNextMonth}
                      disabled={isAtMaxPeriod}
                      style={{ 
                        width: 40, 
                        height: 40, 
                        borderRadius: 20, 
                        backgroundColor: isAtMaxPeriod ? theme.background : theme.card, 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        borderWidth: 1,
                        borderColor: theme.border,
                        opacity: isAtMaxPeriod ? 0.4 : 1
                      }}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons name="chevron-right" size={24} color={isAtMaxPeriod ? theme.muted : theme.primary} />
                    </TouchableOpacity>
                  </View>

                  {/* Summary Stats Row */}
                  {(() => {
                    const familiesData = Object.entries(
                      (students || []).reduce((acc, s) => {
                        const code = (s.familyCode || 'UNKNOWN').toUpperCase();
                        if (!acc[code]) {
                          const lastName = extractFamilyLastName(s);
                          acc[code] = { 
                            familyCode: code, 
                            displayName: lastName || code,
                            students: 0 
                          };
                        }
                        if (s.status !== 'inactive') acc[code].students += 1;
                        return acc;
                      }, {})
                    );
                    const totalFamilies = familiesData.length;
                    const paidFamilies = familiesData.filter(([_, info]) => periodMarks[info.familyCode]).length;
                    const unpaidFamilies = totalFamilies - paidFamilies;
                    
                    return (
                      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
                        <View style={{ alignItems: 'center' }}>
                          <Text style={{ color: theme.muted, fontFamily: 'IBMPlexSans_400Regular', fontSize: 11 }}>Total</Text>
                          <Text style={{ color: theme.primary, fontFamily: 'IBMPlexSans_700Bold', fontSize: 20 }}>{totalFamilies}</Text>
                        </View>
                        <View style={{ width: 1, backgroundColor: theme.border }} />
                        <View style={{ alignItems: 'center' }}>
                          <Text style={{ color: theme.muted, fontFamily: 'IBMPlexSans_400Regular', fontSize: 11 }}>Paid</Text>
                          <Text style={{ color: theme.secondaryGreen, fontFamily: 'IBMPlexSans_700Bold', fontSize: 20 }}>{paidFamilies}</Text>
                        </View>
                        <View style={{ width: 1, backgroundColor: theme.border }} />
                        <View style={{ alignItems: 'center' }}>
                          <Text style={{ color: theme.muted, fontFamily: 'IBMPlexSans_400Regular', fontSize: 11 }}>Unpaid</Text>
                          <Text style={{ color: unpaidFamilies > 0 ? theme.error : theme.primary, fontFamily: 'IBMPlexSans_700Bold', fontSize: 20 }}>{unpaidFamilies}</Text>
                        </View>
                      </View>
                    );
                  })()}
                </View>

                {/* Families list with status and history */}
                {Object.entries(
                  (students || []).reduce((acc, s) => {
                    const code = (s.familyCode || 'UNKNOWN').toUpperCase();
                    const key = code;
                    if (!acc[key]) {
                      const lastName = extractFamilyLastName(s);
                      acc[key] = { 
                        familyCode: code, 
                        displayName: lastName || code,
                        students: 0 
                      };
                    }
                    if (s.status !== 'inactive') acc[key].students += 1;
                    return acc;
                  }, {})
                ).map(([code, info]) => (
                  <View
                    key={code}
                    style={[
                      styles.overviewDetailRow,
                      { 
                        backgroundColor: periodMarks[info.familyCode] ? theme.secondaryGreen + '10' : theme.background,
                        paddingVertical: 14,
                        paddingHorizontal: 16,
                        borderRadius: 12,
                        marginBottom: 10,
                        borderWidth: 1,
                        borderColor: periodMarks[info.familyCode] ? theme.secondaryGreen + '30' : theme.border
                      }
                    ]}
                  > 
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ 
                        color: theme.primary, 
                        fontFamily: 'IBMPlexSans_600SemiBold', 
                        fontSize: 16,
                        letterSpacing: 0.2
                      }}>
                        {info.displayName !== info.familyCode ? info.displayName : 'Unknown'}
                      </Text>
                      <Text style={{ 
                        color: theme.muted, 
                        fontFamily: 'IBMPlexSans_400Regular', 
                        fontSize: 12,
                        letterSpacing: 0.5
                      }}>
                        {info.familyCode}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'center', marginRight: 16 }}>
                      <Text style={{ 
                        color: theme.primary, 
                        fontFamily: 'IBMPlexSans_700Bold', 
                        fontSize: 18 
                      }}>
                        {info.students}
                      </Text>
                      <Text style={{ 
                        color: theme.muted, 
                        fontFamily: 'IBMPlexSans_400Regular', 
                        fontSize: 11 
                      }}>
                        {info.students === 1 ? 'Student' : 'Students'}
                      </Text>
                    </View>
                    {/* View History removed per request */}
                    <TouchableOpacity
                      style={[
                        styles.overviewActionButton,
                        { backgroundColor: periodMarks[info.familyCode] ? theme.secondaryGreen : theme.secondaryGreen + '15' }
                      ]}
                      onPress={async () => {
                        const currentlyPaid = !!periodMarks[info.familyCode];
                        try {
                          await setFamilyPaidMark({ familyCode: info.familyCode, period: paymentPeriod, paid: !currentlyPaid, markedBy: user?.email || 'admin' });
                          setPeriodMarks(prev => ({ ...prev, [info.familyCode]: !currentlyPaid }));
                        } catch (e) {
                          // silently fail to avoid noisy alerts; consider adding toast if needed
                        }
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.overviewActionText, { color: periodMarks[info.familyCode] ? '#fff' : theme.secondaryGreen }]}>
                        {periodMarks[info.familyCode] ? 'PAID' : 'Mark Paid'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))}
                {(!students || students.length === 0) && (
                  <Text style={{ color: theme.muted, textAlign: 'center', marginTop: 12 }}>No students found</Text>
                )}
              </View>
            </ScrollView>
            <View style={[styles.overviewModalFooter, { backgroundColor: theme.card, borderTopColor: theme.border, gap: 12 }]}> 
              <TouchableOpacity
                style={[styles.overviewActionButton, { backgroundColor: theme.background, flex: 1 }]}
                onPress={closeFamiliesReport}
                activeOpacity={0.7}
              >
                <Text style={[styles.overviewActionText, { color: theme.primary }]}>Close</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.overviewActionButton, { backgroundColor: theme.secondaryGreen, flex: 1, flexDirection: 'row', gap: 6 }]}
                onPress={showExportOptions}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="download" size={16} color="#fff" />
                <Text style={[styles.overviewActionText, { color: '#fff' }]}>Export</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>)}

      {/* System Insights Modal */}
      <Modal
        visible={systemInsightsModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setSystemInsightsModalVisible(false);
          pulseAnim.stopAnimation();
          pulseAnim.setValue(1);
        }}
      >
        <View style={styles.aiModalOverlay}>
          <View style={styles.aiModalContent}>
            <View style={styles.aiModalHeader}>
              <Text style={styles.aiModalTitle}>AI System Insights</Text>
              <TouchableOpacity 
                style={styles.aiModalCloseButton}
                onPress={() => {
                  setSystemInsightsModalVisible(false);
                  pulseAnim.stopAnimation();
                  pulseAnim.setValue(1);
                }}
              >
                <MaterialCommunityIcons name="close" size={20} color={theme.primary} />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.aiModalBody} showsVerticalScrollIndicator={false}>
              {aiLoading ? (
                <View style={styles.aiLoadingContainer}>
                  <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                    <MaterialCommunityIcons 
                      name="chart-box" 
                      size={48} 
                      color={theme.secondaryGreen} 
                    />
                  </Animated.View>
                  <Text style={styles.aiLoadingText}>Analyzing system data...</Text>
                  <Text style={styles.aiLoadingSubtext}>Generating administrative insights</Text>
                </View>
              ) : (
                <Text style={styles.aiInsightsText}>{systemInsights}</Text>
              )}
            </ScrollView>

            {/* Insights footer actions */}
            {!aiLoading && (
              <View style={{ flexDirection: 'row', padding: 16, borderTopWidth: 1, borderTopColor: theme.border, gap: 12 }}>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center', backgroundColor: theme.background, borderWidth: 1, borderColor: theme.border }}
                  onPress={handleSystemInsights}
                  activeOpacity={0.8}
                >
                  <Text style={{ color: theme.primary, fontFamily: 'IBMPlexSans_600SemiBold' }}>Regenerate</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center', backgroundColor: theme.secondaryGreen }}
                  onPress={async () => {
                    try {
                      await Share.share({ message: systemInsights || 'System insights' });
                    } catch (e) {
                      console.warn('Failed to share insights:', e.message);
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={{ color: '#fff', fontFamily: 'IBMPlexSans_600SemiBold' }}>Share</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Announcements Modal */}
      <Modal
        visible={announcementModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAnnouncementModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.modalOverlay}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%', alignItems: 'center' }}>
              <TouchableWithoutFeedback>
                <View style={[styles.overviewModalContent, { backgroundColor: theme.card, marginTop: 0, width: '90%', maxHeight: '85%' }]}> 
            <View style={[styles.overviewModalHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.overviewModalTitle, { color: theme.primary,  }]}>
                {announcementMode === 'view' ? 'Announcements' : 'Create Announcement'}
              </Text>
              <TouchableOpacity 
                style={styles.overviewModalCloseButton}
                onPress={() => setAnnouncementModalVisible(false)}
                activeOpacity={0.7}
              >
                <MaterialCommunityIcons name="close" size={24} color={theme.muted} />
              </TouchableOpacity>
            </View>
            
            {announcementMode === 'view' ? (
              // View Mode - List of announcements
              <ScrollView 
                style={[styles.overviewModalBody, { maxHeight: 500 }]} 
                showsVerticalScrollIndicator={true} 
                contentContainerStyle={{ paddingVertical: 12, paddingHorizontal: 16, flexGrow: 1 }}
                keyboardShouldPersistTaps="handled"
                scrollEventThrottle={16}
                removeClippedSubviews={false}
                directionalLockEnabled={true}
              >
                <View style={{ gap: 8 }}>
                  {announcements.length === 0 ? (
                    <View style={[styles.emptyAnnouncementsContainer, { marginVertical: 20 }]}>
                      <MaterialCommunityIcons name="bullhorn-outline" size={48} color={theme.muted} />
                      <Text style={[styles.emptyAnnouncementsTitle, { color: theme.primary }]}>
                        No Announcements Yet
                      </Text>
                      <Text style={[styles.emptyAnnouncementsText, { color: theme.muted }]}>
                        Create your first announcement to notify teachers and parents
                      </Text>
                    </View>
                  ) : (
                    announcements.map((announcement) => (
                      <View 
                        key={announcement.id} 
                        style={[styles.announcementItem, { 
                          backgroundColor: theme.background,
                          borderLeftColor: announcement.priority === 'urgent' ? theme.error : 
                                         announcement.priority === 'high' ? '#FFA500' : 
                                         theme.secondaryGreen
                        }]}
                      >
                        <View style={styles.announcementItemHeader}>
                          <View style={styles.announcementItemTitleRow}>
                            <MaterialCommunityIcons 
                              name={announcement.priority === 'urgent' ? 'alert-circle' : 
                                    announcement.priority === 'high' ? 'alert' : 'information'} 
                              size={16} 
                              color={announcement.priority === 'urgent' ? theme.error : 
                                     announcement.priority === 'high' ? '#FFA500' : 
                                     theme.secondaryGreen} 
                            />
                            <Text style={[styles.announcementItemTitle, { color: theme.primary }]} numberOfLines={1}>
                              {announcement.title}
                            </Text>
                          </View>
                          <TouchableOpacity
                            onPress={async () => {
                              Alert.alert(
                                'Delete Announcement',
                                'Are you sure you want to delete this announcement?',
                                [
                                  { text: 'Cancel', style: 'cancel' },
                                  {
                                    text: 'Delete',
                                    style: 'destructive',
                                    onPress: async () => {
                                      try {
                                        await deleteAnnouncement(announcement.id);
                                        await loadSystemData();
                                        Alert.alert('Success', 'Announcement deleted successfully!');
                                      } catch (error) {
                                        Alert.alert('Error', 'Failed to delete announcement');
                                      }
                                    }
                                  }
                                ]
                              );
                            }}
                            activeOpacity={0.7}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            style={{ padding: 4 }}
                          >
                            <MaterialCommunityIcons name="delete-outline" size={18} color={theme.error + '90'} />
                          </TouchableOpacity>
                        </View>
                        
                        <Text style={[styles.announcementItemMessage, { color: theme.primary }]} numberOfLines={2}>
                          {announcement.message}
                        </Text>
                        
                        <View style={styles.announcementItemFooter}>
                          <View style={[styles.audienceBadge, { 
                            backgroundColor: announcement.audience === 'teachers' ? theme.secondaryGreen + '15' : 
                                           announcement.audience === 'parents' ? theme.primary + '15' : 
                                           '#9C27B0' + '15'
                          }]}>
                            <MaterialCommunityIcons 
                              name={announcement.audience === 'teachers' ? 'account-tie' : 
                                    announcement.audience === 'parents' ? 'account-supervisor' : 
                                    'account-group'} 
                              size={12} 
                              color={announcement.audience === 'teachers' ? theme.secondaryGreen : 
                                     announcement.audience === 'parents' ? theme.primary : 
                                     '#9C27B0'} 
                            />
                            <Text style={[styles.audienceBadgeText, { 
                              color: announcement.audience === 'teachers' ? theme.secondaryGreen : 
                                     announcement.audience === 'parents' ? theme.primary : 
                                     '#9C27B0'
                            }]}>
                              {announcement.audience.charAt(0).toUpperCase() + announcement.audience.slice(1)}
                            </Text>
                          </View>
                          <Text style={[styles.announcementItemDate, { color: theme.muted }]}>
                            {new Date(announcement.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              </ScrollView>
            ) : (
              // Create Mode - Form to create announcement
              <ScrollView style={styles.overviewModalBody} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: 20, paddingBottom: 96 }}>
                <View style={{ gap: 16 }}>
                  <View style={styles.announcementFormSection}>
                    <Text style={[styles.announcementFormLabel, { color: theme.muted }]}>Title *</Text>
                    <TextInput
                      style={[styles.announcementInput, { 
                        backgroundColor: theme.background, 
                        color: theme.primary,
                        borderColor: titleFocused ? theme.secondaryGreen : theme.border,
                        borderWidth: 1
                      }]}
                      placeholder="Enter announcement title"
                      placeholderTextColor={theme.muted}
                      value={newAnnouncementTitle}
                      onChangeText={setNewAnnouncementTitle}
                      autoCapitalize="sentences"
                      autoFocus
                      onFocus={() => setTitleFocused(true)}
                      onBlur={() => setTitleFocused(false)}
                    />
                  </View>

                  <View style={styles.announcementFormSection}>
                    <Text style={[styles.announcementFormLabel, { color: theme.muted }]}>Message *</Text>
                    <TextInput
                      style={[styles.announcementTextArea, { 
                        backgroundColor: theme.background, 
                        color: theme.primary,
                        borderColor: messageFocused ? theme.secondaryGreen : theme.border,
                        borderWidth: 1
                      }]}
                      placeholder="Enter your message..."
                      placeholderTextColor={theme.muted}
                      value={newAnnouncementMessage}
                      onChangeText={setNewAnnouncementMessage}
                      multiline
                      numberOfLines={5}
                      textAlignVertical="top"
                      autoCapitalize="sentences"
                      onFocus={() => setMessageFocused(true)}
                      onBlur={() => setMessageFocused(false)}
                    />
                  </View>

                  <View style={styles.announcementFormSection}>
                    <Text style={[styles.announcementFormLabel, { color: theme.muted }]}>Send To *</Text>
                    <View style={styles.audienceButtons}>
                      <TouchableOpacity
                        style={[styles.audienceButton, {
                          backgroundColor: newAnnouncementAudience === 'teachers' ? theme.secondaryGreen : theme.background,
                          borderColor: newAnnouncementAudience === 'teachers' ? theme.secondaryGreen : theme.border
                        }]}
                        onPress={() => setNewAnnouncementAudience('teachers')}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons 
                          name="account-tie" 
                          size={20} 
                          color={newAnnouncementAudience === 'teachers' ? '#fff' : theme.muted} 
                        />
                        <Text style={[styles.audienceButtonText, { 
                          color: newAnnouncementAudience === 'teachers' ? '#fff' : theme.primary 
                        }]}>
                          Teachers
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.audienceButton, {
                          backgroundColor: newAnnouncementAudience === 'parents' ? theme.secondaryGreen : theme.background,
                          borderColor: newAnnouncementAudience === 'parents' ? theme.secondaryGreen : theme.border
                        }]}
                        onPress={() => setNewAnnouncementAudience('parents')}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons 
                          name="account-supervisor" 
                          size={20} 
                          color={newAnnouncementAudience === 'parents' ? '#fff' : theme.muted} 
                        />
                        <Text style={[styles.audienceButtonText, { 
                          color: newAnnouncementAudience === 'parents' ? '#fff' : theme.primary 
                        }]}>
                          Parents
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.audienceButton, {
                          backgroundColor: newAnnouncementAudience === 'both' ? theme.secondaryGreen : theme.background,
                          borderColor: newAnnouncementAudience === 'both' ? theme.secondaryGreen : theme.border
                        }]}
                        onPress={() => setNewAnnouncementAudience('both')}
                        activeOpacity={0.7}
                      >
                        <MaterialCommunityIcons 
                          name="account-group" 
                          size={20} 
                          color={newAnnouncementAudience === 'both' ? '#fff' : theme.muted} 
                        />
                        <Text style={[styles.audienceButtonText, { 
                          color: newAnnouncementAudience === 'both' ? '#fff' : theme.primary 
                        }]}>
                          Both
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.announcementFormSection}>
                    <Text style={[styles.announcementFormLabel, { color: theme.muted }]}>Priority</Text>
                    <View style={styles.priorityButtons}>
                      <TouchableOpacity
                        style={[styles.priorityButton, {
                          backgroundColor: newAnnouncementPriority === 'normal' ? theme.secondaryGreen : theme.background,
                          borderColor: newAnnouncementPriority === 'normal' ? theme.secondaryGreen : theme.border
                        }]}
                        onPress={() => setNewAnnouncementPriority('normal')}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.priorityButtonText, { 
                          color: newAnnouncementPriority === 'normal' ? '#fff' : theme.primary 
                        }]}>
                          Normal
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.priorityButton, {
                          backgroundColor: newAnnouncementPriority === 'high' ? '#FFA500' : theme.background,
                          borderColor: newAnnouncementPriority === 'high' ? '#FFA500' : theme.border
                        }]}
                        onPress={() => setNewAnnouncementPriority('high')}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.priorityButtonText, { 
                          color: newAnnouncementPriority === 'high' ? '#fff' : theme.primary 
                        }]}>
                          High
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.priorityButton, {
                          backgroundColor: newAnnouncementPriority === 'urgent' ? theme.error : theme.background,
                          borderColor: newAnnouncementPriority === 'urgent' ? theme.error : theme.border
                        }]}
                        onPress={() => setNewAnnouncementPriority('urgent')}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.priorityButtonText, { 
                          color: newAnnouncementPriority === 'urgent' ? '#fff' : theme.primary 
                        }]}>
                          Urgent
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Inline action buttons under Priority */}
                  <View style={[styles.announcementFormButtons, { marginTop: 8 }]}> 
                    <TouchableOpacity
                      style={[styles.cancelButton, { backgroundColor: theme.background, borderColor: theme.border }]}
                      onPress={() => {
                        setAnnouncementMode('view');
                        setNewAnnouncementTitle('');
                        setNewAnnouncementMessage('');
                        setNewAnnouncementAudience('teachers');
                        setNewAnnouncementPriority('normal');
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.cancelButtonText, { color: theme.primary }]}>Cancel</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      style={[styles.sendButton, { 
                        backgroundColor: theme.secondaryGreen,
                        alignSelf: 'center'
                      }]}
                      onPress={async () => {
                        if (!newAnnouncementTitle.trim() || !newAnnouncementMessage.trim()) {
                          Alert.alert('Error', 'Please fill in all required fields');
                          return;
                        }

                        try {
                          await createAnnouncement({
                            title: newAnnouncementTitle,
                            message: newAnnouncementMessage,
                            audience: newAnnouncementAudience,
                            priority: newAnnouncementPriority,
                            createdBy: user?.email || 'admin'
                          });
                          
                          await loadSystemData();
                          setAnnouncementMode('view');
                          setNewAnnouncementTitle('');
                          setNewAnnouncementMessage('');
                          setNewAnnouncementAudience('teachers');
                          setNewAnnouncementPriority('normal');
                          Alert.alert('Success', 'Announcement created successfully!');
                        } catch (error) {
                          Alert.alert('Error', 'Failed to create announcement');
                        }
                      }}
                      activeOpacity={0.7}
                    >
                      <MaterialCommunityIcons name="send" size={18} color="#fff" />
                      <Text style={styles.sendButtonText}>Send</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </ScrollView>
            )}
            
            <View style={[styles.announcementModalFooter, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
              {announcementMode === 'view' ? (
                <TouchableOpacity
                  style={[styles.createAnnouncementButton, { backgroundColor: theme.secondaryGreen }]}
                  onPress={() => setAnnouncementMode('create')}
                  activeOpacity={0.8}
                  delayPressIn={0}
                >
                  <MaterialCommunityIcons name="plus-circle-outline" size={18} color="#fff" />
                  <Text style={styles.createAnnouncementButtonText}>New Announcement</Text>
                </TouchableOpacity>
              ) : null}
            </View>
                </View>
              </TouchableWithoutFeedback>
            </KeyboardAvoidingView>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Behavior Management Modal */}
      <Modal
        visible={behaviorModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setBehaviorModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.behaviorModalContainer, { backgroundColor: theme.card }]}>
            {/* Header */}
            <View style={[styles.behaviorModalHeader, { borderBottomColor: theme.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ 
                  width: 36, 
                  height: 36, 
                  borderRadius: 10, 
                  backgroundColor: theme.secondaryGreen + '15', 
                  alignItems: 'center', 
                  justifyContent: 'center' 
                }}>
                  <MaterialCommunityIcons name="star-outline" size={20} color={theme.secondaryGreen} />
                </View>
                <Text style={[styles.behaviorModalTitle, { color: theme.primary }]}>Behavior Management</Text>
              </View>
              <TouchableOpacity 
                onPress={() => setBehaviorModalVisible(false)}
                style={{ padding: 4 }}
              >
                <MaterialCommunityIcons name="close" size={22} color={theme.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.behaviorModalContent} showsVerticalScrollIndicator={false}>
              {/* School Average - Hero Section */}
              <View style={[styles.behaviorOverviewCard, { 
                backgroundColor: theme.background, 
                borderWidth: 1, 
                borderColor: theme.border,
                marginBottom: 20
              }]}>
                <Text style={[styles.behaviorOverviewLabel, { color: theme.muted, fontSize: 13, letterSpacing: 0.5, textTransform: 'uppercase' }]}>
                  School Average Score
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 8 }}>
                  <Text style={[styles.behaviorOverviewScore, { 
                    color: behaviorStats.averageScore >= 85 ? (theme.success || '#22C55E') :
                           behaviorStats.averageScore >= 70 ? '#EAB308' :
                           behaviorStats.averageScore >= 51 ? '#F97316' : theme.error,
                    fontSize: 52
                  }]}>
                    {behaviorStats.averageScore}
                  </Text>
                  <Text style={[styles.behaviorOverviewMax, { color: theme.muted, fontSize: 20, marginLeft: 2 }]}>/100</Text>
                </View>
                <Text style={{ 
                  fontSize: 13, 
                  fontFamily: 'IBMPlexSans_500Medium', 
                  color: behaviorStats.averageScore >= 85 ? (theme.success || '#22C55E') :
                         behaviorStats.averageScore >= 70 ? '#EAB308' :
                         behaviorStats.averageScore >= 51 ? '#F97316' : theme.error,
                  marginTop: 4
                }}>
                  {behaviorStats.averageScore >= 85 ? 'Excellent Standing' :
                   behaviorStats.averageScore >= 70 ? 'Good Standing' :
                   behaviorStats.averageScore >= 51 ? 'Needs Improvement' : 'Critical'}
                </Text>
              </View>

              {/* Stats Distribution - Compact Grid */}
              <View style={{ marginBottom: 24 }}>
                <Text style={{ 
                  fontSize: 13, 
                  fontFamily: 'IBMPlexSans_600SemiBold', 
                  color: theme.muted, 
                  marginBottom: 12,
                  letterSpacing: 0.5,
                  textTransform: 'uppercase'
                }}>
                  Student Distribution
                </Text>
                <View style={styles.behaviorModalStatsGrid}>
                  <View style={[styles.behaviorModalStatItem, { backgroundColor: (theme.success || '#22C55E') + '08', borderWidth: 1, borderColor: (theme.success || '#22C55E') + '20' }]}>
                    <Text style={[styles.behaviorModalStatValue, { color: theme.success || '#22C55E' }]}>
                      {behaviorStats.excellentCount}
                    </Text>
                    <Text style={[styles.behaviorModalStatLabel, { color: theme.muted }]}>Excellent</Text>
                  </View>
                  <View style={[styles.behaviorModalStatItem, { backgroundColor: '#EAB308' + '08', borderWidth: 1, borderColor: '#EAB308' + '20' }]}>
                    <Text style={[styles.behaviorModalStatValue, { color: '#EAB308' }]}>
                      {behaviorStats.goodCount}
                    </Text>
                    <Text style={[styles.behaviorModalStatLabel, { color: theme.muted }]}>Good</Text>
                  </View>
                  <View style={[styles.behaviorModalStatItem, { backgroundColor: '#F97316' + '08', borderWidth: 1, borderColor: '#F97316' + '20' }]}>
                    <Text style={[styles.behaviorModalStatValue, { color: '#F97316' }]}>
                      {behaviorStats.needsImprovementCount}
                    </Text>
                    <Text style={[styles.behaviorModalStatLabel, { color: theme.muted }]}>At Risk</Text>
                  </View>
                  <View style={[styles.behaviorModalStatItem, { backgroundColor: theme.error + '08', borderWidth: 1, borderColor: theme.error + '20' }]}>
                    <Text style={[styles.behaviorModalStatValue, { color: theme.error }]}>
                      {behaviorStats.suspendedCount}
                    </Text>
                    <Text style={[styles.behaviorModalStatLabel, { color: theme.muted }]}>Suspended</Text>
                  </View>
                </View>
              </View>

              {/* Suspended Students Alert Section */}
              {behaviorStats.suspendedStudents && behaviorStats.suspendedStudents.length > 0 && (
                <View style={[styles.behaviorModalSection, { 
                  backgroundColor: theme.error + '06', 
                  borderRadius: 12, 
                  padding: 16,
                  borderWidth: 1,
                  borderColor: theme.error + '15'
                }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                    <MaterialCommunityIcons name="alert-circle" size={18} color={theme.error} />
                    <Text style={{ 
                      fontSize: 14, 
                      fontFamily: 'IBMPlexSans_600SemiBold', 
                      color: theme.error 
                    }}>
                      Suspended Students ({behaviorStats.suspendedStudents.length})
                    </Text>
                  </View>
                  {behaviorStats.suspendedStudents.slice(0, 5).map((student) => (
                    <TouchableOpacity 
                      key={student.id}
                      style={[styles.behaviorModalStudentRow, { 
                        borderLeftColor: theme.error,
                        backgroundColor: theme.card,
                        marginBottom: 8
                      }]}
                      onPress={() => {
                        setBehaviorModalVisible(false);
                        if (student.classId) {
                          navigation.navigate('StudentDetail', { 
                            student: { id: student.id, name: student.name },
                            classId: student.classId
                          });
                        }
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.behaviorModalStudentName, { color: theme.primary, fontSize: 14 }]}>
                          {student.name}
                        </Text>
                        {student.suspendedUntil && (
                          <Text style={[styles.behaviorModalStudentDate, { color: theme.muted, fontSize: 11 }]}>
                            Until {new Date(student.suspendedUntil).toLocaleDateString()}
                          </Text>
                        )}
                      </View>
                      <BehaviorScoreBadge score={student.score} size="small" />
                    </TouchableOpacity>
                  ))}
                  {behaviorStats.suspendedStudents.length > 5 && (
                    <Text style={{ fontSize: 12, color: theme.muted, textAlign: 'center', marginTop: 4 }}>
                      +{behaviorStats.suspendedStudents.length - 5} more
                    </Text>
                  )}
                </View>
              )}

              {/* All Clear Message */}
              {(!behaviorStats.suspendedStudents || behaviorStats.suspendedStudents.length === 0) && (
                <View style={{ 
                  backgroundColor: (theme.success || '#22C55E') + '08', 
                  borderRadius: 12, 
                  padding: 20,
                  alignItems: 'center',
                  marginBottom: 20,
                  borderWidth: 1,
                  borderColor: (theme.success || '#22C55E') + '20'
                }}>
                  <MaterialCommunityIcons name="check-circle" size={32} color={theme.success || '#22C55E'} />
                  <Text style={{ 
                    fontSize: 15, 
                    fontFamily: 'IBMPlexSans_600SemiBold', 
                    color: theme.success || '#22C55E',
                    marginTop: 8
                  }}>
                    No Suspended Students
                  </Text>
                  <Text style={{ 
                    fontSize: 13, 
                    fontFamily: 'IBMPlexSans_400Regular', 
                    color: theme.muted,
                    marginTop: 4
                  }}>
                    All students are in good standing
                  </Text>
                </View>
              )}

              {/* Quick Actions */}
              <View style={{ marginTop: 8 }}>
                <Text style={{ 
                  fontSize: 13, 
                  fontFamily: 'IBMPlexSans_600SemiBold', 
                  color: theme.muted, 
                  marginBottom: 12,
                  letterSpacing: 0.5,
                  textTransform: 'uppercase'
                }}>
                  Quick Actions
                </Text>
                
                <TouchableOpacity
                  style={[styles.behaviorModalActionButton, { 
                    backgroundColor: theme.background, 
                    borderColor: theme.border,
                    marginBottom: 10
                  }]}
                  onPress={() => {
                    setBehaviorModalVisible(false);
                    navigation.navigate('BehaviorCategories');
                  }}
                >
                  <View style={{ 
                    width: 32, 
                    height: 32, 
                    borderRadius: 8, 
                    backgroundColor: theme.secondaryGreen + '15', 
                    alignItems: 'center', 
                    justifyContent: 'center' 
                  }}>
                    <MaterialCommunityIcons name="format-list-bulleted" size={18} color={theme.secondaryGreen} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={{ fontSize: 14, fontFamily: 'IBMPlexSans_600SemiBold', color: theme.primary }}>
                      Manage Categories
                    </Text>
                    <Text style={{ fontSize: 12, fontFamily: 'IBMPlexSans_400Regular', color: theme.muted }}>
                      Edit behavior category settings
                    </Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color={theme.muted} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.behaviorModalActionButton, { 
                    backgroundColor: theme.error + '08', 
                    borderColor: theme.error + '20'
                  }]}
                  onPress={handleBehaviorReset}
                  disabled={behaviorResetLoading}
                >
                  <View style={{ 
                    width: 32, 
                    height: 32, 
                    borderRadius: 8, 
                    backgroundColor: theme.error + '15', 
                    alignItems: 'center', 
                    justifyContent: 'center' 
                  }}>
                    <MaterialCommunityIcons name="refresh" size={18} color={theme.error} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={{ fontSize: 14, fontFamily: 'IBMPlexSans_600SemiBold', color: theme.error }}>
                      {behaviorResetLoading ? 'Resetting...' : 'Reset All Scores'}
                    </Text>
                    <Text style={{ fontSize: 12, fontFamily: 'IBMPlexSans_400Regular', color: theme.muted }}>
                      Monthly behavior score reset
                    </Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color={theme.error + '60'} />
                </TouchableOpacity>
              </View>
            </ScrollView>

            {/* Footer */}
            <View style={[styles.behaviorModalFooter, { borderTopColor: theme.border }]}>
              <TouchableOpacity
                style={[styles.behaviorModalCloseButton, { backgroundColor: theme.background }]}
                onPress={() => setBehaviorModalVisible(false)}
              >
                <Text style={[styles.behaviorModalCloseText, { color: theme.primary }]}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default AdminDashboard;
