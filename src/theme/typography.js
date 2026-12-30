// Typography System — Alrahma Academy Design System
// Figtree across display, headings, body, and labels

export const fonts = {
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semiBold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',

  // Legacy aliases so existing screens inherit Figtree cleanly
  serif: {
    bold: 'Figtree_700Bold',
    semiBold: 'Figtree_600SemiBold',
  },
  sans: {
    regular: 'Figtree_400Regular',
    medium: 'Figtree_500Medium',
  },
};

export const fontSizes = {
  hero: 34,
  display: 30,
  title: 28,
  h1: 24,
  h2: 17,
  h3: 16,
  body: 15,
  label: 13,
  caption: 13,
  micro: 11,
};

export const lineHeights = {
  hero: 38,
  display: 34,
  title: 32,
  h1: 28,
  h2: 22,
  h3: 22,
  body: 21,
  label: 18,
  caption: 18,
  micro: 14,
};

export const typography = {
  hero: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.hero,
    lineHeight: lineHeights.hero,
    letterSpacing: -0.5,
  },
  display: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.display,
    lineHeight: lineHeights.display,
    letterSpacing: -0.8,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.title,
    lineHeight: lineHeights.title,
    letterSpacing: -0.5,
  },
  h1: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.h1,
    lineHeight: lineHeights.h1,
    letterSpacing: -0.5,
  },
  h2: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.h2,
    lineHeight: lineHeights.h2,
  },
  h3: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.h3,
    lineHeight: lineHeights.h3,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.body,
    lineHeight: lineHeights.body,
  },
  bodyBold: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.body,
    lineHeight: lineHeights.body,
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: fontSizes.label,
    lineHeight: lineHeights.label,
  },
  caption: {
    fontFamily: fonts.regular,
    fontSize: fontSizes.caption,
    lineHeight: lineHeights.caption,
  },
  micro: {
    fontFamily: fonts.bold,
    fontSize: fontSizes.micro,
    lineHeight: lineHeights.micro,
  },
};
