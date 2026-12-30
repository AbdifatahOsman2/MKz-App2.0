// Remembers when the app last saved something, so screens reload only when they need to.
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = '@data_changed_at';
let changedAt = 0;

AsyncStorage.getItem(KEY)
  .then((stored) => {
    changedAt = Math.max(changedAt, Number(stored) || 0);
  })
  .catch(() => {});

export const markDataChanged = () => {
  changedAt = Date.now();
  AsyncStorage.setItem(KEY, String(changedAt)).catch(() => {});
};

// True if something was saved after `loadedAt`
export const changedSince = (loadedAt) => changedAt > 0 && loadedAt <= changedAt;
