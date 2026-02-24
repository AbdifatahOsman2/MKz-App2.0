import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput, Linking, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useNavigation } from '@react-navigation/native';
import {
    ChevronLeft,
    Mail,
    Phone,
    ChevronDown,
    ChevronUp,
    Search,
    HelpCircle,
    MessageCircle,
    User,
    BookOpen,
    Calendar,
    Settings as SettingsIcon,
} from 'lucide-react-native';

export default function HelpSupport() {
    const { theme } = useTheme();
    const navigation = useNavigation();
    const [searchQuery, setSearchQuery] = useState('');
    const [expandedFAQ, setExpandedFAQ] = useState(null);

    const faqData = [
        {
            category: 'Account',
            icon: User,
            color: theme.info,
            questions: [
                {
                    id: 1,
                    question: 'How do I log in as a parent?',
                    answer: 'Click "Parent Login" on the main screen, then enter your family code to access your children\'s information.'
                },
                {
                    id: 2,
                    question: 'I forgot my family code, what should I do?',
                    answer: 'Contact your teacher or the school administrator to retrieve your family code. You can reach us at masjidalrahmaphx@gmail.com.'
                },
                {
                    id: 3,
                    question: 'How do I switch between light and dark mode?',
                    answer: 'Go to Settings and toggle the theme switch to change the app appearance.'
                }
            ]
        },
        {
            category: 'Classes',
            icon: BookOpen,
            color: theme.secondaryGreen,
            questions: [
                {
                    id: 4,
                    question: 'How do I create a new class? (Teachers)',
                    answer: 'From the Teacher Dashboard, tap the "+" button in the top right, then select "Create Class". Fill in the class details and save.'
                },
                {
                    id: 5,
                    question: 'How do I add students to my class? (Teachers)',
                    answer: 'Open your class, then tap the "+" button and select "Add Student". Fill in the student information including their family code.'
                },
                {
                    id: 6,
                    question: 'Can I delete a class?',
                    answer: 'Yes, admins can delete classes by opening the class and tapping the delete button at the bottom of the screen.'
                }
            ]
        },
        {
            category: 'Student Progress',
            icon: Calendar,
            color: '#9C27B0',
            questions: [
                {
                    id: 7,
                    question: 'How do I track my child\'s Quran memorization?',
                    answer: 'View your child\'s progress in the Student Detail screen. You can see completed surahs, current progress, and memorization status.'
                },
                {
                    id: 8,
                    question: 'What do the different lesson types mean?',
                    answer: 'Arabic lessons track reading skills (letters, harakat, words). Quran lessons track memorization progress with specific ayah ranges.'
                },
                {
                    id: 9,
                    question: 'How do I add a lesson for a student? (Teachers)',
                    answer: 'Go to the student\'s All Lessons page and tap the "+" button. Select the lesson type (Arabic or Quran) and add details.'
                }
            ]
        },
        {
            category: 'Attendance & Behavior',
            icon: HelpCircle,
            color: theme.warning,
            questions: [
                {
                    id: 10,
                    question: 'How is attendance calculated?',
                    answer: 'Attendance percentage is calculated as (Present days / Total recorded days) × 100. This appears on the parent dashboard.'
                },
                {
                    id: 11,
                    question: 'What are the behavior categories?',
                    answer: 'Behavior is tracked in four categories: Excellent, Good, Needs Improvement, and Disruptive. Teachers can add notes for context.'
                },
                {
                    id: 12,
                    question: 'Can parents add attendance or behavior records?',
                    answer: 'No, only teachers can add or modify attendance and behavior records. Parents have read-only access to view this information.'
                }
            ]
        },
        {
            category: 'Technical Issues',
            icon: SettingsIcon,
            color: theme.error,
            questions: [
                {
                    id: 13,
                    question: 'The app is not loading my data, what should I do?',
                    answer: 'Try refreshing by navigating away and back to the screen. If the issue persists, check your internet connection or contact support.'
                },
                {
                    id: 14,
                    question: 'I\'m getting a "permission denied" error',
                    answer: 'This usually means there\'s an issue with your account access. Try logging out and back in, or contact support if it continues.'
                },
                {
                    id: 15,
                    question: 'Can I use the app offline?',
                    answer: 'The app requires an internet connection to sync data with the server. Some previously loaded information may be viewable offline.'
                }
            ]
        }
    ];

    const filteredFAQs = faqData.map(category => ({
        ...category,
        questions: category.questions.filter(q =>
            q.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
            q.answer.toLowerCase().includes(searchQuery.toLowerCase())
        )
    })).filter(category => category.questions.length > 0);

    const handleEmailContact = () => {
        const email = 'masjidalrahmaphx@gmail.com';
        const subject = 'Support Request';
        const body = 'Hello,\n\nI need help with:\n\n[Please describe your issue here]\n\nThank you!';

        const mailto = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

        Linking.canOpenURL(mailto).then(supported => {
            if (supported) {
                Linking.openURL(mailto);
            } else {
                Alert.alert(
                    'Email Not Available',
                    `Please contact us at: ${email}`,
                    [{ text: 'OK' }]
                );
            }
        }).catch(() => {
            Alert.alert('Email', `Please contact us at: ${email}`);
        });
    };

    const toggleFAQ = (id) => {
        setExpandedFAQ(expandedFAQ === id ? null : id);
    };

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
                    <Text style={[styles.headerTitle, { color: theme.primary }]}>Help & Support</Text>
                    <Text style={[styles.headerSubtitle, { color: theme.muted }]}>We're here to help</Text>
                </View>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
            >
                {/* Contact Banner */}
                <View style={[styles.contactBanner, { backgroundColor: theme.info + '15', borderColor: theme.info + '30' }]}>
                    <MessageCircle size={28} color={theme.info} strokeWidth={2} />
                    <View style={styles.contactText}>
                        <Text style={[styles.contactTitle, { color: theme.primary }]}>
                            Contact info
                        </Text>

                        <TouchableOpacity
                            onPress={() => Linking.openURL('tel:6022755493')}
                            activeOpacity={0.7}
                            style={{ marginBottom: 8 }}
                        >
                            <View style={styles.emailRow}>
                                <Phone size={16} color={theme.info} strokeWidth={2} />
                                <Text style={[styles.emailText, { color: theme.info }]}>
                                    (602) 275-5493
                                </Text>
                            </View>
                        </TouchableOpacity>

                        <TouchableOpacity onPress={handleEmailContact} activeOpacity={0.7}>
                            <View style={styles.emailRow}>
                                <Mail size={16} color={theme.info} strokeWidth={2} />
                                <Text style={[styles.emailText, { color: theme.info }]}>
                                    masjidalrahmaphx@gmail.com
                                </Text>
                            </View>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Search Bar */}
                <View style={[styles.searchContainer, { backgroundColor: theme.card, ...theme.shadows.sm }]}>
                    <Search size={20} color={theme.muted} />
                    <TextInput
                        style={[styles.searchInput, { color: theme.primary }]}
                        placeholder="Search FAQs..."
                        placeholderTextColor={theme.muted}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                </View>

                {/* Section Title */}
                <Text style={[styles.sectionTitle, { color: theme.muted }]}>
                    FREQUENTLY ASKED QUESTIONS
                </Text>

                {/* FAQ Categories */}
                {filteredFAQs.length > 0 ? (
                    filteredFAQs.map((category) => {
                        const IconComponent = category.icon;
                        return (
                            <View key={category.category} style={styles.categoryContainer}>
                                {/* Category Header */}
                                <View style={styles.categoryHeader}>
                                    <View style={[styles.categoryIcon, { backgroundColor: category.color + '15' }]}>
                                        <IconComponent size={20} color={category.color} strokeWidth={2} />
                                    </View>
                                    <Text style={[styles.categoryTitle, { color: theme.primary }]}>
                                        {category.category}
                                    </Text>
                                    <View style={[styles.categoryBadge, { backgroundColor: category.color + '20' }]}>
                                        <Text style={[styles.categoryBadgeText, { color: category.color }]}>
                                            {category.questions.length}
                                        </Text>
                                    </View>
                                </View>

                                {/* Questions */}
                                {category.questions.map((faq) => (
                                    <View
                                        key={faq.id}
                                        style={[styles.faqCard, { backgroundColor: theme.card, ...theme.shadows.sm }]}
                                    >
                                        <TouchableOpacity
                                            style={styles.faqQuestion}
                                            onPress={() => toggleFAQ(faq.id)}
                                            activeOpacity={0.7}
                                        >
                                            <Text style={[styles.questionText, { color: theme.primary }]}>
                                                {faq.question}
                                            </Text>
                                            {expandedFAQ === faq.id ? (
                                                <ChevronUp size={20} color={theme.muted} strokeWidth={2} />
                                            ) : (
                                                <ChevronDown size={20} color={theme.muted} strokeWidth={2} />
                                            )}
                                        </TouchableOpacity>

                                        {expandedFAQ === faq.id && (
                                            <View style={[styles.faqAnswer, { borderTopColor: theme.background }]}>
                                                <Text style={[styles.answerText, { color: theme.muted }]}>
                                                    {faq.answer}
                                                </Text>
                                            </View>
                                        )}
                                    </View>
                                ))}
                            </View>
                        );
                    })
                ) : (
                    <View style={styles.noResults}>
                        <HelpCircle size={48} color={theme.muted} strokeWidth={1.5} />
                        <Text style={[styles.noResultsText, { color: theme.muted }]}>
                            {searchQuery ? 'No FAQs found matching your search' : 'No FAQs available'}
                        </Text>
                    </View>
                )}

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
    // Contact Banner
    contactBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 18,
        borderRadius: 16,
        marginBottom: 20,
        borderWidth: 1,
        gap: 14,
    },
    contactText: {
        flex: 1,
    },
    contactTitle: {
        fontSize: 17,
        fontWeight: '700',
        marginBottom: 6,
        letterSpacing: -0.3,
    },
    emailRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    emailText: {
        fontSize: 14,
        fontWeight: '600',
    },
    // Search
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 12,
        marginBottom: 24,
        gap: 10,
    },
    searchInput: {
        flex: 1,
        fontSize: 15,
        fontWeight: '500',
    },
    // Section
    sectionTitle: {
        fontSize: 12,
        fontWeight: '700',
        letterSpacing: 1,
        marginBottom: 16,
    },
    // Category
    categoryContainer: {
        marginBottom: 24,
    },
    categoryHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        gap: 10,
    },
    categoryIcon: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    categoryTitle: {
        flex: 1,
        fontSize: 17,
        fontWeight: '700',
        letterSpacing: -0.3,
    },
    categoryBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
    },
    categoryBadgeText: {
        fontSize: 12,
        fontWeight: '700',
    },
    // FAQ Card
    faqCard: {
        borderRadius: 12,
        marginBottom: 10,
        overflow: 'hidden',
    },
    faqQuestion: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 16,
        gap: 12,
    },
    questionText: {
        flex: 1,
        fontSize: 15,
        fontWeight: '600',
        lineHeight: 21,
    },
    faqAnswer: {
        paddingHorizontal: 16,
        paddingBottom: 16,
        paddingTop: 4,
        borderTopWidth: 1,
    },
    answerText: {
        fontSize: 14,
        fontWeight: '500',
        lineHeight: 21,
    },
    // No Results
    noResults: {
        alignItems: 'center',
        paddingVertical: 60,
    },
    noResultsText: {
        fontSize: 15,
        fontWeight: '500',
        marginTop: 16,
        textAlign: 'center',
    },
});
