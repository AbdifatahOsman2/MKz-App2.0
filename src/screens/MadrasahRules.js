import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useNavigation } from '@react-navigation/native';
import {
    ChevronLeft,
    UserCheck,
    Clock,
    Shirt,
    Apple,
    BookOpen,
    ShieldAlert,
    Heart,
} from 'lucide-react-native';

export default function MadrasahRules() {
    const { theme } = useTheme();
    const navigation = useNavigation();

    const rulesData = [
        {
            id: 1,
            title: 'Behavior & Conduct',
            icon: UserCheck,
            color: theme.success,
            rules: [
                'Respect all teachers, staff, and fellow students at all times',
                'Listen attentively during lessons and participate actively',
                'Raise your hand and wait to be called upon before speaking',
                'Keep your voice low and speak respectfully in the mosque',
                'No running, pushing, or rough play inside the madrasah',
                'Mobile phones must be kept silent or turned off during classes'
            ]
        },
        {
            id: 2,
            title: 'Attendance & Punctuality',
            icon: Clock,
            color: theme.info,
            rules: [
                'Arrive on time for all scheduled classes and activities',
                'Notify teachers in advance if you will be absent',
                'Enter the classroom quietly if you arrive late',
                'Attendance is taken at the beginning of each session',
                'Regular attendance is essential for academic progress',
                'Parents will be contacted regarding frequent absences'
            ]
        },
        {
            id: 3,
            title: 'Dress Code',
            icon: Shirt,
            color: theme.secondaryGreen,
            rules: [
                'Dress modestly and appropriately for a place of worship',
                'Clean and tidy appearance is expected at all times',
                'Boys: Khamis (traditional Islamic clothing) or long pants with shirt, prayer cap recommended',
                'Girls: Modest clothing, hijab required during prayer times',
                'Comfortable shoes that can be easily removed for prayer',
                'Avoid flashy jewelry or accessories that may distract others'
            ]
        },
        {
            id: 4,
            title: 'Food & Refreshments',
            icon: Apple,
            color: theme.warning,
            rules: [
                'Bring healthy snacks for break time (fruits, nuts, sandwiches)',
                'No candy, chips, or sugary drinks during class hours',
                'Eat only in designated areas during scheduled break times',
                'Clean up after yourself and dispose of trash properly',
                'Inform teachers of any food allergies or dietary restrictions'
            ]
        },
        {
            id: 5,
            title: 'Learning Materials',
            icon: BookOpen,
            color: '#9C27B0',
            rules: [
                'Bring required books, notebooks, and writing materials daily',
                'Handle Quran and Islamic books with utmost respect',
                'Perform wudu (ablution) before touching the Quran',
                'Keep learning materials organized and in good condition',
                'Borrowing materials from classmates requires permission',
                'Lost or damaged madrasah property must be reported immediately'
            ]
        },
        {
            id: 6,
            title: 'Disciplinary Actions',
            icon: ShieldAlert,
            color: theme.error,
            rules: [
                '1st Warning: Verbal reminder and behavior correction',
                '2nd Warning: Written notice sent to parents',
                '3rd Warning: Parent-teacher meeting required',
                'Continued Issues: Temporary suspension (1-3 days)',
                'Severe/Repeated: Extended suspension with action plan',
                'Final Step: Expulsion from the madrasah program'
            ]
        }
    ];

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={[styles.backButton, { backgroundColor: theme.card }]}
                    activeOpacity={0.7}
                >
                    <ChevronLeft size={24} color={theme.primary} />
                </TouchableOpacity>
                <View style={styles.headerTextContainer}>
                    <Text style={[styles.headerTitle, { color: theme.primary }]}>Madrasah Rules</Text>
                    <Text style={[styles.headerSubtitle, { color: theme.muted }]}>Guidelines for Success</Text>
                </View>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                {/* Welcome Banner */}
                <View style={[styles.welcomeBanner, { backgroundColor: theme.secondaryGreen + '15', borderColor: theme.secondaryGreen + '30' }]}>
                    <Heart size={28} color={theme.secondaryGreen} strokeWidth={2} />
                    <View style={styles.welcomeText}>
                        <Text style={[styles.welcomeTitle, { color: theme.primary }]}>
                            Welcome to Our Madrasah
                        </Text>
                        <Text style={[styles.welcomeSubtitle, { color: theme.muted }]}>
                            These guidelines help create a respectful learning environment for everyone
                        </Text>
                    </View>
                </View>

                {/* Rules Sections */}
                {rulesData.map((section, sectionIndex) => {
                    const IconComponent = section.icon;
                    return (
                        <View
                            key={section.id}
                            style={[
                                styles.ruleSection,
                                { backgroundColor: theme.card, ...theme.shadows.md }
                            ]}
                        >
                            {/* Section Header */}
                            <View style={styles.sectionHeader}>
                                <View style={[styles.iconCircle, { backgroundColor: section.color + '15' }]}>
                                    <IconComponent size={24} color={section.color} strokeWidth={2} />
                                </View>
                                <View style={styles.sectionHeaderText}>
                                    <Text style={[styles.sectionTitle, { color: theme.primary }]}>
                                        {section.title}
                                    </Text>
                                    <Text style={[styles.sectionCount, { color: theme.muted }]}>
                                        {section.rules.length} {section.rules.length === 1 ? 'guideline' : 'guidelines'}
                                    </Text>
                                </View>
                            </View>

                            {/* Rules List */}
                            <View style={styles.rulesList}>
                                {section.rules.map((rule, index) => (
                                    <View
                                        key={index}
                                        style={[
                                            styles.ruleItem,
                                            index === section.rules.length - 1 && styles.lastRule
                                        ]}
                                    >
                                        <View style={[styles.ruleNumber, { backgroundColor: section.color + '20' }]}>
                                            <Text style={[styles.ruleNumberText, { color: section.color }]}>
                                                {index + 1}
                                            </Text>
                                        </View>
                                        <Text style={[styles.ruleText, { color: theme.primary }]}>
                                            {rule}
                                        </Text>
                                    </View>
                                ))}
                            </View>
                        </View>
                    );
                })}

                {/* Footer Message */}
                <View style={[styles.footer, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
                    <Text style={[styles.footerTitle, { color: theme.primary }]}>
                        Barakallahu Feekum
                    </Text>
                    <Text style={[styles.footerText, { color: theme.muted }]}>
                        May Allah bless you in your pursuit of knowledge. Together we create a positive learning environment.
                    </Text>
                </View>

                {/* Bottom Spacing */}
                <View style={{ height: 20 }} />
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
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 20,
        gap: 14,
    },
    backButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTextContainer: {
        flex: 1,
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: '700',
        letterSpacing: -0.5,
        marginBottom: 2,
    },
    headerSubtitle: {
        fontSize: 14,
        fontWeight: '500',
    },
    scrollContent: {
        paddingHorizontal: 20,
    },
    // Welcome Banner
    welcomeBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 18,
        borderRadius: 16,
        marginBottom: 24,
        borderWidth: 1,
        gap: 14,
    },
    welcomeText: {
        flex: 1,
    },
    welcomeTitle: {
        fontSize: 17,
        fontWeight: '700',
        marginBottom: 4,
        letterSpacing: -0.3,
    },
    welcomeSubtitle: {
        fontSize: 14,
        fontWeight: '500',
        lineHeight: 20,
    },
    // Rule Section
    ruleSection: {
        borderRadius: 16,
        marginBottom: 20,
        overflow: 'hidden',
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 18,
        gap: 14,
    },
    iconCircle: {
        width: 52,
        height: 52,
        borderRadius: 26,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sectionHeaderText: {
        flex: 1,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 3,
        letterSpacing: -0.3,
    },
    sectionCount: {
        fontSize: 13,
        fontWeight: '600',
    },
    // Rules List
    rulesList: {
        paddingHorizontal: 18,
        paddingBottom: 18,
    },
    ruleItem: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginBottom: 14,
        gap: 12,
    },
    lastRule: {
        marginBottom: 0,
    },
    ruleNumber: {
        width: 26,
        height: 26,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 2,
    },
    ruleNumberText: {
        fontSize: 12,
        fontWeight: '700',
    },
    ruleText: {
        flex: 1,
        fontSize: 15,
        fontWeight: '500',
        lineHeight: 22,
    },
    // Footer
    footer: {
        borderRadius: 16,
        padding: 20,
        alignItems: 'center',
        marginTop: 8,
    },
    footerTitle: {
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 8,
        letterSpacing: -0.3,
    },
    footerText: {
        fontSize: 14,
        fontWeight: '500',
        textAlign: 'center',
        lineHeight: 21,
    },
});
