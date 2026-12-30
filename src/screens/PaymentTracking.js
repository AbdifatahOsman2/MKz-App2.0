import React, { useState, useEffect, useRef, useContext } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    TextInput,
    ActivityIndicator,
    Alert,
    Animated,
    Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { ChevronLeft, ChevronRight, Search, X, CheckCircle, Download, FileText } from 'lucide-react-native';
import { getAllStudents, getFamilyPaidMarks, setFamilyPaidMark } from '../services/firebase.js';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

// Period constraints
const MIN_PERIOD = '2024-01';
const MAX_PERIOD = new Date().toISOString().slice(0, 7);

// Format 10-digit phone digits into (XXX) XXX-XXXX
const formatPhoneDisplay = (code) => {
    if (!code) return '';
    const digits = code.replace(/\D/g, '');
    if (digits.length === 10) {
        return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    }
    return code; // Fallback for old 4-digit codes or unknown formats
};

export default function PaymentTracking() {
    const { theme } = useTheme();
    const { user } = useContext(UserContext);
    const navigation = useNavigation();

    // Current period (YYYY-MM)
    const [paymentPeriod, setPaymentPeriod] = useState(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    });

    // State
    const [allStudents, setAllStudents] = useState([]);
    const [periodMarks, setPeriodMarks] = useState({});
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [flashingFamily, setFlashingFamily] = useState(null);

    // Load students and current period marks in parallel
    useFocusEffect(
        React.useCallback(() => {
            (async () => {
                try {
                    if (allStudents.length === 0) setLoading(true);
                    const [students, marks] = await Promise.all([
                        getAllStudents(),
                        getFamilyPaidMarks(paymentPeriod),
                    ]);
                    setAllStudents(students);
                    const marksMap = {};
                    marks.forEach(m => {
                        if (m.paid) marksMap[m.familyCode] = true;
                    });
                    setPeriodMarks(marksMap);
                } catch (error) {
                    console.error('Error loading payment data:', error);
                } finally {
                    setLoading(false);
                }
            })();
        }, [paymentPeriod])
    );

    // Load period marks when period changes
    useEffect(() => {
        loadPeriodMarks();
    }, [paymentPeriod]);

    const loadStudents = async () => {
        try {
            setLoading(true);
            const students = await getAllStudents();
            setAllStudents(students);
        } catch (error) {
            console.error('Error loading students:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadPeriodMarks = async () => {
        try {
            const marks = await getFamilyPaidMarks(paymentPeriod);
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
            // Trigger flash animation
            setFlashingFamily(familyCode);
            setTimeout(() => setFlashingFamily(null), 500);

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

    // Get grouped family data WITHOUT sorting by paid/unpaid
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

        // Sort ONLY alphabetically (no paid/unpaid sorting)
        return families.sort((a, b) => a.displayName.localeCompare(b.displayName));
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
        try {
            const families = getFamiliesData();
            const paidCount = families.filter(f => f.isPaid).length;
            const unpaidCount = families.filter(f => !f.isPaid).length;

            const html = `
        <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; padding: 20px; }
              h1 { color: #2D3748; }
              .stats { margin: 20px 0; padding: 10px; background: #F7FAFC; border-radius: 8px; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; }
              th, td { padding: 12px; text-align: left; border-bottom: 1px solid #E2E8F0; }
              th { background: #4A5568; color: white; }
              .paid { color: #38A169; font-weight: bold; }
              .unpaid { color: #E53E3E; font-weight: bold; }
            </style>
          </head>
          <body>
            <h1>Payment Report - ${formatPeriodDisplay(paymentPeriod)}</h1>
            <div class="stats">
              <p><strong>Total Families:</strong> ${families.length}</p>
              <p><strong>Paid:</strong> ${paidCount}</p>
              <p><strong>Unpaid:</strong> ${unpaidCount}</p>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Family Name</th>
                  <th>Family Code</th>
                  <th>Students</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${families.map(f => `
                  <tr>
                    <td>${f.displayName}</td>
                    <td>${formatPhoneDisplay(f.familyCode)}</td>
                    <td>${f.studentCount}</td>
                    <td class="${f.isPaid ? 'paid' : 'unpaid'}">${f.isPaid ? 'PAID' : 'UNPAID'}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </body>
        </html>
      `;

            const { uri } = await Print.printToFileAsync({ html });
            await Sharing.shareAsync(uri);
        } catch (error) {
            console.error('Error exporting:', error);
            Alert.alert('Error', 'Failed to export report');
        }
    };

    const families = getFamiliesData();
    const paidCount = families.filter(f => f.isPaid).length;
    const unpaidCount = families.filter(f => !f.isPaid).length;

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
            {/* Header */}
            <View style={[styles.header, { borderBottomColor: theme.border }]}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => navigation.goBack()}
                    activeOpacity={0.7}
                >
                    <ChevronLeft size={28} color={theme.primary} strokeWidth={2} />
                </TouchableOpacity>
                <View style={styles.headerTitles}>
                    <Text style={[styles.headerTitle, { color: theme.primary }]}>Payment Tracking</Text>
                    <Text style={[styles.headerSubtitle, { color: theme.muted }]}>
                        {formatPeriodDisplay(paymentPeriod)}
                    </Text>
                </View>
                <TouchableOpacity
                    style={[styles.exportButton, { backgroundColor: theme.secondaryGreen }]}
                    onPress={handleExport}
                    activeOpacity={0.8}
                >
                    <Download size={20} color="#FFF" strokeWidth={2} />
                </TouchableOpacity>
            </View>

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.contentContainer}
                showsVerticalScrollIndicator={false}
            >
                {/* Period Navigation Card */}
                <View style={[styles.periodCard, { backgroundColor: theme.card, ...theme.shadows.md }]}>
                    <View style={styles.periodControls}>
                        <TouchableOpacity
                            style={[styles.periodButton, { backgroundColor: theme.background }]}
                            onPress={() => navigatePeriod(-1)}
                            disabled={paymentPeriod <= MIN_PERIOD}
                        >
                            <ChevronLeft
                                size={20}
                                color={paymentPeriod <= MIN_PERIOD ? theme.muted : theme.primary}
                            />
                        </TouchableOpacity>

                        <View style={styles.periodDisplay}>
                            <Text style={[styles.periodText, { color: theme.primary }]}>
                                {formatPeriodDisplay(paymentPeriod)}
                            </Text>
                        </View>

                        <TouchableOpacity
                            style={[styles.periodButton, { backgroundColor: theme.background }]}
                            onPress={() => navigatePeriod(1)}
                            disabled={paymentPeriod >= MAX_PERIOD}
                        >
                            <ChevronRight
                                size={20}
                                color={paymentPeriod >= MAX_PERIOD ? theme.muted : theme.primary}
                            />
                        </TouchableOpacity>
                    </View>

                    {/* Stats */}
                    <View style={[styles.statsRow, { borderTopColor: theme.border }]}>
                        <View style={styles.statItem}>
                            <Text style={[styles.statValue, { color: theme.primary }]}>{families.length}</Text>
                            <Text style={[styles.statLabel, { color: theme.muted }]}>Families</Text>
                        </View>
                        <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
                        <View style={styles.statItem}>
                            <Text style={[styles.statValue, { color: theme.secondaryGreen }]}>{paidCount}</Text>
                            <Text style={[styles.statLabel, { color: theme.muted }]}>Paid</Text>
                        </View>
                        <View style={[styles.statDivider, { backgroundColor: theme.border }]} />
                        <View style={styles.statItem}>
                            <Text style={[styles.statValue, { color: theme.error }]}>{unpaidCount}</Text>
                            <Text style={[styles.statLabel, { color: theme.muted }]}>Unpaid</Text>
                        </View>
                    </View>
                </View>

                {/* Search Bar */}
                <View style={[styles.searchContainer, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
                    <Search size={20} color={theme.muted} />
                    <TextInput
                        style={[styles.searchInput, { color: theme.primary }]}
                        placeholder="Search family or student..."
                        placeholderTextColor={theme.muted}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                    {searchQuery ? (
                        <TouchableOpacity onPress={() => setSearchQuery('')}>
                            <X size={16} color={theme.muted} />
                        </TouchableOpacity>
                    ) : null}
                </View>

                {/* Families List */}
                {loading ? (
                    <View style={styles.centered}>
                        <ActivityIndicator size="large" color={theme.secondaryGreen} />
                    </View>
                ) : families.length === 0 ? (
                    <View style={styles.emptyState}>
                        <FileText size={48} color={theme.muted} strokeWidth={1} />
                        <Text style={[styles.emptyStateText, { color: theme.muted }]}>
                            No families found
                        </Text>
                    </View>
                ) : (
                    families.map((family) => (
                        <FamilyCard
                            key={family.familyCode}
                            family={family}
                            theme={theme}
                            isFlashing={flashingFamily === family.familyCode}
                            onToggle={() => toggleFamilyPayment(family.familyCode, family.isPaid)}
                        />
                    ))
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

// Separate component for animation
function FamilyCard({ family, theme, isFlashing, onToggle }) {
    const flashAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (isFlashing) {
            Animated.sequence([
                Animated.timing(flashAnim, {
                    toValue: 1,
                    duration: 200,
                    useNativeDriver: false,
                }),
                Animated.timing(flashAnim, {
                    toValue: 0,
                    duration: 300,
                    useNativeDriver: false,
                }),
            ]).start();
        }
    }, [isFlashing]);

    const backgroundColor = flashAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [theme.card, family.isPaid ? theme.secondaryGreen + '30' : theme.error + '30']
    });

    return (
        <Animated.View
            style={[
                styles.familyCard,
                { backgroundColor, ...theme.shadows.sm }
            ]}
        >
            <View style={styles.familyInfo}>
                <Text style={[styles.familyName, { color: theme.primary }]}>
                    {family.displayName}
                </Text>
                <View style={styles.familyMeta}>
                    <Text style={[styles.familyCode, { color: theme.muted }]}>
                        {formatPhoneDisplay(family.familyCode)}
                    </Text>
                    <Text style={[styles.studentCount, { color: theme.muted }]}>
                        • {family.studentCount} Student{family.studentCount !== 1 ? 's' : ''}
                    </Text>
                </View>
            </View>

            <TouchableOpacity
                style={[
                    styles.statusButton,
                    {
                        backgroundColor: family.isPaid ? theme.secondaryGreen + '15' : theme.error + '15',
                        borderColor: family.isPaid ? theme.secondaryGreen : theme.error
                    }
                ]}
                onPress={onToggle}
                activeOpacity={0.7}
            >
                {family.isPaid && (
                    <CheckCircle size={14} color={theme.secondaryGreen} style={{ marginRight: 4 }} />
                )}
                <Text style={[
                    styles.statusText,
                    { color: family.isPaid ? theme.secondaryGreen : theme.error }
                ]}>
                    {family.isPaid ? 'PAID' : 'UNPAID'}
                </Text>
            </TouchableOpacity>
        </Animated.View >
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 16,
        borderBottomWidth: 1,
    },
    backButton: {
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    headerTitles: {
        flex: 1,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '700',
        letterSpacing: -0.3,
    },
    headerSubtitle: {
        fontSize: 14,
        fontWeight: '500',
        marginTop: 2,
    },
    exportButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
    },
    scrollView: {
        flex: 1,
    },
    contentContainer: {
        padding: 20,
        paddingBottom: 40,
    },
    // Period Card
    periodCard: {
        padding: 16,
        borderRadius: 16,
        marginBottom: 16,
    },
    periodControls: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    periodButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
    },
    periodDisplay: {
        flex: 1,
        alignItems: 'center',
    },
    periodText: {
        fontSize: 18,
        fontWeight: '700',
        letterSpacing: -0.3,
    },
    statsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-around',
        paddingTop: 16,
        marginTop: 16,
        borderTopWidth: 1,
    },
    statItem: {
        alignItems: 'center',
    },
    statValue: {
        fontSize: 24,
        fontWeight: '700',
        letterSpacing: -0.5,
    },
    statLabel: {
        fontSize: 12,
        fontWeight: '600',
        marginTop: 4,
    },
    statDivider: {
        width: 1,
        height: 40,
    },
    // Search
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        borderRadius: 12,
        marginBottom: 16,
        gap: 10,
    },
    searchInput: {
        flex: 1,
        fontSize: 15,
        fontWeight: '500',
    },
    // Family Card
    familyCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 16,
        borderRadius: 12,
        marginBottom: 12,
    },
    familyInfo: {
        flex: 1,
    },
    familyName: {
        fontSize: 17,
        fontWeight: '700',
        letterSpacing: -0.3,
        marginBottom: 4,
    },
    familyMeta: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    familyCode: {
        fontSize: 13,
        fontWeight: '600',
    },
    studentCount: {
        fontSize: 13,
        fontWeight: '500',
    },
    statusButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: 8,
        borderWidth: 1.5,
    },
    statusText: {
        fontSize: 12,
        fontWeight: '700',
        letterSpacing: 0.5,
    },
    // States
    centered: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 60,
    },
    emptyState: {
        alignItems: 'center',
        paddingVertical: 60,
    },
    emptyStateText: {
        fontSize: 15,
        fontWeight: '500',
        marginTop: 16,
    },
});
