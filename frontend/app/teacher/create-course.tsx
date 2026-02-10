import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import api from '../../utils/api';

interface Category {
  id: string;
  name: string;
}

export default function CreateCourse() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [isFree, setIsFree] = useState(true);
  const [price, setPrice] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingCategories, setLoadingCategories] = useState(true);

  // Module and lecture states
  const [moduleName, setModuleName] = useState('');
  const [lectureTitle, setLectureTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [createdCourseId, setCreatedCourseId] = useState<string | null>(null);
  const [addingContent, setAddingContent] = useState(false);

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      const response = await api.get('/api/categories');
      setCategories(response.data);
      if (response.data.length > 0) {
        setCategory(response.data[0].name);
      }
    } catch (error) {
      console.error('Failed to load categories:', error);
    } finally {
      setLoadingCategories(false);
    }
  };

  const handleCreateCourse = async () => {
    if (!title || !description || !category) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    if (!isFree && (!price || parseFloat(price) <= 0)) {
      Alert.alert('Error', 'Please enter a valid price');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/api/teacher/courses', {
        title,
        description,
        category,
        is_free: isFree,
        price: isFree ? 0 : parseFloat(price),
      });

      setCreatedCourseId(response.data.id);
      Alert.alert('Success', 'Course created! Now add modules and lectures.');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to create course');
    } finally {
      setLoading(false);
    }
  };

  const handleAddModule = async () => {
    if (!createdCourseId || !moduleName) {
      Alert.alert('Error', 'Please enter a module name');
      return;
    }

    setAddingContent(true);
    try {
      await api.post('/api/teacher/modules', {
        course_id: createdCourseId,
        title: moduleName,
        order: 1,
      });
      setModuleName('');
      Alert.alert('Success', 'Module added!');
    } catch (error: any) {
      Alert.alert('Error', error.response?.data?.detail || 'Failed to add module');
    } finally {
      setAddingContent(false);
    }
  };

  const handleFinish = () => {
    Alert.alert(
      'Course Created',
      'Your course has been created and is pending admin approval. You can continue adding content anytime from your dashboard.',
      [
        {
          text: 'OK',
          onPress: () => router.replace('/teacher/dashboard'),
        },
      ]
    );
  };

  if (loadingCategories) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2E7D32" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#2E7D32" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create Course</Text>
        <View style={{ width: 24 }} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView style={styles.content} keyboardShouldPersistTaps="handled">
          {!createdCourseId ? (
            <View style={styles.form}>
              <Text style={styles.formTitle}>Course Details</Text>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Course Title *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g., Complete Quran Tajweed Course"
                  value={title}
                  onChangeText={setTitle}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Description *</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Describe what students will learn..."
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={4}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Category *</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryList}>
                  {categories.map((cat) => (
                    <TouchableOpacity
                      key={cat.id}
                      style={[
                        styles.categoryChip,
                        category === cat.name && styles.categoryChipActive,
                      ]}
                      onPress={() => setCategory(cat.name)}
                    >
                      <Text
                        style={[
                          styles.categoryChipText,
                          category === cat.name && styles.categoryChipTextActive,
                        ]}
                      >
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Pricing</Text>
                <View style={styles.pricingOptions}>
                  <TouchableOpacity
                    style={[styles.pricingOption, isFree && styles.pricingOptionActive]}
                    onPress={() => setIsFree(true)}
                  >
                    <Ionicons
                      name={isFree ? 'radio-button-on' : 'radio-button-off'}
                      size={24}
                      color={isFree ? '#2E7D32' : '#999'}
                    />
                    <Text style={styles.pricingOptionText}>Free</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.pricingOption, !isFree && styles.pricingOptionActive]}
                    onPress={() => setIsFree(false)}
                  >
                    <Ionicons
                      name={!isFree ? 'radio-button-on' : 'radio-button-off'}
                      size={24}
                      color={!isFree ? '#2E7D32' : '#999'}
                    />
                    <Text style={styles.pricingOptionText}>Paid</Text>
                  </TouchableOpacity>
                </View>

                {!isFree && (
                  <TextInput
                    style={[styles.input, { marginTop: 12 }]}
                    placeholder="Price (USD)"
                    value={price}
                    onChangeText={setPrice}
                    keyboardType="numeric"
                  />
                )}
              </View>

              <TouchableOpacity
                style={[styles.createButton, loading && styles.createButtonDisabled]}
                onPress={handleCreateCourse}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={24} color="#FFFFFF" />
                    <Text style={styles.createButtonText}>Create Course</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.form}>
              <View style={styles.successBanner}>
                <Ionicons name="checkmark-circle" size={32} color="#2E7D32" />
                <Text style={styles.successText}>Course created successfully!</Text>
              </View>

              <Text style={styles.formTitle}>Add Content (Optional)</Text>
              <Text style={styles.formSubtitle}>
                You can add modules and lectures now, or do it later from your dashboard.
              </Text>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Module Name</Text>
                <View style={styles.inputWithButton}>
                  <TextInput
                    style={[styles.input, { flex: 1, marginBottom: 0 }]}
                    placeholder="e.g., Introduction to Tajweed"
                    value={moduleName}
                    onChangeText={setModuleName}
                  />
                  <TouchableOpacity
                    style={styles.addButton}
                    onPress={handleAddModule}
                    disabled={addingContent}
                  >
                    {addingContent ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="add" size={24} color="#FFFFFF" />
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.noteBox}>
                <Ionicons name="information-circle" size={20} color="#2E7D32" />
                <Text style={styles.noteText}>
                  To add lectures with videos, please go to your dashboard and manage the course from there.
                </Text>
              </View>

              <TouchableOpacity style={styles.finishButton} onPress={handleFinish}>
                <Text style={styles.finishButtonText}>Finish & Go to Dashboard</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  content: {
    flex: 1,
  },
  form: {
    padding: 20,
  },
  formTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  formSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  categoryList: {
    flexDirection: 'row',
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DDD',
    marginRight: 8,
  },
  categoryChipActive: {
    backgroundColor: '#2E7D32',
    borderColor: '#2E7D32',
  },
  categoryChipText: {
    fontSize: 14,
    color: '#666',
  },
  categoryChipTextActive: {
    color: '#FFFFFF',
  },
  pricingOptions: {
    flexDirection: 'row',
    gap: 16,
  },
  pricingOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pricingOptionActive: {},
  pricingOptionText: {
    fontSize: 16,
    color: '#333',
  },
  createButton: {
    backgroundColor: '#2E7D32',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
    marginTop: 12,
  },
  createButtonDisabled: {
    opacity: 0.6,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    padding: 16,
    borderRadius: 12,
    gap: 12,
    marginBottom: 24,
  },
  successText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2E7D32',
  },
  inputWithButton: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  addButton: {
    backgroundColor: '#2E7D32',
    width: 48,
    height: 48,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  noteBox: {
    flexDirection: 'row',
    backgroundColor: '#E8F5E9',
    padding: 12,
    borderRadius: 8,
    gap: 8,
    marginBottom: 20,
  },
  noteText: {
    flex: 1,
    fontSize: 14,
    color: '#2E7D32',
  },
  finishButton: {
    backgroundColor: '#2E7D32',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  finishButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
