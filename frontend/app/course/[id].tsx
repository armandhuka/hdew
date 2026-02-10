import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';

interface Lecture {
  id: string;
  title: string;
  order: number;
  video_url: string;
  duration?: number;
  pdf_notes?: string;
}

interface Module {
  id: string;
  title: string;
  order: number;
  description?: string;
  lectures: Lecture[];
}

interface Course {
  id: string;
  title: string;
  description: string;
  category: string;
  teacher_id: string;
  teacher_name: string;
  is_free: boolean;
  price: number;
  thumbnail_image?: string;
  status: string;
  total_students: number;
  rating_avg: number;
  modules: Module[];
}

export default function CourseDetail() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [enrolled, setEnrolled] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [selectedLecture, setSelectedLecture] = useState<Lecture | null>(null);
  const [expandedModules, setExpandedModules] = useState<{ [key: string]: boolean }>({});

  useEffect(() => {
    loadCourse();
    checkEnrollment();
  }, [id]);

  const loadCourse = async () => {
    try {
      const response = await api.get(`/api/courses/${id}`);
      setCourse(response.data);
      
      // Auto-select first lecture if enrolled
      if (response.data.modules.length > 0 && response.data.modules[0].lectures.length > 0) {
        // We'll set this after checking enrollment
      }
    } catch (error) {
      console.error('Failed to load course:', error);
      Alert.alert('Error', 'Failed to load course details');
    } finally {
      setLoading(false);
    }
  };

  const checkEnrollment = async () => {
    try {
      const response = await api.get('/api/my-courses');
      const isEnrolled = response.data.some((c: any) => c.id === id);
      setEnrolled(isEnrolled);
    } catch (error) {
      console.error('Failed to check enrollment:', error);
    }
  };

  const handleEnroll = async () => {
    if (!user) {
      Alert.alert('Login Required', 'Please login to enroll in courses');
      router.push('/(auth)/login');
      return;
    }

    if (user.role !== 'student') {
      Alert.alert('Students Only', 'Only students can enroll in courses');
      return;
    }

    setEnrolling(true);
    try {
      await api.post('/api/enrollments', { course_id: id });
      setEnrolled(true);
      Alert.alert('Success', 'You have been enrolled in this course!');
      
      // Auto-select first lecture after enrollment
      if (course && course.modules.length > 0 && course.modules[0].lectures.length > 0) {
        setSelectedLecture(course.modules[0].lectures[0]);
      }
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to enroll in course');
    } finally {
      setEnrolling(false);
    }
  };

  const toggleModule = (moduleId: string) => {
    setExpandedModules(prev => ({
      ...prev,
      [moduleId]: !prev[moduleId],
    }));
  };

  const getYouTubeEmbedUrl = (url: string) => {
    // Extract video ID from various YouTube URL formats
    let videoId = '';
    if (url.includes('youtube.com/watch?v=')) {
      videoId = url.split('v=')[1].split('&')[0];
    } else if (url.includes('youtu.be/')) {
      videoId = url.split('youtu.be/')[1].split('?')[0];
    } else if (url.includes('youtube.com/embed/')) {
      return url;
    }
    return `https://www.youtube.com/embed/${videoId}`;
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2E7D32" />
      </View>
    );
  }

  if (!course) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={64} color="#999" />
          <Text style={styles.errorText}>Course not found</Text>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#2E7D32" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {course.title}
        </Text>
        <View style={{ width: 24 }} />
      </View>

      {selectedLecture && enrolled ? (
        <View style={styles.videoContainer}>
          <WebView
            source={{ uri: getYouTubeEmbedUrl(selectedLecture.video_url) }}
            style={styles.video}
            allowsFullscreenVideo
          />
          <View style={styles.lectureInfo}>
            <Text style={styles.lectureTitle}>{selectedLecture.title}</Text>
          </View>
        </View>
      ) : null}

      <ScrollView style={styles.content}>
        {!enrolled && (
          <View style={styles.courseOverview}>
            {course.thumbnail_image ? (
              <Image source={{ uri: course.thumbnail_image }} style={styles.courseThumbnail} />
            ) : (
              <View style={styles.courseThumbnailPlaceholder}>
                <Ionicons name="book" size={60} color="#2E7D32" />
              </View>
            )}

            <Text style={styles.courseTitle}>{course.title}</Text>
            <Text style={styles.courseTeacher}>by {course.teacher_name}</Text>
            
            <View style={styles.courseStats}>
              <View style={styles.stat}>
                <Ionicons name="people" size={20} color="#666" />
                <Text style={styles.statText}>{course.total_students} students</Text>
              </View>
              <View style={styles.stat}>
                <Ionicons name="pricetag" size={20} color="#666" />
                <Text style={styles.statText}>{course.category}</Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>About this course</Text>
            <Text style={styles.courseDescription}>{course.description}</Text>

            {course.is_free ? (
              <View style={styles.priceContainer}>
                <Text style={styles.freeText}>FREE</Text>
              </View>
            ) : (
              <View style={styles.priceContainer}>
                <Text style={styles.priceText}>${course.price}</Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.enrollButton, enrolling && styles.enrollButtonDisabled]}
              onPress={handleEnroll}
              disabled={enrolling}
            >
              {enrolling ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={24} color="#FFFFFF" />
                  <Text style={styles.enrollButtonText}>Enroll Now</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.curriculumSection}>
          <Text style={styles.sectionTitle}>Course Curriculum</Text>
          
          {course.modules.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>No content available yet</Text>
            </View>
          ) : (
            course.modules.map((module) => (
              <View key={module.id} style={styles.moduleCard}>
                <TouchableOpacity
                  style={styles.moduleHeader}
                  onPress={() => toggleModule(module.id)}
                >
                  <Text style={styles.moduleTitle}>{module.title}</Text>
                  <Ionicons
                    name={expandedModules[module.id] ? 'chevron-up' : 'chevron-down'}
                    size={24}
                    color="#666"
                  />
                </TouchableOpacity>

                {expandedModules[module.id] && (
                  <View style={styles.lecturesList}>
                    {module.lectures.map((lecture) => (
                      <TouchableOpacity
                        key={lecture.id}
                        style={[
                          styles.lectureItem,
                          selectedLecture?.id === lecture.id && styles.lectureItemActive,
                          !enrolled && styles.lectureItemLocked,
                        ]}
                        onPress={() => {
                          if (enrolled) {
                            setSelectedLecture(lecture);
                          }
                        }}
                        disabled={!enrolled}
                      >
                        <Ionicons
                          name={enrolled ? 'play-circle' : 'lock-closed'}
                          size={20}
                          color={selectedLecture?.id === lecture.id ? '#2E7D32' : '#666'}
                        />
                        <Text
                          style={[
                            styles.lectureTitle,
                            selectedLecture?.id === lecture.id && styles.lectureTitleActive,
                          ]}
                        >
                          {lecture.title}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  errorText: {
    fontSize: 18,
    color: '#666',
    marginTop: 16,
  },
  backButton: {
    marginTop: 24,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#2E7D32',
    borderRadius: 8,
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginHorizontal: 16,
  },
  videoContainer: {
    backgroundColor: '#000',
  },
  video: {
    width: '100%',
    height: 220,
  },
  lectureInfo: {
    padding: 16,
    backgroundColor: '#1a1a1a',
  },
  lectureTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
  },
  courseOverview: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginBottom: 16,
  },
  courseThumbnail: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    marginBottom: 16,
  },
  courseThumbnailPlaceholder: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    backgroundColor: '#F0F0F0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  courseTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  courseTeacher: {
    fontSize: 16,
    color: '#2E7D32',
    marginBottom: 16,
  },
  courseStats: {
    flexDirection: 'row',
    gap: 24,
    marginBottom: 20,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statText: {
    fontSize: 14,
    color: '#666',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  courseDescription: {
    fontSize: 14,
    color: '#666',
    lineHeight: 22,
    marginBottom: 20,
  },
  priceContainer: {
    marginBottom: 20,
  },
  freeText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#2E7D32',
  },
  priceText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFD700',
  },
  enrollButton: {
    backgroundColor: '#2E7D32',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  enrollButtonDisabled: {
    opacity: 0.6,
  },
  enrollButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  curriculumSection: {
    backgroundColor: '#FFFFFF',
    padding: 20,
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
  },
  emptyStateText: {
    fontSize: 16,
    color: '#999',
  },
  moduleCard: {
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    overflow: 'hidden',
  },
  moduleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F9F9F9',
  },
  moduleTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
  },
  lecturesList: {
    padding: 12,
  },
  lectureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  lectureItemActive: {
    backgroundColor: '#E8F5E9',
  },
  lectureItemLocked: {
    opacity: 0.6,
  },
  lectureTitleActive: {
    color: '#2E7D32',
    fontWeight: '600',
  },
});
