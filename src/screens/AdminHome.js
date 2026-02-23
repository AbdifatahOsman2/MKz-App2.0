import React, { useContext, useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, ScrollView, ActivityIndicator, Alert, Modal, Platform, TextInput, RefreshControl, Vibration } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Settings, BookOpen, Users, GraduationCap, Bell, Shield, Plus, UserPlus, DollarSign, AlertCircle, X, ChevronLeft, ChevronRight, CheckCircle, Download, FileText, Search, Send, Trash2, Activity, Sparkles, Server, Database } from 'lucide-react-native';
import { collection, getDocs, query, where, orderBy, limit } from 'firebase/firestore';
import { db, getFamilyPaidMarks, setFamilyPaidMark, createAnnouncement, getAllAnnouncements, deleteAnnouncement, getAllTeachers, getAllStudents, updateTeacherProfile, deleteTeacher } from '../services/firebase.js';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { readCacheStale, writeCache } from '../utils/cacheUtils';

const ADMIN_STATS_CACHE_KEY = '@admin_stats_cache';
const ADMIN_ANNOUNCEMENTS_CACHE_KEY = '@admin_announcements_cache';

export default function AdminHome() {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const [stats, setStats] = useState({
    students: 0,
    teachers: 0,
    classes: 0,
    incidents: 0,
  });
  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  // System Insights State
  const [systemInsightsModalVisible, setSystemInsightsModalVisible] = useState(false);
  const [isGeneratingInsights, setIsGeneratingInsights] = useState(false);
  const [systemInsightsText, setSystemInsightsText] = useState('');
  const [insightItems, setInsightItems] = useState([]);
  const [dismissedInsights, setDismissedInsights] = useState([]);

  useFocusEffect(
    React.useCallback(() => {
      loadStats();
      loadAnnouncements();
    }, [])
  );

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadStats(true), loadAnnouncements(true)]);
    setRefreshing(false);
  }, []);

  const loadStats = async (forceRefresh = false) => {
    try {
      // Show cached stats instantly
      if (!forceRefresh) {
        const cached = await readCacheStale(ADMIN_STATS_CACHE_KEY);
        if (cached) {
          setStats(cached.data);
          setLoading(false);
          if (!cached.isStale) return;
        }
      }

      setLoading(prev => forceRefresh ? prev : true);

      // Get students count
      const studentsSnap = await getDocs(collection(db, 'students'));

      // Get teachers count  
      const teachersSnap = await getDocs(
        query(collection(db, 'users'), where('type', '==', 'teacher'))
      );

      // Get classes count
      const classesSnap = await getDocs(collection(db, 'classes'));

      // Get this month's incidents
      const now = new Date();
      const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const incidentsSnap = await getDocs(
        query(collection(db, 'behaviorIncidents'), where('month', '==', monthKey))
      );

      // Create a set of valid student IDs to filter out orphaned incidents
      const validStudentIds = new Set();
      studentsSnap.docs.forEach(doc => validStudentIds.add(doc.id));

      const validIncidentsCount = incidentsSnap.docs.filter(doc => validStudentIds.has(doc.data().studentId)).length;

      const newStats = {
        students: studentsSnap.size,
        teachers: teachersSnap.size,
        classes: classesSnap.size,
        incidents: validIncidentsCount,
      };

      setStats(newStats);
      await writeCache(ADMIN_STATS_CACHE_KEY, newStats);
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSystemInsights = () => {
    navigation.navigate('AIInsights');
  };

  const generateAIInsights = async () => {
    try {
      setIsGeneratingInsights(true);
      setDismissedInsights([]);

      // Simulate API delay for "AI" work
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Calculate some derived stats for the insight
      const studentTeacherRatio = stats.teachers > 0 ? (stats.students / stats.teachers).toFixed(1) : 0;
      const classOccupancy = stats.classes > 0 ? (stats.students / stats.classes).toFixed(1) : 0;

      const items = [
        {
          id: 'ratio',
          type: 'info',
          title: 'Teacher Ratio',
          text: `${studentTeacherRatio} students per teacher across ${stats.classes} classes.`,
        },
        {
          id: 'class_size',
          type: 'info',
          title: 'Class Size',
          text: `Average ${classOccupancy} students per class.`,
        },
      ];

      if (studentTeacherRatio > 15) {
        items.push({
          id: 'high_ratio',
          type: 'warning',
          title: 'High Student-Teacher Ratio',
          text: 'Consider hiring more teachers to reduce class sizes.',
        });
      }

      if (stats.incidents > 5) {
        items.push({
          id: 'incidents_high',
          type: 'critical',
          title: 'Rising Incidents',
          text: `${stats.incidents} incidents reported this month. Review behavior policies.`,
        });
      } else {
        items.push({
          id: 'incidents_low',
          type: 'info',
          title: 'Discipline',
          text: `${stats.incidents} incidents this month. Disciplinary records show a positive trend.`,
        });
      }

      items.push({
        id: 'schedule',
        type: 'info',
        title: 'Schedule Reminder',
        text: 'Ensure all class schedules are updated for the upcoming term.',
      });

      setInsightItems(items);
      setSystemInsightsText('generated');

    } catch (error) {
      Alert.alert("Error", "Failed to generate insights.");
    } finally {
      setIsGeneratingInsights(false);
    }
  };

  // Payment Tracking State
  const [familiesReportVisible, setFamiliesReportVisible] = useState(false);
  const [paymentPeriod, setPaymentPeriod] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [periodMarks, setPeriodMarks] = useState({});
  const [allStudents, setAllStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Constants
  const MIN_PERIOD = '2025-01';
  const MAX_PERIOD = '2030-12';
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Load period marks when modal opens or period changes
  useEffect(() => {
    if (familiesReportVisible) {
      loadPeriodMarks(paymentPeriod);
      if (allStudents.length === 0) {
        loadAllStudents();
      }
    }
  }, [familiesReportVisible, paymentPeriod]);

  const loadAllStudents = async () => {
    try {
      setLoadingStudents(true);
      const snap = await getDocs(collection(db, 'students'));
      const studentsData = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setAllStudents(studentsData);
    } catch (error) {
      console.error('Error loading students for report:', error);
    } finally {
      setLoadingStudents(false);
    }
  };

  const loadPeriodMarks = async (period) => {
    try {
      const marks = await getFamilyPaidMarks(period);
      const marksMap = {};
      marks.forEach(m => {
        if (m.paid) marksMap[m.familyCode] = true;
      });
      setPeriodMarks(marksMap);
    } catch (error) {
      console.error('Error loading marks:', error);
    }
  };

  const toggleFamilyPayment = async (familyCode, currentStatus) => {
    try {
      // Optimistic update
      setPeriodMarks(prev => ({
        ...prev,
        [familyCode]: !currentStatus
      }));

      await setFamilyPaidMark({
        familyCode,
        period: paymentPeriod,
        paid: !currentStatus,
        markedBy: user?.email || 'admin'
      });
    } catch (error) {
      console.error('Error toggling payment:', error);
      // Revert on error
      setPeriodMarks(prev => ({
        ...prev,
        [familyCode]: currentStatus
      }));
      Alert.alert('Error', 'Failed to update payment status');
    }
  };

  // Helper to extract family last name
  const extractFamilyLastName = (students) => {
    if (!students || students.length === 0) return 'Unknown Family';
    const student = students[0];
    if (student.lastName) return student.lastName;
    const nameParts = (student.name || '').trim().split(' ');
    return nameParts.length > 1 ? nameParts[nameParts.length - 1] : student.name;
  };

  // Format 10-digit phone digits into (XXX) XXX-XXXX
  const formatPhoneDisplay = (code) => {
    if (!code) return '';
    const digits = code.replace(/\D/g, '');
    if (digits.length === 10) {
      return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    }
    return code;
  };

  // Get grouped family data
  const getFamiliesData = () => {
    const grouped = {};

    // Group students by family code
    allStudents.forEach(student => {
      if (student.status === 'inactive') return;
      const code = (student.familyCode || 'UNKNOWN').toUpperCase();

      if (!grouped[code]) {
        grouped[code] = {
          familyCode: code,
          students: [],
          studentCount: 0
        };
      }
      grouped[code].students.push(student);
      grouped[code].studentCount++;
    });

    // Convert to array and add display names
    let families = Object.values(grouped).map(group => ({
      ...group,
      displayName: extractFamilyLastName(group.students),
      isPaid: !!periodMarks[group.familyCode]
    }));

    // Filter by search
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      families = families.filter(f =>
        f.familyCode.toLowerCase().includes(q) ||
        f.displayName.toLowerCase().includes(q) ||
        f.students.some(s => s.name?.toLowerCase().includes(q))
      );
    }

    // Sort: Unpaid first, then alphabetically
    return families.sort((a, b) => {
      if (a.isPaid === b.isPaid) {
        return a.displayName.localeCompare(b.displayName);
      }
      return a.isPaid ? 1 : -1;
    });
  };

  const formatPeriodDisplay = (period) => {
    if (!period) return '';
    const [year, month] = period.split('-');
    return `${monthNames[parseInt(month) - 1]} ${year}`;
  };

  const navigatePeriod = (direction) => {
    const [year, month] = paymentPeriod.split('-').map(Number);
    let newYear = year;
    let newMonth = month + direction;

    if (newMonth > 12) {
      newMonth = 1;
      newYear++;
    } else if (newMonth < 1) {
      newMonth = 12;
      newYear--;
    }

    const newPeriod = `${newYear}-${String(newMonth).padStart(2, '0')}`;
    if (newPeriod >= MIN_PERIOD && newPeriod <= MAX_PERIOD) {
      setPaymentPeriod(newPeriod);
    }
  };

  const handleExport = async () => {
    Alert.alert(
      'Export Report',
      `Export payment report for ${formatPeriodDisplay(paymentPeriod)}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Export CSV', onPress: exportCSV },
        { text: 'Export PDF', onPress: exportPDF },
      ]
    );
  };

  const exportCSV = async () => {
    try {
      const families = getFamiliesData();
      const header = 'Family Code,Family Name,Students Count,Status,Period\n';
      const rows = families.map(f =>
        `"${formatPhoneDisplay(f.familyCode)}","${f.displayName}",${f.studentCount},${f.isPaid ? 'Paid' : 'Unpaid'},"${paymentPeriod}"`
      ).join('\n');

      const csvContent = header + rows;
      const fileName = `payments_${paymentPeriod}.csv`;
      const filePath = `${FileSystem.documentDirectory}${fileName}`;

      await FileSystem.writeAsStringAsync(filePath, csvContent);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(filePath);
      } else {
        Alert.alert('Success', 'File saved to documents directory');
      }
    } catch (error) {
      console.error('Export error:', error);
      Alert.alert('Error', 'Failed to export CSV');
    }
  };

  const exportPDF = async () => {
    try {
      const families = getFamiliesData();
      const paidCount = families.filter(f => f.isPaid).length;

      const html = `
        <html>
          <head>
            <style>
              body { font-family: sans-serif; padding: 20px; }
              h1 { color: #2E7D32; }
              .summary { margin: 20px 0; padding: 10px; background: #f5f5f5; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; }
              th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
              th { background-color: #2E7D32; color: white; }
              .paid { color: green; font-weight: bold; }
              .unpaid { color: red; font-weight: bold; }
            </style>
          </head>
          <body>
            <h1>Payment Report: ${formatPeriodDisplay(paymentPeriod)}</h1>
            <div class="summary">
              <p>Total Families: ${families.length}</p>
              <p>Paid: ${paidCount}</p>
              <p>Unpaid: ${families.length - paidCount}</p>
              <p>Collection Rate: ${families.length ? Math.round((paidCount / families.length) * 100) : 0}%</p>
            </div>
            <table>
              <tr>
                <th>Family Code</th>
                <th>Name</th>
                <th>Students</th>
                <th>Status</th>
              </tr>
              ${families.map(f => `
                <tr>
                  <td>${formatPhoneDisplay(f.familyCode)}</td>
                  <td>${f.displayName}</td>
                  <td>${f.studentCount}</td>
                  <td class="${f.isPaid ? 'paid' : 'unpaid'}">${f.isPaid ? 'PAID' : 'Unpaid'}</td>
                </tr>
              `).join('')}
            </table>
          </body>
        </html>
      `;

      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri);
    } catch (error) {
      console.error('Export error:', error);
      Alert.alert('Error', 'Failed to export PDF');
    }
  };



  // Announcement State
  const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);
  const [announcements, setAnnouncements] = useState([]);
  const [loadingAnnouncements, setLoadingAnnouncements] = useState(false);
  const [newAnnouncement, setNewAnnouncement] = useState({
    title: '',
    message: '',
    audience: 'all', // all, teachers, parents
    priority: 'normal' // normal, high
  });

  // Teachers Modal State
  const [teachersModalVisible, setTeachersModalVisible] = useState(false);
  const [teachers, setTeachers] = useState([]);
  const [loadingTeachers, setLoadingTeachers] = useState(false);
  // Edit Teacher State
  // const [editTeacherModalVisible, setEditTeacherModalVisible] = useState(false); // Removed
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [teacherForm, setTeacherForm] = useState({ name: '', email: '', phone: '' });
  const [updatingTeacher, setUpdatingTeacher] = useState(false);

  // Behavior/Incidents Modal State
  const [behaviorModalVisible, setBehaviorModalVisible] = useState(false);
  const [behaviorStats, setBehaviorStats] = useState({
    averageScore: 100,
    excellentCount: 0,
    goodCount: 0,
    needsImprovementCount: 0,
    suspendedCount: 0,
    suspendedStudents: []
  });
  const [loadingBehavior, setLoadingBehavior] = useState(false);
  const [recentIncidents, setRecentIncidents] = useState([]);

  // System Insights Modal State
  const [insightsModalVisible, setInsightsModalVisible] = useState(false);
  const [generatingInsights, setGeneratingInsights] = useState(false);
  const [systemHealth, setSystemHealth] = useState({
    serverStatus: 'Operational',
    databaseLatency: '12ms',
    lastBackup: '2 hours ago',
    activeSessions: 24,
    aiStatus: 'Ready'
  });

  // Load Teachers
  const loadTeachers = async () => {
    try {
      setLoadingTeachers(true);
      const data = await getAllTeachers();
      setTeachers(data);
    } catch (error) {
      console.error('Error loading teachers:', error);
      Alert.alert('Error', 'Failed to load teachers');
    } finally {
      setLoadingTeachers(false);
    }
  };

  const handleEditTeacher = (teacher) => {
    setSelectedTeacher(teacher);
    setTeacherForm({
      name: teacher.name || '',
      email: teacher.email || '',
      phone: teacher.phone || ''
    });
    // Stay in same modal, just switch view
  };

  const saveTeacherChanges = async () => {
    if (!selectedTeacher) return;
    try {
      setUpdatingTeacher(true);
      await updateTeacherProfile(selectedTeacher.id, teacherForm);
      Alert.alert('Success', 'Teacher updated successfully');
      setSelectedTeacher(null); // Go back to list
      loadTeachers(); // Refresh list to show changes
    } catch (error) {
      console.error('Error updating teacher:', error);
      Alert.alert('Error', 'Failed to update teacher');
    } finally {
      setUpdatingTeacher(false);
    }
  };

  const deleteTeacherHandler = () => {
    if (!selectedTeacher) return;

    Alert.alert(
      'Delete Teacher',
      `Are you sure you want to permanently delete ${selectedTeacher.name}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setUpdatingTeacher(true);
              await deleteTeacher(selectedTeacher.id);
              Alert.alert('Success', 'Teacher deleted successfully');
              setSelectedTeacher(null);
              setTeachersModalVisible(false);
              loadStats(); // Refresh stats
              loadTeachers(); // Refresh teacher list
            } catch (error) {
              console.error('Error deleting teacher:', error);
              Alert.alert('Error', 'Failed to delete teacher. They may have associated data.');
            } finally {
              setUpdatingTeacher(false);
            }
          }
        }
      ]
    );
  };


  // Load Behavior Stats
  const loadBehaviorStats = async () => {
    try {
      setLoadingBehavior(true);
      const allStudentsData = await getAllStudents();

      let totalScore = 0;
      let excellent = 0;
      let good = 0;
      let needsImprovement = 0;
      let suspended = 0;
      const suspendedList = [];

      allStudentsData.forEach(student => {
        // Calculate score (mock logic if not in DB yet, or use existing logic)
        // Assuming default score is 100 if not present
        const score = student.behaviorScore || 100;
        totalScore += score;

        if (score >= 90) excellent++;
        else if (score >= 70) good++;
        else if (score >= 50) needsImprovement++;
        else {
          suspended++;
          suspendedList.push({
            id: student.id,
            name: student.name || `${student.firstName} ${student.lastName}`,
            score: score,
            classId: student.classId
          });
        }
      });

      setBehaviorStats({
        averageScore: allStudentsData.length > 0 ? Math.round(totalScore / allStudentsData.length) : 100,
        excellentCount: excellent,
        goodCount: good,
        needsImprovementCount: needsImprovement,
        suspendedCount: suspended,
        suspendedStudents: suspendedList
      });

      // Fetch recent incidents
      try {
        const incidentsQuery = query(
          collection(db, 'behaviorIncidents'),
          orderBy('createdAt', 'desc'),
          limit(30)
        );
        const incidentsSnap = await getDocs(incidentsQuery);
        const incidents = incidentsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

        // Attach student names from allStudentsData
        const studentMap = {};
        allStudentsData.forEach(s => {
          studentMap[s.id] = s.name || `${s.firstName || ''} ${s.lastName || ''}`.trim();
        });

        // Filter out incidents for deleted students and add student name
        const validIncidents = incidents
          .filter(inc => !!studentMap[inc.studentId]) // Only keep if student exists
          .map(inc => ({
            ...inc,
            studentName: studentMap[inc.studentId]
          }));

        setRecentIncidents(validIncidents);
      } catch (err) {
        console.error('Error loading recent incidents:', err);
      }

    } catch (error) {
      console.error('Error loading behavior stats:', error);
    } finally {
      setLoadingBehavior(false);
    }
  };

  // Handlers for Quick Stats Cards
  const handleTeachersCard = () => {
    setTeachersModalVisible(true);
    loadTeachers();
  };

  const handleIncidentsCard = () => {
    setBehaviorModalVisible(true);
    loadBehaviorStats();
  };

  // Load announcements when modal opens
  useEffect(() => {
    if (announcementModalVisible) {
      loadAnnouncements();
    }
  }, [announcementModalVisible]);

  const loadAnnouncements = async (forceRefresh = false) => {
    try {
      if (!forceRefresh) {
        const cached = await readCacheStale(ADMIN_ANNOUNCEMENTS_CACHE_KEY);
        if (cached) {
          setAnnouncements(cached.data);
          setLoadingAnnouncements(false);
          if (!cached.isStale) return;
        }
      }

      setLoadingAnnouncements(true);
      const data = await getAllAnnouncements();
      const sorted = data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setAnnouncements(sorted);
      await writeCache(ADMIN_ANNOUNCEMENTS_CACHE_KEY, sorted);
    } catch (error) {
      console.error('Error loading announcements:', error);
    } finally {
      setLoadingAnnouncements(false);
    }
  };

  const handlePostAnnouncement = async () => {
    if (!newAnnouncement.title.trim() || !newAnnouncement.message.trim()) {
      Alert.alert('Error', 'Please fill in both title and message');
      return;
    }

    try {
      setLoadingAnnouncements(true);
      await createAnnouncement({
        ...newAnnouncement,
        author: user?.name || 'Admin',
        authorId: user?.uid,
        createdAt: new Date().toISOString()
      });

      // Reset form and reload list
      setNewAnnouncement({
        title: '',
        message: '',
        audience: 'all',
        priority: 'normal'
      });
      loadAnnouncements();
      Alert.alert('Success', 'Announcement posted successfully');
    } catch (error) {
      console.error('Error posting announcement:', error);
      Alert.alert('Error', 'Failed to post announcement');
    } finally {
      setLoadingAnnouncements(false);
    }
  };

  const handleDeleteAnnouncement = async (id) => {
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
              await deleteAnnouncement(id);
              loadAnnouncements();
            } catch (error) {
              console.error('Error deleting announcement:', error);
            }
          }
        }
      ]
    );
  };

  const handleAnnouncements = () => {
    setAnnouncementModalVisible(true);
  };


  const handlePayments = () => {
    navigation.navigate('PaymentTracking');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.appIcon}
              resizeMode="contain"
            />
            <View>
              <Text style={[styles.headerSubtitle, { color: theme.muted }]}>Admin Dashboard</Text>
              <Text style={[styles.headerTitle, { color: theme.primary }]}>
                {user?.name || 'Admin'}
              </Text>
            </View>
          </View>
        </View>

        {/* Admin Badge */}
        <View style={[styles.adminBadge, { backgroundColor: theme.secondaryGreen + '20' }]}>
          <Shield size={18} color={theme.secondaryGreen} strokeWidth={2.5} />
          <Text style={[styles.badgeText, { color: theme.secondaryGreen }]}>
            Administrator Access
          </Text>
        </View>

        {/* Quick Stats */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.primary }]}>Overview</Text>
          {loading ? (
            <View style={styles.statsLoading}>
              <ActivityIndicator size="small" color={theme.primary} />
            </View>
          ) : (
            <View style={styles.statsGrid}>
              <TouchableOpacity
                style={[styles.statCard, { backgroundColor: theme.card }]}
                onPress={() => navigation.navigate('Students')}
                activeOpacity={0.7}
              >
                <View style={[styles.statIcon, { backgroundColor: theme.secondaryGreen + '20' }]}>
                  <Users size={20} color={theme.secondaryGreen} strokeWidth={2.5} />
                </View>
                <Text style={[styles.statValue, { color: theme.primary }]}>{stats.students}</Text>
                <Text style={[styles.statLabel, { color: theme.muted }]}>Students</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.statCard, { backgroundColor: theme.card }]}
                onPress={handleTeachersCard}
                activeOpacity={0.7}
              >
                <View style={[styles.statIcon, { backgroundColor: theme.info + '20' }]}>
                  <GraduationCap size={20} color={theme.info} strokeWidth={2.5} />
                </View>
                <Text style={[styles.statValue, { color: theme.primary }]}>{stats.teachers}</Text>
                <Text style={[styles.statLabel, { color: theme.muted }]}>Teachers</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.statCard, { backgroundColor: theme.card }]}
                onPress={() => navigation.navigate('Classes')}
                activeOpacity={0.7}
              >
                <View style={[styles.statIcon, { backgroundColor: '#9C27B0' + '20' }]}>
                  <BookOpen size={20} color="#9C27B0" strokeWidth={2.5} />
                </View>
                <Text style={[styles.statValue, { color: theme.primary }]}>{stats.classes}</Text>
                <Text style={[styles.statLabel, { color: theme.muted }]}>Classes</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.statCard, { backgroundColor: theme.card }]}
                onPress={handleIncidentsCard}
                activeOpacity={0.7}
              >
                <View style={[styles.statIcon, { backgroundColor: theme.warning + '20' }]}>
                  <AlertCircle size={20} color={theme.warning} strokeWidth={2.5} />
                </View>
                <Text style={[styles.statValue, { color: theme.primary }]}>{stats.incidents}</Text>
                <Text style={[styles.statLabel, { color: theme.muted }]}>Incidents</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.primary }]}>Quick Actions</Text>
          <View style={styles.actionsGrid}>
            {/* Create Student */}
            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: theme.card }]}
              onPress={() => navigation.navigate('StudentForm')}
              activeOpacity={0.7}
            >
              <View style={[styles.actionIcon, { backgroundColor: theme.secondaryGreen + '20' }]}>
                <UserPlus size={28} color={theme.secondaryGreen} strokeWidth={2} />
              </View>
              <Text style={[styles.actionLabel, { color: theme.primary }]}>Create Student</Text>
            </TouchableOpacity>

            {/* Create Class */}
            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: theme.card }]}
              onPress={() => navigation.navigate('ClassForm')}
              activeOpacity={0.7}
            >
              <View style={[styles.actionIcon, { backgroundColor: theme.info + '20' }]}>
                <Plus size={28} color={theme.info} strokeWidth={2} />
              </View>
              <Text style={[styles.actionLabel, { color: theme.primary }]}>Create Class</Text>
            </TouchableOpacity>

            {/* Announcements */}
            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: theme.card }]}
              onPress={handleAnnouncements}
              activeOpacity={0.7}
            >
              <View style={[styles.actionIcon, { backgroundColor: '#FFA500' + '20' }]}>
                <Bell size={28} color="#FFA500" strokeWidth={2} />
              </View>
              <Text style={[styles.actionLabel, { color: theme.primary }]}>Announcements</Text>
              {announcements.length > 0 && (
                <Text style={[styles.actionSubtext, { color: '#FFA500' }]}>{announcements.length} Active</Text>
              )}
            </TouchableOpacity>

            {/* Payments */}
            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: theme.card }]}
              onPress={handlePayments}
              activeOpacity={0.7}
            >
              <View style={[styles.actionIcon, { backgroundColor: theme.secondaryGreen + '20' }]}>
                <DollarSign size={28} color={theme.secondaryGreen} strokeWidth={2} />
              </View>
              <Text style={[styles.actionLabel, { color: theme.primary }]}>Payments</Text>
            </TouchableOpacity>

            {/* Create Teacher */}
            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: theme.card }]}
              onPress={() => navigation.navigate('TeacherForm')}
              activeOpacity={0.7}
            >
              <View style={[styles.actionIcon, { backgroundColor: theme.info + '20' }]}>
                <GraduationCap size={28} color={theme.info} strokeWidth={2} />
              </View>
              <Text style={[styles.actionLabel, { color: theme.primary }]}>Create Teacher</Text>
            </TouchableOpacity>

            {/* System Insights */}
            <TouchableOpacity
              style={[styles.actionCard, { backgroundColor: theme.card }]}
              onPress={handleSystemInsights}
              activeOpacity={0.7}
            >
              <View style={[styles.actionIcon, { backgroundColor: '#8B5CF6' + '20' }]}>
                <Sparkles size={28} color="#8B5CF6" strokeWidth={2} />
              </View>
              <Text style={[styles.actionLabel, { color: theme.primary }]}>AI Insights</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* System Insights Modal */}
        <Modal
          visible={systemInsightsModalVisible}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setSystemInsightsModalVisible(false)}
        >
          <View style={[styles.modalContainer, { backgroundColor: theme.background }]}>
            <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.primary }]}>System Insights</Text>
                <Text style={[styles.modalSubtitle, { color: theme.muted }]}>AI-Powered Analysis</Text>
              </View>
              <TouchableOpacity
                style={[styles.closeButton, { backgroundColor: theme.muted + '20' }]}
                onPress={() => setSystemInsightsModalVisible(false)}
              >
                <X size={24} color={theme.primary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} contentContainerStyle={{ paddingBottom: 40 }}>
              {/* Stats Overview */}
              <View style={styles.insightStatsRow}>
                <View style={[styles.insightStatCard, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}>
                  <Text style={[styles.insightStatValue, { color: theme.primary }]}>{stats.students}</Text>
                  <Text style={[styles.insightStatLabel, { color: theme.muted }]}>Students</Text>
                </View>
                <View style={[styles.insightStatCard, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}>
                  <Text style={[styles.insightStatValue, { color: theme.primary }]}>{stats.teachers}</Text>
                  <Text style={[styles.insightStatLabel, { color: theme.muted }]}>Teachers</Text>
                </View>
                <View style={[styles.insightStatCard, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}>
                  <Text style={[styles.insightStatValue, { color: theme.primary }]}>{stats.classes}</Text>
                  <Text style={[styles.insightStatLabel, { color: theme.muted }]}>Classes</Text>
                </View>
              </View>

              {/* AI Section */}
              <View style={[styles.aiSection, { backgroundColor: theme.card }]}>
                <View style={styles.aiHeader}>
                  <View style={[styles.aiIcon, { backgroundColor: '#8B5CF6' + '20' }]}>
                    <Activity size={24} color="#8B5CF6" />
                  </View>
                  <Text style={[styles.aiTitle, { color: theme.primary }]}>AI Analysis</Text>
                </View>

                {isGeneratingInsights ? (
                  <View style={styles.aiLoadingContainer}>
                    <ActivityIndicator size="large" color="#8B5CF6" />
                    <Text style={[styles.aiLoadingText, { color: theme.muted }]}>Analyzing system data...</Text>
                  </View>
                ) : systemInsightsText ? (
                  <View>
                    {insightItems
                      .filter(item => !dismissedInsights.includes(item.id))
                      .map((item) => (
                        <TouchableOpacity
                          key={item.id}
                          activeOpacity={0.8}
                          onLongPress={() => {
                            Vibration.vibrate(50);
                            Alert.alert(
                              'Dismiss Insight',
                              `Remove "${item.title}" from the list?`,
                              [
                                { text: 'Cancel', style: 'cancel' },
                                {
                                  text: 'Remove',
                                  style: 'destructive',
                                  onPress: () => setDismissedInsights(prev => [...prev, item.id]),
                                },
                              ]
                            );
                          }}
                          delayLongPress={400}
                          style={[
                            styles.insightItemCard,
                            {
                              backgroundColor: item.type === 'critical' ? theme.error + '10' :
                                item.type === 'warning' ? theme.warning + '10' :
                                  theme.info + '10',
                              borderColor: item.type === 'critical' ? theme.error + '30' :
                                item.type === 'warning' ? theme.warning + '30' :
                                  theme.info + '30',
                            }
                          ]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.insightItemTitle, {
                              color: item.type === 'critical' ? theme.error :
                                item.type === 'warning' ? theme.warning :
                                  theme.info
                            }]}>
                              {item.type === 'critical' ? '🚨' : item.type === 'warning' ? '⚠️' : 'ℹ️'} {item.title}
                            </Text>
                            <Text style={[styles.insightItemText, { color: theme.primary }]}>
                              {item.text}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    {insightItems.filter(item => !dismissedInsights.includes(item.id)).length === 0 && (
                      <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                        <CheckCircle size={32} color={theme.success} />
                        <Text style={[{ color: theme.muted, marginTop: 8, fontSize: 14 }]}>All insights reviewed</Text>
                      </View>
                    )}
                    <TouchableOpacity
                      style={[styles.regenerateButton, { borderColor: '#8B5CF6', marginTop: 16 }]}
                      onPress={generateAIInsights}
                    >
                      <Text style={{ color: '#8B5CF6', fontWeight: '600' }}>Regenerate Analysis</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.aiEmptyState}>
                    <Server size={48} color={theme.muted} style={{ opacity: 0.5, marginBottom: 16 }} />
                    <Text style={[styles.aiEmptyText, { color: theme.muted }]}>
                      Generate a comprehensive analysis of your school's performance using AI.
                    </Text>
                    <TouchableOpacity
                      style={[styles.generateButton, { backgroundColor: '#8B5CF6' }]}
                      onPress={generateAIInsights}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Activity size={20} color="#FFF" />
                        <Text style={styles.generateButtonText}>Generate Insights</Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </ScrollView>
          </View>
        </Modal>

        {/* Announcements Modal */}
        <Modal
          visible={announcementModalVisible}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setAnnouncementModalVisible(false)}
        >
          <View style={[styles.modalContainer, { backgroundColor: theme.background }]}>
            <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.primary }]}>Announcements</Text>
                <Text style={[styles.modalSubtitle, { color: theme.muted }]}>Broadcast messages to your school</Text>
              </View>
              <TouchableOpacity
                style={[styles.closeButton, { backgroundColor: theme.muted + '20' }]}
                onPress={() => setAnnouncementModalVisible(false)}
              >
                <X size={24} color={theme.primary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* Create New Announcement Section */}
              <View style={[styles.announcementFormSection, { borderBottomColor: theme.border, borderBottomWidth: 1, paddingBottom: 24, marginBottom: 24 }]}>
                <Text style={[styles.sectionTitle, { fontSize: 16, marginBottom: 16, color: theme.primary }]}>New Announcement</Text>

                <Text style={[styles.inputLabel, { color: theme.primary }]}>Title</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.card, color: theme.primary, borderColor: theme.border }]}
                  placeholder="e.g. School Holiday Notice"
                  placeholderTextColor={theme.muted}
                  value={newAnnouncement.title}
                  onChangeText={(t) => setNewAnnouncement(prev => ({ ...prev, title: t }))}
                />

                <Text style={[styles.inputLabel, { color: theme.primary }]}>Message</Text>
                <TextInput
                  style={[styles.textArea, { backgroundColor: theme.card, color: theme.primary, borderColor: theme.border }]}
                  placeholder="Type your message here..."
                  placeholderTextColor={theme.muted}
                  multiline
                  textAlignVertical="top"
                  value={newAnnouncement.message}
                  onChangeText={(t) => setNewAnnouncement(prev => ({ ...prev, message: t }))}
                />

                <Text style={[styles.inputLabel, { color: theme.primary }]}>Audience</Text>
                <View style={styles.audienceSelector}>
                  {['all', 'teachers', 'parents'].map((aud) => (
                    <TouchableOpacity
                      key={aud}
                      style={[
                        styles.audienceButton,
                        newAnnouncement.audience === aud && { backgroundColor: theme.secondaryGreen },
                        { borderColor: theme.border }
                      ]}
                      onPress={() => setNewAnnouncement(prev => ({ ...prev, audience: aud }))}
                    >
                      <Text style={[
                        styles.audienceButtonText,
                        { color: newAnnouncement.audience === aud ? '#FFF' : theme.muted }
                      ]}>
                        {aud.charAt(0).toUpperCase() + aud.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <TouchableOpacity
                  style={[styles.postButton, { backgroundColor: theme.secondaryGreen }]}
                  onPress={handlePostAnnouncement}
                  disabled={loadingAnnouncements}
                >
                  {loadingAnnouncements ? (
                    <ActivityIndicator color="#FFF" size="small" />
                  ) : (
                    <>
                      <Send size={18} color="#FFF" style={{ marginRight: 8 }} />
                      <Text style={styles.postButtonText}>Post Announcement</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>

              {/* Announcements History */}
              <View>
                <Text style={[styles.sectionTitle, { fontSize: 16, marginBottom: 16, color: theme.primary }]}>History</Text>

                {loadingAnnouncements && announcements.length === 0 ? (
                  <ActivityIndicator size="large" color={theme.secondaryGreen} />
                ) : announcements.length === 0 ? (
                  <View style={styles.emptyState}>
                    <Bell size={40} color={theme.muted} />
                    <Text style={[styles.emptyStateText, { color: theme.muted }]}>No announcements yet</Text>
                  </View>
                ) : (
                  announcements.map((item) => (
                    <View key={item.id} style={[styles.announcementCard, { backgroundColor: theme.card }]}>
                      <View style={styles.announcementHeader}>
                        <View style={styles.announcementTitleRow}>
                          <Text style={[styles.announcementTitle, { color: theme.primary }]}>{item.title}</Text>
                          <View style={[styles.audienceBadge, { backgroundColor: theme.secondaryGreen + '20' }]}>
                            <Text style={[styles.audienceText, { color: theme.secondaryGreen }]}>
                              {item.audience?.toUpperCase() || 'ALL'}
                            </Text>
                          </View>
                        </View>
                        <TouchableOpacity onPress={() => handleDeleteAnnouncement(item.id)}>
                          <Trash2 size={18} color={theme.error} />
                        </TouchableOpacity>
                      </View>

                      <Text style={[styles.announcementMessage, { color: theme.muted }]}>{item.message}</Text>

                      <Text style={[styles.announcementDate, { color: theme.muted }]}>
                        Posted on {new Date(item.createdAt).toLocaleDateString()}
                      </Text>
                    </View>
                  ))
                )}
              </View>
              <View style={{ height: 40 }} />
            </ScrollView>
          </View>
        </Modal>


        {/* Teachers List Modal */}
        <Modal
          visible={teachersModalVisible}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => {
            setTeachersModalVisible(false);
            setSelectedTeacher(null);
          }}
        >
          <View style={[styles.modalContainer, { backgroundColor: theme.background }]}>
            {selectedTeacher ? (
              <>
                <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
                  <View>
                    <Text style={[styles.modalTitle, { color: theme.primary }]}>Edit Teacher</Text>
                    <Text style={[styles.modalSubtitle, { color: theme.muted }]}>Update profile information</Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.closeButton, { backgroundColor: theme.muted + '20' }]}
                    onPress={() => setSelectedTeacher(null)}
                  >
                    <ChevronLeft size={24} color={theme.primary} />
                  </TouchableOpacity>
                </View>

                <ScrollView style={styles.modalBody}>
                  <View style={{ gap: 20 }}>
                    <View>
                      <Text style={[styles.inputLabel, { color: theme.primary }]}>Full Name</Text>
                      <TextInput
                        style={[styles.input, { backgroundColor: theme.card, color: theme.primary, borderColor: theme.border }]}
                        value={teacherForm.name}
                        onChangeText={(t) => setTeacherForm(prev => ({ ...prev, name: t }))}
                        placeholder="Teacher Name"
                        placeholderTextColor={theme.muted}
                      />
                    </View>

                    <View>
                      <Text style={[styles.inputLabel, { color: theme.primary }]}>Phone Number</Text>
                      <TextInput
                        style={[styles.input, { backgroundColor: theme.card, color: theme.primary, borderColor: theme.border }]}
                        value={teacherForm.phone}
                        onChangeText={(t) => setTeacherForm(prev => ({ ...prev, phone: t }))}
                        placeholder="Phone Number"
                        placeholderTextColor={theme.muted}
                        keyboardType="phone-pad"
                      />
                    </View>

                    <View>
                      <Text style={[styles.inputLabel, { color: theme.primary }]}>Email (Display Only)</Text>
                      <Text style={[theme.typography.caption, { color: theme.muted, marginBottom: 8 }]}>
                        Changing this does not change their login email. Used for display/contact purposes only.
                      </Text>
                      <TextInput
                        style={[styles.input, { backgroundColor: theme.card, color: theme.primary, borderColor: theme.border }]}
                        value={teacherForm.email}
                        onChangeText={(t) => setTeacherForm(prev => ({ ...prev, email: t }))}
                        placeholder="Email Address"
                        placeholderTextColor={theme.muted}
                        keyboardType="email-address"
                        autoCapitalize="none"
                      />
                    </View>

                    <TouchableOpacity
                      style={[styles.postButton, { backgroundColor: theme.secondaryGreen, marginTop: 20 }]}
                      onPress={saveTeacherChanges}
                      disabled={updatingTeacher}
                    >
                      {updatingTeacher ? (
                        <ActivityIndicator color="#FFF" />
                      ) : (
                        <Text style={styles.postButtonText}>Save Changes</Text>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.postButton, { backgroundColor: theme.error, marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }]}
                      onPress={deleteTeacherHandler}
                      disabled={updatingTeacher}
                    >
                      <Trash2 size={18} color="#FFF" />
                      <Text style={styles.postButtonText}>Delete Teacher</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ height: 40 }} />
                </ScrollView>
              </>
            ) : (
              <>
                <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
                  <View>
                    <Text style={[styles.modalTitle, { color: theme.primary }]}>Teachers Directory</Text>
                    <Text style={[styles.modalSubtitle, { color: theme.muted }]}>Staff directory and contact info</Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.closeButton, { backgroundColor: theme.muted + '20' }]}
                    onPress={() => {
                      setTeachersModalVisible(false);
                      setSelectedTeacher(null);
                    }}
                  >
                    <X size={24} color={theme.primary} />
                  </TouchableOpacity>
                </View>

                {loadingTeachers ? (
                  <View style={styles.centered}>
                    <ActivityIndicator size="large" color={theme.info} />
                  </View>
                ) : (
                  <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                    {teachers.length === 0 ? (
                      <View style={styles.emptyState}>
                        <Users size={40} color={theme.muted} />
                        <Text style={[styles.emptyStateText, { color: theme.muted }]}>No teachers found</Text>
                      </View>
                    ) : (
                      teachers.map((teacher) => (
                        <TouchableOpacity
                          key={teacher.id}
                          style={[styles.teacherCard, { backgroundColor: theme.card }]}
                          activeOpacity={0.7}
                          onPress={() => handleEditTeacher(teacher)}
                        >
                          <View style={[styles.teacherAvatar, { backgroundColor: theme.info + '20' }]}>
                            <Text style={{ fontSize: 18, fontWeight: '700', color: theme.info }}>
                              {teacher.name ? teacher.name.charAt(0).toUpperCase() : 'T'}
                            </Text>
                          </View>
                          <View style={styles.teacherInfo}>
                            <Text style={[styles.teacherName, { color: theme.primary }]}>{teacher.name || 'Unknown Teacher'}</Text>
                            {teacher.email && (
                              <Text style={[styles.teacherDetail, { color: theme.muted }]}>{teacher.email}</Text>
                            )}
                            {teacher.phone && (
                              <Text style={[styles.teacherDetail, { color: theme.muted }]}>{teacher.phone}</Text>
                            )}
                          </View>
                          <View style={[styles.teacherStatus, { backgroundColor: theme.success + '20' }]}>
                            <Text style={[styles.teacherStatusText, { color: theme.success }]}>Active</Text>
                          </View>
                        </TouchableOpacity>
                      ))
                    )}
                    <View style={{ height: 40 }} />
                  </ScrollView>
                )}
              </>
            )}
          </View>
        </Modal>



        {/* Behavior / Incidents Modal */}
        <Modal
          visible={behaviorModalVisible}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setBehaviorModalVisible(false)}
        >
          <View style={[styles.modalContainer, { backgroundColor: theme.background }]}>
            <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.primary }]}>Behavior Management</Text>
                <Text style={[styles.modalSubtitle, { color: theme.muted }]}>School-wide behavior overview</Text>
              </View>
              <TouchableOpacity
                style={[styles.closeButton, { backgroundColor: theme.muted + '20' }]}
                onPress={() => setBehaviorModalVisible(false)}
              >
                <X size={24} color={theme.primary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {loadingBehavior ? (
                <View style={[styles.centered, { minHeight: 400 }]}>
                  <ActivityIndicator size="large" color={theme.warning} />
                </View>
              ) : (
                <>
                  {/* Hero Score Card */}
                  <View style={[styles.behaviorHero, { backgroundColor: theme.card, borderColor: theme.border }]}>
                    <Text style={[styles.behaviorHeroLabel, { color: theme.muted }]}>SCHOOL AVERAGE SCORE</Text>
                    <View style={styles.behaviorScoreRow}>
                      <Text style={[styles.behaviorScoreValue, {
                        color: behaviorStats.averageScore >= 85 ? theme.success :
                          behaviorStats.averageScore >= 70 ? theme.warning :
                            theme.error
                      }]}>
                        {behaviorStats.averageScore}
                      </Text>
                      <Text style={[styles.behaviorScoreMax, { color: theme.muted }]}>/100</Text>
                    </View>
                    <Text style={[styles.behaviorStatusText, {
                      color: behaviorStats.averageScore >= 85 ? theme.success :
                        behaviorStats.averageScore >= 70 ? theme.warning :
                          theme.error
                    }]}>
                      {behaviorStats.averageScore >= 85 ? 'Excellent Standing' :
                        behaviorStats.averageScore >= 70 ? 'Good Standing' :
                          'Needs Improvement'}
                    </Text>
                  </View>

                  {/* Stats Grid */}
                  <Text style={[styles.sectionHeading, { color: theme.muted }]}>STUDENT DISTRIBUTION</Text>
                  <View style={styles.behaviorGrid}>
                    <View style={[styles.behaviorGridItem, { backgroundColor: theme.success + '10', borderColor: theme.success + '30' }]}>
                      <Text style={[styles.gridValue, { color: theme.success }]}>{behaviorStats.excellentCount}</Text>
                      <Text style={[styles.gridLabel, { color: theme.muted }]}>Excellent</Text>
                    </View>
                    <View style={[styles.behaviorGridItem, { backgroundColor: theme.info + '10', borderColor: theme.info + '30' }]}>
                      <Text style={[styles.gridValue, { color: theme.info }]}>{behaviorStats.goodCount}</Text>
                      <Text style={[styles.gridLabel, { color: theme.muted }]}>Good</Text>
                    </View>
                    <View style={[styles.behaviorGridItem, { backgroundColor: theme.warning + '10', borderColor: theme.warning + '30' }]}>
                      <Text style={[styles.gridValue, { color: theme.warning }]}>{behaviorStats.needsImprovementCount}</Text>
                      <Text style={[styles.gridLabel, { color: theme.muted }]}>At Risk</Text>
                    </View>
                    <View style={[styles.behaviorGridItem, { backgroundColor: theme.error + '10', borderColor: theme.error + '30' }]}>
                      <Text style={[styles.gridValue, { color: theme.error }]}>{behaviorStats.suspendedCount}</Text>
                      <Text style={[styles.gridLabel, { color: theme.muted }]}>Suspended</Text>
                    </View>
                  </View>

                  {/* Suspended Students List */}
                  {behaviorStats.suspendedStudents.length > 0 ? (
                    <View style={[styles.suspendedSection, { backgroundColor: theme.error + '05', borderColor: theme.error + '20' }]}>
                      <View style={styles.suspendedHeader}>
                        <AlertCircle size={18} color={theme.error} />
                        <Text style={[styles.suspendedTitle, { color: theme.error }]}>Suspended Students ({behaviorStats.suspendedStudents.length})</Text>
                      </View>
                      {behaviorStats.suspendedStudents.map(student => (
                        <TouchableOpacity
                          key={student.id}
                          style={[styles.suspendedRow, { backgroundColor: theme.card }]}
                          onPress={() => {
                            setBehaviorModalVisible(false);
                            navigation.navigate('StudentView', { studentId: student.id });
                          }}
                        >
                          <Text style={[styles.suspendedName, { color: theme.primary }]}>{student.name}</Text>
                          <View style={[styles.scoreBadge, { backgroundColor: theme.error }]}>
                            <Text style={styles.scoreBadgeText}>{student.score}</Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ) : (
                    <View style={[styles.allClearSection, { backgroundColor: theme.success + '10', borderColor: theme.success + '20' }]}>
                      <CheckCircle size={32} color={theme.success} />
                      <Text style={[styles.allClearTitle, { color: theme.success }]}>No Suspended Students</Text>
                      <Text style={[styles.allClearSubtitle, { color: theme.muted }]}>All students are in good standing</Text>
                    </View>
                  )}

                  {/* Recent Incidents */}
                  <Text style={[styles.sectionHeading, { color: theme.muted, marginTop: 24 }]}>RECENT INCIDENTS</Text>
                  {recentIncidents.length === 0 ? (
                    <View style={[styles.allClearSection, { backgroundColor: theme.success + '10', borderColor: theme.success + '20' }]}>
                      <CheckCircle size={32} color={theme.success} />
                      <Text style={[styles.allClearTitle, { color: theme.success }]}>No Recent Incidents</Text>
                      <Text style={[styles.allClearSubtitle, { color: theme.muted }]}>All students are behaving well</Text>
                    </View>
                  ) : (
                    recentIncidents.map((incident) => (
                      <TouchableOpacity
                        key={incident.id}
                        style={[styles.incidentCard, { backgroundColor: theme.card, borderColor: theme.border }]}
                        activeOpacity={0.7}
                        onPress={() => {
                          setBehaviorModalVisible(false);
                          navigation.navigate('BehaviorView', { studentId: incident.studentId });
                        }}
                      >
                        <View style={styles.incidentRow}>
                          <View style={[styles.incidentDot, {
                            backgroundColor: incident.level === 'major' ? theme.error :
                              incident.level === 'moderate' ? theme.warning : theme.info
                          }]} />
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.incidentStudentName, { color: theme.primary }]}>
                              {incident.studentName}
                            </Text>
                            <Text style={[styles.incidentBehavior, { color: theme.muted }]} numberOfLines={1}>
                              {incident.levelLabel || incident.level} — {incident.behaviorLabel || incident.behaviorId}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <View style={[styles.scoreBadge, {
                              backgroundColor: incident.level === 'major' ? theme.error : theme.warning
                            }]}>
                              <Text style={styles.scoreBadgeText}>-{incident.pointsDeducted}</Text>
                            </View>
                            <Text style={[styles.incidentDate, { color: theme.muted }]}>
                              {incident.createdAt ? new Date(incident.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}
                            </Text>
                          </View>
                        </View>
                        {incident.description ? (
                          <Text style={[styles.incidentDesc, { color: theme.muted }]} numberOfLines={2}>
                            {incident.description}
                          </Text>
                        ) : null}
                      </TouchableOpacity>
                    ))
                  )}
                </>
              )}
              <View style={{ height: 40 }} />
            </ScrollView>
          </View>
        </Modal>

        {/* Bottom spacing */}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  appIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 2,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  settingsButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginHorizontal: 20,
    marginBottom: 24,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 14,
    letterSpacing: -0.3,
  },
  statsLoading: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCard: {
    width: '48%',
    padding: 18,
    borderRadius: 14,
    alignItems: 'center',
    minHeight: 130,
    justifyContent: 'center',
  },
  actionIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  actionLabel: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  actionSubtext: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 4,
  },
  // Modal Styles
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  modalSubtitle: {
    fontSize: 13,
  },
  closeButton: {
    padding: 8,
    borderRadius: 20,
  },
  modalBody: {
    flex: 1,
    padding: 20,
  },
  periodCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  periodControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  periodButton: {
    padding: 8,
    borderRadius: 12,
  },
  periodDisplay: {
    alignItems: 'center',
  },
  periodText: {
    fontSize: 18,
    fontWeight: '700',
  },
  reportStats: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 16,
  },
  reportStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  reportStatDivider: {
    width: 1,
    backgroundColor: '#E5E5E5',
  },
  // Search Styles
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 20,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    marginRight: 8,
  },
  // List Styles
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  listHeaderTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  exportButtonText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },
  familiesList: {
    flex: 1,
  },
  familyCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
  },
  familyInfo: {
    flex: 1,
    marginRight: 10,
  },
  familyName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  familyCodeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  familyCode: {
    fontSize: 12,
    fontWeight: '500',
    marginRight: 4,
  },
  studentCount: {
    fontSize: 12,
  },
  statusButton: {
    minWidth: 90,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  paidBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 200,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyStateText: {
    marginTop: 12,
    fontSize: 14,
    textAlign: 'center',
  },
  // Announcement Form Styles
  announcementFormSection: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    minHeight: 100,
  },
  audienceSelector: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  audienceButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  audienceButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  postButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 10,
  },
  postButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  // Announcement List Styles
  announcementCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  announcementHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  announcementTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  announcementTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  audienceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  audienceText: {
    fontSize: 10,
    fontWeight: '700',
  },
  announcementMessage: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  announcementDate: {
    fontSize: 11,
  },
  // Teacher Card Styles
  teacherCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
  },
  teacherAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  teacherInfo: {
    flex: 1,
  },
  teacherName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  teacherDetail: {
    fontSize: 12,
  },
  teacherStatus: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  teacherStatusText: {
    fontSize: 10,
    fontWeight: '700',
  },
  // Behavior Modal Styles
  behaviorHero: {
    alignItems: 'center',
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 24,
  },
  behaviorHeroLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: 8,
  },
  behaviorScoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  behaviorScoreValue: {
    fontSize: 48,
    fontWeight: '800',
  },
  behaviorScoreMax: {
    fontSize: 20,
    marginLeft: 4,
  },
  behaviorStatusText: {
    fontSize: 16,
    fontWeight: '600',
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  behaviorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  behaviorGridItem: {
    flex: 1,
    minWidth: '45%',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  gridValue: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 4,
  },
  gridLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  suspendedSection: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
  },
  suspendedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  suspendedTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  suspendedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  suspendedName: {
    fontSize: 14,
    fontWeight: '600',
  },
  scoreBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  scoreBadgeText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  allClearSection: {
    padding: 24,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
  },
  allClearTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 4,
  },
  allClearSubtitle: {
    fontSize: 12,
  },
  // System Insights Styles
  insightStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
    gap: 12,
  },
  insightStatCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  insightStatValue: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  insightStatLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  aiSection: {
    padding: 20,
    borderRadius: 16,
    minHeight: 300,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    gap: 12,
  },
  aiIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  aiLoadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  aiLoadingText: {
    marginTop: 16,
    fontSize: 14,
  },
  aiContent: {
    fontSize: 15,
    lineHeight: 24,
    marginBottom: 24,
  },
  aiEmptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  aiEmptyText: {
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  generateButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    shadowColor: "#8B5CF6",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  generateButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  regenerateButton: {
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
  },
  // Incident List Styles
  incidentCard: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  incidentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  incidentDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  incidentStudentName: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  incidentBehavior: {
    fontSize: 12,
    fontWeight: '500',
  },
  incidentDate: {
    fontSize: 11,
    marginTop: 4,
  },
  incidentDesc: {
    fontSize: 12,
    marginTop: 8,
    paddingLeft: 22,
    lineHeight: 18,
  },
  // Insight Item Styles
  insightItemCard: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  insightItemHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  insightItemTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  insightItemText: {
    fontSize: 13,
    lineHeight: 20,
  },
  insightDismissButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
