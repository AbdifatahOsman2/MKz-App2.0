import React, { useMemo } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ArrowRight } from 'lucide-react-native';
import { glassTokens, gradients, fonts } from '../../theme';

const MASJID_DAY = require('../../../assets/masjid-day.jpg');
const MASJID_EVENING = require('../../../assets/masjid-evening.jpg');
const ALRAHMA_LOGO = require('../../../assets/alrahma-logo.png');

export function isDaytime() {
  const hour = new Date().getHours();
  return hour >= 6 && hour < 18;
}

export function GlassGoldButton({ label, onPress, loading, disabled }) {
  const isDisabled = disabled || loading;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.85}
      style={styles.goldButtonShadow}
    >
      <LinearGradient
        colors={isDisabled ? ['#C5C9D1', '#A9B0BC', '#939BA8'] : gradients.goldButton}
        locations={[0, 0.52, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.goldButton}
      >
        {loading ? (
          <ActivityIndicator color="#1A1F33" />
        ) : (
          <View style={styles.goldButtonInner}>
            <Text style={styles.goldButtonText}>{label}</Text>
            <ArrowRight size={20} color="#1A1F33" strokeWidth={2.2} />
          </View>
        )}
      </LinearGradient>
    </TouchableOpacity>
  );
}

export default function AuthGlassLayout({
  title,
  subtitle,
  children,
  footerPrefix,
  footerLinkText,
  onFooterPress,
  cardTopSpacing,
}) {
  const insets = useSafeAreaInsets();
  const daytime = useMemo(() => isDaytime(), []);
  const tokens = daytime ? glassTokens.day : glassTokens.evening;
  const bgSource = daytime ? MASJID_DAY : MASJID_EVENING;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <Image source={bgSource} style={styles.backgroundImage} resizeMode="cover" />

      {/* Subtle vignette so foreground glass stays crisp in both day & evening photos */}
      <LinearGradient
        colors={
          daytime
            ? ['rgba(12, 24, 48, 0.08)', 'rgba(12, 24, 48, 0.16)', 'rgba(8, 16, 36, 0.55)']
            : ['rgba(6, 12, 32, 0.12)', 'rgba(6, 12, 32, 0.18)', 'rgba(6, 12, 32, 0.52)']
        }
        style={StyleSheet.absoluteFill}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(insets.top + 12, 36),
              paddingBottom: Math.max(insets.bottom + 18, 34),
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Floating frosted logo badge */}
          <View style={styles.logoWrapper}>
            <View style={styles.logoBadgeOuter}>
              <BlurView
                intensity={Platform.OS === 'ios' ? 40 : 20}
                tint="light"
                style={[styles.logoBadge, { backgroundColor: tokens.logoBadgeBg }]}
              >
                <Image source={ALRAHMA_LOGO} style={styles.logoImage} resizeMode="contain" />
              </BlurView>
            </View>
          </View>

          {/* Spacer to let the Masjid dome & sign breathe above the glass card */}
          <View style={{ flex: 1, minHeight: cardTopSpacing ?? 110 }} />

          {/* Frosted dark-navy glass card */}
          <View style={styles.cardOuter}>
            <BlurView
              intensity={Platform.OS === 'ios' ? 48 : 30}
              tint="dark"
              style={[
                styles.cardBlur,
                {
                  backgroundColor: tokens.cardBg,
                  borderColor: tokens.cardBorder,
                },
              ]}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.title}>{title}</Text>
                <Text style={[styles.subtitle, { color: tokens.subtitle }]}>{subtitle}</Text>
              </View>
              {children}
            </BlurView>
          </View>

          {/* Bottom pill switcher */}
          {footerLinkText ? (
            <TouchableOpacity
              onPress={onFooterPress}
              activeOpacity={0.8}
              style={styles.footerOuter}
            >
              <BlurView
                intensity={Platform.OS === 'ios' ? 30 : 20}
                tint="dark"
                style={[
                  styles.footerPill,
                  {
                    backgroundColor: tokens.footerBg,
                    borderColor: tokens.footerBorder,
                  },
                ]}
              >
                <Text style={styles.footerText}>
                  {footerPrefix ? `${footerPrefix} ` : ''}
                  <Text style={[styles.footerLink, { color: tokens.goldLink }]}>
                    {footerLinkText}
                  </Text>
                </Text>
              </BlurView>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

export const glassInputStyles = StyleSheet.create({
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
    marginLeft: 2,
  },
  inputContainer: {
    height: 52,
    borderRadius: 18,
    backgroundColor: 'rgba(6, 12, 32, 0.42)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  inputContainerError: {
    borderColor: '#FCA5A5',
  },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: fonts.semiBold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  bannerError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(168, 50, 42, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(252, 165, 165, 0.55)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bannerSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(30, 107, 67, 0.62)',
    borderWidth: 1,
    borderColor: 'rgba(134, 239, 172, 0.55)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bannerText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: '#FFFFFF',
    lineHeight: 18,
  },
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0E1836',
  },
  flex: {
    flex: 1,
  },
  backgroundImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 18,
  },
  logoWrapper: {
    alignItems: 'center',
  },
  logoBadgeOuter: {
    width: 122,
    height: 132,
    borderRadius: 30,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 10,
  },
  logoBadge: {
    flex: 1,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  logoImage: {
    width: 104,
    height: 108,
  },
  cardOuter: {
    borderRadius: 32,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 24 },
    shadowOpacity: 0.35,
    shadowRadius: 32,
    elevation: 12,
  },
  cardBlur: {
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
    borderRadius: 32,
    borderWidth: 1,
    gap: 14,
  },
  cardHeader: {
    alignItems: 'center',
    marginBottom: 2,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 28,
    letterSpacing: -0.5,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
    textAlign: 'center',
  },
  goldButtonShadow: {
    marginTop: 4,
    borderRadius: 999,
    shadowColor: '#E2AA2F',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.38,
    shadowRadius: 20,
    elevation: 8,
  },
  goldButton: {
    height: 56,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  goldButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  goldButtonText: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: '#1A1F33',
  },
  footerOuter: {
    alignSelf: 'center',
    marginTop: 22,
    borderRadius: 999,
    overflow: 'hidden',
    minWidth: 256,
  },
  footerPill: {
    height: 48,
    paddingHorizontal: 24,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerText: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  footerLink: {
    fontFamily: fonts.bold,
  },
});
