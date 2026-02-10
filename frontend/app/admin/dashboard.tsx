import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';

interface AdminStats {
  total_students: number;
  total_teachers: number;
  pending_teachers: number;
  total_courses: number;
  pending_courses: number;
  total_enrollments: number;
}

interface PendingTeacher {
  id: string;
  name: string;
  email: string;
  country?: string;
  created_at: string;
}

interface PendingCourse {
  id: string;
  title: string;
  description: string;
  category: string;
  teacher_name: string;
  created_at: string;
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [pendingTeachers, setPendingTeachers] = useState<PendingTeacher[]>([]);
  const [pendingCourses, setPendingCourses] = useState<PendingCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (user?.role !== 'admin') {
      Alert.alert('Access Denied', 'This section is for admins only');
      router.back();
      return;
    }

    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [statsRes, teachersRes, coursesRes] = await Promise.all([
        api.get('/api/admin/stats'),
        api.get('/api/admin/teachers/pending'),
        api.get('/api/admin/courses/pending'),
      ]);

      setStats(statsRes.data);
      setPendingTeachers(teachersRes.data);
      setPendingCourses(coursesRes.data);
    } catch (error) {
      console.error('Failed to load admin data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleApproveTeacher = async (teacherId: string, teacherName: string) => {
    Alert.alert(
      'Approve Teacher',
      `Approve ${teacherName} as a teacher?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          onPress: async () => {
            try {
              await api.put(`/api/admin/teachers/${teacherId}/approve`);
              Alert.alert('Success', 'Teacher approved');
              loadData();
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.detail || 'Failed to approve teacher');
            }
          },
        },
      ]
    );
  };

  const handleApproveCourse = async (courseId: string, courseTitle: string) => {
    Alert.alert(
      'Approve Course',
      `Approve "${courseTitle}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          onPress: async () => {
            try {
              await api.put(`/api/admin/courses/${courseId}/approve`);
              Alert.alert('Success', 'Course approved');
              loadData();
            } catch (error: any) {
              Alert.alert('Error', error.response?.data?.detail || 'Failed to approve course');
            }
          },
        },
      ]
    );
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
          <Text style={styles.headerTitle}>Admin Dashboard</Text>
          <Text style={styles.headerSubtitle}>Manage Platform</Text>
        </View>
        <TouchableOpacity onPress={() => router.push('/(tabs)/profile')}>
          <Ionicons name="person-circle" size={40} color="#2E7D32" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2E7D32']} />}
      >
        {/* Stats */}
        {stats && (
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <Ionicons name="people" size={28} color="#2E7D32" />
              <Text style={styles.statValue}>{stats.total_students}</Text>
              <Text style={styles.statLabel}>Students</Text>
            </View>
            <View style={styles.statCard}>
              <Ionicons name="school" size={28} color="#2E7D32" />
              <Text style={styles.statValue}>{stats.total_teachers}</Text>
              <Text style={styles.statLabel}>Teachers</Text>
            </View>
            <View style={styles.statCard}>
              <Ionicons name="book" size={28} color="#2E7D32" />
              <Text style={styles.statValue}>{stats.total_courses}</Text>
              <Text style={styles.statLabel}>Courses</Text>
            </View>
          </View>
        )}

        {/* Pending Teachers */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Pending Teachers</Text>
            {pendingTeachers.length > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{pendingTeachers.length}</Text>
              </View>
            )}
          </View>

          {pendingTeachers.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>No pending teacher approvals</Text>
            </View>
          ) : (
            pendingTeachers.map((teacher) => (
              <View key={teacher.id} style={styles.card}>
                <View style={styles.cardContent}>
                  <Ionicons name="person" size={40} color="#2E7D32" />
                  <View style={styles.cardInfo}>
                    <Text style={styles.cardTitle}>{teacher.name}</Text>
                    <Text style={styles.cardSubtitle}>{teacher.email}</Text>
                    {teacher.country && (
                      <Text style={styles.cardDetail}>{teacher.country}</Text>
                    )}
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.approveButton}
                  onPress={() => handleApproveTeacher(teacher.id, teacher.name)}
                >
                  <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                  <Text style={styles.approveButtonText}>Approve</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        {/* Pending Courses */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Pending Courses</Text>
            {pendingCourses.length > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{pendingCourses.length}</Text>
              </View>
            )}
          </View>

          {pendingCourses.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>No pending course approvals</Text>
            </View>
          ) : (
            pendingCourses.map((course) => (
              <View key={course.id} style={styles.card}>
                <View style={styles.cardContent}>
                  <Ionicons name="book" size={40} color="#2E7D32" />
                  <View style={styles.cardInfo}>
                    <Text style={styles.cardTitle}>{course.title}</Text>
                    <Text style={styles.cardSubtitle}>by {course.teacher_name}</Text>
                    <Text style={styles.cardDetail} numberOfLines={2}>
                      {course.description}
                    </Text>
                    <Text style={styles.cardCategory}>{course.category}</Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.approveButton}
                  onPress={() => handleApproveCourse(course.id, course.title)}
                >
                  <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                  <Text style={styles.approveButtonText}>Approve</Text>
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
  },
  section: {
    padding: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  badge: {
    backgroundColor: '#FF5252',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  emptyState: {
    backgroundColor: '#FFFFFF',
    padding: 32,
    borderRadius: 12,
    alignItems: 'center',
  },
  emptyStateText: {
    fontSize: 14,
    color: '#999',
  },
  card: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardContent: {
    flexDirection: 'row',
    marginBottom: 12,
    gap: 12,
  },
  cardInfo: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
    color: '#2E7D32',
    marginBottom: 4,
  },
  cardDetail: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  cardCategory: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
  },
  approveButton: {
    backgroundColor: '#2E7D32',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  approveButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
