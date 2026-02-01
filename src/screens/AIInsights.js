import React, { useState, useEffect, useContext } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { useNavigation } from '@react-navigation/native';
import {
    ChevronLeft,
    RefreshCw,
    AlertTriangle,
    AlertCircle,
    Info,
    Users,
    Clock,
    XCircle,
    Pause,
    TrendingDown,
    ClipboardList,
    UserX,
    Sparkles,
    ChevronDown,
    ChevronUp,
} from 'lucide-react-native';
import {
    collectInsights,
    generateAISummary,
    groupInsightsBySeverity,
    SEVERITY,
    CATEGORIES,
    CATEGORY_META,
} from '../services/insightsService.js';

// Icon mapping for categories
const ICON_MAP = {
    Users: Users,
    AlertCircle: AlertCircle,
    XCircle: XCircle,
    Pause: Pause,
    Clock: Clock,
    TrendingDown: TrendingDown,
    ClipboardList: ClipboardList,
    UserX: UserX,
};

export default function AIInsights() {
    const { theme } = useTheme();
    const { user } = useContext(UserContext);
    const navigation = useNavigation();

    const [insights, setInsights] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [aiSummary, setAiSummary] = useState('');
    const [loadingSummary, setLoadingSummary] = useState(false);
    const [expandedSections, setExpandedSections] = useState({
        critical: true,
        warning: true,
        info: false,
    });

    useEffect(() => {
        loadInsights();
    }, []);

    const loadInsights = async () => {
        try {
            setLoading(true);
            const data = await collectInsights();
            setInsights(data);

            // Generate AI summary
            setLoadingSummary(true);
            const summary = await generateAISummary(data);
            setAiSummary(summary);
            setLoadingSummary(false);
        } catch (error) {
            console.error('Error loading insights:', error);
        } finally {
            setLoading(false);
        }
    };

    const onRefresh = async () => {
        setRefreshing(true);
        await loadInsights();
        setRefreshing(false);
    };

    const toggleSection = (section) => {
        setExpandedSections(prev => ({
            ...prev,
            [section]: !prev[section],
        }));
    };

    const grouped = groupInsightsBySeverity(insights);

    const getSeverityConfig = (severity) => {
        switch (severity) {
            case SEVERITY.CRITICAL:
                return {
                    color: theme.error,
                    bgColor: theme.error + '15',
                    icon: AlertTriangle,
                    label: 'Critical',
                };
            case SEVERITY.WARNING:
                return {
                    color: theme.warning,
                    bgColor: theme.warning + '15',
                    icon: AlertCircle,
                    label: 'Warnings',
                };
            case SEVERITY.INFO:
            default:
                return {
                    color: theme.info,
                    bgColor: theme.info + '15',
                    icon: Info,
                    label: 'Info',
                };
        }
    };

    const renderInsightCard = (insight, index) => {
        const config = getSeverityConfig(insight.severity);
        const IconComponent = ICON_MAP[CATEGORY_META[insight.category]?.icon] || AlertCircle;

        return (
            <TouchableOpacity
                key={`${insight.category}-${index}`}
                style={[styles.insightCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}
                onPress={() => {
                    // Navigate to student if available
                    if (insight.students?.[0]?.id) {
                        navigation.navigate('StudentView', { studentId: insight.students[0].id });
                    } else if (insight.classId) {
                        navigation.navigate('ClassView', { classId: insight.classId });
                    }
                }}
                activeOpacity={0.7}
            >
                <View style={[styles.insightIcon, { backgroundColor: config.bgColor }]}>
                    <IconComponent size={18} color={config.color} />
                </View>
                <View style={styles.insightContent}>
                    <Text style={[styles.insightTitle, { color: theme.primary }]} numberOfLines={1}>
                        {insight.title}
                    </Text>
                    <Text style={[styles.insightDescription, { color: theme.muted }]} numberOfLines={2}>
                        {insight.description}
                    </Text>
                </View>
            </TouchableOpacity>
        );
    };

    const renderSection = (severity, items) => {
        if (items.length === 0) return null;

        const config = getSeverityConfig(severity);
        const isExpanded = expandedSections[severity];
        const SeverityIcon = config.icon;

        return (
            <View style={styles.section} key={severity}>
                <TouchableOpacity
                    style={[styles.sectionHeader, { backgroundColor: config.bgColor }]}
                    onPress={() => toggleSection(severity)}
                    activeOpacity={0.7}
                >
                    <View style={styles.sectionHeaderLeft}>
                        <SeverityIcon size={20} color={config.color} />
                        <Text style={[styles.sectionTitle, { color: config.color }]}>
                            {config.label}
                        </Text>
                        <View style={[styles.badge, { backgroundColor: config.color }]}>
                            <Text style={styles.badgeText}>{items.length}</Text>
                        </View>
                    </View>
                    {isExpanded ? (
                        <ChevronUp size={20} color={config.color} />
                    ) : (
                        <ChevronDown size={20} color={config.color} />
                    )}
                </TouchableOpacity>

                {isExpanded && (
                    <View style={styles.sectionContent}>
                        {items.map((insight, index) => renderInsightCard(insight, index))}
                    </View>
                )}
            </View>
        );
    };

    if (loading) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={theme.primary} />
                    <Text style={[styles.loadingText, { color: theme.muted }]}>
                        Analyzing student data...
                    </Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <ChevronLeft size={24} color={theme.primary} />
                </TouchableOpacity>
                <Text style={[theme.typography.h2, { color: theme.primary, flex: 1 }]}>
                    AI Insights
                </Text>
                <TouchableOpacity
                    style={[styles.refreshButton, { backgroundColor: theme.card }]}
                    onPress={onRefresh}
                    disabled={refreshing}
                >
                    <RefreshCw size={20} color={theme.primary} />
                </TouchableOpacity>
            </View>

            <ScrollView
                style={styles.content}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor={theme.primary}
                    />
                }
            >
                {/* AI Summary Card */}
                <View style={[styles.summaryCard, { backgroundColor: theme.primary + '10', borderColor: theme.primary }]}>
                    <View style={styles.summaryHeader}>
                        <View style={[styles.summaryIcon, { backgroundColor: theme.primary }]}>
                            <Sparkles size={20} color={theme.white} />
                        </View>
                        <Text style={[styles.summaryTitle, { color: theme.primary }]}>
                            AI Summary
                        </Text>
                    </View>
                    {loadingSummary ? (
                        <View style={styles.summaryLoading}>
                            <ActivityIndicator size="small" color={theme.primary} />
                            <Text style={[styles.summaryLoadingText, { color: theme.muted }]}>
                                Generating insights...
                            </Text>
                        </View>
                    ) : (
                        <Text style={[styles.summaryText, { color: theme.primary }]}>
                            {aiSummary || 'No summary available.'}
                        </Text>
                    )}
                </View>

                {/* Stats Overview */}
                <View style={styles.statsRow}>
                    <View style={[styles.statCard, { backgroundColor: theme.error + '15' }]}>
                        <Text style={[styles.statNumber, { color: theme.error }]}>
                            {grouped.critical.length}
                        </Text>
                        <Text style={[styles.statLabel, { color: theme.error }]}>Critical</Text>
                    </View>
                    <View style={[styles.statCard, { backgroundColor: theme.warning + '15' }]}>
                        <Text style={[styles.statNumber, { color: theme.warning }]}>
                            {grouped.warning.length}
                        </Text>
                        <Text style={[styles.statLabel, { color: theme.warning }]}>Warnings</Text>
                    </View>
                    <View style={[styles.statCard, { backgroundColor: theme.info + '15' }]}>
                        <Text style={[styles.statNumber, { color: theme.info }]}>
                            {grouped.info.length}
                        </Text>
                        <Text style={[styles.statLabel, { color: theme.info }]}>Info</Text>
                    </View>
                </View>

                {/* Insights by Severity */}
                {insights.length === 0 ? (
                    <View style={[styles.emptyState, { backgroundColor: theme.card }]}>
                        <Sparkles size={48} color={theme.success} />
                        <Text style={[styles.emptyTitle, { color: theme.primary }]}>
                            All Clear! 🎉
                        </Text>
                        <Text style={[styles.emptyText, { color: theme.muted }]}>
                            No issues detected in your student data.
                        </Text>
                    </View>
                ) : (
                    <>
                        {renderSection(SEVERITY.CRITICAL, grouped.critical)}
                        {renderSection(SEVERITY.WARNING, grouped.warning)}
                        {renderSection(SEVERITY.INFO, grouped.info)}
                    </>
                )}

                <View style={{ height: 40 }} />
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        gap: 16,
    },
    loadingText: {
        fontSize: 16,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 16,
    },
    backButton: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 8,
    },
    refreshButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    content: {
        flex: 1,
    },
    scrollContent: {
        padding: 20,
    },
    // AI Summary
    summaryCard: {
        borderRadius: 16,
        padding: 16,
        marginBottom: 20,
        borderWidth: 1.5,
    },
    summaryHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    summaryIcon: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    summaryTitle: {
        fontSize: 18,
        fontWeight: '700',
    },
    summaryLoading: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    summaryLoadingText: {
        fontSize: 14,
    },
    summaryText: {
        fontSize: 15,
        lineHeight: 22,
    },
    // Stats
    statsRow: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 24,
    },
    statCard: {
        flex: 1,
        borderRadius: 12,
        padding: 16,
        alignItems: 'center',
    },
    statNumber: {
        fontSize: 28,
        fontWeight: '700',
    },
    statLabel: {
        fontSize: 12,
        fontWeight: '600',
        marginTop: 4,
    },
    // Sections
    section: {
        marginBottom: 16,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 14,
        borderRadius: 12,
    },
    sectionHeaderLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '700',
    },
    badge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
    },
    badgeText: {
        color: '#FFF',
        fontSize: 12,
        fontWeight: '700',
    },
    sectionContent: {
        marginTop: 12,
        gap: 10,
    },
    // Insight Cards
    insightCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        borderRadius: 12,
    },
    insightIcon: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    insightContent: {
        flex: 1,
    },
    insightTitle: {
        fontSize: 15,
        fontWeight: '600',
        marginBottom: 4,
    },
    insightDescription: {
        fontSize: 13,
    },
    // Empty State
    emptyState: {
        borderRadius: 16,
        padding: 40,
        alignItems: 'center',
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: '700',
        marginTop: 16,
    },
    emptyText: {
        fontSize: 14,
        marginTop: 8,
        textAlign: 'center',
    },
});
