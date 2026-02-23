// quranData.js - Quran surah data and helper functions

export const QURAN_SURAHS = [
  { number: 1, name: "Al-Fatihah", arabic: "الفاتحة", ayahCount: 7 },
  { number: 2, name: "Al-Baqarah", arabic: "البقرة", ayahCount: 286 },
  { number: 3, name: "Ali 'Imran", arabic: "آل عمران", ayahCount: 200 },
  { number: 4, name: "An-Nisa", arabic: "النساء", ayahCount: 176 },
  { number: 5, name: "Al-Ma'idah", arabic: "المائدة", ayahCount: 120 },
  { number: 6, name: "Al-An'am", arabic: "الأنعام", ayahCount: 165 },
  { number: 7, name: "Al-A'raf", arabic: "الأعراف", ayahCount: 206 },
  { number: 8, name: "Al-Anfal", arabic: "الأنفال", ayahCount: 75 },
  { number: 9, name: "At-Tawbah", arabic: "التوبة", ayahCount: 129 },
  { number: 10, name: "Yunus", arabic: "يونس", ayahCount: 109 },
  { number: 11, name: "Hud", arabic: "هود", ayahCount: 123 },
  { number: 12, name: "Yusuf", arabic: "يوسف", ayahCount: 111 },
  { number: 13, name: "Ar-Ra'd", arabic: "الرعد", ayahCount: 43 },
  { number: 14, name: "Ibrahim", arabic: "ابراهيم", ayahCount: 52 },
  { number: 15, name: "Al-Hijr", arabic: "الحجر", ayahCount: 99 },
  { number: 16, name: "An-Nahl", arabic: "النحل", ayahCount: 128 },
  { number: 17, name: "Al-Isra", arabic: "الإسراء", ayahCount: 111 },
  { number: 18, name: "Al-Kahf", arabic: "الكهف", ayahCount: 110 },
  { number: 19, name: "Maryam", arabic: "مريم", ayahCount: 98 },
  { number: 20, name: "Taha", arabic: "طه", ayahCount: 135 },
  { number: 21, name: "Al-Anbya", arabic: "الأنبياء", ayahCount: 112 },
  { number: 22, name: "Al-Hajj", arabic: "الحج", ayahCount: 78 },
  { number: 23, name: "Al-Mu'minun", arabic: "المؤمنون", ayahCount: 118 },
  { number: 24, name: "An-Nur", arabic: "النور", ayahCount: 64 },
  { number: 25, name: "Al-Furqan", arabic: "الفرقان", ayahCount: 77 },
  { number: 26, name: "Ash-Shu'ara", arabic: "الشعراء", ayahCount: 227 },
  { number: 27, name: "An-Naml", arabic: "النمل", ayahCount: 93 },
  { number: 28, name: "Al-Qasas", arabic: "القصص", ayahCount: 88 },
  { number: 29, name: "Al-'Ankabut", arabic: "العنكبوت", ayahCount: 69 },
  { number: 30, name: "Ar-Rum", arabic: "الروم", ayahCount: 60 },
  { number: 31, name: "Luqman", arabic: "لقمان", ayahCount: 34 },
  { number: 32, name: "As-Sajdah", arabic: "السجدة", ayahCount: 30 },
  { number: 33, name: "Al-Ahzab", arabic: "الأحزاب", ayahCount: 73 },
  { number: 34, name: "Saba", arabic: "سبأ", ayahCount: 54 },
  { number: 35, name: "Fatir", arabic: "فاطر", ayahCount: 45 },
  { number: 36, name: "Ya-Sin", arabic: "يس", ayahCount: 83 },
  { number: 37, name: "As-Saffat", arabic: "الصافات", ayahCount: 182 },
  { number: 38, name: "Sad", arabic: "ص", ayahCount: 88 },
  { number: 39, name: "Az-Zumar", arabic: "الزمر", ayahCount: 75 },
  { number: 40, name: "Ghafir", arabic: "غافر", ayahCount: 85 },
  { number: 41, name: "Fussilat", arabic: "فصلت", ayahCount: 54 },
  { number: 42, name: "Ash-Shuraa", arabic: "الشورى", ayahCount: 53 },
  { number: 43, name: "Az-Zukhruf", arabic: "الزخرف", ayahCount: 89 },
  { number: 44, name: "Ad-Dukhan", arabic: "الدخان", ayahCount: 59 },
  { number: 45, name: "Al-Jathiyah", arabic: "الجاثية", ayahCount: 37 },
  { number: 46, name: "Al-Ahqaf", arabic: "الأحقاف", ayahCount: 35 },
  { number: 47, name: "Muhammad", arabic: "محمد", ayahCount: 38 },
  { number: 48, name: "Al-Fath", arabic: "الفتح", ayahCount: 29 },
  { number: 49, name: "Al-Hujurat", arabic: "الحجرات", ayahCount: 18 },
  { number: 50, name: "Qaf", arabic: "ق", ayahCount: 45 },
  { number: 51, name: "Adh-Dhariyat", arabic: "الذاريات", ayahCount: 60 },
  { number: 52, name: "At-Tur", arabic: "الطور", ayahCount: 49 },
  { number: 53, name: "An-Najm", arabic: "النجم", ayahCount: 62 },
  { number: 54, name: "Al-Qamar", arabic: "القمر", ayahCount: 55 },
  { number: 55, name: "Ar-Rahman", arabic: "الرحمن", ayahCount: 78 },
  { number: 56, name: "Al-Waqi'ah", arabic: "الواقعة", ayahCount: 96 },
  { number: 57, name: "Al-Hadid", arabic: "الحديد", ayahCount: 29 },
  { number: 58, name: "Al-Mujadila", arabic: "المجادلة", ayahCount: 22 },
  { number: 59, name: "Al-Hashr", arabic: "الحشر", ayahCount: 24 },
  { number: 60, name: "Al-Mumtahanah", arabic: "الممتحنة", ayahCount: 13 },
  { number: 61, name: "As-Saff", arabic: "الصف", ayahCount: 14 },
  { number: 62, name: "Al-Jumu'ah", arabic: "الجمعة", ayahCount: 11 },
  { number: 63, name: "Al-Munafiqun", arabic: "المنافقون", ayahCount: 11 },
  { number: 64, name: "At-Taghabun", arabic: "التغابن", ayahCount: 18 },
  { number: 65, name: "At-Talaq", arabic: "الطلاق", ayahCount: 12 },
  { number: 66, name: "At-Tahrim", arabic: "التحريم", ayahCount: 12 },
  { number: 67, name: "Al-Mulk", arabic: "الملك", ayahCount: 30 },
  { number: 68, name: "Al-Qalam", arabic: "القلم", ayahCount: 52 },
  { number: 69, name: "Al-Haqqah", arabic: "الحاقة", ayahCount: 52 },
  { number: 70, name: "Al-Ma'arij", arabic: "المعارج", ayahCount: 44 },
  { number: 71, name: "Nuh", arabic: "نوح", ayahCount: 28 },
  { number: 72, name: "Al-Jinn", arabic: "الجن", ayahCount: 28 },
  { number: 73, name: "Al-Muzzammil", arabic: "المزمل", ayahCount: 20 },
  { number: 74, name: "Al-Muddaththir", arabic: "المدثر", ayahCount: 56 },
  { number: 75, name: "Al-Qiyamah", arabic: "القيامة", ayahCount: 40 },
  { number: 76, name: "Al-Insan", arabic: "الإنسان", ayahCount: 31 },
  { number: 77, name: "Al-Mursalat", arabic: "المرسلات", ayahCount: 50 },
  { number: 78, name: "An-Naba", arabic: "النبأ", ayahCount: 40 },
  { number: 79, name: "An-Nazi'at", arabic: "النازعات", ayahCount: 46 },
  { number: 80, name: "Abasa", arabic: "عبس", ayahCount: 42 },
  { number: 81, name: "At-Takwir", arabic: "التكوير", ayahCount: 29 },
  { number: 82, name: "Al-Infitar", arabic: "الإنفطار", ayahCount: 19 },
  { number: 83, name: "Al-Mutaffifin", arabic: "المطففين", ayahCount: 36 },
  { number: 84, name: "Al-Inshiqaq", arabic: "الإنشقاق", ayahCount: 25 },
  { number: 85, name: "Al-Buruj", arabic: "البروج", ayahCount: 22 },
  { number: 86, name: "At-Tariq", arabic: "الطارق", ayahCount: 17 },
  { number: 87, name: "Al-A'la", arabic: "الأعلى", ayahCount: 19 },
  { number: 88, name: "Al-Ghashiyah", arabic: "الغاشية", ayahCount: 26 },
  { number: 89, name: "Al-Fajr", arabic: "الفجر", ayahCount: 30 },
  { number: 90, name: "Al-Balad", arabic: "البلد", ayahCount: 20 },
  { number: 91, name: "Ash-Shams", arabic: "الشمس", ayahCount: 15 },
  { number: 92, name: "Al-Layl", arabic: "الليل", ayahCount: 21 },
  { number: 93, name: "Ad-Duhaa", arabic: "الضحى", ayahCount: 11 },
  { number: 94, name: "Ash-Sharh", arabic: "الشرح", ayahCount: 8 },
  { number: 95, name: "At-Tin", arabic: "التين", ayahCount: 8 },
  { number: 96, name: "Al-'Alaq", arabic: "العلق", ayahCount: 19 },
  { number: 97, name: "Al-Qadr", arabic: "القدر", ayahCount: 5 },
  { number: 98, name: "Al-Bayyinah", arabic: "البينة", ayahCount: 8 },
  { number: 99, name: "Az-Zalzalah", arabic: "الزلزلة", ayahCount: 8 },
  { number: 100, name: "Al-'Adiyat", arabic: "العاديات", ayahCount: 11 },
  { number: 101, name: "Al-Qari'ah", arabic: "القارعة", ayahCount: 11 },
  { number: 102, name: "At-Takathur", arabic: "التكاثر", ayahCount: 8 },
  { number: 103, name: "Al-'Asr", arabic: "العصر", ayahCount: 3 },
  { number: 104, name: "Al-Humazah", arabic: "الهمزة", ayahCount: 9 },
  { number: 105, name: "Al-Fil", arabic: "الفيل", ayahCount: 5 },
  { number: 106, name: "Quraysh", arabic: "قريش", ayahCount: 4 },
  { number: 107, name: "Al-Ma'un", arabic: "الماعون", ayahCount: 7 },
  { number: 108, name: "Al-Kawthar", arabic: "الكوثر", ayahCount: 3 },
  { number: 109, name: "Al-Kafirun", arabic: "الكافرون", ayahCount: 6 },
  { number: 110, name: "An-Nasr", arabic: "النصر", ayahCount: 3 },
  { number: 111, name: "Al-Masad", arabic: "المسد", ayahCount: 5 },
  { number: 112, name: "Al-Ikhlas", arabic: "الإخلاص", ayahCount: 4 },
  { number: 113, name: "Al-Falaq", arabic: "الفلق", ayahCount: 5 },
  { number: 114, name: "An-Nas", arabic: "الناس", ayahCount: 6 }
];

export const MEMORIZATION_STATUSES = {
  MEMORIZED: 'memorized',
  MEMORIZING: 'memorizing',
  NEEDS_WORK: 'needs_work',
  NOT_STARTED: 'not_started'
};

// Helper function to get surah by number
export const getSurahByNumber = (number) => {
  return QURAN_SURAHS.find(surah => surah.number === number);
};

// Helper function to get surah by name (flexible matching)
export const getSurahByName = (name) => {
  const searchName = name.toLowerCase().replace(/[^a-z]/g, '');
  return QURAN_SURAHS.find(surah =>
    surah.name.toLowerCase().replace(/[^a-z]/g, '').includes(searchName) ||
    surah.arabic.includes(name.trim())
  );
};

// Convert old lesson format to new structure
export const parseLegacyLesson = (lessonContent) => {
  // Parse: "Surah Al Baqrah, Ayah 10-7 (passed)"
  const surahMatch = lessonContent.match(/Surah\s+(.+?),/i);
  const ayahMatch = lessonContent.match(/Ayah\s+(\d+)-(\d+)/i);
  const statusMatch = lessonContent.match(/\((.+)\)$/);

  if (!surahMatch || !ayahMatch || !statusMatch) return null;

  const surahName = surahMatch[1].trim();
  const startAyah = parseInt(ayahMatch[1]);
  const endAyah = parseInt(ayahMatch[2]);
  const status = statusMatch[1].trim();

  const surah = getSurahByName(surahName);
  if (!surah) return null;

  // Map old statuses to new ones
  const statusMap = {
    'passed': MEMORIZATION_STATUSES.MEMORIZED,
    'not passed': MEMORIZATION_STATUSES.NEEDS_WORK,
    'needs help': MEMORIZATION_STATUSES.NEEDS_WORK,
    'in progress': MEMORIZATION_STATUSES.MEMORIZING,
    // New status mappings for updated lesson statuses
    'completed': MEMORIZATION_STATUSES.MEMORIZED,
    'pending': MEMORIZATION_STATUSES.MEMORIZING
  };

  return {
    surahNumber: surah.number,
    surahName: surah.name,
    startAyah: Math.min(startAyah, endAyah),
    endAyah: Math.max(startAyah, endAyah),
    status: statusMap[status] || MEMORIZATION_STATUSES.MEMORIZING
  };
};

// Process student's Quran lessons into structured progress
export const processQuranProgress = (lessons = [], existingMemorization = [], includeCompleted = false) => {
  const quranLessons = lessons.filter(lesson => lesson.type === 'Quran');
  const progressMap = new Map();

  // Process existing memorization data
  existingMemorization.forEach(entry => {
    const key = `${entry.surahNumber}`;
    if (!progressMap.has(key)) {
      progressMap.set(key, {
        surahNumber: entry.surahNumber,
        surahName: entry.surahName,
        ayahRanges: [],
        totalAyahs: getSurahByNumber(entry.surahNumber)?.ayahCount || 0,
        lastUpdated: null
      });
    }
    progressMap.get(key).ayahRanges.push(...entry.ayahRanges);
  });

  // Process legacy lessons
  quranLessons.forEach(lesson => {
    const parsed = parseLegacyLesson(lesson.content);
    if (!parsed) return;

    const key = `${parsed.surahNumber}`;
    if (!progressMap.has(key)) {
      const surah = getSurahByNumber(parsed.surahNumber);
      progressMap.set(key, {
        surahNumber: parsed.surahNumber,
        surahName: surah?.name || 'Unknown Surah', // Use English name if available, otherwise 'Unknown Surah'
        ayahRanges: [],
        totalAyahs: surah?.ayahCount || 0,
        lastUpdated: lesson.date
      });
    }

    const entry = progressMap.get(key);

    // Use the lesson's status field if it exists, otherwise use the parsed status from content
    let finalStatus = parsed.status;
    if (lesson.status) {
      // Map the new lesson status to memorization status
      const statusMap = {
        'completed': MEMORIZATION_STATUSES.MEMORIZED,
        'pending': MEMORIZATION_STATUSES.MEMORIZING,
        'needs help': MEMORIZATION_STATUSES.NEEDS_WORK,
        'passed': MEMORIZATION_STATUSES.MEMORIZED,
        'not passed': MEMORIZATION_STATUSES.NEEDS_WORK,
        'in progress': MEMORIZATION_STATUSES.MEMORIZING
      };
      finalStatus = statusMap[lesson.status] || parsed.status;
    }

    entry.ayahRanges.push({
      start: parsed.startAyah,
      end: parsed.endAyah,
      status: finalStatus,
      lastReviewed: lesson.date
    });

    // Update lastUpdated if this lesson is more recent
    if (!entry.lastUpdated || lesson.date.seconds > entry.lastUpdated.seconds) {
      entry.lastUpdated = lesson.date;
    }
  });

  // Convert to array, calculate progress percentages, and sort by lastUpdated
  return Array.from(progressMap.values())
    .map(entry => {
      // Merge overlapping ranges and calculate progress
      const mergedRanges = mergeAyahRanges(entry.ayahRanges);
      const memorizedCount = countMemorizedAyahs(mergedRanges);
      const progressPercentage = entry.totalAyahs > 0 ? (memorizedCount / entry.totalAyahs) * 100 : 0;

      return {
        ...entry,
        ayahRanges: mergedRanges.sort((a, b) => a.start - b.start),
        memorizedAyahs: memorizedCount,
        progressPercentage,
        isCompleted: progressPercentage === 100
      };
    })
    // Filter out completed surahs if includeCompleted is false
    .filter(surah => includeCompleted || !surah.isCompleted)
    .sort((a, b) => {
      // Sort by lastUpdated in descending order (most recent first)
      if (!a.lastUpdated) return 1;
      if (!b.lastUpdated) return -1;
      return b.lastUpdated.seconds - a.lastUpdated.seconds;
    });
};

// Helper to merge overlapping ayah ranges
const mergeAyahRanges = (ranges) => {
  if (!ranges.length) return [];

  // Sort by start ayah
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const merged = [];

  for (const range of sorted) {
    if (merged.length === 0) {
      merged.push({ ...range });
      continue;
    }

    const last = merged[merged.length - 1];
    if (range.start <= last.end + 1) {
      // Overlapping or adjacent ranges
      last.end = Math.max(last.end, range.end);
      // Keep the most recent status if they overlap
      if (range.lastReviewed && (!last.lastReviewed || range.lastReviewed.seconds > last.lastReviewed.seconds)) {
        last.status = range.status;
        last.lastReviewed = range.lastReviewed;
      }
    } else {
      merged.push({ ...range });
    }
  }

  return merged;
};

// Helper to count memorized ayahs
const countMemorizedAyahs = (ranges) => {
  return ranges.reduce((count, range) => {
    if (range.status === MEMORIZATION_STATUSES.MEMORIZED) {
      return count + (range.end - range.start + 1);
    }
    return count;
  }, 0);
};

// Get next suggested ayah range for a surah
export const getNextAyahRange = (surahNumber, existingRanges = []) => {
  const surah = getSurahByNumber(surahNumber);
  if (!surah) return { start: 1, end: 5 };

  if (existingRanges.length === 0) {
    return { start: 1, end: Math.min(5, surah.ayahCount) };
  }

  // Find the highest end ayah
  const maxEnd = Math.max(...existingRanges.map(range => range.end));
  const nextStart = maxEnd + 1;

  if (nextStart > surah.ayahCount) {
    // Surah is complete, suggest review of needs_work ranges
    const needsWork = existingRanges.filter(range => range.status === MEMORIZATION_STATUSES.NEEDS_WORK);
    if (needsWork.length > 0) {
      return { start: needsWork[0].start, end: needsWork[0].end };
    }
    return { start: 1, end: 5 }; // Default fallback
  }

  return {
    start: nextStart,
    end: Math.min(nextStart + 4, surah.ayahCount)
  };
};

// Format ayah range for display
export const formatAyahRange = (start, end) => {
  return start === end ? `${start}` : `${start}-${end}`;
};

// Get status color for UI - now accepts theme parameter
export const getStatusColor = (status, theme) => {
  switch (status) {
    case MEMORIZATION_STATUSES.MEMORIZED:
      return theme.success; // Green
    case MEMORIZATION_STATUSES.MEMORIZING:
      return theme.info; // Blue  
    case MEMORIZATION_STATUSES.NEEDS_WORK:
      return theme.error; // Red
    default:
      return theme.muted; // Gray
  }
};

// Get status display text
export const getStatusText = (status) => {
  switch (status) {
    case MEMORIZATION_STATUSES.MEMORIZED:
      return 'Memorized';
    case MEMORIZATION_STATUSES.MEMORIZING:
      return 'Memorizing';
    case MEMORIZATION_STATUSES.NEEDS_WORK:
      return 'Needs Work';
    default:
      return 'Not Started';
  }
};

/**
 * Get the maximum ayah count for a surah
 * @param {number} surahNumber - Surah number (1-114)
 * @returns {number} Number of ayahs in the surah, or 0 if not found
 */
export const getAyahRange = (surahNumber) => {
  const surah = getSurahByNumber(surahNumber);
  return surah ? surah.ayahCount : 0;
};

/**
 * Get the next ayah position based on current position
 * Handles transitions between surahs
 * @param {number} currentSurah - Current surah number
 * @param {number} currentAyah - Current ayah number
 * @returns {object|null} Object with { surah, ayah } or null if at end of Quran
 */
export const getNextAyah = (currentSurah, currentAyah) => {
  const surah = getSurahByNumber(currentSurah);
  if (!surah) return null;

  // If at end of surah, move to next surah in memorization order
  if (currentAyah >= surah.ayahCount) {
    const order = getMemorizationOrder();
    const currentIndex = order.indexOf(currentSurah);

    // If not found in order or at end, return null
    if (currentIndex === -1 || currentIndex >= order.length - 1) return null;

    const nextSurahNum = order[currentIndex + 1];
    return { surah: nextSurahNum, ayah: 1 };
  }

  // Otherwise, next ayah in same surah
  return { surah: currentSurah, ayah: currentAyah + 1 };
};

/**
 * Validate ayah range for a given surah
 * @param {number} surahNumber - Surah number (1-114)
 * @param {number} fromAyah - Starting ayah number
 * @param {number} toAyah - Ending ayah number
 * @returns {object} Object with { valid: boolean, error?: string }
 */
export const validateAyahRange = (surahNumber, fromAyah, toAyah) => {
  const maxAyah = getAyahRange(surahNumber);

  if (!maxAyah) {
    return { valid: false, error: "Invalid surah number" };
  }

  if (fromAyah < 1) {
    return { valid: false, error: "Start ayah must be at least 1" };
  }

  if (toAyah > maxAyah) {
    return { valid: false, error: `End ayah cannot exceed ${maxAyah}` };
  }

  if (fromAyah > toAyah) {
    return { valid: false, error: "Start ayah must be before end ayah" };
  }

  return { valid: true };
};

/**
 * Format surah for dropdown display
 * @param {object} surah - Surah object
 * @returns {string} Formatted string for display
 */
export const formatSurahDisplay = (surah) => {
  return `${surah.number}. ${surah.name}  ${surah.arabic} (${surah.ayahCount} ayahs)`;
};

/**
 * Format ayah range for lesson display
 * @param {object} lesson - Lesson object with content
 * @returns {string} Formatted ayah range
 */
export const formatLessonAyahRange = (lesson) => {
  if (!lesson || !lesson.content) return '';

  const { surah, fromAyah, toAyah } = lesson.content;
  if (!surah || !fromAyah || !toAyah) return '';

  if (fromAyah === toAyah) {
    return `${surah}, Ayah ${fromAyah}`;
  }

  return `${surah}, Ayahs ${fromAyah}-${toAyah}`;
};

// ========== BACKWARD COMPATIBILITY HELPERS ==========

/**
 * Check if lesson content is in old string format
 * @param {*} content - Lesson content (string or object)
 * @returns {boolean} True if content is a string (old format)
 */
export const isLegacyFormat = (content) => {
  return typeof content === 'string';
};

/**
 * Parse old string format lesson content into structured object
 * @param {string} contentString - Old format: "Surah Al-Jathiyah, Ayah 1-37 (passed)"
 * @param {string} type - Lesson type ("Quran" or "Arabic")
 * @returns {object|null} Structured content object or null if parsing fails
 */
export const parseOldLessonFormat = (contentString, type) => {
  if (!contentString || typeof contentString !== 'string') {
    return null;
  }

  if (type === 'Quran') {
    // Parse: "Surah Al-Jathiyah, Ayah 1-37 (passed)"
    const surahMatch = contentString.match(/Surah\s+(.+?),/i);
    const ayahMatch = contentString.match(/Ayah\s+(\d+)-(\d+)/i);
    const statusMatch = contentString.match(/\((.+)\)$/);

    if (!surahMatch || !ayahMatch) {
      return null;
    }

    const surahName = surahMatch[1].trim();
    const surah = getSurahByName(surahName);

    return {
      surah: surah?.name || surahName,
      surahNumber: surah?.number || null,
      fromAyah: parseInt(ayahMatch[1]),
      toAyah: parseInt(ayahMatch[2]),
      memorization: statusMatch ? statusMatch[1].trim() : 'unknown'
    };
  } else if (type === 'Arabic') {
    // Parse: "Reviewed: letters ( ب ) (complete)"
    const levelMatch = contentString.match(/letters|harakat|joining\s*letters|words|sentences/i);
    const statusMatch = contentString.match(/\((.+)\)$/);

    return {
      arabicProgressLevel: levelMatch ? levelMatch[0] : null,
      description: contentString.split('(')[0].trim()
    };
  }

  return null;
};

/**
 * Normalize lesson content to always return an object
 * Handles both old string format and new object format
 * @param {*} content - Lesson content (string or object)
 * @param {string} type - Lesson type ("Quran" or "Arabic")
 * @returns {object} Structured content object
 */
export const normalizeLessonContent = (content, type) => {
  // If already an object, return as is
  if (content && typeof content === 'object') {
    return content;
  }

  // If string (old format), parse it
  if (typeof content === 'string') {
    const parsed = parseOldLessonFormat(content, type);
    if (parsed) {
      return parsed;
    }
  }

  // Fallback for unparseable content
  return {};
};

/**
 * Format lesson content for display (works with both formats)
 * @param {object} lesson - Complete lesson object
 * @returns {string} Formatted display string
 */
export const formatLessonForDisplay = (lesson) => {
  if (!lesson || !lesson.content) {
    return 'No lesson data';
  }

  // Handle old string format
  if (typeof lesson.content === 'string') {
    return lesson.content;
  }

  // Handle new object format
  const content = lesson.content;

  if (lesson.type === 'Arabic') {
    const categoryLabel = content.categoryLabel || 'Arabic Lesson';
    const statusLabel = content.newStatus || lesson.status || 'N/A';
    return `${categoryLabel}: ${statusLabel}`;
  } else if (lesson.type === 'Quran') {
    const surahName = content.surah || 'Unknown';
    const surahObj = content.surahNumber ? getSurahByNumber(content.surahNumber) : null;
    const arabicName = surahObj?.arabic || '';
    const from = content.fromAyah || '?';
    const to = content.toAyah || '?';
    const status = content.memorization || lesson.status || '';
    return `${surahName} ${arabicName}, Ayah ${from}-${to} (${status})`;
  }

  return 'Unknown lesson type';
};

// ========== INVERSE ORDER PROGRESS TRACKING ==========

/**
 * Traditional Quran memorization order: Al-Fatihah (1) first,
 * then An-Nas (114) backwards to Al-Baqarah (2)
 * @returns {number[]} Array of surah numbers in memorization order
 */
export const getMemorizationOrder = () => {
  return [1, ...Array.from({ length: 113 }, (_, i) => 114 - i)];
  // Returns: [1, 114, 113, 112, ..., 3, 2]
};

/**
 * Calculate contiguous progress in inverse memorization order
 * @param {number[]} completedSurahs - Array of completed surah numbers
 * @returns {number} Count of contiguous surahs completed from start
 */
export const getInverseOrderProgress = (completedSurahs = []) => {
  const order = getMemorizationOrder();
  let completed = 0;
  for (const surahNum of order) {
    if (completedSurahs.includes(surahNum)) {
      completed++;
    } else {
      break; // Stop at first incomplete surah
    }
  }
  return completed;
};

/**
 * Check if a surah is fully completed based on covered ayahs
 * @param {number} surahNumber - Surah number (1-114)
 * @param {number[]} coveredAyahs - Array of ayah numbers that have been passed
 * @returns {boolean} True if all ayahs in the surah are covered
 */
export const isSurahComplete = (surahNumber, coveredAyahs = []) => {
  const surah = getSurahByNumber(surahNumber);
  if (!surah) return false;

  // Create a Set for O(1) lookup
  const covered = new Set(coveredAyahs);

  // Check if all ayahs from 1 to ayahCount are covered
  for (let i = 1; i <= surah.ayahCount; i++) {
    if (!covered.has(i)) {
      return false;
    }
  }
  return true;
};

/**
 * Update surah coverage with new passed ayahs and check for completion
 * @param {object} currentProgress - Current quranProgress object from student
 * @param {number} surahNumber - Surah being worked on
 * @param {number} fromAyah - Starting ayah of lesson
 * @param {number} toAyah - Ending ayah of lesson
 * @param {string} status - Lesson status ('passed', 'not passed', etc.)
 * @returns {object} Updated progress object with surahCoverage and completedSurahs
 */
export const updateSurahCoverage = (currentProgress, surahNumber, fromAyah, toAyah, status) => {
  const surahKey = surahNumber.toString();
  const existingCoverage = currentProgress.surahCoverage?.[surahKey] || [];
  const newCoverage = new Set(existingCoverage);

  // Only add ayahs if status is 'passed'
  if (status === 'passed') {
    for (let i = fromAyah; i <= toAyah; i++) {
      newCoverage.add(i);
    }
  }

  // Check if surah is now complete
  const isComplete = isSurahComplete(surahNumber, Array.from(newCoverage));

  // Update completedSurahs if newly complete
  let completedSurahs = [...(currentProgress.completedSurahs || [])];
  if (isComplete && !completedSurahs.includes(surahNumber)) {
    completedSurahs.push(surahNumber);
  }

  return {
    ...currentProgress,
    surahCoverage: {
      ...currentProgress.surahCoverage,
      [surahKey]: Array.from(newCoverage).sort((a, b) => a - b)
    },
    completedSurahs
  };
};