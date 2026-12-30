import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Sparkles, RefreshCw } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { askGemini, hasGeminiKey } from '../services/gemini';
import { REPORT_SCHEMA, reportPrompt, cleanReport } from '../utils/snapshot';
import { readCacheStale, writeCache } from '../utils/cacheUtils';
import { fonts } from '../theme';

// Numbers inside a sentence are picked out in bold
function Highlighted({ text, style }) {
  return (
    <Text style={style}>
      {text.split(/(\d+(?:\.\d+)?%?)/g).map((part, i) =>
        i % 2 ? <Text key={i} style={{ fontFamily: fonts.bold }}>{part}</Text> : part
      )}
    </Text>
  );
}

/**
 * One colour-coded paragraph from the AI about the week's figures.
 * load:     async () => snapshot from buildSnapshot()
 * scope:    cache name, so the AI is only asked again when the figures change
 * refreshKey: change it to ask again
 */
export default function InsightsReport({ load, scope, audience, refreshKey = 0 }) {
  const { theme, isDark } = useTheme();
  const [report, setReport] = useState(null);
  const [state, setState] = useState('loading'); // loading | writing | ready | error | empty | nokey
  const [again, setAgain] = useState(0);
  const run = useRef(0);
  const asked = useRef({ refreshKey, again: 0 });

  useEffect(() => {
    const id = ++run.current;
    const current = () => id === run.current;
    const force = asked.current.refreshKey !== refreshKey || asked.current.again !== again;
    asked.current = { refreshKey, again };

    (async () => {
      try {
        setState('loading');
        const figures = await load();
        if (!current()) return;
        if (!figures.students) return setState('empty');
        if (!hasGeminiKey()) return setState('nokey');

        const cacheKey = `@ai_insights_cache_${scope}`;
        const signature = JSON.stringify(figures);
        const saved = (await readCacheStale(cacheKey))?.data;
        if (!force && saved?.signature === signature && saved.report?.summary) {
          setReport(saved.report);
          return setState('ready');
        }
        setState('writing');
        const fresh = cleanReport(await askGemini(reportPrompt(figures, audience), REPORT_SCHEMA));
        await writeCache(cacheKey, { signature, report: fresh });
        if (!current()) return;
        setReport(fresh);
        setState('ready');
      } catch (error) {
        console.warn('AI insights:', error?.message);
        if (current()) setState('error');
      }
    })();
    return () => {
      run.current += 1;
    };
  }, [refreshKey, again]);

  const blue = isDark ? '#9FB0D6' : theme.navy;
  const colors = { good: theme.green, attention: theme.amber, neutral: blue };
  const message = {
    loading: 'Gathering this week’s figures…',
    writing: 'Writing your summary…',
    empty: 'Add students to see insights here.',
    nokey: 'The AI summary is not set up in this version of the app.',
    error: 'The AI summary could not be written just now.',
  }[state];

  return (
    <View style={[styles.card, { backgroundColor: theme.card }]}>
      <View style={styles.row}>
        <Sparkles size={16} color={theme.amber} />
        <Text style={[styles.label, { color: theme.amber }]}>AI summary</Text>
        {state === 'loading' || state === 'writing' ? <ActivityIndicator size="small" color={blue} /> : null}
      </View>

      {state === 'ready' && report ? (
        <Text style={[styles.paragraph, { color: theme.ink }]}>
          {report.summary.map((sentence, i) => (
            <Highlighted key={i} text={`${sentence.text} `} style={{ color: colors[sentence.tone] }} />
          ))}
        </Text>
      ) : (
        <Text style={[styles.waiting, { color: theme.muted }]}>{message}</Text>
      )}

      {state === 'ready' || state === 'error' ? (
        <TouchableOpacity onPress={() => setAgain((n) => n + 1)} accessibilityRole="button" style={styles.again}>
          <RefreshCw size={13} color={blue} />
          <Text style={[styles.againText, { color: blue }]}>{state === 'error' ? 'Try again' : 'Write a new summary'}</Text>
        </TouchableOpacity>
      ) : null}
      {state === 'ready' ? (
        <Text style={[styles.note, { color: theme.muted }]}>Written by AI from totals and class names. No student names are sent.</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, padding: 16, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { flex: 1, fontFamily: fonts.bold, fontSize: 13 },
  paragraph: { fontFamily: fonts.semiBold, fontSize: 16, lineHeight: 25 },
  waiting: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21 },
  again: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4 },
  againText: { fontFamily: fonts.bold, fontSize: 13 },
  note: { fontFamily: fonts.regular, fontSize: 11 },
});
