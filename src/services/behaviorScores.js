// Reads behavior records and puts the real score on each student.
// The score saved on a student record can be out of date, so screens use this instead.
import { collection, query, where, getDocs, doc } from 'firebase/firestore';
import { updateDoc } from './firestoreWrites';
import { db } from './firebase';
import { applyScores } from '../utils/behavior';

const BATCH = 30; // most ids Firestore accepts in one 'in' query

export const withBehaviorScores = async (students) => {
  const ids = students.map((s) => s.id);
  const reads = [];
  for (let i = 0; i < ids.length; i += BATCH) {
    reads.push(getDocs(query(collection(db, 'behaviorIncidents'), where('studentId', 'in', ids.slice(i, i + BATCH)))));
  }
  const snaps = await Promise.all(reads);
  return applyScores(students, snaps.flatMap((snap) => snap.docs.map((d) => d.data())));
};

// Call after adding a record, so the saved score matches
export const saveBehaviorScore = async (studentId) => {
  const [{ behaviorScore, behaviorStatus }] = await withBehaviorScores([{ id: studentId }]);
  await updateDoc(doc(db, 'students', studentId), { behaviorScore, behaviorStatus });
  return { newScore: behaviorScore, newStatus: behaviorStatus };
};
