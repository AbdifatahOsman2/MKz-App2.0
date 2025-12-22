import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Share,
  Platform,
  Alert
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const TeacherCredentialsModal = ({ 
  visible, 
  onClose, 
  email, 
  password,
  teacherName 
}) => {
  const { theme } = useTheme();
  const [emailCopied, setEmailCopied] = useState(false);
  const [passwordCopied, setPasswordCopied] = useState(false);

  const copyToClipboard = async (text, type) => {
    try {
      if (Platform.OS === 'web') {
        await navigator.clipboard.writeText(text);
        if (type === 'email') {
          setEmailCopied(true);
          setTimeout(() => setEmailCopied(false), 2000);
        } else {
          setPasswordCopied(true);
          setTimeout(() => setPasswordCopied(false), 2000);
        }
      } else {
        // On mobile, share as a way to "copy" since expo-clipboard isn't installed
        await Share.share({ message: text });
      }
    } catch (error) {
      Alert.alert('Copy', `${type === 'email' ? 'Email' : 'Password'}: ${text}`);
    }
  };

  const handleShare = async () => {
    const message = `Teacher Account Credentials for ${teacherName || 'New Teacher'}

Email: ${email}
One-Time Password: ${password}

Please use these credentials to log in for the first time. You will be prompted to change your password after logging in.

- MKZ Madrasah Admin`;

    try {
      if (Platform.OS === 'web') {
        if (navigator.share) {
          await navigator.share({
            title: 'Teacher Account Credentials',
            text: message
          });
        } else {
          // Fallback: copy to clipboard
          await navigator.clipboard.writeText(message);
          Alert.alert('Copied', 'Credentials copied to clipboard for sharing');
        }
      } else {
        await Share.share({
          message,
          title: 'Teacher Account Credentials'
        });
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        Alert.alert('Error', 'Failed to share credentials');
      }
    }
  };

  const styles = StyleSheet.create({
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    modalContent: {
      backgroundColor: theme.card,
      borderRadius: 20,
      width: '100%',
      maxWidth: 400,
      shadowColor: '#000',
      shadowOpacity: 0.25,
      shadowOffset: { width: 0, height: 4 },
      shadowRadius: 16,
      elevation: 10,
    },
    header: {
      alignItems: 'center',
      paddingTop: 24,
      paddingHorizontal: 24,
      paddingBottom: 16,
    },
    iconContainer: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: theme.secondaryGreen + '15',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
    },
    title: {
      fontSize: 20,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      textAlign: 'center',
      marginBottom: 8,
    },
    subtitle: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      textAlign: 'center',
      lineHeight: 20,
    },
    body: {
      paddingHorizontal: 24,
      paddingVertical: 16,
    },
    credentialCard: {
      backgroundColor: theme.background,
      borderRadius: 12,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: theme.border,
    },
    credentialLabel: {
      fontSize: 12,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.muted,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 8,
    },
    credentialRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    credentialValue: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
      flex: 1,
      marginRight: 12,
    },
    passwordValue: {
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.secondaryGreen,
      letterSpacing: 1,
    },
    copyButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      gap: 6,
    },
    copyButtonText: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_600SemiBold',
    },
    warningBox: {
      backgroundColor: '#FFA500' + '10',
      borderRadius: 12,
      padding: 14,
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      marginTop: 4,
      borderWidth: 1,
      borderColor: '#FFA500' + '30',
    },
    warningText: {
      fontSize: 13,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      flex: 1,
      lineHeight: 18,
    },
    footer: {
      padding: 24,
      paddingTop: 8,
      gap: 12,
    },
    shareButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.secondaryGreen,
      paddingVertical: 14,
      borderRadius: 12,
      gap: 10,
    },
    shareButtonText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: '#fff',
    },
    closeButton: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.background,
      paddingVertical: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
    },
    closeButtonText: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconContainer}>
              <MaterialCommunityIcons 
                name="account-check" 
                size={32} 
                color={theme.secondaryGreen} 
              />
            </View>
            <Text style={styles.title}>Teacher Account Created!</Text>
            <Text style={styles.subtitle}>
              Share these credentials with {teacherName || 'the teacher'} to allow them to log in.
            </Text>
          </View>

          {/* Body */}
          <View style={styles.body}>
            {/* Email Credential */}
            <View style={styles.credentialCard}>
              <Text style={styles.credentialLabel}>Email Address</Text>
              <View style={styles.credentialRow}>
                <Text style={styles.credentialValue} numberOfLines={1}>
                  {email}
                </Text>
                <TouchableOpacity
                  style={[
                    styles.copyButton,
                    { backgroundColor: emailCopied ? theme.secondaryGreen + '20' : theme.card }
                  ]}
                  onPress={() => copyToClipboard(email, 'email')}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons 
                    name={emailCopied ? 'check' : 'content-copy'} 
                    size={16} 
                    color={emailCopied ? theme.secondaryGreen : theme.muted} 
                  />
                  <Text style={[
                    styles.copyButtonText,
                    { color: emailCopied ? theme.secondaryGreen : theme.muted }
                  ]}>
                    {emailCopied ? 'Copied!' : 'Copy'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Password Credential */}
            <View style={styles.credentialCard}>
              <Text style={styles.credentialLabel}>One-Time Password</Text>
              <View style={styles.credentialRow}>
                <Text style={[styles.credentialValue, styles.passwordValue]}>
                  {password}
                </Text>
                <TouchableOpacity
                  style={[
                    styles.copyButton,
                    { backgroundColor: passwordCopied ? theme.secondaryGreen + '20' : theme.card }
                  ]}
                  onPress={() => copyToClipboard(password, 'password')}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons 
                    name={passwordCopied ? 'check' : 'content-copy'} 
                    size={16} 
                    color={passwordCopied ? theme.secondaryGreen : theme.muted} 
                  />
                  <Text style={[
                    styles.copyButtonText,
                    { color: passwordCopied ? theme.secondaryGreen : theme.muted }
                  ]}>
                    {passwordCopied ? 'Copied!' : 'Copy'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Warning Box */}
            <View style={styles.warningBox}>
              <MaterialCommunityIcons 
                name="information" 
                size={20} 
                color="#FFA500" 
              />
              <Text style={styles.warningText}>
                The teacher will be required to change their password upon first login.
              </Text>
            </View>
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.shareButton}
              onPress={handleShare}
              activeOpacity={0.8}
            >
              <MaterialCommunityIcons name="share-variant" size={20} color="#fff" />
              <Text style={styles.shareButtonText}>Share Credentials</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text style={styles.closeButtonText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default TeacherCredentialsModal;

