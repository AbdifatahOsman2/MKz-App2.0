import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, TextInput, Linking, Alert, Keyboard } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const HelpSupport = ({ navigation }) => {
  const { theme } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFAQ, setExpandedFAQ] = useState(null);

  const faqData = [
    {
      category: 'Account',
      questions: [
        {
          id: 1,
          question: 'How do I log in as a parent?',
          answer: 'Click "Parent Login" on the main screen, then enter your family code to access your children\'s information.'
        },
        {
          id: 2,
          question: 'I forgot my family code, what should I do?',
          answer: 'Contact your teacher or the school administrator to retrieve your family code. You can reach us at markazalnajah@gmail.com.'
        },
        {
          id: 3,
          question: 'How do I switch between light and dark mode?',
          answer: 'Go to Settings and toggle the "Dark Mode" switch to change the app appearance.'
        }
      ]
    },
    {
      category: 'Classes',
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
          answer: 'Yes, teachers can delete classes by going to Settings > Delete Classes and selecting the class to remove.'
        }
      ]
    },
    {
      category: 'Student Progress',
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
    const email = 'markazalnajah@gmail.com';
    const subject = 'MKZ App Support Request';
    const body = 'Hello,\n\nI need help with:\n\n[Please describe your issue here]\n\nThank you!';
    
    const mailto = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    
    Linking.canOpenURL(mailto).then(supported => {
      if (supported) {
        Linking.openURL(mailto);
      } else {
        Alert.alert(
          'Email Not Available',
          `Please contact us at: ${email}`,
          [
            {
              text: 'Copy Email',
              onPress: () => {
                // Note: Clipboard copy would require expo-clipboard
                Alert.alert('Email', email);
              }
            },
            { text: 'OK' }
          ]
        );
      }
    }).catch(error => {
      console.warn('Email linking failed:', error.message);
      Alert.alert('Email', `Please contact us at: ${email}`);
    });
  };

  const toggleFAQ = (id) => {
    setExpandedFAQ(expandedFAQ === id ? null : id);
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
      paddingTop: 60,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      marginBottom: 30,
    },
    headerTitle: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
      marginLeft: 15,
      color: theme.primary,
    },
    searchContainer: {
      paddingHorizontal: 20,
      marginBottom: 20,
    },
    searchInput: {
      backgroundColor: theme.card,
      borderRadius: 8,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      borderWidth: 1,
      borderColor: theme.border,
    },
    content: {
      flex: 1,
      paddingHorizontal: 20,
    },
    sectionTitle: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 20,
      marginTop: 10,
    },
    categoryContainer: {
      marginBottom: 24,
    },
    categoryTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginBottom: 12,
      flexDirection: 'row',
      alignItems: 'center',
    },
    faqItem: {
      backgroundColor: theme.card,
      borderRadius: 8,
      marginBottom: 8,
      overflow: 'hidden',
    },
    faqQuestion: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: 16,
    },
    questionText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      flex: 1,
      marginRight: 12,
    },
    faqAnswer: {
      paddingHorizontal: 16,
      paddingBottom: 16,
      borderTopWidth: 1,
      borderTopColor: theme.background,
    },
    answerText: {
      fontSize: 15,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      lineHeight: 22,
    },
    contactSection: {
      backgroundColor: theme.card,
      borderRadius: 12,
      padding: 20,
      marginBottom: 20,
    },
    contactTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      marginBottom: 12,
      textAlign: 'center',
    },
    contactItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.background,
      padding: 16,
      borderRadius: 8,
      marginBottom: 8,
    },
    contactText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginLeft: 12,
    },
    noResults: {
      textAlign: 'center',
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginTop: 40,
      fontStyle: 'italic',
    },
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Help & Support</Text>
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScrollBeginDrag={Keyboard.dismiss}
      >
        {/* Contact Support Section */}
        <Text style={styles.sectionTitle}>💬 Contact Support</Text>
        <View style={styles.contactSection}>
          <Text style={styles.contactTitle}>Need Help? We're Here for You!</Text>
          
          <TouchableOpacity style={styles.contactItem} onPress={handleEmailContact}>
            <MaterialCommunityIcons name="email" size={24} color={theme.primary} />
            <Text style={styles.contactText}>markazalnajah@gmail.com</Text>
          </TouchableOpacity>
        </View>

        {/* FAQ Section */}
        <Text style={styles.sectionTitle}>📚 Frequently Asked Questions</Text>
        
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search FAQs..."
            placeholderTextColor={theme.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {filteredFAQs.length > 0 ? (
          filteredFAQs.map((category) => (
            <View key={category.category} style={styles.categoryContainer}>
              <Text style={styles.categoryTitle}>{category.category}</Text>
              
              {category.questions.map((faq) => (
                <View key={faq.id} style={styles.faqItem}>
                  <TouchableOpacity 
                    style={styles.faqQuestion}
                    onPress={() => toggleFAQ(faq.id)}
                  >
                    <Text style={styles.questionText}>{faq.question}</Text>
                    <MaterialCommunityIcons 
                      name={expandedFAQ === faq.id ? "chevron-up" : "chevron-down"}
                      size={24}
                      color={theme.primary}
                    />
                  </TouchableOpacity>
                  
                  {expandedFAQ === faq.id && (
                    <View style={styles.faqAnswer}>
                      <Text style={styles.answerText}>{faq.answer}</Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
          ))
        ) : (
          <Text style={styles.noResults}>
            {searchQuery ? 'No FAQs found matching your search.' : 'No FAQs available.'}
          </Text>
        )}
      </ScrollView>
    </View>
  );
};

export default HelpSupport; 