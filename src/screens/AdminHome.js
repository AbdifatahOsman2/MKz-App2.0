import React, { useContext, useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, ScrollView, ActivityIndicator, Alert, Modal, Platform, TextInput, RefreshControl, KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Settings, BookOpen, Users, GraduationCap, Bell, Plus, UserPlus, DollarSign, AlertCircle, X, ChevronLeft, ChevronRight, CheckCircle, Download, FileText, Search, Send, Trash2, Sparkles, Database } from 'lucide-react-native';
import { collection, getDocs, query, where, orderBy, limit } from 'firebase/firestore';
import { db, getFamilyPaidMarks, setFamilyPaidMark, createAnnouncement, getAllAnnouncements, deleteAnnouncement, getAllTeachers, getAllStudents, updateTeacherProfile, deleteTeacher } from '../services/firebase.js';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { readCacheSync, readCacheStale, writeCache } from '../utils/cacheUtils';
import { ClassSizesCard } from '../components/DashboardCharts';
import { withBehaviorScores } from '../services/behaviorScores';
import { currentScore } from '../utils/behavior';
import ClassAttendanceCard from '../components/ClassAttendanceCard';
import InsightsModal from '../components/InsightsModal';
import InsightRecords from '../components/InsightRecords';
import { buildSnapshot } from '../utils/snapshot';
import { getClassWeeks, withRosters } from '../utils/attendanceTrend';

const ADMIN_STATS_CACHE_KEY = '@admin_stats_cache_v7';
const ADMIN_ANNOUNCEMENTS_CACHE_KEY = '@admin_announcements_cache';

export default function AdminHome() {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const navigation = useNavigation();
  const initialStats = readCacheSync(ADMIN_STATS_CACHE_KEY)?.data;
  const [stats, setStats] = useState(
    initialStats || {
      students: 0,
      teachers: 0,
      classes: 0,
      incidents: 0,
    }
  );
  const [loading, setLoading] = useState(!initialStats);

  const [refreshing, setRefreshing] = useState(false);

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

      const startedAt = Date.now();
      const now = new Date();
      const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      // Run all 4 overview queries in parallel (3-4x faster than sequential)
      const [studentsSnap, teachersSnap, classesSnap, incidentsSnap] = await Promise.all([
        getDocs(collection(db, 'students')),
        getDocs(query(collection(db, 'users'), where('type', '==', 'teacher'))),
        getDocs(collection(db, 'classes')),
        getDocs(collection(db, 'behaviorIncidents')),
      ]);

      // Create a set of valid student IDs to filter out orphaned incidents
      const validStudentIds = new Set();
      studentsSnap.docs.forEach(doc => validStudentIds.add(doc.id));

      const validIncidentsCount = incidentsSnap.docs.filter(doc => doc.data().month === monthKey && validStudentIds.has(doc.data().studentId)).length;

      // Chart data, built from the same documents as the totals
      const studentList = studentsSnap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(st => st.status !== 'inactive');
      const classList = classesSnap.docs.map(d => ({ id: d.id, name: d.data().name, studentIds: d.data().students || [] }));
      const classSizes = withRosters(classList.map((c, i) => ({ ...classesSnap.docs[i].data(), id: c.id })), studentList)
        .map(c => ({ name: c.name || 'Unnamed class', enrolled: c.students.length, capacity: c.expectedStudents || c.capacity || 20 }))
        .sort((a, b) => b.enrolled - a.enrolled);

      const newStats = {
        classWeeks: getClassWeeks(classList, studentList),
        classSizes,
        students: studentsSnap.size,
        teachers: teachersSnap.size,
        classes: classesSnap.size,
        incidents: validIncidentsCount,
      };

      setStats(newStats);
      await writeCache(ADMIN_STATS_CACHE_KEY, newStats, startedAt);
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const [insightsVisible, setInsightsVisible] = useState(false);

  const openRecord = (record) => {
    setInsightsVisible(false);
    if (record.students?.[0]?.id) navigation.navigate('StudentView', { studentId: record.students[0].id });
    else if (record.classId) navigation.navigate('ClassView', { classId: record.classId });
  };

  const loadSchoolFigures = async () => {
    const readAll = async (name) => (await getDocs(collection(db, name))).docs.map(d => ({ id: d.id, ...d.data() }));
    const [students, classes] = await Promise.all([readAll('students'), readAll('classes')]);
    return buildSnapshot(await withBehaviorScores(students), classes);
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
      const allStudentsData = await withBehaviorScores((await getAllStudents()).filter(st => st.status !== 'inactive'));

      let totalScore = 0;
      let excellent = 0;
      let good = 0;
      let needsImprovement = 0;
      let suspended = 0;
      const suspendedList = [];

      allStudentsData.forEach(student => {
        const score = currentScore(student);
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
        {/* Header — Alrahma Academy Design System (Board 22) */}
        <View style={{ paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60 }}>
            <Image
              source={require('../../assets/alrahma-logo.png')}
              style={{ width: 56, height: 56 }}
              resizeMode="contain"
            />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 24, color: theme.ink, letterSpacing: -0.5 }}>
                Admin dashboard
              </Text>
              <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 13, color: theme.muted, marginTop: 2 }}>
                {user?.name || 'System administrator'}
              </Text>
            </View>
          </View>
        </View>

        {/* School overview: each number is a button */}
        <View style={{ paddingHorizontal: 18, marginBottom: 12 }}>
          <View style={{ backgroundColor: theme.navy, borderRadius: 24, padding: 16 }}>
            <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 13, color: '#F2C14E', marginBottom: 12 }}>
              School overview
            </Text>
            {loading ? (
              <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                <ActivityIndicator size="small" color="#FFFFFF" />
              </View>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 }}>
                {[
                  ['Students', stats.students, Users, () => navigation.navigate('Students')],
                  ['Teachers', stats.teachers, GraduationCap, handleTeachersCard],
                  ['Classes', stats.classes, BookOpen, () => navigation.navigate('Classes')],
                  ['Incidents', stats.incidents, AlertCircle, handleIncidentsCard],
                ].map(([label, value, Icon, onPress]) => (
                  <TouchableOpacity
                    key={label}
                    accessibilityRole="button"
                    accessibilityLabel={`${value} ${label}`}
                    onPress={onPress}
                    activeOpacity={0.8}
                    style={styles.overviewTile}
                  >
                    <View style={styles.overviewRow}>
                      <Icon size={18} color="#C9D3EA" strokeWidth={1.9} />
                      <View style={styles.overviewGo}>
                        <ChevronRight size={14} color="#1A1F33" strokeWidth={2.6} />
                      </View>
                    </View>
                    <Text style={styles.overviewNumber}>{value}</Text>
                    <Text style={styles.overviewLabel}>{label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>

        <View style={{ paddingHorizontal: 18, gap: 12, marginBottom: 16 }}>
          <ClassAttendanceCard classes={stats.classWeeks} cardBg={theme.card} />
          <ClassSizesCard classes={stats.classSizes} cardBg={theme.card} />
        </View>

        {/* Create */}
        <View style={{ paddingHorizontal: 18, marginBottom: 14 }}>
          <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 17, color: theme.ink, marginBottom: 10 }}>
            Create
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[
              ['Student', UserPlus, 'StudentForm', theme.navySoft, theme.navy],
              ['Teacher', GraduationCap, 'TeacherForm', theme.goldSoft, theme.goldText],
              ['Class', Plus, 'ClassForm', theme.greenSoft, theme.green],
            ].map(([label, Icon, route, tint, color]) => (
              <TouchableOpacity
                key={label}
                onPress={() => navigation.navigate(route)}
                activeOpacity={0.8}
                style={[styles.createTile, { backgroundColor: theme.card, borderColor: theme.border }]}
              >
                <View style={[styles.createIcon, { backgroundColor: tint }]}>
                  <Icon size={20} color={color} strokeWidth={1.9} />
                </View>
                <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 13, color: theme.ink }}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Manage Section (Board 22 + Attendance for Admins!) */}
        <View style={{ paddingHorizontal: 18, marginBottom: 16 }}>
          <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 17, color: theme.ink, marginBottom: 10 }}>
            Manage
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <TouchableOpacity
              onPress={() => navigation.navigate('ClassAttendance')}
              activeOpacity={0.85}
              style={{
                width: '100%',
                minHeight: 68,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: theme.navy,
                backgroundColor: theme.navy,
                padding: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <View style={{ width: 38, height: 38, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
                <CheckCircle size={20} color="#FFFFFF" strokeWidth={1.9} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 14, color: '#FFFFFF' }}>Attendance</Text>
                <Text style={{ fontFamily: 'Figtree_400Regular', fontSize: 12, color: '#C9D3EA' }}>
                  Take or review attendance for any class
                </Text>
              </View>
              <ChevronRight size={18} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleAnnouncements}
              activeOpacity={0.8}
              style={{
                width: '48.8%',
                minHeight: 72,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: theme.border,
                backgroundColor: theme.card,
                padding: 10,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 9,
              }}
            >
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: theme.goldSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Bell size={19} color={theme.goldText} strokeWidth={1.8} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 13, color: theme.ink }} numberOfLines={1}>Announcements</Text>
                {announcements.length > 0 ? (
                  <Text style={{ fontFamily: 'Figtree_600SemiBold', fontSize: 11, color: theme.goldText }}>
                    {announcements.length} active
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handlePayments}
              activeOpacity={0.8}
              style={{
                width: '48.8%',
                minHeight: 72,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: theme.border,
                backgroundColor: theme.card,
                padding: 10,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 9,
              }}
            >
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: theme.greenSoft, alignItems: 'center', justifyContent: 'center' }}>
                <DollarSign size={19} color={theme.green} strokeWidth={1.8} />
              </View>
              <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 13, color: theme.ink }}>Payments</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setInsightsVisible(true)}
              activeOpacity={0.8}
              style={{
                width: '100%',
                minHeight: 68,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: theme.border,
                backgroundColor: theme.card,
                padding: 10,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 9,
              }}
            >
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: theme.greenSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Sparkles size={19} color={theme.green} strokeWidth={1.8} />
              </View>
              <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 13, color: theme.ink }}>AI insights</Text>
            </TouchableOpacity>
          </View>
        </View>

        <InsightsModal
          visible={insightsVisible}
          onClose={() => setInsightsVisible(false)}
          load={loadSchoolFigures}
          scope="school"
          audience="administrator"
        >
          <InsightRecords onOpen={openRecord} />
        </InsightsModal>

        {/* Announcements Centered Pop-up Modal */}
        <Modal
          visible={announcementModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setAnnouncementModalVisible(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.popupOverlay}
          >
            <View style={[styles.popupCard, { backgroundColor: theme.background }]}>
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

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* Create New Announcement Section */}
              <View style={[styles.announcementFormSection, { borderBottomColor: theme.border, borderBottomWidth: 1, paddingBottom: 12, marginBottom: 12 }]}>
                <Text style={[styles.compactLabel, { color: theme.primary }]}>Title</Text>
                <TextInput
                  style={[styles.compactInput, { backgroundColor: theme.card, color: theme.primary, borderColor: theme.border }]}
                  placeholder="e.g. School Holiday Notice"
                  placeholderTextColor={theme.muted}
                  value={newAnnouncement.title}
                  onChangeText={(t) => setNewAnnouncement(prev => ({ ...prev, title: t }))}
                />

                <Text style={[styles.compactLabel, { color: theme.primary }]}>Message</Text>
                <TextInput
                  style={[styles.compactInput, styles.compactMessage, { backgroundColor: theme.card, color: theme.primary, borderColor: theme.border }]}
                  placeholder="Type your message here..."
                  placeholderTextColor={theme.muted}
                  multiline
                  textAlignVertical="top"
                  value={newAnnouncement.message}
                  onChangeText={(t) => setNewAnnouncement(prev => ({ ...prev, message: t }))}
                />

                <Text style={{ fontFamily: 'Figtree_600SemiBold', fontSize: 12, color: theme.ink, marginTop: 8, marginBottom: 4 }}>Send to</Text>
                <View style={{ flexDirection: 'row', backgroundColor: '#EEF0F4', borderRadius: 999, padding: 3, marginBottom: 10 }}>
                  {[
                    { key: 'all', label: 'Everyone' },
                    { key: 'teachers', label: 'Teachers' },
                    { key: 'parents', label: 'Parents' },
                  ].map((aud) => {
                    const active = newAnnouncement.audience === aud.key;
                    return (
                      <TouchableOpacity
                        key={aud.key}
                        style={{
                          flex: 1,
                          height: 32,
                          borderRadius: 999,
                          backgroundColor: active ? theme.navy : 'transparent',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        onPress={() => setNewAnnouncement(prev => ({ ...prev, audience: aud.key }))}
                      >
                        <Text style={{
                          fontFamily: 'Figtree_700Bold',
                          fontSize: 13,
                          color: active ? '#FFFFFF' : '#3D4742',
                        }}>
                          {aud.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TouchableOpacity
                  style={{
                    height: 42,
                    borderRadius: 999,
                    backgroundColor: theme.navy,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                  onPress={handlePostAnnouncement}
                  disabled={loadingAnnouncements}
                >
                  {loadingAnnouncements ? (
                    <ActivityIndicator color="#FFF" size="small" />
                  ) : (
                    <>
                      <Send size={16} color="#FFF" />
                      <Text style={{ fontFamily: 'Figtree_700Bold', fontSize: 14, color: '#FFFFFF' }}>Post announcement</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>

              {/* Announcements History */}
              <View>
                <Text style={[styles.sectionTitle, { fontSize: 14, marginBottom: 8, color: theme.primary }]}>History</Text>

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
              <View style={{ height: 16 }} />
            </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </Modal>


        {/* Teachers List Modal */}
        <Modal
          visible={teachersModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => {
            setTeachersModalVisible(false);
            setSelectedTeacher(null);
          }}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.popupOverlay}
          >
          <View style={[styles.popupCard, { backgroundColor: theme.background }]}>
            {selectedTeacher ? (
              <>
                <View style={[styles.modalHeader, { borderBottomColor: theme.border, justifyContent: 'flex-start', gap: 12 }]}>
                  <TouchableOpacity
                    style={[styles.closeButton, { backgroundColor: theme.muted + '20' }]}
                    onPress={() => setSelectedTeacher(null)}
                  >
                    <ChevronLeft size={24} color={theme.primary} />
                  </TouchableOpacity>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalTitle, { color: theme.primary }]}>Edit Teacher</Text>
                    <Text style={[styles.modalSubtitle, { color: theme.muted }]}>Update profile information</Text>
                  </View>
                </View>

                <ScrollView style={styles.modalBody}>
                  <View style={{ gap: 6 }}>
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
                  <View style={{ height: 24 }} />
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
                            <Text style={{ fontSize: 15, fontWeight: '700', color: theme.info }}>
                              {teacher.name ? teacher.name.charAt(0).toUpperCase() : 'T'}
                            </Text>
                          </View>
                          <View style={styles.teacherInfo}>
                            <Text style={[styles.teacherName, { color: theme.primary }]}>{teacher.name || 'Unknown Teacher'}</Text>
                            {teacher.email && (
                              <Text style={[styles.teacherDetail, { color: theme.muted }]} numberOfLines={1}>{teacher.email}</Text>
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
                    <View style={{ height: 24 }} />
                  </ScrollView>
                )}
              </>
            )}
          </View>
          </KeyboardAvoidingView>
        </Modal>



        {/* Behavior / Incidents Modal */}
        <Modal
          visible={behaviorModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setBehaviorModalVisible(false)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.popupOverlay}
          >
          <View style={[styles.popupCard, { backgroundColor: theme.background }]}>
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
                  <View style={[styles.summaryRow, { backgroundColor: theme.card }]}>
                    {[
                      [behaviorStats.averageScore, 'Average', theme.primary],
                      [behaviorStats.excellentCount, 'Excellent', theme.success],
                      [behaviorStats.goodCount, 'Good', theme.info],
                      [behaviorStats.needsImprovementCount, 'At risk', theme.warning],
                      [behaviorStats.suspendedCount, 'Suspended', theme.error],
                    ].map(([value, label, color]) => (
                      <View key={label} style={{ flex: 1, alignItems: 'center' }}>
                        <Text style={[styles.summaryValue, { color }]}>{value}</Text>
                        <Text style={[styles.summaryCaption, { color: theme.muted }]} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
                      </View>
                    ))}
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
                      <Text style={[styles.allClearTitle, { color: theme.success }]}>No Suspended Students</Text>
                      <Text style={[styles.allClearSubtitle, { color: theme.muted }]}>All students are in good standing</Text>
                    </View>
                  )}

                  {/* Recent Incidents */}
                  <Text style={[styles.sectionHeading, { color: theme.muted, marginTop: 14 }]}>RECENT INCIDENTS</Text>
                  {recentIncidents.length === 0 ? (
                    <View style={[styles.allClearSection, { backgroundColor: theme.success + '10', borderColor: theme.success + '20' }]}>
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
              <View style={{ height: 24 }} />
            </ScrollView>
          </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Bottom spacing */}
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  overviewTile: {
    width: '48.8%',
    borderRadius: 16,
    padding: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  overviewRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  overviewGo: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#F2C14E', alignItems: 'center', justifyContent: 'center' },
  overviewNumber: { fontFamily: 'Figtree_700Bold', fontSize: 34, color: '#FFFFFF', letterSpacing: -0.8, marginTop: 4 },
  overviewLabel: { fontFamily: 'Figtree_600SemiBold', fontSize: 13, color: '#C9D3EA' },
  createTile: { flex: 1, borderRadius: 18, borderWidth: 1, paddingVertical: 14, alignItems: 'center', gap: 8 },
  createIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  summaryRow: { flexDirection: 'row', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 4, marginBottom: 12 },
  summaryValue: { fontSize: 20, fontWeight: '700' },
  summaryCaption: { fontSize: 11 },
  popupOverlay: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: 'rgba(10,14,24,0.6)',
  },
  popupCard: {
    borderRadius: 24,
    maxHeight: '68%',
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    overflow: 'hidden',
  },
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
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  modalSubtitle: {
    fontSize: 12,
  },
  closeButton: {
    padding: 8,
    borderRadius: 20,
  },
  modalBody: {
    flexGrow: 0,
    flexShrink: 1,
    padding: 14,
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
  compactLabel: { fontSize: 12, fontWeight: '600', marginTop: 8, marginBottom: 4 },
  compactInput: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14 },
  compactMessage: { height: 64 },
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
  announcementCard: { padding: 11, borderRadius: 12, marginBottom: 8 },
  announcementHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  announcementTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  announcementTitle: { fontSize: 14, fontWeight: '700' },
  audienceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  audienceText: {
    fontSize: 10,
    fontWeight: '700',
  },
  announcementMessage: { fontSize: 13, lineHeight: 18, marginBottom: 6 },
  announcementDate: {
    fontSize: 11,
  },
  // Teacher Card Styles
  teacherCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 9,
    borderRadius: 12,
    marginBottom: 7,
  },
  teacherAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  teacherInfo: {
    flex: 1,
  },
  teacherName: {
    fontSize: 14,
    fontWeight: '600',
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
  sectionHeading: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 12,
    letterSpacing: 0.5,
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
    alignItems: 'center',
    padding: 12,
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
  aiContent: {
    fontSize: 15,
    lineHeight: 24,
    marginBottom: 24,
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
  insightItemHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  insightDismissButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
