import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';

const MadrasahRules = ({ navigation }) => {
  const { theme } = useTheme();
  const { t } = useLanguage();

  const rulesData = [
    {
      id: 1,
      title: t('behaviorConduct'),
      icon: 'account-star',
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
      title: t('attendancePunctuality'),
      icon: 'clock-check',
      color: theme.primary,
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
      title: t('dressCode'),
      icon: 'tshirt-crew',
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
      title: t('foodRefreshments'),
      icon: 'food-apple',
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
      title: t('learningMaterials'),
      icon: 'book-open-page-variant',
      color: theme.secondaryYellow,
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
      title: t('disciplinaryActions'),
      icon: 'shield-alert',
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
    welcomeSection: {
      backgroundColor: theme.card,
      marginHorizontal: 20,
      marginBottom: 24,
      borderRadius: 16,
      padding: 20,
      alignItems: 'center',
    },
    welcomeIcon: {
      marginBottom: 12,
    },
    welcomeTitle: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      textAlign: 'center',
      marginBottom: 8,
    },
    welcomeText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      lineHeight: 24,
    },
    content: {
      paddingHorizontal: 20,
      paddingBottom: 20,
    },
    ruleSection: {
      backgroundColor: theme.card,
      borderRadius: 16,
      marginBottom: 20,
      overflow: 'hidden',
    },
    ruleSectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: theme.background,
    },
    ruleIcon: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 16,
    },
    ruleTitleContainer: {
      flex: 1,
    },
    ruleTitle: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginBottom: 4,
    },
    ruleCount: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
    },
    rulesList: {
      padding: 20,
      paddingTop: 16,
    },
    ruleItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: 16,
    },
    ruleNumber: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: theme.background,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
      marginTop: 2,
    },
    ruleNumberText: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    ruleText: {
      flex: 1,
      fontSize: 15,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      lineHeight: 22,
    },
    lastRule: {
      marginBottom: 0,
    },
    footer: {
      backgroundColor: theme.card,
      marginHorizontal: 20,
      marginBottom: 20,
      borderRadius: 16,
      padding: 20,
      alignItems: 'center',
    },
    footerText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      textAlign: 'center',
      marginBottom: 8,
    },
    footerSubtext: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      lineHeight: 20,
    },
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('madrasahRulesTitle')}</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Welcome Section */}
        <View style={styles.welcomeSection}>
          <MaterialCommunityIcons 
            name="mosque" 
            size={48} 
            color={theme.primary} 
            style={styles.welcomeIcon}
          />
          <Text style={styles.welcomeTitle}>{t('welcomeToMadrasah')}</Text>
          <Text style={styles.welcomeText}>
            {t('madrasahDescription')}
          </Text>
        </View>

        <View style={styles.content}>
          {rulesData.map((section) => (
            <View key={section.id} style={styles.ruleSection}>
              <View style={styles.ruleSectionHeader}>
                <View style={[styles.ruleIcon, { backgroundColor: section.color + '20' }]}>
                  <MaterialCommunityIcons 
                    name={section.icon} 
                    size={24} 
                    color={section.color} 
                  />
                </View>
                <View style={styles.ruleTitleContainer}>
                  <Text style={styles.ruleTitle}>{section.title}</Text>
                  <Text style={styles.ruleCount}>
                    {section.rules.length} {section.rules.length !== 1 ? t('guidelines') : t('guideline')}
                  </Text>
                </View>
              </View>
              
              <View style={styles.rulesList}>
                {section.rules.map((rule, index) => (
                  <View 
                    key={index} 
                    style={[
                      styles.ruleItem, 
                      index === section.rules.length - 1 && styles.lastRule
                    ]}
                  >
                    <View style={styles.ruleNumber}>
                      <Text style={styles.ruleNumberText}>{index + 1}</Text>
                    </View>
                    <Text style={styles.ruleText}>{rule}</Text>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>{t('barakallahu')}</Text>
          <Text style={styles.footerSubtext}>
            {t('footerMessage')}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
};

export default MadrasahRules; 