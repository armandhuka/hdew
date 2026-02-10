import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, RefreshControl } from 'react';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';

interface TeacherCourse {
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  total_students: number;
  created_at: string;
}

export default function TeacherDashboard() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [courses, setCourses] = useState<TeacherCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (user?.role !== 'teacher') {
      Alert.alert('Access Denied', 'This section is for teachers only');
      router.back();
      return;
    }

    if (!user.is_approved) {
      Alert.alert('Account Pending', 'Your teacher account is pending admin approval');
    }

    loadCourses();
  }, []);

  const loadCourses = async () => {
    try {
      const response = await api.get('/api/teacher/courses');
      setCourses(response.data);
    } catch (error) {
      console.error('Failed to load courses:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadCourses();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return '#2E7D32';
      case 'pending':
        return '#FF9800';
      case 'rejected':
        return '#D32F2F';
      default:
        return '#999';
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2E7D32" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Teacher Dashboard</Text>
          <Text style={styles.headerSubtitle}>{courses.length} courses</Text>
        </View>
        <TouchableOpacity onPress={() => router.push('/(tabs)/profile')}>
          <Ionicons name="person-circle" size={40} color="#2E7D32" />
        </TouchableOpacity>
      </View>

      {!user?.is_approved && (
        <View style={styles.warningBanner}>
          <Ionicons name="information-circle" size={24} color="#FF9800" />
          <Text style={styles.warningText}>
            Your account is pending approval. You can create courses, but they won't be visible to students until approved.
          </Text>
        </View>
      )}

      <ScrollView 
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2E7D32']} />}
      >
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Ionicons name="book" size={32} color="#2E7D32" />
            <Text style={styles.statValue}>{courses.length}</Text>
            <Text style={styles.statLabel}>Total Courses</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="people" size={32} color="#2E7D32" />
            <Text style={styles.statValue}>
              {courses.reduce((sum, c) => sum + c.total_students, 0)}
            </Text>
            <Text style={styles.statLabel}>Total Students</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="checkmark-circle" size={32} color="#2E7D32" />
            <Text style={styles.statValue}>
              {courses.filter(c => c.status === 'approved').length}
            </Text>
            <Text style={styles.statLabel}>Approved</Text>
          </View>
        </View>

        <View style={styles.actionButton}>
          <TouchableOpacity 
            style={styles.createButton}
            onPress={() => router.push('/teacher/create-course')}
          >
            <Ionicons name="add-circle" size={24} color="#FFFFFF" />
            <Text style={styles.createButtonText}>Create New Course</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.coursesSection}>
          <Text style={styles.sectionTitle}>My Courses</Text>
          
          {courses.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="book-outline" size={64} color="#CCC" />
              <Text style={styles.emptyStateText}>No courses yet</Text>
              <Text style={styles.emptyStateSubtext}>Create your first course to get started</Text>
            </View>
          ) : (
            courses.map(course => (
              <View key={course.id} style={styles.courseCard}>
                <View style={styles.courseHeader}>
                  <Text style={styles.courseTitle}>{course.title}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: getStatusColor(course.status) }]}>
                    <Text style={styles.statusText}>{course.status.toUpperCase()}</Text>
                  </View>
                </View>
                <Text style={styles.courseDescription} numberOfLines={2}>
                  {course.description}
                </Text>
                <View style={styles.courseFooter}>
                  <View style={styles.courseInfo}>
                    <Ionicons name="pricetag" size={16} color="#666" />
                    <Text style={styles.courseInfoText}>{course.category}</Text>
                  </View>
                  <View style={styles.courseInfo}>
                    <Ionicons name="people" size={16} color="#666" />
                    <Text style={styles.courseInfoText}>{course.total_students} students</Text>
                  </View>
                </View>
                <TouchableOpacity 
                  style={styles.manageCourseButton}
                  onPress={() => router.push(`/course/${course.id}`)}
                >
                  <Text style={styles.manageCourseButtonText}>View Course</Text>
                  <Ionicons name="arrow-forward" size={16} color="#2E7D32" />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2E7D32',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    padding: 16,
    gap: 12,
  },
  warningText: {
    flex: 1,
    fontSize: 14,
    color: '#F57C00',
  },
  content: {
    flex: 1,
  },
  statsContainer: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    textAlign: 'center',
  },
  actionButton: {
    padding: 16,
  },
  createButton: {
    backgroundColor: '#2E7D32',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  coursesSection: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 16,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginTop: 16,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
  courseCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  courseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  courseTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginRight: 12,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  courseDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  courseFooter: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
  },
  courseInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  courseInfoText: {
    fontSize: 12,
    color: '#666',
  },
  manageCourseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  manageCourseButtonText: {
    color: '#2E7D32',
    fontSize: 14,
    fontWeight: '600',
  },
});
