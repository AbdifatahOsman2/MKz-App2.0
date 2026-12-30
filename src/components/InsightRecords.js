import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { collectInsights, CATEGORY_META, CATEGORIES, SEVERITY } from '../services/insightsService.js';
import { fonts } from '../theme';

const HIDDEN = [CATEGORIES.INACTIVE_STUDENTS, CATEGORIES.OVERDUE_HOMEWORK];
const ORDER = [SEVERITY.CRITICAL, SEVERITY.WARNING, SEVERITY.INFO];
const MAX_ROWS = 25;

// Records that need a person to look. Worked out on the device; nothing here goes to the AI.
export default function InsightRecords({ onOpen }) {
  const { theme } = useTheme();
  const [records, setRecords] = useState([]);
  const [open, setOpen] = useState(null);

  useEffect(() => {
    let current = true;
    collectInsights().then((found) => current && setRecords(found));
    return () => {
      current = false;
    };
  }, []);

  const colors = { [SEVERITY.CRITICAL]: theme.red, [SEVERITY.WARNING]: theme.amber, [SEVERITY.INFO]: theme.muted };
  const groups = Object.keys(CATEGORY_META)
    .filter((key) => !HIDDEN.includes(key))
    .map((key) => ({ key, ...CATEGORY_META[key], items: records.filter((r) => r.category === key) }))
    .filter((g) => g.items.length)
    .sort((a, b) => ORDER.indexOf(a.severity) - ORDER.indexOf(b.severity));

  if (!groups.length) return null;

  return (
    <View style={[styles.card, { backgroundColor: theme.card }]}>
      <Text style={[styles.heading, { color: theme.ink }]}>Records to check</Text>
      {groups.map((group) => {
        const expanded = open === group.key;
        const Arrow = expanded ? ChevronUp : ChevronDown;
        return (
          <View key={group.key}>
            <TouchableOpacity
              onPress={() => setOpen(expanded ? null : group.key)}
              style={styles.row}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
            >
              <View style={[styles.bullet, { backgroundColor: colors[group.severity] }]} />
              <Text style={[styles.name, { color: theme.ink }]}>{group.label}</Text>
              <Text style={[styles.count, { color: colors[group.severity] }]}>{group.items.length}</Text>
              <Arrow size={16} color={theme.muted} />
            </TouchableOpacity>
            {expanded ? (
              <View style={styles.list}>
                {group.items.slice(0, MAX_ROWS).map((record, i) => (
                  <TouchableOpacity key={i} onPress={() => onOpen(record)} style={styles.item}>
                    <Text style={[styles.dash, { color: colors[group.severity] }]}>•</Text>
                    <Text style={[styles.text, { color: theme.ink }]}>
                      {record.title}
                      <Text style={{ color: theme.muted }}> · {record.description}</Text>
                    </Text>
                  </TouchableOpacity>
                ))}
                {group.items.length > MAX_ROWS ? (
                  <Text style={[styles.text, { color: theme.muted }]}>and {group.items.length - MAX_ROWS} more</Text>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, padding: 16 },
  heading: { fontFamily: fonts.bold, fontSize: 15, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  bullet: { width: 8, height: 8, borderRadius: 4 },
  name: { flex: 1, fontFamily: fonts.semiBold, fontSize: 14 },
  count: { fontFamily: fonts.bold, fontSize: 14 },
  list: { paddingLeft: 18, paddingBottom: 6, gap: 8 },
  item: { flexDirection: 'row', gap: 8 },
  dash: { fontSize: 13, lineHeight: 18 },
  text: { flex: 1, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
});
