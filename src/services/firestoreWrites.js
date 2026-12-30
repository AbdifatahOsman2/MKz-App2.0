// Firestore writes that also tell the app its saved copies are out of date.
// Import writes from here, not from 'firebase/firestore'.
import * as firestore from 'firebase/firestore';
import { markDataChanged } from '../utils/dataChanges';

// Marked when the write finishes, whether or not it succeeded
const tracked = (write) => (...args) => write(...args).finally(markDataChanged);

export const addDoc = tracked(firestore.addDoc);
export const setDoc = tracked(firestore.setDoc);
export const updateDoc = tracked(firestore.updateDoc);
export const deleteDoc = tracked(firestore.deleteDoc);

export const writeBatch = (db) => {
  const batch = firestore.writeBatch(db);
  const commit = batch.commit.bind(batch);
  batch.commit = () => commit().finally(markDataChanged);
  return batch;
};
