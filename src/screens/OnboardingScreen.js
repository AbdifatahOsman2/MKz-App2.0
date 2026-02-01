import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    Dimensions,
    Image,
    TouchableOpacity,
    Animated,
    StatusBar,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { ArrowRight, Check } from 'lucide-react-native';

const { width, height } = Dimensions.get('window');

const SLIDES = [
    {
        id: '1',
        title: 'Welcome to\nAlrahma Academy',
        subtitle: 'Connecting Parents, Teachers & Students',
        description: 'A unified platform to track progress, attendance, and nurture Islamic education together.',
        image: require('../../assets/onboardingImages/WelcomeScreen.png'),
    },
    {
        id: '2',
        title: 'Follow Their\nJourney',
        subtitle: 'Monitor Quran & Arabic Progress',
        description: 'Stay updated with daily lesson tracking, memorization milestones, and behavior reports in real-time.',
        image: require('../../assets/onboardingImages/TrackAndImprove.png'),
    },
    {
        id: '3',
        title: 'Bridge the\nGap',
        subtitle: 'Seamless Communication',
        description: 'Direct updates from teachers, instant class announcements, and a shared calendar for all important dates.',
        image: require('../../assets/onboardingImages/StayConnected.png'),
    },
    {
        id: '4',
        title: 'Bismillah\nLet\'s Begin',
        subtitle: 'Join our Community',
        description: 'Empowering the next generation with knowledge and strong character.',
        image: require('../../assets/onboardingImages/GetStarted.png'),
    },
];

const Slide = ({ item, theme }) => {
    return (
        <View style={[styles.slide, { backgroundColor: theme.background }]}>
            <View style={styles.imageContainer}>
                <Image
                    source={item.image}
                    style={styles.image}
                    resizeMode="contain"
                />
            </View>
            <View style={styles.contentContainer}>
                <Text style={[styles.title, { color: theme.primary }]}>
                    {item.title}
                </Text>
                <Text style={[styles.subtitle, { color: theme.secondaryGreen }]}>
                    {item.subtitle}
                </Text>
                <Text style={[styles.description, { color: theme.muted }]}>
                    {item.description}
                </Text>
            </View>
        </View>
    );
};

export default function OnboardingScreen() {
    const { theme } = useTheme();
    const navigation = useNavigation();
    const [currentIndex, setCurrentIndex] = useState(0);
    const scrollX = useRef(new Animated.Value(0)).current;
    const flatListRef = useRef(null);

    const viewableItemsChanged = useRef(({ viewableItems }) => {
        if (viewableItems && viewableItems.length > 0) {
            setCurrentIndex(viewableItems[0].index);
        }
    }).current;

    const viewConfig = useRef({ viewAreaCoveragePercentThreshold: 50 }).current;

    const scrollToNext = async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        if (currentIndex < SLIDES.length - 1) {
            flatListRef.current.scrollToIndex({ index: currentIndex + 1 });
        } else {
            await finishOnboarding();
        }
    };

    const finishOnboarding = async () => {
        try {
            await AsyncStorage.setItem('@has_seen_onboarding', 'true');
            navigation.replace('ParentLogin');
        } catch (err) {
            console.error('Error saving onboarding status:', err);
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: theme.background }]}>
            <StatusBar barStyle={theme.mode === 'dark' ? 'light-content' : 'dark-content'} />

            <View style={{ flex: 3 }}>
                <FlatList
                    data={SLIDES}
                    renderItem={({ item }) => <Slide item={item} theme={theme} />}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    pagingEnabled
                    bounces={false}
                    keyExtractor={(item) => item.id}
                    onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
                        useNativeDriver: false,
                    })}
                    scrollEventThrottle={32}
                    onViewableItemsChanged={viewableItemsChanged}
                    viewabilityConfig={viewConfig}
                    ref={flatListRef}
                />
            </View>

            <View style={styles.footer}>
                {/* Paginator */}
                <View style={styles.paginatorContainer}>
                    {SLIDES.map((_, i) => {
                        const inputRange = [(i - 1) * width, i * width, (i + 1) * width];

                        const dotWidth = scrollX.interpolate({
                            inputRange,
                            outputRange: [10, 20, 10],
                            extrapolate: 'clamp',
                        });

                        const opacity = scrollX.interpolate({
                            inputRange,
                            outputRange: [0.3, 1, 0.3],
                            extrapolate: 'clamp',
                        });

                        return (
                            <Animated.View
                                key={i.toString()}
                                style={[
                                    styles.dot,
                                    {
                                        width: dotWidth,
                                        opacity,
                                        backgroundColor: theme.secondaryGreen
                                    },
                                ]}
                            />
                        );
                    })}
                </View>

                {/* Button */}
                <TouchableOpacity
                    style={[
                        styles.button,
                        {
                            backgroundColor: theme.primary,
                            width: currentIndex === SLIDES.length - 1 ? 160 : 60,
                        }
                    ]}
                    onPress={scrollToNext}
                    activeOpacity={0.8}
                >
                    {currentIndex === SLIDES.length - 1 ? (
                        <Text style={[styles.buttonText, { color: theme.white }]}>Get Started</Text>
                    ) : (
                        <ArrowRight size={24} color={theme.white} />
                    )}
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    slide: {
        width,
        alignItems: 'center',
        padding: 20,
    },
    imageContainer: {
        flex: 0.6,
        justifyContent: 'center',
        width: '100%',
        paddingTop: 40,
    },
    image: {
        width: '100%',
        height: '100%', // Adjust based on image aspect ratio
    },
    contentContainer: {
        flex: 0.4,
        alignItems: 'center',
        justifyContent: 'flex-start',
        paddingTop: 20,
    },
    title: {
        fontSize: 28,
        fontFamily: 'IBMPlexSerif_700Bold',
        fontWeight: '800', // Fallback
        textAlign: 'center',
        marginBottom: 10,
        lineHeight: 34,
    },
    subtitle: {
        fontSize: 16,
        fontFamily: 'IBMPlexSans_600SemiBold',
        fontWeight: '600',
        textAlign: 'center',
        marginBottom: 16,
        textTransform: 'uppercase',
        letterSpacing: 1.2,
    },
    description: {
        fontSize: 16,
        fontFamily: 'IBMPlexSans_400Regular',
        fontWeight: '400',
        textAlign: 'center',
        paddingHorizontal: 10,
        lineHeight: 24,
        maxWidth: '90%',
    },
    footer: {
        flex: 1,
        paddingHorizontal: 20,
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '100%',
        flexDirection: 'row',
        paddingBottom: 40,
    },
    paginatorContainer: {
        flexDirection: 'row',
        height: 64,
    },
    dot: {
        height: 10,
        borderRadius: 5,
        marginHorizontal: 8,
    },
    button: {
        width: 60, // Circular for next, wide for Get Started? Or keep consistent?
        // Let's make it circular for arrows, pill for text?
        // Simpler: Keep circular button for arrows, pill for Get Started
        height: 60,
        borderRadius: 30,
        justifyContent: 'center',
        alignItems: 'center',
        // ...theme.shadows.md logic manually:
        shadowColor: "#000",
        shadowOffset: {
            width: 0,
            height: 4,
        },
        shadowOpacity: 0.30,
        shadowRadius: 4.65,
        elevation: 8,
    },
    buttonText: {
        paddingHorizontal: 20,
        fontWeight: '700',
        fontSize: 16,
    },
});
