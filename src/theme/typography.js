// Typography System - Academic & Modern
// IBM Plex Serif for Headers, IBM Plex Sans for UI & Body

export const fonts = {
  serif: {
    bold: 'IBMPlexSerif_700Bold',
    semiBold: 'IBMPlexSerif_600SemiBold',
  },
  sans: {
    regular: 'IBMPlexSans_400Regular',
    medium: 'IBMPlexSans_500Medium',
  },
};

export const fontSizes = {
  h1: 24,
  h2: 18,
  h3: 16,
  body: 16,
  caption: 12,
};

export const lineHeights = {
  h1: 32,
  h2: 24,
  h3: 22,
  body: 24,
  caption: 16,
};

export const typography = {
  // Page Titles - Serif Bold
  h1: {
    fontFamily: fonts.serif.bold,
    fontSize: fontSizes.h1,
    lineHeight: lineHeights.h1,
  },
  // Card Titles - Serif SemiBold
  h2: {
    fontFamily: fonts.serif.semiBold,
    fontSize: fontSizes.h2,
    lineHeight: lineHeights.h2,
  },
  // Subtitles - Serif SemiBold
  h3: {
    fontFamily: fonts.serif.semiBold,
    fontSize: fontSizes.h3,
    lineHeight: lineHeights.h3,
  },
  // Main Content - Sans Regular
  body: {
    fontFamily: fonts.sans.regular,
    fontSize: fontSizes.body,
    lineHeight: lineHeights.body,
  },
  // Labels & Subtitles - Sans Medium
  caption: {
    fontFamily: fonts.sans.medium,
    fontSize: fontSizes.caption,
    lineHeight: lineHeights.caption,
  },
};
