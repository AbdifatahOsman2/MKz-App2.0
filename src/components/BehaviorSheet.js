import { saveBehaviorScore } from '../services/behaviorScores';
import React, { useState, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { collection } from 'firebase/firestore';
import { addDoc } from '../services/firestoreWrites';
import { db } from '../services/firebase';
import { useTheme } from '../context/ThemeContext';
import { UserContext } from '../context/UserContext';
import { fonts } from '../theme';
import BehaviorHistoryPanel from './BehaviorHistoryPanel';

// Ordered to match Board 11 (Minor -> Moderate -> Major -> Custom)
export const BEHAVIOR_LEVELS = [
  {
    level: 'minor',
    label: 'Minor offense',
    borderColor: '#DDE2DE',
    activeColor: '#53605A',
    behaviors: [{ id: 'no_book', label: 'No Kitaab / Book', maxPoints: 5 }],
  },
  {
    level: 'moderate',
    label: 'Moderate offense',
    borderColor: '#8A5A00',
    activeColor: '#8A5A00',
    behaviors: [
      { id: 'using_phone', label: 'Using phone', maxPoints: 10 },
      { id: 'talking', label: 'Talking in class', maxPoints: 10 },
      { id: 'incomplete_homework', label: 'Incomplete homework', maxPoints: 10 },
      { id: 'unexcused_absent', label: 'Absent (unexcused)', maxPoints: 10 },
    ],
  },
  {
    level: 'major',
    label: 'Major offense',
    borderColor: '#A8322A',
    activeColor: '#A8322A',
    behaviors: [
      { id: 'fighting', label: 'Fighting', maxPoints: 25 },
      { id: 'disrespecting_teacher', label: 'Disrespecting teacher', maxPoints: 20 },
      { id: 'bad_language', label: 'Bad language', maxPoints: 20 },
    ],
  },
  {
    level: 'custom',
    label: 'Custom',
    borderColor: '#DDE2DE',
    activeColor: '#1F3A6E',
    behaviors: [{ id: 'other', label: 'Other', maxPoints: 25 }],
  },
];

export default function BehaviorSheet({
  visible,
  onClose,
  student,
  onSaved,
  showHistory = false,
}) {
  const { theme, isDark } = useTheme();
  const { user } = useContext(UserContext);

  const [selectedLevel, setSelectedLevel] = useState(null);
  const [selectedBehavior, setSelectedBehavior] = useState(null);
  const [maxPoints, setMaxPoints] = useState(25);
  const [pointsToDeduct, setPointsToDeduct] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  // Height of the record view, so the history view is exactly the same size
  const [cardHeight, setCardHeight] = useState(null);

  const reset = () => {
    setSelectedLevel(null);
    setSelectedBehavior(null);
    setPointsToDeduct('');
    setDescription('');
    setMaxPoints(25);
    setHistoryOpen(false);
  };

  const handleClose = () => {
    reset();
    if (onClose) onClose();
  };

  const handleSelectLevel = (cat) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedLevel(cat.level);
    // Auto-select if only one behavior in that level for faster flow
    if (cat.behaviors.length === 1) {
      setSelectedBehavior(cat.behaviors[0].id);
      setMaxPoints(cat.behaviors[0].maxPoints);
      setPointsToDeduct(String(cat.behaviors[0].maxPoints));
    } else {
      setSelectedBehavior(null);
      setPointsToDeduct('');
    }
  };

  const handleSelectBehavior = (b) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedBehavior(b.id);
    setMaxPoints(b.maxPoints);
    setPointsToDeduct(String(b.maxPoints));
  };

  const adjustPoints = (delta) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const cur = parseInt(pointsToDeduct, 10) || 0;
    const next = Math.min(maxPoints, Math.max(1, cur + delta));
    setPointsToDeduct(String(next));
  };

  const handleSubmit = async () => {
    if (!student?.id) return;
    if (!selectedLevel) {
      Alert.alert('Choose a level', 'Please select a behavior offense level.');
      return;
    }
    const category = BEHAVIOR_LEVELS.find((c) => c.level === selectedLevel);
    const behavior =
      category?.behaviors.find((b) => b.id === selectedBehavior) || category?.behaviors[0];

    if (!behavior) {
      Alert.alert('Choose behavior', 'Please pick the specific behavior.');
      return;
    }

    const pts = parseInt(pointsToDeduct, 10) || behavior.maxPoints;
    if (pts <= 0 || pts > maxPoints) {
      Alert.alert('Invalid points', `Enter points between 1 and ${maxPoints}.`);
      return;
    }

    try {
      setSubmitting(true);
      const now = new Date();
      const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

      await addDoc(collection(db, 'behaviorIncidents'), {
        studentId: student.id,
        level: selectedLevel,
        levelLabel: category.label,
        behaviorId: behavior.id,
        behaviorLabel: behavior.label,
        category: selectedLevel,
        categoryLabel: behavior.label,
        pointsDeducted: pts,
        maxPoints: behavior.maxPoints,
        description: description.trim() || behavior.label,
        createdAt: now.toISOString(),
        month: monthKey,
        teacherName: user?.name || user?.email || 'Teacher',
      });

      const { newScore, newStatus } = await saveBehaviorScore(student.id);

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      reset();
      if (onSaved) onSaved({ newScore, newStatus });
      if (onClose) onClose();
    } catch (err) {
      console.error('Error recording behavior:', err);
      Alert.alert('Error', 'Could not save behavior record. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const studentName =
    student?.name || `${student?.firstName || ''} ${student?.lastName || ''}`.trim() || 'Student';
  const activeCategory = BEHAVIOR_LEVELS.find((c) => c.level === selectedLevel);
  const inputBg = isDark ? theme.background : '#F5F6FA';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={historyOpen ? () => setHistoryOpen(false) : handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <TouchableWithoutFeedback onPress={handleClose}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>

        <View
          style={[styles.sheet, { backgroundColor: theme.card }, historyOpen && { height: cardHeight }]}
          onLayout={(e) => {
            if (!historyOpen) setCardHeight(e.nativeEvent.layout.height);
          }}
        >
          {historyOpen ? (
            <BehaviorHistoryPanel
              studentId={student?.id}
              studentName={studentName}
              onBack={() => setHistoryOpen(false)}
              onClose={handleClose}
            />
          ) : (
            <>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.ink }]}>Record behavior</Text>
              <Text style={[styles.subtitle, { color: theme.muted }]}>
                {studentName} · choose a level
              </Text>
            </View>
            {showHistory ? (
              <TouchableOpacity
                onPress={() => setHistoryOpen(true)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={[styles.historyLink, { color: theme.navy }]}>History</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollBody}
          >
            {/* 4 level buttons matching Board 11 */}
            {BEHAVIOR_LEVELS.map((cat) => {
              const selected = selectedLevel === cat.level;
              const borderCol = selected
                ? cat.activeColor
                : isDark
                ? theme.border
                : cat.borderColor;
              return (
                <TouchableOpacity
                  key={cat.level}
                  activeOpacity={0.8}
                  onPress={() => handleSelectLevel(cat)}
                  style={[
                    styles.levelBtn,
                    {
                      backgroundColor: selected
                        ? isDark
                          ? cat.activeColor + '28'
                          : cat.activeColor + '12'
                        : inputBg,
                      borderColor: borderCol,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.levelBtnText,
                      { color: selected ? (isDark ? '#FFFFFF' : cat.activeColor) : theme.ink },
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              );
            })}

            {/* Specific behavior options once a level is chosen */}
            {activeCategory && activeCategory.behaviors.length > 1 ? (
              <View style={styles.subGroup}>
                <Text style={[styles.subLabel, { color: theme.muted }]}>Specific behavior</Text>
                <View style={styles.chipsWrap}>
                  {activeCategory.behaviors.map((b) => {
                    const active = selectedBehavior === b.id;
                    return (
                      <TouchableOpacity
                        key={b.id}
                        activeOpacity={0.8}
                        onPress={() => handleSelectBehavior(b)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? theme.navy : inputBg,
                            borderColor: active ? theme.navy : theme.track,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? '#FFFFFF' : theme.ink },
                          ]}
                        >
                          {b.label} (−{b.maxPoints})
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Points stepper + optional note once behavior is selected */}
            {selectedBehavior ? (
              <View style={styles.subGroup}>
                <View style={styles.pointsRow}>
                  <Text style={[styles.subLabel, { color: theme.muted }]}>
                    Points deducted (max {maxPoints})
                  </Text>
                  <View style={styles.stepper}>
                    <TouchableOpacity
                      onPress={() => adjustPoints(-1)}
                      style={[styles.stepBtn, { backgroundColor: inputBg }]}
                    >
                      <Text style={[styles.stepBtnText, { color: theme.ink }]}>−</Text>
                    </TouchableOpacity>
                    <Text style={[styles.pointsVal, { color: theme.ink }]}>
                      {pointsToDeduct || 0}
                    </Text>
                    <TouchableOpacity
                      onPress={() => adjustPoints(1)}
                      style={[styles.stepBtn, { backgroundColor: inputBg }]}
                    >
                      <Text style={[styles.stepBtnText, { color: theme.ink }]}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <TextInput
                  style={[
                    styles.noteInput,
                    {
                      backgroundColor: inputBg,
                      borderColor: theme.track,
                      color: theme.ink,
                    },
                  ]}
                  placeholder="Optional note (what happened?)"
                  placeholderTextColor={theme.muted}
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  textAlignVertical="top"
                />
              </View>
            ) : null}
          </ScrollView>

          {/* Footer Cancel + Submit pills (Board 11) */}
          <View style={styles.footerRow}>
            <TouchableOpacity
              onPress={handleClose}
              disabled={submitting}
              activeOpacity={0.8}
              style={[styles.footerBtn, { backgroundColor: inputBg }]}
            >
              <Text style={[styles.footerBtnText, { color: theme.ink }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={submitting}
              activeOpacity={0.85}
              style={[
                styles.footerBtn,
                { backgroundColor: theme.navy, opacity: submitting ? 0.7 : 1 },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={[styles.footerBtnText, { color: '#FFFFFF' }]}>Submit</Text>
              )}
            </TouchableOpacity>
          </View>
          </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(10,14,24,0.6)',
  },
  sheet: {
    borderRadius: 28,
    padding: 20,
    maxHeight: '88%',
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 22,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 13,
    marginTop: 2,
  },
  historyLink: {
    fontFamily: fonts.bold,
    fontSize: 14,
  },
  scrollBody: {
    gap: 10,
    paddingVertical: 4,
  },
  levelBtn: {
    minHeight: 56,
    borderRadius: 16,
    borderWidth: 2,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  levelBtnText: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  subGroup: {
    gap: 8,
    marginTop: 4,
  },
  subLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  pointsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontFamily: fonts.bold,
    fontSize: 20,
    lineHeight: 22,
  },
  pointsVal: {
    fontFamily: fonts.bold,
    fontSize: 18,
    minWidth: 26,
    textAlign: 'center',
  },
  noteInput: {
    minHeight: 74,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.regular,
    fontSize: 14,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  footerBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerBtnText: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
});
