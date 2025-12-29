import React, { useState, useCallback, useContext } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, TextInput, Keyboard } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useFocusEffect } from '@react-navigation/native';
import { getBehaviorCategories, updateBehaviorCategory } from '../firebase';
import { UserContext } from '../context/UserContext';

const BehaviorCategories = ({ navigation }) => {
  const { theme } = useTheme();
  const { user } = useContext(UserContext);
  const isAdmin = user?.type === 'admin';
  
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [editValue, setEditValue] = useState('');

  const loadCategories = useCallback(async () => {
    try {
      setLoading(true);
      const cats = await getBehaviorCategories(true); // Include disabled
      setCategories(cats);
    } catch (error) {
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCategories();
    }, [loadCategories])
  );

  const handleToggleEnabled = async (category) => {
    if (category.name === 'other') {
      Alert.alert('Cannot Disable', 'The "Other" category cannot be disabled.');
      return;
    }
    
    try {
      await updateBehaviorCategory(category.name, { enabled: !category.enabled });
      await loadCategories();
    } catch (error) {
      Alert.alert('Error', 'Failed to update category');
    }
  };

  const handleEditMaxPoints = (category) => {
    if (category.name === 'other') {
      Alert.alert('Cannot Edit', 'The "Other" category has no maximum limit.');
      return;
    }
    setEditingCategory(category);
    setEditValue(String(category.maxPoints));
  };

  const handleSaveMaxPoints = async () => {
    if (!editingCategory) return;
    
    const newMax = parseInt(editValue);
    if (isNaN(newMax) || newMax < 1 || newMax > 100) {
      Alert.alert('Invalid Value', 'Please enter a number between 1 and 100');
      return;
    }
    
    try {
      await updateBehaviorCategory(editingCategory.name, { maxPoints: newMax });
      setEditingCategory(null);
      setEditValue('');
      await loadCategories();
      Alert.alert('Success', 'Category updated successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to update category');
    }
  };

  const getCategoryIcon = (type) => {
    switch (type) {
      case 'major': return 'alert-octagon';
      case 'moderate': return 'alert-circle';
      case 'minor': return 'alert';
      case 'other': return 'pencil';
      default: return 'alert-circle';
    }
  };

  const getCategoryColor = (type) => {
    switch (type) {
      case 'major': return theme.error || '#EF4444';
      case 'moderate': return '#F97316';
      case 'minor': return '#EAB308';
      case 'other': return theme.muted;
      default: return theme.muted;
    }
  };

  const getTypeLabel = (type) => {
    switch (type) {
      case 'major': return 'Major Offense';
      case 'moderate': return 'Moderate Offense';
      case 'minor': return 'Minor Offense';
      case 'other': return 'Custom';
      default: return type;
    }
  };

  // Group categories by type
  const groupedCategories = categories.reduce((acc, cat) => {
    if (!acc[cat.type]) acc[cat.type] = [];
    acc[cat.type].push(cat);
    return acc;
  }, {});

  const typeOrder = ['major', 'moderate', 'minor', 'other'];

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
      paddingTop: 60,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      marginBottom: 20,
    },
    title: {
      fontSize: 22,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginLeft: 15,
    },
    content: {
      flex: 1,
      paddingHorizontal: 20,
    },
    infoCard: {
      backgroundColor: theme.secondaryGreen + '10',
      borderRadius: 12,
      padding: 16,
      marginBottom: 20,
      flexDirection: 'row',
      alignItems: 'center',
    },
    infoText: {
      flex: 1,
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.primary,
      marginLeft: 12,
      lineHeight: 20,
    },
    typeSection: {
      marginBottom: 24,
    },
    typeHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },
    typeTitle: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      marginLeft: 8,
    },
    categoryCard: {
      backgroundColor: theme.card,
      borderRadius: 12,
      padding: 16,
      marginBottom: 10,
      borderLeftWidth: 4,
    },
    categoryDisabled: {
      opacity: 0.5,
    },
    categoryHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    categoryInfo: {
      flex: 1,
    },
    categoryName: {
      fontSize: 16,
      fontFamily: 'IBMPlexSans_600SemiBold',
      color: theme.primary,
    },
    categoryPoints: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_400Regular',
      color: theme.muted,
      marginTop: 4,
    },
    categoryActions: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    actionButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.background,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 8,
    },
    editContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 12,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: theme.border,
    },
    editLabel: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_500Medium',
      color: theme.muted,
      marginRight: 12,
    },
    editInput: {
      flex: 1,
      backgroundColor: theme.background,
      borderRadius: 8,
      paddingHorizontal: 16,
      paddingVertical: 10,
      fontSize: 18,
      fontFamily: 'IBMPlexSans_700Bold',
      color: theme.primary,
      borderWidth: 1,
      borderColor: theme.border,
      textAlign: 'center',
    },
    saveButton: {
      backgroundColor: theme.secondaryGreen,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 8,
      marginLeft: 12,
    },
    saveButtonText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_700Bold',
      color: '#FFFFFF',
    },
    cancelButton: {
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginLeft: 8,
    },
    cancelButtonText: {
      fontSize: 14,
      fontFamily: 'IBMPlexSans_500Medium',
      color: theme.muted,
    },
    emptyText: {
      textAlign: 'center',
      color: theme.muted,
      fontFamily: 'IBMPlexSans_400Regular',
      marginTop: 40,
    },
    loadingText: {
      textAlign: 'center',
      color: theme.muted,
      fontFamily: 'IBMPlexSans_400Regular',
      marginTop: 40,
    },
  });

  if (!isAdmin) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
          </TouchableOpacity>
          <Text style={styles.title}>Access Denied</Text>
        </View>
        <Text style={styles.emptyText}>Only administrators can manage behavior categories.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={theme.primary} />
        </TouchableOpacity>
        <Text style={styles.title}>Behavior Categories</Text>
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScrollBeginDrag={Keyboard.dismiss}
      >
        {/* Info Card */}
        <View style={styles.infoCard}>
          <MaterialCommunityIcons name="information" size={24} color={theme.secondaryGreen} />
          <Text style={styles.infoText}>
            Configure the behavior categories and their maximum point deductions. 
            Teachers cannot deduct more than the max for each category.
          </Text>
        </View>

        {loading ? (
          <Text style={styles.loadingText}>Loading categories...</Text>
        ) : (
          typeOrder.map((type) => {
            const typeCats = groupedCategories[type];
            if (!typeCats || typeCats.length === 0) return null;
            
            return (
              <View key={type} style={styles.typeSection}>
                <View style={styles.typeHeader}>
                  <MaterialCommunityIcons 
                    name={getCategoryIcon(type)} 
                    size={20} 
                    color={getCategoryColor(type)} 
                  />
                  <Text style={styles.typeTitle}>{getTypeLabel(type)}</Text>
                </View>
                
                {typeCats.map((category) => (
                  <View 
                    key={category.name} 
                    style={[
                      styles.categoryCard, 
                      { borderLeftColor: getCategoryColor(category.type) },
                      !category.enabled && styles.categoryDisabled
                    ]}
                  >
                    <View style={styles.categoryHeader}>
                      <View style={styles.categoryInfo}>
                        <Text style={styles.categoryName}>{category.label}</Text>
                        <Text style={styles.categoryPoints}>
                          {category.name === 'other' 
                            ? 'No fixed maximum' 
                            : `Max: ${category.maxPoints} points`}
                        </Text>
                      </View>
                      <View style={styles.categoryActions}>
                        {category.name !== 'other' && (
                          <TouchableOpacity 
                            style={styles.actionButton}
                            onPress={() => handleEditMaxPoints(category)}
                          >
                            <MaterialCommunityIcons name="pencil" size={18} color={theme.primary} />
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity 
                          style={styles.actionButton}
                          onPress={() => handleToggleEnabled(category)}
                        >
                          <MaterialCommunityIcons 
                            name={category.enabled ? 'eye' : 'eye-off'} 
                            size={18} 
                            color={category.enabled ? theme.secondaryGreen : theme.muted} 
                          />
                        </TouchableOpacity>
                      </View>
                    </View>
                    
                    {/* Edit Mode */}
                    {editingCategory?.name === category.name && (
                      <View style={styles.editContainer}>
                        <Text style={styles.editLabel}>New Max:</Text>
                        <TextInput
                          style={styles.editInput}
                          value={editValue}
                          onChangeText={setEditValue}
                          keyboardType="number-pad"
                          placeholder="1-100"
                          placeholderTextColor={theme.muted}
                          autoFocus
                        />
                        <TouchableOpacity 
                          style={styles.saveButton}
                          onPress={handleSaveMaxPoints}
                        >
                          <Text style={styles.saveButtonText}>Save</Text>
                        </TouchableOpacity>
                        <TouchableOpacity 
                          style={styles.cancelButton}
                          onPress={() => {
                            setEditingCategory(null);
                            setEditValue('');
                          }}
                        >
                          <Text style={styles.cancelButtonText}>Cancel</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            );
          })
        )}
        
        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
};

export default BehaviorCategories;

