import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Animated, Easing, PanResponder, Platform, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import ExpandableChartCard, { Columns, useScrub } from './ExpandableChartCard';
import { weekBars, takenDays, attendanceColor } from './DashboardCharts';
import { barHeight, initials, dayAverage } from '../utils/attendanceTrend';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../theme';

// Admin view of attendance: today's bars, one per class, and the average across them.
// Slide over the bars to read each class; hold on one to open its week, as the teacher sees it.
const HOLD_MS = 2000;

const buzz = () => Haptics.selectionAsync()?.catch?.(() => {});

const status = (day, count) => {
  if (!count) return { text: 'No students', short: '–' };
  if (!day?.marked) return { text: 'Attendance not taken', short: '–' };
  return {
    text: `${day.attended} of ${day.marked} attended · ${day.late} late · ${day.absent} absent` +
      (day.marked < count ? ` · ${count - day.marked} not marked` : ''),
    short: `${day.rate}%`,
  };
};

// Readout plus a column for each day attendance was taken, the same as the teacher's chart
function Week({ week, count, grow, height, day, onDay }) {
  const { theme } = useTheme();
  const days = takenDays(week);
  // Until a day is picked, show the latest one
  const active = day === null || day >= days.length ? days.length - 1 : day;
  const scrub = useScrub(days.length, (i) => {
    if (i === active) return;
    buzz();
    onDay(i);
  });
  const shown = days[active];
  if (!shown) {
    return <Text style={[styles.meta, styles.empty, { color: theme.muted }]}>No attendance taken this week yet.</Text>;
  }
  return (
    <>
      <View style={styles.readout}>
        <Text style={[styles.meta, { color: theme.muted }]}>{shown.date}</Text>
        <Text style={[styles.value, { color: theme.ink }]}>{`${shown.rate}%`}</Text>
        <Text style={[styles.meta, { color: theme.muted }]} numberOfLines={1}>{status(shown, count).text}</Text>
      </View>
      <View {...scrub}>
        <Columns items={weekBars(days)} height={height} grow={grow} active={active} theme={theme} />
      </View>
    </>
  );
}

// One bar per class for a single day
function ClassBars({ classes, day, height, grow, selected, holding, progress, labelled }) {
  const { theme } = useTheme();
  const rates = classes.map((c) => c.week[day]).filter((d) => d?.marked).map((d) => d.rate);
  const crowded = classes.length > 10;
  return (
    <View pointerEvents="none" style={[styles.chart, { gap: crowded ? 3 : 8 }]}>
      {classes.map((item, i) => {
        const data = item.week[day];
        const lit = selected === null || selected === i;
        const barHeightPx = data?.marked ? barHeight(data.rate, rates) * height : 6;
        return (
          <View
            key={item.id}
            style={styles.column}
            accessible
            accessibilityLabel={`${item.name}, ${data?.marked ? `${data.rate}%` : 'not taken'}`}
          >
            <View style={[styles.plot, { height: height + 18 }]}>
              <Text style={[styles.barValue, { color: selected === i ? theme.ink : theme.muted }]} numberOfLines={1}>
                {crowded && selected !== i ? '' : status(data, item.count).short}
              </Text>
              <Animated.View
                style={{
                  width: '100%',
                  maxWidth: 34,
                  borderRadius: 6,
                  height: barHeightPx,
                  opacity: lit ? 1 : 0.35,
                  backgroundColor: data?.marked ? attendanceColor(data.rate) : theme.track,
                  ...(grow ? { transformOrigin: 'bottom', transform: [{ scaleY: grow.interpolate({ inputRange: [0, 1], outputRange: [0.02, 1] }) }] } : null),
                }}
              />
            </View>
            <View style={styles.holdTrack}>
              {holding === i ? (
                <Animated.View style={[styles.hold, { backgroundColor: theme.ink, width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
              ) : null}
            </View>
            {labelled ? (
              <Text style={[styles.barName, { color: selected === i ? theme.ink : theme.muted }]} numberOfLines={1}>
                {initials(item.name)}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

// Today's bars with the finger handling: slide to read, hold to open
function TodayChart({ classes, day, grow, selected, onSelect, onExpand }) {
  const [holding, setHolding] = useState(null);
  const progress = useRef(new Animated.Value(0)).current;
  const ref = useRef(null);
  const box = useRef(null);
  const timer = useRef(null);
  const current = useRef(null);
  const latest = useRef({});
  latest.current = { classes, onSelect, onExpand };

  const stop = () => {
    clearTimeout(timer.current);
    progress.stopAnimation();
    current.current = null;
    setHolding(null);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  // Starts once the line under the held bar is on screen
  useEffect(() => {
    if (holding === null) return;
    progress.setValue(0);
    Animated.timing(progress, { toValue: 1, duration: HOLD_MS, easing: Easing.linear, useNativeDriver: false }).start();
  }, [holding, progress]);

  const responder = useMemo(() => {
    const touch = (pageX) => {
      const { classes: list, onSelect: select, onExpand: expand } = latest.current;
      if (!box.current || !list.length) return;
      const index = Math.min(list.length - 1, Math.max(0, Math.floor(((pageX - box.current.left) / box.current.width) * list.length)));
      if (index === current.current) return;
      stop();
      current.current = index;
      setHolding(index);
      select(index);
      buzz();
      timer.current = setTimeout(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        expand(list[index].id);
      }, HOLD_MS);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_, gesture) => {
        const x = gesture.x0;
        ref.current?.measureInWindow((left, top, width) => {
          box.current = { left, width };
          touch(x);
        });
      },
      onPanResponderMove: (_, gesture) => touch(gesture.moveX),
      onPanResponderRelease: stop,
      onPanResponderTerminate: stop,
    });
  }, []);

  return (
    <View ref={ref} collapsable={false} style={styles.touch} {...responder.panHandlers}>
      <ClassBars classes={classes} day={day} height={170} grow={grow} selected={selected} holding={holding} progress={progress} labelled />
    </View>
  );
}

export default function ClassAttendanceCard({ classes: all = [], cardBg }) {
  const { theme } = useTheme();
  const classes = all.filter((c) => c.count);
  const today = 6; // the week always ends on today
  const [day, setDay] = useState(null); // which day of an opened class's week
  const [selected, setSelected] = useState(null);
  const [openId, setOpenId] = useState(null);
  const open = classes.find((c) => c.id === openId);
  const { average, taken } = dayAverage(classes, today);
  const date = classes[0]?.week[today]?.date || '';
  const summary = `${taken} of ${classes.length} classes have taken attendance`;

  return (
    <ExpandableChartCard
      title="Attendance today"
      popupTitle={open?.name}
      onBack={open ? () => setOpenId(null) : undefined}
      replayKey={openId}
      onOpen={() => {
        setDay(null);
        setSelected(null);
        setOpenId(null);
      }}
      cardBg={cardBg}
      header={
        classes.length ? (
          <View style={styles.headline}>
            <Text style={[styles.big, { color: theme.ink }]}>{average === null ? '–' : `${average}%`}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[styles.meta, { color: theme.ink }]}>{date}</Text>
              <Text style={[styles.meta, { color: theme.muted }]}>{summary}</Text>
            </View>
          </View>
        ) : null
      }
      bars={[]}
      cardBody={
        classes.length ? (
          <ClassBars classes={classes} day={today} height={90} selected={null} />
        ) : (
          <Text style={[styles.meta, styles.empty, { color: theme.muted }]}>No classes with students yet.</Text>
        )
      }
      renderPopup={({ grow }) => {
        if (!classes.length) {
          return <Text style={[styles.meta, styles.empty, { color: theme.muted }]}>No classes with students yet.</Text>;
        }
        if (open) {
          return <Week week={open.week} count={open.count} grow={grow} height={170} day={day} onDay={setDay} />;
        }
        const item = selected === null ? null : classes[selected];
        return (
          <>
            <View style={styles.readout}>
              <Text style={[styles.meta, { color: theme.muted }]} numberOfLines={1}>{item ? item.name : `${date} · all classes`}</Text>
              <Text style={[styles.value, { color: theme.ink }]}>
                {item ? status(item.week[today], item.count).short : average === null ? '–' : `${average}%`}
              </Text>
              <Text style={[styles.meta, { color: theme.muted }]} numberOfLines={1}>
                {item ? status(item.week[today], item.count).text : summary}
              </Text>
            </View>
            <TodayChart classes={classes} day={today} grow={grow} selected={selected} onSelect={setSelected} onExpand={(id) => { setDay(null); setOpenId(id); }} />
          </>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  readout: { height: 80, justifyContent: 'center' },
  value: { fontFamily: fonts.bold, fontSize: 30, letterSpacing: -0.8 },
  meta: { fontFamily: fonts.regular, fontSize: 13 },
  empty: { marginTop: 16 },
  headline: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  big: { fontFamily: fonts.bold, fontSize: 34, letterSpacing: -0.8 },
  touch: { paddingTop: 8, ...(Platform.OS === 'web' ? { touchAction: 'none', userSelect: 'none', cursor: 'pointer' } : null) },
  chart: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 8 },
  column: { flex: 1, alignItems: 'center' },
  plot: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end' },
  barValue: { fontFamily: fonts.semiBold, fontSize: 10, marginBottom: 4, minWidth: 30, textAlign: 'center' },
  holdTrack: { alignSelf: 'stretch', height: 3, marginTop: 3 },
  hold: { height: 3, borderRadius: 2 },
  barName: { fontFamily: fonts.semiBold, fontSize: 10, marginTop: 3, textAlign: 'center' },
});
