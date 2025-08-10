import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  Image,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Camera, Check, X } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { Colors } from '@/constants/Colors';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';

const { width: screenWidth } = Dimensions.get('window');

const GENDER_OPTIONS = [
  { value: 'male', label: 'Erkek' },
  { value: 'female', label: 'Kadın' },
  { value: 'non_binary', label: 'Non-binary' },
];

const ORIENTATION_OPTIONS = [
  { value: 'straight', label: 'Heteroseksüel' },
  { value: 'gay', label: 'Gay' },
  { value: 'lesbian', label: 'Lezbiyen' },
  { value: 'bisexual', label: 'Biseksüel' },
  { value: 'pansexual', label: 'Panseksüel' },
];

const INTENT_OPTIONS = [
  { value: 'dating', label: 'Çıkmak' },
  { value: 'relationship', label: 'İlişki' },
  { value: 'friends', label: 'Arkadaşlık' },
  { value: 'networking', label: 'Networking' },
];

export default function ProfileCreationScreen() {
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Form data
  const [displayName, setDisplayName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<string>('');
  const [orientation, setOrientation] = useState<string[]>([]);
  const [intents, setIntents] = useState<string[]>([]);
  const [bio, setBio] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);

  const handleNext = () => {
    if (step === 1) {
      if (!displayName.trim() || !dateOfBirth || !gender) {
        Alert.alert('Eksik Bilgi', 'Lütfen tüm alanları doldurun');
        return;
      }
      
      // Check age (must be 18+)
      const age = calculateAge(dateOfBirth);
      if (age < 18) {
        Alert.alert('Yaş Sınırı', 'BeeLine 18 yaş ve üzeri kullanıcılar içindir');
        return;
      }
    }

    if (step === 2) {
      if (orientation.length === 0 || intents.length === 0) {
        Alert.alert('Eksik Bilgi', 'Lütfen tercihlerinizi belirtin');
        return;
      }
    }

    if (step === 3) {
      if (photos.length === 0) {
        Alert.alert('Fotoğraf Gerekli', 'En az bir fotoğraf eklemelisin');
        return;
      }
    }

    if (step < 4) {
      setStep(step + 1);
    } else {
      handleSubmit();
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const calculateAge = (birthDate: string): number => {
    const today = new Date();
    const birth = new Date(birthDate);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    
    return age;
  };

  const toggleSelection = (value: string, currentArray: string[], setter: (arr: string[]) => void) => {
    if (currentArray.includes(value)) {
      setter(currentArray.filter(item => item !== value));
    } else {
      setter([...currentArray, value]);
    }
  };

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('İzin Gerekli', 'Fotoğraf seçmek için galeri izni gerekli');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [3, 4],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        const imageUri = result.assets[0].uri;
        setPhotos(prev => [...prev, imageUri]);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Hata', 'Fotoğraf seçilemedi');
    }
  };

  const removePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!user) return;

    setLoading(true);
    try {
      // Create user record
      const { error: userError } = await supabase
        .from('users')
        .upsert({
          id: user.id,
          phone: user.phone || '',
          email: user.email,
          date_of_birth: dateOfBirth,
          gender: gender as any,
          orientation: orientation as any,
          intents: intents as any,
          location: null, // Will be set when location permission is granted
        });

      if (userError) throw userError;

      // Create profile
      const { error: profileError } = await supabase
        .from('profiles')
        .upsert({
          user_id: user.id,
          display_name: displayName.trim(),
          bio: bio.trim() || null,
          is_complete: true,
        });

      if (profileError) throw profileError;

      // Upload photos (simplified - in production would upload to Supabase Storage)
      if (photos.length > 0) {
        const photoRecords = photos.map((url, index) => ({
          user_id: user.id,
          url,
          order_index: index,
          is_primary: index === 0,
        }));

        const { error: photosError } = await supabase
          .from('photos')
          .insert(photoRecords);

        if (photosError) throw photosError;
      }

      // Create default preferences
      const { error: preferencesError } = await supabase
        .from('preferences')
        .upsert({
          user_id: user.id,
          age_min: 18,
          age_max: 35,
          distance_km: 50,
          preferred_genders: gender === 'male' ? ['female'] : ['male'],
        });

      if (preferencesError) throw preferencesError;

      // Create default subscription
      const { error: subscriptionError } = await supabase
        .from('subscriptions')
        .upsert({
          user_id: user.id,
          tier: 'free',
          status: 'active',
        });

      if (subscriptionError) throw subscriptionError;

      // Navigate to main app
      router.replace('/(tabs)/discover');
    } catch (error) {
      console.error('Error creating profile:', error);
      Alert.alert('Hata', 'Profil oluşturulamadı');
    } finally {
      setLoading(false);
    }
  };

  const renderStep1 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Temel Bilgiler</Text>
      <Text style={styles.stepSubtitle}>Kendini tanıtalım</Text>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Adın</Text>
        <TextInput
          style={styles.input}
          placeholder="Adını gir"
          value={displayName}
          onChangeText={setDisplayName}
          maxLength={50}
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Doğum Tarihi</Text>
        <TextInput
          style={styles.input}
          placeholder="GG/AA/YYYY"
          value={dateOfBirth}
          onChangeText={setDateOfBirth}
          keyboardType="numeric"
        />
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Cinsiyet</Text>
        <View style={styles.optionsContainer}>
          {GENDER_OPTIONS.map(option => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                gender === option.value && styles.selectedOption
              ]}
              onPress={() => setGender(option.value)}
            >
              <Text style={[
                styles.optionText,
                gender === option.value && styles.selectedOptionText
              ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Tercihler</Text>
      <Text style={styles.stepSubtitle}>Kimleri arıyorsun?</Text>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Cinsel Yönelim</Text>
        <View style={styles.optionsContainer}>
          {ORIENTATION_OPTIONS.map(option => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                orientation.includes(option.value) && styles.selectedOption
              ]}
              onPress={() => toggleSelection(option.value, orientation, setOrientation)}
            >
              <Text style={[
                styles.optionText,
                orientation.includes(option.value) && styles.selectedOptionText
              ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.inputGroup}>
        <Text style={styles.label}>Aradığın</Text>
        <View style={styles.optionsContainer}>
          {INTENT_OPTIONS.map(option => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                intents.includes(option.value) && styles.selectedOption
              ]}
              onPress={() => toggleSelection(option.value, intents, setIntents)}
            >
              <Text style={[
                styles.optionText,
                intents.includes(option.value) && styles.selectedOptionText
              ]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  const renderStep3 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Fotoğraflar</Text>
      <Text style={styles.stepSubtitle}>Kendini en iyi şekilde göster</Text>

      <View style={styles.photosGrid}>
        {[...Array(6)].map((_, index) => (
          <TouchableOpacity
            key={index}
            style={styles.photoSlot}
            onPress={photos[index] ? () => removePhoto(index) : pickImage}
          >
            {photos[index] ? (
              <>
                <Image source={{ uri: photos[index] }} style={styles.photo} />
                <TouchableOpacity 
                  style={styles.removePhotoButton}
                  onPress={() => removePhoto(index)}
                >
                  <X size={16} color={Colors.white} />
                </TouchableOpacity>
              </>
            ) : (
              <View style={styles.addPhotoButton}>
                <Camera size={32} color={Colors.gray400} />
                <Text style={styles.addPhotoText}>
                  {index === 0 ? 'Ana Fotoğraf' : 'Fotoğraf Ekle'}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  const renderStep4 = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Biyografi</Text>
      <Text style={styles.stepSubtitle}>Kendini tanıt (isteğe bağlı)</Text>

      <TextInput
        style={styles.bioInput}
        placeholder="Kendinden bahset..."
        value={bio}
        onChangeText={setBio}
        multiline
        maxLength={500}
        textAlignVertical="top"
      />

      <Text style={styles.characterCount}>{bio.length}/500</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${(step / 4) * 100}%` }]} />
        </View>
        <Text style={styles.progressText}>{step}/4</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {step === 1 && renderStep1()}
        {step === 2 && renderStep2()}
        {step === 3 && renderStep3()}
        {step === 4 && renderStep4()}
      </ScrollView>

      {/* Navigation Buttons */}
      <View style={styles.navigation}>
        {step > 1 && (
          <TouchableOpacity style={styles.backButton} onPress={handleBack}>
            <Text style={styles.backButtonText}>Geri</Text>
          </TouchableOpacity>
        )}
        
        <TouchableOpacity
          style={[styles.nextButton, loading && styles.disabledButton]}
          onPress={handleNext}
          disabled={loading}
        >
          <Text style={styles.nextButtonText}>
            {loading ? 'Kaydediliyor...' : step === 4 ? 'Tamamla' : 'İleri'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    gap: 12,
  },
  progressBar: {
    flex: 1,
    height: 4,
    backgroundColor: Colors.gray200,
    borderRadius: 2,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.primary,
    borderRadius: 2,
  },
  progressText: {
    fontSize: 14,
    color: Colors.gray600,
    fontWeight: '500',
  },
  content: {
    flex: 1,
  },
  stepContainer: {
    padding: 20,
  },
  stepTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: Colors.gray900,
    marginBottom: 8,
  },
  stepSubtitle: {
    fontSize: 16,
    color: Colors.gray600,
    marginBottom: 32,
  },
  inputGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.gray900,
    marginBottom: 8,
  },
  input: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: Colors.gray900,
    borderWidth: 1,
    borderColor: Colors.gray200,
  },
  bioInput: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: Colors.gray900,
    borderWidth: 1,
    borderColor: Colors.gray200,
    height: 120,
    marginBottom: 8,
  },
  characterCount: {
    fontSize: 12,
    color: Colors.gray500,
    textAlign: 'right',
  },
  optionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionButton: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.gray300,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  selectedOption: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  optionText: {
    fontSize: 14,
    color: Colors.gray700,
    fontWeight: '500',
  },
  selectedOptionText: {
    color: Colors.white,
  },
  photosGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  photoSlot: {
    width: (screenWidth - 64) / 3,
    height: (screenWidth - 64) / 3 * 1.3,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  addPhotoButton: {
    width: '100%',
    height: '100%',
    backgroundColor: Colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.gray300,
    borderStyle: 'dashed',
  },
  addPhotoText: {
    fontSize: 12,
    color: Colors.gray600,
    marginTop: 8,
    textAlign: 'center',
  },
  removePhotoButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: Colors.error,
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navigation: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 20,
    gap: 12,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: Colors.gray200,
  },
  backButton: {
    flex: 1,
    backgroundColor: Colors.gray100,
    borderRadius: 28,
    paddingVertical: 16,
    alignItems: 'center',
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.gray700,
  },
  nextButton: {
    flex: 2,
    backgroundColor: Colors.primary,
    borderRadius: 28,
    paddingVertical: 16,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: Colors.gray300,
  },
  nextButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.white,
  },
});