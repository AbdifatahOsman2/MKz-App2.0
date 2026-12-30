// Unified Theme Exports — Alrahma Academy Design System
export * from './colors';
export * from './typography';

// Spacing Scale
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  screenX: 18,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

// Border Radius Scale
export const borderRadius = {
  none: 0,
  sm: 8,
  iconBox: 11,
  md: 12,
  tile: 16,
  lg: 16,
  input: 18,
  cardSm: 20,
  card: 22,
  cardLg: 24,
  badge: 30,
  sheet: 32,
  full: 999,
};

// Shadows (soft navy/ink-tinted elevations matching design boards)
export const shadows = {
  sm: {
    shadowColor: '#151A18',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  md: {
    shadowColor: '#1F3A6E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 4,
  },
  lg: {
    shadowColor: '#1F3A6E',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 30,
    elevation: 8,
  },
  nav: {
    shadowColor: '#1F3A6E',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 10,
  },
  fab: {
    shadowColor: '#1F3A6E',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 10,
  },
  gold: {
    shadowColor: '#E2AA2F',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.38,
    shadowRadius: 20,
    elevation: 8,
  },
};
