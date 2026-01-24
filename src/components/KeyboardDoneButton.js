import React from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    InputAccessoryView,
    StyleSheet,
    Keyboard,
    Platform
} from 'react-native';
import { useTheme } from '../context/ThemeContext';

export const KeyboardDoneButton = ({ nativeID = 'done_accessory' }) => {
    const { theme } = useTheme();

    if (Platform.OS !== 'ios') return null;

    return (
        <InputAccessoryView nativeID={nativeID}>
            <View style={[styles.accessoryContainer, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
                <View style={{ flex: 1 }} />
                <TouchableOpacity
                    style={styles.doneButton}
                    onPress={() => Keyboard.dismiss()}
                >
                    <Text style={[styles.doneButtonText, { color: theme.primary }]}>Done</Text>
                </TouchableOpacity>
            </View>
        </InputAccessoryView>
    );
};

const styles = StyleSheet.create({
    accessoryContainer: {
        height: 44,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        borderTopWidth: 0.5,
    },
    doneButton: {
        paddingHorizontal: 12,
        paddingVertical: 6,
    },
    doneButtonText: {
        fontSize: 16,
        fontWeight: '600',
    },
});
