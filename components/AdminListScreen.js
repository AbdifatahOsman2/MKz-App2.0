import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  RefreshControl,
  Dimensions
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import SearchBar from './SearchBar';

const AdminListScreen = ({ 
  visible, 
  onClose, 
  title, 
  type, // 'teachers', 'classes', 'students'
  data = [],
  onRefresh,
  onEdit,
  onView,
  onAdd,
  refreshing = false
}) => {
  const { theme } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredData, setFilteredData] = useState([]);

  // Filter data based on search query
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredData(data);
    } else {
      const filtered = data.filter(item => {
        const searchFields = getSearchFields(type, item);
        return searchFields.some(field => 
          field.toLowerCase().includes(searchQuery.toLowerCase())
        );
      });
      setFilteredData(filtered);
    }
  }, [data, searchQuery, type]);

  // Helper to safely get string value from field (handles {label, value} objects)
  const getStringValue = (field) => {
    if (field === null || field === undefined) return '';
    if (typeof field === 'string') return field;
    if (typeof field === 'number') return String(field);
    if (typeof field === 'object') {
      // Try common property names
      if (field.label) return String(field.label);
      if (field.value) return String(field.value);
      if (field.name) return String(field.name);
      if (field.text) return String(field.text);
      return '';
    }
    return '';
  };

  const getSearchFields = (type, item) => {
    switch (type) {
      case 'teachers':
        return [
          item.name || '', 
          item.email || '', 
          getStringValue(item.specialization), 
          getStringValue(item.qualifications), 
          item.phone || '',
          item.status || ''
        ];
      case 'classes':
        return [item.name || '', getStringValue(item.description), item.teacherId || ''];
      case 'students': {
        const displayName = `${(item.firstName || '').trim()}${item.lastName ? ' ' : ''}${(item.lastName || '').trim()}` || (item.name || '');
        return [displayName, item.parentName || '', getStringValue(item.studyType)];
      }
      default:
        return [item.name || ''];
    }
  };

  const getStatsText = () => {
    const total = data.length;
    const filtered = filteredData.length;
    
    if (searchQuery.trim()) {
      return `${filtered} of ${total} ${type}`;
    }
    return `${total} ${type}`;
  };

  const renderItem = ({ item }) => {
    if (!item) return null;

    switch (type) {
      case 'teachers':
        return renderTeacherItem(item);
      case 'classes':
        return renderClassItem(item);
      case 'students':
        return renderStudentItem(item);
      default:
        return null;
    }
  };

  const renderTeacherItem = (teacher) => {
    const getStatusColor = (status) => {
      switch (status) {
        case 'active':
          return theme.secondaryGreen;
        case 'on_leave':
          return '#FFA500'; // Orange
        case 'suspended':
          return theme.error;
        default:
          return theme.muted;
      }
    };

    const getStatusLabel = (status) => {
      switch (status) {
        case 'active':
          return 'Active';
        case 'inactive':
          return 'Inactive';
        case 'on_leave':
          return 'On Leave';
        case 'suspended':
          return 'Suspended';
        default:
          return 'Unknown';
      }
    };

    const formatHireDate = (dateStr) => {
      if (!dateStr) return 'Not set';
      try {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { 
          month: 'short', 
          day: 'numeric', 
          year: 'numeric' 
        });
      } catch {
        return dateStr;
      }
    };

    return (
      <View style={[styles.itemCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.itemHeader}>
          <View style={styles.itemInfo}>
            <Text style={[styles.itemTitle, { color: theme.primary }]}>
              {teacher.name || 'Unknown Teacher'}
            </Text>
            <Text style={[styles.itemSubtitle, { color: theme.muted }]}>
              {teacher.email || 'No email'}
            </Text>
          </View>
          
          <View style={[
            styles.statusBadge, 
            { backgroundColor: getStatusColor(teacher.status) + '20' }
          ]}>
            <Text style={[
              styles.statusText,
              { color: getStatusColor(teacher.status) }
            ]}>
              {getStatusLabel(teacher.status)}
            </Text>
          </View>
        </View>
        
        <View style={styles.itemDetails}>
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="phone" size={14} color={theme.muted} />
            <Text style={[styles.detailText, { color: theme.muted }]}>
              {teacher.phone || 'No phone'}
            </Text>
          </View>
          
          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="book-open" size={14} color={theme.muted} />
            <Text style={[styles.detailText, { color: theme.muted }]}>
              {teacher.specialization || 'No specialization'}
            </Text>
          </View>
          
          {teacher.hireDate && (
            <View style={styles.detailRow}>
              <MaterialCommunityIcons name="calendar-account" size={14} color={theme.muted} />
              <Text style={[styles.detailText, { color: theme.muted }]}>
                Hired: {formatHireDate(teacher.hireDate)}
              </Text>
            </View>
          )}
          
          {teacher.qualifications && (
            <View style={styles.detailRow}>
              <MaterialCommunityIcons name="school" size={14} color={theme.muted} />
              <Text style={[styles.detailText, { color: theme.muted }]} numberOfLines={1}>
                {teacher.qualifications}
              </Text>
            </View>
          )}
        </View>
        
        <View style={styles.itemActions}>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: theme.primary + '10' }]}
            onPress={() => onView(teacher)}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="eye" size={16} color={theme.primary} />
            <Text style={[styles.actionText, { color: theme.primary }]}>View</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: theme.secondaryGreen + '10' }]}
            onPress={() => onEdit(teacher)}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="pencil" size={16} color={theme.secondaryGreen} />
            <Text style={[styles.actionText, { color: theme.secondaryGreen }]}>Edit</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderClassItem = (classItem) => (
    <View style={[styles.itemCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.itemHeader}>
        <View style={styles.itemInfo}>
          <Text style={[styles.itemTitle, { color: theme.primary }]}>
            {classItem.name || 'Unknown Class'}
          </Text>
          <Text style={[styles.itemSubtitle, { color: theme.muted }]}>
            Teacher: {classItem.teacherId || 'Not assigned'}
          </Text>
        </View>
        
        <View style={[
          styles.statusBadge, 
          { backgroundColor: classItem.status === 'active' ? theme.secondaryGreen + '20' : theme.error + '20' }
        ]}>
          <Text style={[
            styles.statusText,
            { color: classItem.status === 'active' ? theme.secondaryGreen : theme.error }
          ]}>
            {classItem.status === 'active' ? 'Active' : 'Inactive'}
          </Text>
        </View>
      </View>
      
      <View style={styles.itemDetails}>
        <View style={styles.detailRow}>
          <MaterialCommunityIcons name="account-group" size={14} color={theme.muted} />
          <Text style={[styles.detailText, { color: theme.muted }]}>
            Capacity: {typeof classItem.capacity === 'object' ? (classItem.capacity?.value || classItem.capacity?.label || 'Not set') : (classItem.capacity || 'Not set')}
          </Text>
        </View>
        
        <View style={styles.detailRow}>
          <MaterialCommunityIcons name="clock" size={14} color={theme.muted} />
          <Text style={[styles.detailText, { color: theme.muted }]}>
            {typeof classItem.schedule === 'object' ? (classItem.schedule?.value || classItem.schedule?.label || 'No schedule') : (classItem.schedule || 'No schedule')}
          </Text>
        </View>
      </View>
      
      <View style={styles.itemActions}>
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: theme.primary + '10' }]}
          onPress={() => onView(classItem)}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="eye" size={16} color={theme.primary} />
          <Text style={[styles.actionText, { color: theme.primary }]}>View</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: theme.secondaryGreen + '10' }]}
          onPress={() => onEdit(classItem)}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="pencil" size={16} color={theme.secondaryGreen} />
          <Text style={[styles.actionText, { color: theme.secondaryGreen }]}>Edit</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderStudentItem = (student) => {
    const displayName = `${(student.firstName || '').trim()}${student.lastName ? ' ' : ''}${(student.lastName || '').trim()}` || (student.name || 'Unknown Student');
    
    // Handle cases where fields might be objects with {label, value} or other structures
    const getFieldValue = (field, defaultValue = null) => {
      if (field === null || field === undefined) return defaultValue;
      if (typeof field === 'string') return field;
      if (typeof field === 'number') return String(field);
      if (typeof field === 'object') {
        // Try common property names for dropdown/picker values
        if (field.label) return field.label;
        if (field.value) return field.value;
        if (field.name) return field.name;
        if (field.text) return field.text;
        // If it's an array, try to get first item
        if (Array.isArray(field) && field.length > 0) {
          return getFieldValue(field[0], defaultValue);
        }
        // Return default if no recognizable value found
        return defaultValue;
      }
      return defaultValue;
    };
    
    const ageDisplay = getFieldValue(student.age, 'N/A');
    const studyTypeDisplay = getFieldValue(student.studyType, 'Not set');
    const genderDisplay = getFieldValue(student.gender, 'N/A');
    
    return (
    <View style={[styles.itemCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.itemHeader}>
        <View style={styles.itemInfo}>
          <Text style={[styles.itemTitle, { color: theme.primary }]}>
            {displayName}
          </Text>
          <Text style={[styles.itemSubtitle, { color: theme.muted }]}>
            Parent: {student.parentName || 'No parent info'}
          </Text>
        </View>
        
        <View style={[
          styles.statusBadge, 
          { backgroundColor: student.status === 'active' ? theme.secondaryGreen + '20' : theme.error + '20' }
        ]}>
          <Text style={[
            styles.statusText,
            { color: student.status === 'active' ? theme.secondaryGreen : theme.error }
          ]}>
            {student.status === 'active' ? 'Active' : 'Inactive'}
          </Text>
        </View>
      </View>
      
      <View style={styles.itemDetails}>
        <View style={styles.detailRow}>
          <MaterialCommunityIcons name="cake-variant" size={14} color={theme.muted} />
          <Text style={[styles.detailText, { color: theme.muted }]}>
            Age: {ageDisplay}
          </Text>
        </View>
        
        <View style={styles.detailRow}>
          <MaterialCommunityIcons name="book-open-variant" size={14} color={theme.muted} />
          <Text style={[styles.detailText, { color: theme.muted }]}>
            Focus: {studyTypeDisplay}
          </Text>
        </View>
      </View>
      
      <View style={styles.itemActions}>
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: theme.primary + '10' }]}
          onPress={() => onView(student)}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="eye" size={16} color={theme.primary} />
          <Text style={[styles.actionText, { color: theme.primary }]}>View</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: theme.secondaryGreen + '10' }]}
          onPress={() => onEdit(student)}
          activeOpacity={0.7}
        >
          <MaterialCommunityIcons name="pencil" size={16} color={theme.secondaryGreen} />
          <Text style={[styles.actionText, { color: theme.secondaryGreen }]}>Edit</Text>
        </TouchableOpacity>
      </View>
    </View>
  ); };

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <MaterialCommunityIcons 
        name={getEmptyIcon(type)} 
        size={48} 
        color={theme.muted} 
      />
      <Text style={[styles.emptyTitle, { color: theme.primary }]}>
        {searchQuery.trim() ? 'No matches found' : `No ${type} yet`}
      </Text>
      <Text style={[styles.emptySubtitle, { color: theme.muted }]}>
        {searchQuery.trim() 
          ? 'Try adjusting your search terms'
          : `Add your first ${type.slice(0, -1)} to get started`
        }
      </Text>
    </View>
  );

  const getEmptyIcon = (type) => {
    switch (type) {
      case 'teachers':
        return 'account-tie';
      case 'classes':
        return 'google-classroom';
      case 'students':
        return 'account-multiple';
      default:
        return 'folder-open';
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={[styles.header, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <View style={styles.dragIndicator} />
          
          <View style={styles.headerContent}>
            <TouchableOpacity 
              style={styles.closeButton}
              onPress={onClose}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="close" size={24} color={theme.muted} />
            </TouchableOpacity>
            
            <Text style={[styles.headerTitle, { color: theme.primary }]}>
              {title}
            </Text>
            
            <TouchableOpacity 
              style={styles.addButton}
              onPress={onAdd}
              activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="plus" size={24} color={theme.secondaryGreen} />
            </TouchableOpacity>
          </View>
          
          <View style={styles.searchContainer}>
            <SearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={`Search ${type}...`}
              style={styles.searchBar}
            />
          </View>
          
          <View style={styles.statsContainer}>
            <Text style={[styles.statsText, { color: theme.muted }]}>
              {getStatsText()}
            </Text>
          </View>
        </View>

        <FlatList
          data={filteredData}
          renderItem={renderItem}
          keyExtractor={(item, index) => item.id || item.email || `item-${index}`}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[theme.secondaryGreen]}
              tintColor={theme.secondaryGreen}
            />
          }
          ListEmptyComponent={renderEmptyState}
        />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingTop: 8,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  dragIndicator: {
    width: 36,
    height: 4,
    backgroundColor: '#C0C0C0',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  closeButton: {
    padding: 8,
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontFamily: 'IBMPlexSans_600SemiBold',
    textAlign: 'center',
  },
  addButton: {
    padding: 8,
  },
  searchContainer: {
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  searchBar: {
    marginBottom: 0,
  },
  statsContainer: {
    paddingHorizontal: 20,
  },
  statsText: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_400Regular',
  },
  listContent: {
    padding: 20,
    paddingTop: 16,
  },
  itemCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  itemInfo: {
    flex: 1,
    marginRight: 12,
  },
  itemTitle: {
    fontSize: 16,
    fontFamily: 'IBMPlexSans_600SemiBold',
    marginBottom: 4,
  },
  itemSubtitle: {
    fontSize: 13,
    fontFamily: 'IBMPlexSans_400Regular',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontFamily: 'IBMPlexSans_600SemiBold',
  },
  itemDetails: {
    marginBottom: 16,
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_400Regular',
    flex: 1,
  },
  itemActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    gap: 4,
  },
  actionText: {
    fontSize: 12,
    fontFamily: 'IBMPlexSans_600SemiBold',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: 'IBMPlexSans_600SemiBold',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: 'IBMPlexSans_400Regular',
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default AdminListScreen;
