// Alrahma Academy Design System Colors
// Extracted from the 26-screen Alrahma Academy design boards

// Light Theme Colors
export const colors = {
  // Core brand
  navy: '#1F3A6E',
  navyDark: '#14264A',
  navySoft: '#E6ECF6',
  navyMuted: '#C9D3EA',
  gold: '#E8B93F',
  goldBright: '#F2C14E',
  goldLight: '#FFE9AE',
  goldDeep: '#E2AA2F',
  goldLink: '#FFD77A',
  goldSoft: '#FBF0D2',
  goldText: '#7A5200',

  // Surfaces & neutrals
  background: '#F5F6FA',
  homeBg: '#F1F3F1',
  surface: '#FCFDFC',
  card: '#FFFFFF',
  ink: '#151A18',
  inkDeep: '#141B2B',
  charcoal: '#171C1A',
  muted: '#53605A',
  mutedSlate: '#565F73',
  border: '#D6DCD8',
  borderSoft: '#D9DEEA',
  track: '#DDE2DE',
  switchOff: '#8A948E',
  white: '#FFFFFF',

  // Semantic accents
  green: '#1E6B43',
  greenSoft: '#E3F1E8',
  amber: '#8A5A00',
  amberSoft: '#FBF0D2',
  red: '#A8322A',
  redSoft: '#FBEAE8',

  // Progress & chart ramp
  rampLow: '#F29A8E',
  rampMid: '#F6C35B',
  rampHigh: '#72DC6A',

  // Legacy aliases (keeps un-migrated screens cohesive & crash-free)
  primary: '#1F3A6E',
  secondaryYellow: '#F2C14E',
  secondaryGreen: '#1E6B43',
  error: '#A8322A',
  success: '#1E6B43',
  info: '#1F3A6E',
  warning: '#8A5A00',
};

// Dark Theme Colors
export const darkColors = {
  // Core brand
  navy: '#3B62AD',
  navyDark: '#0B1324',
  navySoft: '#1E2A44',
  navyMuted: '#9FB0D6',
  gold: '#E8B93F',
  goldBright: '#F2C14E',
  goldLight: '#FFE9AE',
  goldDeep: '#E2AA2F',
  goldLink: '#FFD77A',
  goldSoft: '#3B2E12',
  goldText: '#F2C14E',

  // Surfaces & neutrals
  background: '#0D121D',
  homeBg: '#0D121D',
  surface: '#151C2B',
  card: '#151C2B',
  ink: '#F2F5FA',
  inkDeep: '#F2F5FA',
  charcoal: '#243049',
  muted: '#9AA4B5',
  mutedSlate: '#9AA4B5',
  border: '#263044',
  borderSoft: '#263044',
  track: '#232C3E',
  switchOff: '#4A5568',
  white: '#FFFFFF',

  // Semantic accents
  green: '#4ADE80',
  greenSoft: '#142E22',
  amber: '#F6C35B',
  amberSoft: '#33270F',
  red: '#F87171',
  redSoft: '#36191A',

  // Progress & chart ramp
  rampLow: '#F29A8E',
  rampMid: '#F6C35B',
  rampHigh: '#72DC6A',

  // Legacy aliases
  primary: '#F2F5FA',
  secondaryYellow: '#F2C14E',
  secondaryGreen: '#4ADE80',
  error: '#F87171',
  success: '#4ADE80',
  info: '#60A5FA',
  warning: '#F6C35B',
};

// Shared gradients
export const gradients = {
  goldButton: ['#FFE9AE', '#F2C14E', '#E2AA2F'],
  attendanceRamp: ['#F29A8E', '#F6C35B', '#72DC6A'],
};

// Glassmorphism tokens for Masjid day/evening auth screens
export const glassTokens = {
  evening: {
    cardBg: 'rgba(14, 24, 54, 0.56)',
    inputBg: 'rgba(6, 12, 32, 0.42)',
    cardBorder: 'rgba(255, 255, 255, 0.32)',
    inputBorder: 'rgba(255, 255, 255, 0.35)',
    footerBg: 'rgba(14, 24, 54, 0.44)',
    footerBorder: 'rgba(255, 255, 255, 0.35)',
    logoBadgeBg: 'rgba(255, 255, 255, 0.88)',
    subtitle: '#E3E8F4',
    placeholder: '#C9D0E0',
    goldLink: '#FFD77A',
    buttonText: '#1A1F33',
  },
  day: {
    cardBg: 'rgba(16, 32, 58, 0.62)',
    inputBg: 'rgba(8, 18, 38, 0.42)',
    cardBorder: 'rgba(255, 255, 255, 0.34)',
    inputBorder: 'rgba(255, 255, 255, 0.36)',
    footerBg: 'rgba(16, 32, 58, 0.48)',
    footerBorder: 'rgba(255, 255, 255, 0.36)',
    logoBadgeBg: 'rgba(255, 255, 255, 0.90)',
    subtitle: '#E3E8F4',
    placeholder: '#C9D0E0',
    goldLink: '#FFD77A',
    buttonText: '#1A1F33',
  },
};
