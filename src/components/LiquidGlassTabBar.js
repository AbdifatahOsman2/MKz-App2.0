import React from 'react';
import { View, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { SymbolView } from 'expo-symbols';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';

const LiquidGlassTabBar = ({ state, descriptors, navigation }) => {
  const insets = useSafeAreaInsets();
  const { isDark, theme } = useTheme();

  const handleTabPress = (route, isFocused) => {
    // Trigger haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });

    if (!isFocused && !event.defaultPrevented) {
      navigation.navigate(route.name);
    }
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom + 16 }]}>
      <BlurView
        intensity={80}
        tint={isDark ? 'systemUltraThinMaterialDark' : 'systemUltraThinMaterialLight'}
        style={styles.blurContainer}
      >
        <View style={[styles.innerBorder, { borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.3)' }]}>
          <View style={styles.tabBar}>
            {state.routes.map((route, index) => {
              const { options } = descriptors[route.key];
              const isFocused = state.index === index;

              const iconName = options.tabBarIcon?.name || 'house';

              return (
                <TouchableOpacity
                  key={route.key}
                  accessibilityRole="button"
                  accessibilityState={isFocused ? { selected: true } : {}}
                  accessibilityLabel={options.tabBarAccessibilityLabel}
                  testID={options.tabBarTestID}
                  onPress={() => handleTabPress(route, isFocused)}
                  style={styles.tab}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      isFocused && [styles.iconContainerActive, { backgroundColor: theme.secondaryGreen + '20' }],
                    ]}
                  >
                    {Platform.OS === 'ios' ? (
                      <SymbolView
                        name={iconName}
                        style={styles.icon}
                        type={isFocused ? 'hierarchical' : 'monochrome'}
                        tintColor={isFocused ? theme.secondaryGreen : theme.muted}
                        animationSpec={{
                          effect: {
                            type: isFocused ? 'bounce' : 'pulse',
                          },
                          repeating: false,
                        }}
                        fallback={
                          <View
                            style={[
                              styles.fallbackIcon,
                              { backgroundColor: isFocused ? theme.secondaryGreen : theme.muted },
                            ]}
                          />
                        }
                      />
                    ) : (
                      // Android fallback
                      <View
                        style={[
                          styles.fallbackIcon,
                          { backgroundColor: isFocused ? theme.secondaryGreen : theme.muted },
                        ]}
                      />
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </BlurView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  blurContainer: {
    width: '100%',
    borderRadius: 32,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.12,
        shadowRadius: 24,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  innerBorder: {
    borderRadius: 32,
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    overflow: 'hidden',
  },
  tabBar: {
    flexDirection: 'row',
    height: 64,
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 16,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  iconContainerActive: {
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
  },
  icon: {
    width: 28,
    height: 28,
  },
  fallbackIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
});

export default LiquidGlassTabBar;
