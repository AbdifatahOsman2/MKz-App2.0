/**
 * AI Insights Service
 * Analyzes student data to surface actionable intelligence
 */

import { collection, getDocs, query, where, orderBy, limit } from 'firebase/firestore';
import { db } from './firebase.js';
import Constants from 'expo-constants';

// Gemini API configuration
const GEMINI_API_KEY = Constants.expoConfig?.extra?.geminiApiKey || '';
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

/**
 * Severity levels for insights
 */
export const SEVERITY = {
    CRITICAL: 'critical',
    WARNING: 'warning',
    INFO: 'info',
};

/**
 * Insight categories
 */
export const CATEGORIES = {
    DUPLICATES: 'duplicates',
    MISSING_FIELDS: 'missing_fields',
    INVALID_DATA: 'invalid_data',
    STUCK_STUDENTS: 'stuck_students',
    INACTIVE_STUDENTS: 'inactive_students',
    DECLINING_PERFORMANCE: 'declining_performance',
    OVERDUE_HOMEWORK: 'overdue_homework',
    CHRONIC_ABSENTEEISM: 'chronic_absenteeism',
    OVERLOADED_CLASSES: 'overloaded_classes',
};

/**
 * Category metadata for display
 */
export const CATEGORY_META = {
    [CATEGORIES.DUPLICATES]: {
        icon: 'Users',
        label: 'Duplicate Students',
        severity: SEVERITY.CRITICAL,
    },
    [CATEGORIES.MISSING_FIELDS]: {
        icon: 'AlertCircle',
        label: 'Missing Information',
        severity: SEVERITY.INFO,
    },
    [CATEGORIES.INVALID_DATA]: {
        icon: 'XCircle',
        label: 'Invalid Data',
        severity: SEVERITY.WARNING,
    },
    [CATEGORIES.STUCK_STUDENTS]: {
        icon: 'Pause',
        label: 'Stuck on Same Ayah',
        severity: SEVERITY.CRITICAL,
    },
    [CATEGORIES.INACTIVE_STUDENTS]: {
        icon: 'Clock',
        label: 'Inactive Students',
        severity: SEVERITY.WARNING,
    },
    [CATEGORIES.DECLINING_PERFORMANCE]: {
        icon: 'TrendingDown',
        label: 'Declining Performance',
        severity: SEVERITY.WARNING,
    },
    [CATEGORIES.OVERDUE_HOMEWORK]: {
        icon: 'ClipboardList',
        label: 'Overdue Homework',
        severity: SEVERITY.WARNING,
    },
    [CATEGORIES.CHRONIC_ABSENTEEISM]: {
        icon: 'UserX',
        label: 'Chronic Absenteeism',
        severity: SEVERITY.CRITICAL,
    },
    [CATEGORIES.OVERLOADED_CLASSES]: {
        icon: 'Users',
        label: 'Overloaded Classes',
        severity: SEVERITY.WARNING,
    },
};

/**
 * Collect all insights from the database
 */
export async function collectInsights() {
    const insights = [];

    try {
        // Fetch all students and classes
        const studentsSnapshot = await getDocs(collection(db, 'students'));
        const classesSnapshot = await getDocs(collection(db, 'classes'));

        const students = [];
        studentsSnapshot.forEach(doc => {
            students.push({ id: doc.id, ...doc.data() });
        });

        const classes = [];
        classesSnapshot.forEach(doc => {
            classes.push({ id: doc.id, ...doc.data() });
        });

        // Create class map for lookups
        const classMap = {};
        classes.forEach(c => {
            classMap[c.id] = c;
        });

        // 1. Find duplicate students (same first and last name)
        const nameDuplicates = findNameDuplicates(students);
        insights.push(...nameDuplicates);

        // 2. Find missing required fields
        const missingFields = findMissingFields(students);
        insights.push(...missingFields);

        // 4. Find invalid data
        const invalidData = findInvalidData(students);
        insights.push(...invalidData);

        // 5. Find stuck students (same ayah 3+ lessons)
        const stuckStudents = findStuckStudents(students);
        insights.push(...stuckStudents);

        // 6. Find inactive students (no lessons 14+ days)
        const inactiveStudents = findInactiveStudents(students);
        insights.push(...inactiveStudents);

        // 7. Find declining performance (3+ not passed in a row)
        const decliningPerformance = findDecliningPerformance(students);
        insights.push(...decliningPerformance);

        // 8. Find overdue homework
        const overdueHomework = findOverdueHomework(students);
        insights.push(...overdueHomework);

        // 9. Find chronic absenteeism (3+ absences in a row)
        const chronicAbsenteeism = findChronicAbsenteeism(students);
        insights.push(...chronicAbsenteeism);

        // 10. Find overloaded classes
        const overloadedClasses = findOverloadedClasses(classes);
        insights.push(...overloadedClasses);

    } catch (error) {
        console.error('Error collecting insights:', error);
    }

    return insights;
}

/**
 * Find students with duplicate names
 */
function findNameDuplicates(students) {
    const insights = [];
    const nameGroups = {};

    students.forEach(student => {
        const firstName = (student.firstName || '').trim().toLowerCase();
        const lastName = (student.lastName || '').trim().toLowerCase();
        if (firstName && lastName) {
            const key = `${firstName}::${lastName}`;
            if (!nameGroups[key]) nameGroups[key] = [];
            nameGroups[key].push(student);
        }
    });

    for (const [key, group] of Object.entries(nameGroups)) {
        if (group.length > 1) {
            const [firstName, lastName] = key.split('::');
            insights.push({
                category: CATEGORIES.DUPLICATES,
                severity: SEVERITY.CRITICAL,
                title: `Duplicate name: ${firstName} ${lastName}`,
                description: `${group.length} students share this name`,
                students: group.map(s => ({
                    id: s.id,
                    name: `${s.firstName} ${s.lastName}`,
                    classId: s.classId,
                })),
            });
        }
    }

    return insights;
}



/**
 * Find students with missing required fields
 */
function findMissingFields(students) {
    const insights = [];

    students.forEach(student => {
        const missing = [];

        if (!student.age) missing.push('age');
        if (!student.classId) missing.push('class');
        if (!student.parentPhone) missing.push('phone');

        if (missing.length > 0) {
            insights.push({
                category: CATEGORIES.MISSING_FIELDS,
                severity: SEVERITY.INFO,
                title: `${student.firstName || 'Student'} ${student.lastName || ''} - Missing info`,
                description: `Missing: ${missing.join(', ')}`,
                students: [{
                    id: student.id,
                    name: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
                }],
            });
        }
    });

    return insights;
}

/**
 * Find students with invalid data
 */
function findInvalidData(students) {
    const insights = [];

    students.forEach(student => {
        const issues = [];

        // Check age validity
        const age = parseInt(student.age);
        if (!isNaN(age) && (age < 3 || age > 100)) {
            issues.push(`Invalid age: ${age}`);
        }

        if (issues.length > 0) {
            insights.push({
                category: CATEGORIES.INVALID_DATA,
                severity: SEVERITY.WARNING,
                title: `${student.firstName || 'Student'} ${student.lastName || ''} - Invalid data`,
                description: issues.join(', '),
                students: [{
                    id: student.id,
                    name: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
                }],
            });
        }
    });

    return insights;
}

/**
 * Find students stuck on same ayah for 3+ lessons
 */
function findStuckStudents(students) {
    const insights = [];

    students.forEach(student => {
        const lessons = student.lessons || [];
        if (lessons.length < 3) return;

        // Sort lessons by date (newest first)
        const sortedLessons = [...lessons]
            .filter(l => l.type === 'Quran' && l.surahNumber && l.toAyah)
            .sort((a, b) => {
                const dateA = a.date?.toDate?.() || new Date(a.date || 0);
                const dateB = b.date?.toDate?.() || new Date(b.date || 0);
                return dateB - dateA;
            });

        if (sortedLessons.length < 3) return;

        // Check if last 3 lessons have same surah and ayah range
        const recent = sortedLessons.slice(0, 3);
        const firstLesson = recent[0];
        const allSame = recent.every(
            l => l.surahNumber === firstLesson.surahNumber &&
                l.fromAyah === firstLesson.fromAyah &&
                l.toAyah === firstLesson.toAyah
        );

        if (allSame) {
            insights.push({
                category: CATEGORIES.STUCK_STUDENTS,
                severity: SEVERITY.CRITICAL,
                title: `${student.firstName || 'Student'} stuck on Surah ${firstLesson.surahNumber}`,
                description: `Same ayah range (${firstLesson.fromAyah}-${firstLesson.toAyah}) for 3+ lessons`,
                students: [{
                    id: student.id,
                    name: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
                }],
            });
        }
    });

    return insights;
}

/**
 * Find students with no lessons in 14+ days
 */
function findInactiveStudents(students) {
    const insights = [];
    const twoWeeksAgo = new Date();
    twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

    students.forEach(student => {
        const lessons = student.lessons || [];

        if (lessons.length === 0) {
            // No lessons at all
            insights.push({
                category: CATEGORIES.INACTIVE_STUDENTS,
                severity: SEVERITY.WARNING,
                title: `${student.firstName || 'Student'} ${student.lastName || ''} - No lessons`,
                description: 'Student has never had a lesson recorded',
                students: [{
                    id: student.id,
                    name: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
                }],
            });
            return;
        }

        // Find most recent lesson date
        const mostRecent = lessons.reduce((latest, lesson) => {
            const date = lesson.date?.toDate?.() || new Date(lesson.date || 0);
            return date > latest ? date : latest;
        }, new Date(0));

        if (mostRecent < twoWeeksAgo) {
            const daysSince = Math.floor((new Date() - mostRecent) / (1000 * 60 * 60 * 24));
            insights.push({
                category: CATEGORIES.INACTIVE_STUDENTS,
                severity: SEVERITY.WARNING,
                title: `${student.firstName || 'Student'} ${student.lastName || ''} - Inactive`,
                description: `No lessons in ${daysSince} days`,
                students: [{
                    id: student.id,
                    name: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
                }],
            });
        }
    });

    return insights;
}

/**
 * Find students with 3+ "not passed" lessons in a row
 */
function findDecliningPerformance(students) {
    const insights = [];

    students.forEach(student => {
        const lessons = student.lessons || [];
        if (lessons.length < 3) return;

        // Sort by date (newest first)
        const sorted = [...lessons].sort((a, b) => {
            const dateA = a.date?.toDate?.() || new Date(a.date || 0);
            const dateB = b.date?.toDate?.() || new Date(b.date || 0);
            return dateB - dateA;
        });

        // Check last 3 lessons
        const recent = sorted.slice(0, 3);
        const allNotPassed = recent.every(l =>
            l.status === 'not passed' || l.status === 'notPassed' || l.memorization === 'not passed'
        );

        if (allNotPassed) {
            insights.push({
                category: CATEGORIES.DECLINING_PERFORMANCE,
                severity: SEVERITY.WARNING,
                title: `${student.firstName || 'Student'} ${student.lastName || ''} - Declining`,
                description: 'Last 3 lessons were not passed',
                students: [{
                    id: student.id,
                    name: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
                }],
            });
        }
    });

    return insights;
}

/**
 * Find students with overdue homework
 */
function findOverdueHomework(students) {
    const insights = [];
    const now = new Date();

    students.forEach(student => {
        const lessons = student.lessons || [];

        lessons.forEach(lesson => {
            if (lesson.homework &&
                lesson.homework.status !== 'completed' &&
                lesson.homework.dueDate) {

                const dueDate = lesson.homework.dueDate?.toDate?.() || new Date(lesson.homework.dueDate);

                if (dueDate < now) {
                    const daysPast = Math.floor((now - dueDate) / (1000 * 60 * 60 * 24));
                    insights.push({
                        category: CATEGORIES.OVERDUE_HOMEWORK,
                        severity: SEVERITY.WARNING,
                        title: `${student.firstName || 'Student'} ${student.lastName || ''} - Overdue HW`,
                        description: `Homework ${daysPast} day${daysPast !== 1 ? 's' : ''} overdue`,
                        students: [{
                            id: student.id,
                            name: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
                        }],
                    });
                }
            }
        });
    });

    return insights;
}

/**
 * Find students with 3+ consecutive absences
 */
function findChronicAbsenteeism(students) {
    const insights = [];

    students.forEach(student => {
        const attendance = student.attendance || {};
        const dates = Object.keys(attendance).sort().reverse(); // Most recent first

        if (dates.length < 3) return;

        // Check last 3 attendance records
        const recent = dates.slice(0, 3);
        const allAbsent = recent.every(date => attendance[date]?.status === 'absent');

        if (allAbsent) {
            insights.push({
                category: CATEGORIES.CHRONIC_ABSENTEEISM,
                severity: SEVERITY.CRITICAL,
                title: `${student.firstName || 'Student'} ${student.lastName || ''} - Chronic absence`,
                description: 'Absent for last 3 recorded days',
                students: [{
                    id: student.id,
                    name: `${student.firstName || ''} ${student.lastName || ''}`.trim(),
                }],
            });
        }
    });

    return insights;
}

/**
 * Find classes that exceed their capacity
 */
function findOverloadedClasses(classes) {
    const insights = [];

    classes.forEach(classItem => {
        const enrolled = classItem.students?.length || 0;
        const capacity = classItem.capacity || classItem.expectedStudents || 20;

        if (enrolled > capacity) {
            insights.push({
                category: CATEGORIES.OVERLOADED_CLASSES,
                severity: SEVERITY.WARNING,
                title: `${classItem.name} - Overloaded`,
                description: `${enrolled} students enrolled, capacity is ${capacity}`,
                classId: classItem.id,
            });
        }
    });

    return insights;
}

/**
 * Group insights by severity
 */
export function groupInsightsBySeverity(insights) {
    return {
        critical: insights.filter(i => i.severity === SEVERITY.CRITICAL),
        warning: insights.filter(i => i.severity === SEVERITY.WARNING),
        info: insights.filter(i => i.severity === SEVERITY.INFO),
    };
}

/**
 * Generate AI summary using Gemini
 */
export async function generateAISummary(insights) {
    if (!GEMINI_API_KEY) {
        return 'AI summary unavailable - API key not configured.';
    }

    const grouped = groupInsightsBySeverity(insights);

    const prompt = `You are an assistant for an Islamic school management app called Alrahma Academy. 
Analyze these data quality and student progress insights and provide a brief, actionable summary (2-3 sentences max).
Be professional, concise, and prioritize the most important issues.

Data:
- Critical issues: ${grouped.critical.length} (includes: duplicates, stuck students, chronic absences)
- Warnings: ${grouped.warning.length} (includes: inactive students, overdue homework, declining performance)
- Info: ${grouped.info.length} (includes: missing fields)
- Total students affected: ${new Set(insights.flatMap(i => i.students?.map(s => s.id) || [])).size}

Top issues:
${insights.slice(0, 5).map(i => `- ${i.title}: ${i.description}`).join('\n')}

Provide a brief summary focusing on what the admin should prioritize:`;

    try {
        const response = await fetch(`${GEMINI_API_URL}?key=${GEMINI_API_KEY}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{ text: prompt }]
                }],
                generationConfig: {
                    temperature: 0.7,
                    maxOutputTokens: 200,
                }
            }),
        });

        if (!response.ok) {
            throw new Error(`API error: ${response.status}`);
        }

        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

        return text || 'Unable to generate summary.';
    } catch (error) {
        console.error('Error generating AI summary:', error);
        return 'AI summary unavailable. Check your connection and try again.';
    }
}
