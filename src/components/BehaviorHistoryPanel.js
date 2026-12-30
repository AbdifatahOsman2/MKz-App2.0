import React, { useEffect, useState } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { ChevronLeft, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../services/firebase';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../theme';

// A student's behavior records, shown inside the Record behavior pop-up
export default function BehaviorHistoryPanel({ studentId, studentName, onBack, onClose }) {
  const { theme, isDark } = useTheme();
  const { t } = useTranslation();
  const [incidents, setIncidents] = useState(null);
  const [failed, setFailed] = useState(false);
  const rowBg = isDark ? theme.background : '#F5F6FA';

  useEffect(() => {
    let active = true;
    getDocs(query(collection(db, 'behaviorIncidents'), where('studentId', '==', studentId)))
      .then((snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        if (active) setIncidents(list);
      })
      .catch((err) => {
        console.error('Error loading behavior history:', err);
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [studentId]);

  const renderBody = () => {
    if (failed) {
      return <Text style={[styles.message, { color: theme.muted }]}>Could not load the history. Please try again.</Text>;
    }
    if (!incidents) return <ActivityIndicator color={theme.navy} />;
    if (!incidents.length) {
      return (
        <View style={styles.empty}>
          <Image source={require('../../assets/excellent.png')} style={styles.plant} resizeMode="contain" />
          <Text style={[styles.emptyTitle, { color: theme.ink }]}>{t('childView.excellent')} Behavior!</Text>
          <Text style={[styles.message, { color: theme.muted }]}>No incidents recorded. Keep up the great work!</Text>
        </View>
      );
    }
    return incidents.map((item) => {
      const label = item.behaviorLabel || item.categoryLabel || item.category;
      return (
        <View key={item.id} style={[styles.row, { backgroundColor: rowBg }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, { color: theme.ink }]}>{label}</Text>
            {item.description && item.description !== label ? (
              <Text style={[styles.meta, { color: theme.muted }]}>{item.description}</Text>
            ) : null}
            <Text style={[styles.meta, { color: theme.muted }]}>
              {new Date(item.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </Text>
          </View>
          <Text style={[styles.points, { color: theme.red }]}>−{item.pointsDeducted || 0} pts</Text>
        </View>
      );
    });
  };

  return (
    <>
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Back" onPress={onBack} style={[styles.circle, { backgroundColor: rowBg }]}>
          <ChevronLeft size={20} color={theme.ink} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.ink }]}>History</Text>
          <Text style={[styles.meta, { color: theme.muted }]}>{studentName}</Text>
        </View>
        <TouchableOpacity accessibilityLabel="Close" onPress={onClose} style={[styles.circle, { backgroundColor: rowBg }]}>
          <X size={20} color={theme.ink} />
        </TouchableOpacity>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {renderBody()}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  circle: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.bold, fontSize: 22, letterSpacing: -0.5 },
  meta: { fontFamily: fonts.regular, fontSize: 13, marginTop: 2 },
  body: { flexGrow: 1, justifyContent: 'flex-start', gap: 8 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  plant: { width: '100%', height: undefined, aspectRatio: 2816 / 1536, marginBottom: 12 },
  emptyTitle: { fontFamily: fonts.bold, fontSize: 22, marginBottom: 6 },
  message: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, padding: 14 },
  rowTitle: { fontFamily: fonts.semiBold, fontSize: 15 },
  points: { fontFamily: fonts.bold, fontSize: 13 },
});
