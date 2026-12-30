import React, { useEffect, useRef, useMemo } from 'react';
import { View, Animated, StyleSheet, Dimensions, Easing } from 'react-native';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

const CONFETTI_COLORS = [
  '#1F3A6E', // Alrahma navy
  '#F2C14E', // Gold bright
  '#1E6B43', // Emerald green
  '#72DC6A', // Bright green
  '#E8B93F', // Gold
  '#F29A8E', // Warm coral
  '#60A5FA', // Sky blue
];

const PIECE_COUNT = 38;

export default function ConfettiBurst({ visible, onComplete, originY = SCREEN_H * 0.42 }) {
  const progress = useRef(new Animated.Value(0)).current;

  const pieces = useMemo(() => {
    return Array.from({ length: PIECE_COUNT }).map((_, i) => {
      const angle = (Math.PI * 2 * i) / PIECE_COUNT + (Math.random() - 0.5) * 0.4;
      const spread = 85 + Math.random() * 175;
      const tx = Math.cos(angle) * spread;
      const tyUp = -Math.abs(Math.sin(angle) * spread) - 60 - Math.random() * 110;
      const tyDown = 260 + Math.random() * 200;
      const rot = (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540);
      const isCircle = i % 5 === 0;
      const w = isCircle ? 8 : 7 + Math.random() * 6;
      const h = isCircle ? 8 : 11 + Math.random() * 7;
      const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      return { tx, tyUp, tyDown, rot, w, h, color, isCircle };
    });
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 1350,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && onComplete) onComplete();
    });
  }, [visible]);

  if (!visible) return null;

  return (
    <View pointerEvents="none" style={styles.overlay}>
      {pieces.map((p, idx) => {
        const translateX = progress.interpolate({
          inputRange: [0, 0.4, 1],
          outputRange: [0, p.tx * 0.72, p.tx],
        });
        const translateY = progress.interpolate({
          inputRange: [0, 0.35, 1],
          outputRange: [0, p.tyUp, p.tyDown],
        });
        const rotate = progress.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', `${p.rot}deg`],
        });
        const opacity = progress.interpolate({
          inputRange: [0, 0.12, 0.75, 1],
          outputRange: [0, 1, 1, 0],
        });
        const scale = progress.interpolate({
          inputRange: [0, 0.18, 1],
          outputRange: [0.3, 1.15, 0.7],
        });

        return (
          <Animated.View
            key={idx}
            style={[
              styles.piece,
              {
                left: SCREEN_W / 2 - p.w / 2,
                top: originY,
                width: p.w,
                height: p.h,
                borderRadius: p.isCircle ? p.w / 2 : 2,
                backgroundColor: p.color,
                opacity,
                transform: [{ translateX }, { translateY }, { rotate }, { scale }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    elevation: 9999,
  },
  piece: {
    position: 'absolute',
  },
});
