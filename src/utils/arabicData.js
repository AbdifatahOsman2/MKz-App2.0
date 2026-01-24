/**
 * Arabic Curriculum Data
 * Contains definitions for progress tracking and examples
 */

export const ARABIC_CATEGORIES = [
  {
    id: 'basicLetters',
    label: 'Basic Arabic Letters',
    description: 'Recognition of individual Arabic letters',
    examples: [
      { arabic: 'أ ب ت ث ج', transliteration: 'Alif, Ba, Ta, Tha, Jeem' },
      { arabic: 'ح خ د ذ ر', transliteration: 'Ha, Kha, Dal, Dhal, Ra' }
    ]
  },
  {
    id: 'mixedBasicLetters',
    label: 'Mixed Basic Arabic Letters',
    description: 'Random combination of basic letters',
    examples: [
      { arabic: 'ر ب ت ح', transliteration: 'Ra, Ba, Ta, Ha' },
      { arabic: 'ج د خ ث', transliteration: 'Jeem, Dal, Kha, Tha' }
    ]
  },
  {
    id: 'harakatLetters',
    label: 'Harakat Letters',
    description: 'Letters with vowel marks (Fatha, Kasra, Damma)',
    examples: [
      { arabic: 'أَ إِ أُ', transliteration: 'A, I, U' },
      { arabic: 'بَ بِ بُ', transliteration: 'Ba, Bi, Bu' }
    ]
  },
  {
    id: 'mixedHarakatLetters',
    label: 'Mixed Harakat Letters (not Joining)',
    description: 'Various letters with vowel marks',
    examples: [
      { arabic: 'عُ لِ مَ', transliteration: 'U, Li, Ma' },
      { arabic: 'تَ ثِ جُ', transliteration: 'Ta, Thi, Ju' }
    ]
  },
  {
    id: 'tanweenLesson',
    label: 'Tanween Lesson',
    description: 'Double vowel marks (Tanween)',
    examples: [
      { arabic: 'أً إٍ أٌ', transliteration: 'An, In, Un' },
      { arabic: 'كِتَابًا', transliteration: 'Kitaban' }
    ]
  },
  {
    id: 'sukoonLesson',
    label: 'Sukoon Lesson',
    description: 'Letters with Sukoon (no vowel)',
    examples: [
      { arabic: 'أَبْ إِبْ أُبْ', transliteration: 'Ab, Ib, Ub' },
      { arabic: 'مَدْ كَتْ', transliteration: 'Mad, Kat' }
    ]
  },
  {
    id: 'continuedSukoon',
    label: 'Continued Sukoon Lesson',
    description: 'More practice with Sukoon',
    examples: [
      { arabic: 'أَلْ إِلْ أُلْ', transliteration: 'Al, Il, Ul' },
      { arabic: 'مَنْ هَلْ', transliteration: 'Man, Hal' }
    ]
  },
  {
    id: 'fathahWawSukoon',
    label: 'Fathah Wā\' Sukoon (Aw)',
    description: 'Fathah followed by Waw with Sukoon',
    examples: [
      { arabic: 'أَوْ بَوْ تَوْ', transliteration: 'Aw, Baw, Taw' },
      { arabic: 'ثَوْ جَوْ', transliteration: 'Thaw, Jaw' }
    ]
  },
  {
    id: 'fathahYaSukoon',
    label: 'Fathah Yā\' Sukoon (Ay)',
    description: 'Fathah followed by Ya with Sukoon',
    examples: [
      { arabic: 'أَيْ بَيْ تَيْ', transliteration: 'Ay, Bay, Tay' },
      { arabic: 'ثَيْ جَيْ', transliteration: 'Thay, Jay' }
    ]
  },
  {
    id: 'longVowels',
    label: 'Long Vowels',
    description: 'Extended vowel sounds (Madd)',
    examples: [
      { arabic: 'عَانَ إِينَ أُونَ', transliteration: 'Aana, Eena, Oona' },
      { arabic: 'بَا تِي ثُو', transliteration: 'Baa, Tee, Thoo' }
    ]
  },
  {
    id: 'shortLongComparison',
    label: 'Short and Long Vowels',
    description: 'Comparison between short and long vowels',
    examples: [
      { arabic: 'أَ vs آ', transliteration: 'A vs Aa' },
      { arabic: 'إِ vs إِي, أُ vs أُو', transliteration: 'I vs Ee, U vs Oo' }
    ]
  },
  {
    id: 'shamsQamar',
    label: 'Shamsiyyah and Qamariyyah',
    description: 'Sun and Moon letters with Shadda',
    examples: [
      { arabic: 'شَمْسِيَّة', transliteration: 'Shamsiyyah (Sun letters)' },
      { arabic: 'قَمَرِيَّة', transliteration: 'Qamariyyah (Moon letters)' }
    ]
  }
];

export const PROGRESS_STATUSES = [
  { value: 'notStarted', label: 'Not Started', color: '#9CA3AF' }, // gray-400
  { value: 'inProgress', label: 'In Progress', color: '#3B82F6' }, // blue-500
  { value: 'needsHelp', label: 'Needs Help', color: '#EF4444' },   // red-500
  { value: 'completed', label: 'Completed', color: '#10B981' },     // green-500
];

export const TAJWEED_RULES = [
  {
    id: 'idghaamWithGhunnah',
    label: 'Idghaam with Ghunnah',
    arabic: 'إِدْغَام بِغُنَّة',
    example: 'مَن يَقُولُ'
  },
  {
    id: 'idghaamWithoutGhunnah',
    label: 'Idghaam without Ghunnah',
    arabic: 'إِدْغَام بِغَيْر غُنَّة',
    example: 'مِن رَّبِّهِم'
  },
  {
    id: 'iqlab',
    label: 'Iqlab',
    arabic: 'إِقْلَاب',
    example: 'مِن بَعْدِ'
  },
  {
    id: 'ikhfa',
    label: 'Ikhfa',
    arabic: 'إِخْفَاء',
    example: 'مِن دُونِ'
  },
  {
    id: 'ithhaar',
    label: 'Ithhaar',
    arabic: 'إِظْهَار',
    example: 'مِنْ خَوْفٍ'
  },
  {
    id: 'qalb',
    label: 'Qalb',
    arabic: 'قَلْب',
    example: 'عَلِيمٌ بِذَاتِ'
  },
  {
    id: 'ghunna',
    label: 'Ghunna',
    arabic: 'غُنَّة',
    example: 'إِنَّ'
  },
  {
    id: 'qalqalah',
    label: 'Qalqalah',
    arabic: 'قَلْقَلَة',
    example: 'قُلْ أَعُوذُ'
  }
];

export const getStatusColor = (status) => {
  const found = PROGRESS_STATUSES.find(s => s.value === status);
  return found ? found.color : '#9CA3AF';
};

export const getStatusLabel = (status) => {
  const found = PROGRESS_STATUSES.find(s => s.value === status);
  return found ? found.label : 'Not Started';
};

/**
 * Check if a student has completed all Arabic categories
 * @param {Object} arabicProgress - The student's arabicProgress object
 * @returns {boolean} - True if all categories are completed
 */
export const hasCompletedAllArabicCategories = (arabicProgress) => {
  if (!arabicProgress) return false;

  const requiredCategories = [
    'basicLetters',
    'mixedBasicLetters',
    'harakatLetters',
    'mixedHarakatLetters',
    'tanweenLesson',
    'sukoonLesson',
    'continuedSukoon',
    'fathahWawSukoon',
    'fathahYaSukoon',
    'longVowels',
    'shortLongComparison',
    'shamsQamar'
  ];

  return requiredCategories.every(category =>
    arabicProgress[category] === 'completed'
  );
};
