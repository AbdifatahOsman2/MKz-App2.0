import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  Modal,
  Animated,
  Easing,
  PanResponder,
  Platform,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useWindowDimensions,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { X, ChevronLeft } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../theme';

const NATIVE = Platform.OS !== 'web';

// Shown in grey when there is nothing to chart yet, so it can't be mistaken for real data
const PLACEHOLDER = Array.from({ length: 33 }, (_, i) => 0.55 + 0.2 * Math.sin(i / 4));

function Bars({ bars, height, grow, active, emptyColor }) {
  const list = bars.length ? bars : PLACEHOLDER.map((h) => ({ h, color: emptyColor }));
  return (
    <View pointerEvents="none" style={[styles.bars, { height, gap: list.length > 60 ? 1 : 2.5 }]}>
      {list.map((bar, i) => {
        // Each bar starts a little after the one before it
        const start = (i / list.length) * 0.6;
        return (
          <Animated.View
            key={i}
            style={[
              styles.bar,
              {
                height: Math.max(3, bar.h * height),
                backgroundColor: bar.color,
                opacity: active === null || bar.point === active ? 1 : 0.28,
              },
              grow && {
                transformOrigin: 'bottom',
                transform: [
                  {
                    scaleY: grow.interpolate({
                      inputRange: [0, start, start + 0.4, 1],
                      outputRange: [0.02, 0.02, 1, 1],
                    }),
                  },
                ],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

// One group of thin bars per day, with the value above and the day below
export function Columns({ items, height, grow, active, theme }) {
  return (
    <View pointerEvents="none" style={styles.columns}>
      {items.map((item, i) => {
        const selected = active === i;
        const barsHeight = Math.max(4, item.h * height);
        return (
          <View key={i} style={styles.column}>
            <View style={[styles.columnPlot, { height: height + 18 }]}>
              <Text style={[styles.columnValue, { color: selected ? theme.ink : theme.muted }]} numberOfLines={1}>
                {item.value}
              </Text>
              <Animated.View
                style={[
                  styles.cluster,
                  { height: barsHeight, opacity: active === null || selected ? 1 : 0.35 },
                  grow && {
                    transformOrigin: 'bottom',
                    transform: [
                      {
                        scaleY: grow.interpolate({
                          inputRange: [0, i * 0.08, i * 0.08 + 0.45, 1],
                          outputRange: [0.02, 0.02, 1, 1],
                        }),
                      },
                    ],
                  },
                ]}
              >
                {[0, 1, 2, 3].map((n) => (
                  <View key={n} style={[styles.bar, { height: barsHeight, backgroundColor: item.color }]} />
                ))}
              </Animated.View>
            </View>
            <View style={[styles.dayPill, selected && { backgroundColor: theme.navy }]}>
              <Text style={[styles.label, { color: selected ? '#FFFFFF' : theme.muted }]}>{item.label}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const COLUMN_MAX = 56;
const COLUMN_GAP = 8;

// Where a centred row of `count` columns actually sits inside `box`
const centred = (box, count) => {
  const width = Math.min(box.width, count * (COLUMN_MAX + COLUMN_GAP));
  return { left: box.left + (box.width - width) / 2, width };
};

// Finger position on a row of `count` equal slots: slide across to select one
export function useScrub(count, onSelect) {
  const ref = useRef(null);
  const latest = useRef({});
  latest.current = { count, onSelect };
  const box = useRef(null);
  const responder = useMemo(() => {
    const pick = (pageX) => {
      const { count: n, onSelect: select } = latest.current;
      if (!box.current || !n) return;
      const { left, width } = centred(box.current, n);
      select(Math.min(n - 1, Math.max(0, Math.floor(((pageX - left) / width) * n))));
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_, gesture) => {
        ref.current?.measureInWindow((left, top, width) => {
          box.current = { left, width };
          pick(gesture.x0);
        });
      },
      onPanResponderMove: (_, gesture) => pick(gesture.moveX),
    });
  }, []);
  return { ref, collapsable: false, style: scrubStyle, ...responder.panHandlers };
}

function Labels({ labels, color }) {
  if (!labels?.length) return null;
  return (
    <View style={styles.labels}>
      {labels.map((label, i) => (
        <Text key={`${label}-${i}`} style={[styles.label, { color }]}>
          {label}
        </Text>
      ))}
    </View>
  );
}

/**
 * A chart card that lifts off the screen into a centred pop-up when tapped.
 * In the pop-up the bars grow in, and sliding a finger across them reads out each point.
 *
 * bars:    [{ h: 0..1, color, point }]  `point` is the index into `points`
 *          with `columns`, one entry per day: [{ h, color, point, label, value }]
 * renderPopup: ({ grow }) => replaces the readout and chart inside the pop-up
 * popupTitle, onBack: for a second page inside the pop-up
 * replayKey: change it to run the grow-in animation again
 * footer:  extra content on the closed card
 * cardBody: replaces the chart on the closed card
 * initialPoint: point already selected when the pop-up opens, which shows it can be explored
 * points:  [{ title, value, detail }]
 * summary: { title, value, detail }     shown before the chart is touched
 */
export default function ExpandableChartCard({
  title,
  cardBg,
  header,
  bars,
  labels,
  points,
  summary,
  emptyText,
  columns = false,
  initialPoint = null,
  footer,
  cardBody,
  onOpen,
  renderPopup,
  popupTitle,
  onBack,
  replayKey,
}) {
  const { theme } = useTheme();
  const { width, height } = useWindowDimensions();
  const [origin, setOrigin] = useState(null); // where the card was when tapped; null = closed
  const [active, setActive] = useState(null);
  const open = useRef(new Animated.Value(0)).current;
  const grow = useRef(new Animated.Value(0)).current;
  const cardRef = useRef(null);
  const chartRef = useRef(null);
  const geometry = useRef(null);
  const barsRef = useRef(bars);
  const activeRef = useRef(null);
  barsRef.current = bars;
  const columnsRef = useRef(columns);
  columnsRef.current = columns;

  const popupWidth = Math.min(width - 32, 460);

  const show = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    cardRef.current?.measureInWindow((x, y, w, h) => {
      open.setValue(0);
      grow.setValue(0);
      activeRef.current = initialPoint;
      setActive(initialPoint);
      onOpen?.();
      setOrigin({ y: y + h / 2, w });
    });
  };

  const hide = () => {
    Animated.timing(open, {
      toValue: 0,
      duration: 220,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: NATIVE,
    }).start(() => setOrigin(null));
  };

  const isOpen = origin !== null;
  useEffect(() => {
    if (!isOpen) return undefined;
    const animation = Animated.parallel([
      Animated.spring(open, { toValue: 1, friction: 7, tension: 55, useNativeDriver: NATIVE }),
      Animated.timing(grow, {
        toValue: 1,
        duration: 1000,
        delay: 160,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: NATIVE,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [isOpen, open, grow]);

  const replayed = useRef(replayKey);
  useEffect(() => {
    if (replayed.current === replayKey) return;
    replayed.current = replayKey;
    grow.setValue(0);
    Animated.timing(grow, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [replayKey, grow]);

  const scrub = useMemo(() => {
    const select = (pageX) => {
      const list = barsRef.current;
      const box = geometry.current;
      if (!box || !list.length) return;
      const { left, width: w } = columnsRef.current ? centred(box, list.length) : box;
      const index = Math.min(list.length - 1, Math.max(0, Math.floor(((pageX - left) / w) * list.length)));
      const point = list[index].point;
      if (point === activeRef.current) return;
      activeRef.current = point;
      setActive(point);
      Haptics.selectionAsync()?.catch?.(() => {});
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_, gesture) => {
        chartRef.current?.measureInWindow((left, top, w) => {
          geometry.current = { left, width: w };
          select(gesture.x0);
        });
      },
      onPanResponderMove: (_, gesture) => select(gesture.moveX),
    });
  }, []);

  const shown = (active !== null && points[active]) || summary;

  return (
    <>
      <TouchableOpacity activeOpacity={0.9} onPress={show} accessibilityRole="button" accessibilityHint="Opens a larger chart">
        <View
          ref={cardRef}
          collapsable={false}
          style={[styles.card, { backgroundColor: cardBg, opacity: isOpen ? 0 : 1 }]}
        >
          <Text style={[styles.cardTitle, { color: theme.ink }]}>{title}</Text>
          {header}
          {cardBody ? (
            cardBody
          ) : columns ? (
            <Columns items={bars} height={96} active={null} theme={theme} />
          ) : (
            <>
              <Bars bars={bars} height={96} active={null} emptyColor={theme.track} />
              <Labels labels={labels} color={theme.muted} />
            </>
          )}
          {footer}
        </View>
      </TouchableOpacity>

      <Modal visible={isOpen} transparent animationType="none" statusBarTranslucent onRequestClose={onBack || hide}>
        {isOpen ? (
          <View style={styles.overlay}>
            <TouchableWithoutFeedback onPress={hide}>
              <Animated.View
                style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: open.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }) }]}
              />
            </TouchableWithoutFeedback>
            <Animated.View
              style={[
                styles.popup,
                { width: popupWidth, backgroundColor: theme.card },
                {
                  opacity: open.interpolate({ inputRange: [0, 0.3], outputRange: [0.4, 1], extrapolate: 'clamp' }),
                  transform: [
                    { translateY: open.interpolate({ inputRange: [0, 1], outputRange: [origin.y - height / 2, 0] }) },
                    { scale: open.interpolate({ inputRange: [0, 1], outputRange: [Math.min(1, origin.w / popupWidth) * 0.92, 1] }) },
                  ],
                },
              ]}
            >
              <View style={styles.popupHeader}>
                {onBack ? (
                  <TouchableOpacity accessibilityLabel="Back" onPress={onBack} style={[styles.close, { backgroundColor: theme.background }]}>
                    <ChevronLeft size={20} color={theme.ink} />
                  </TouchableOpacity>
                ) : null}
                <Text style={[styles.popupTitle, { color: theme.ink }]} numberOfLines={1}>{popupTitle || title}</Text>
                <TouchableOpacity accessibilityLabel="Close" onPress={hide} style={[styles.close, { backgroundColor: theme.background }]}>
                  <X size={20} color={theme.ink} />
                </TouchableOpacity>
              </View>

              {renderPopup ? (
                renderPopup({ grow })
              ) : (
                <>
                  <View style={styles.readout}>
                    {bars.length && shown ? (
                      <>
                        <Text style={[styles.meta, { color: theme.muted }]}>{shown.title}</Text>
                        <Text style={[styles.value, { color: theme.ink }]}>{shown.value}</Text>
                        <Text style={[styles.meta, { color: theme.muted }]}>{shown.detail}</Text>
                      </>
                    ) : (
                      <Text style={[styles.empty, { color: theme.muted }]}>{emptyText}</Text>
                    )}
                  </View>

                  <View ref={chartRef} collapsable={false} style={styles.touchArea} {...scrub.panHandlers}>
                    {columns ? (
                      <Columns items={bars} height={170} grow={grow} active={active} theme={theme} />
                    ) : (
                      <Bars bars={bars} height={170} grow={grow} active={active} emptyColor={theme.track} />
                    )}
                  </View>
                  {columns ? null : <Labels labels={labels} color={theme.muted} />}
                </>
              )}
            </Animated.View>
          </View>
        ) : null}
      </Modal>
    </>
  );
}

const scrubStyle = { paddingTop: 4, ...(Platform.OS === 'web' ? { touchAction: 'none', userSelect: 'none', cursor: 'pointer' } : null) };

const styles = StyleSheet.create({
  card: { borderRadius: 22, padding: 16 },
  cardTitle: { fontFamily: fonts.bold, fontSize: 17 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 10 },
  bar: { flex: 1, borderRadius: 2 },
  labels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  label: { fontFamily: fonts.regular, fontSize: 12 },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  backdrop: { backgroundColor: 'rgba(10,14,24,0.6)' },
  popup: { borderRadius: 28, padding: 20 },
  popupHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  popupTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 22, letterSpacing: -0.5 },
  close: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  // Fixed height so the chart does not jump while sliding
  readout: { height: 92, justifyContent: 'center' },
  value: { fontFamily: fonts.bold, fontSize: 34, letterSpacing: -0.8 },
  meta: { fontFamily: fonts.regular, fontSize: 13 },
  empty: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  touchArea: { paddingTop: 4, ...(Platform.OS === 'web' ? { touchAction: 'none', userSelect: 'none', cursor: 'pointer' } : null) },
  columns: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 8 },
  column: { flex: 1, maxWidth: 56, alignItems: 'center' },
  columnPlot: { alignSelf: 'stretch', justifyContent: 'flex-end' },
  columnValue: { fontFamily: fonts.semiBold, fontSize: 11, textAlign: 'center', marginBottom: 4 },
  cluster: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  dayPill: { marginTop: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999 },
});
