import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BASE_URL } from '../constants/api';
import { useAuth } from '../context/AuthContext';
import { authenticatedFetch } from '../services/api.helper';

type TripType = 'MOUNTAIN' | 'WATER' | 'HIKING';

interface TripData {
  title: string;
  type: TripType;
  dateFrom: string;
  dateTo: string;
  addressFrom: string;
  addressTo: string;
  complexity: number;
  detail: string;
  maxParticipants: number;
  price: number;
  whatIncluded: string;
  cancellationTerms: string;
}

const initialTripData: TripData = {
  title: '',
  type: 'MOUNTAIN',
  dateFrom: '',
  dateTo: '',
  addressFrom: '',
  addressTo: '',
  complexity: 1,
  detail: '',
  maxParticipants: 10,
  price: 0,
  whatIncluded: '',
  cancellationTerms: '',
};

const tripTypeOptions: Array<{ label: string; value: TripType }> = [
  { label: 'Горный', value: 'MOUNTAIN' },
  { label: 'Водный', value: 'WATER' },
  { label: 'Пеший', value: 'HIKING' },
];

export default function CreateTripScreen() {
  const navigation = useNavigation<any>();
  const { tokens, user } = useAuth();
  const [tripData, setTripData] = useState<TripData>(initialTripData);
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [success, setSuccess] = useState(false);

  const isGuide = user?.role === 'ROLE_GUIDE';
  const canCreate = Boolean(tokens) && isGuide;

  const isFormValid = useMemo(
    () =>
      tripData.title.trim() &&
      tripData.dateFrom.trim() &&
      tripData.dateTo.trim() &&
      tripData.addressFrom.trim() &&
      tripData.addressTo.trim(),
    [tripData],
  );

  const updateField = <K extends keyof TripData>(field: K, value: TripData[K]) => {
    setTripData(prev => ({ ...prev, [field]: value }));
  };

  const handleNumberChange = (
    field: 'complexity' | 'maxParticipants' | 'price',
    value: string,
    isFloat = false,
  ) => {
    const parsed = value === '' ? 0 : isFloat ? parseFloat(value) : parseInt(value, 10);
    updateField(field, Number.isNaN(parsed) ? 0 : parsed);
  };

  const handleSubmit = async () => {
    if (!canCreate) {
      return;
    }

    if (!isFormValid) {
      setErrorText('Заполните обязательные поля.');
      return;
    }

    setLoading(true);
    setErrorText('');
    setSuccess(false);

    try {
      const formData = new FormData();
      formData.append('request', JSON.stringify(tripData));

      const response = await authenticatedFetch(`${BASE_URL}/api/trips/create-trip`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Не удалось создать путешествие');
      }

      setSuccess(true);
      setTripData(initialTripData);
      Alert.alert('Успешно', 'Путешествие создано');
      navigation.navigate('Главная');
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : 'Не удалось создать путешествие');
    } finally {
      setLoading(false);
    }
  };

  if (!canCreate) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <View style={styles.emptyState}>
          <Text style={styles.title}>Создать путешествие</Text>
          <Text style={styles.emptyText}>
            Экран доступен только авторизованному гиду.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Создать новое путешествие</Text>

        <View style={styles.card}>
          <Text style={styles.label}>Название путешествия</Text>
          <TextInput
            style={styles.input}
            value={tripData.title}
            onChangeText={value => updateField('title', value)}
            placeholder="Название"
            placeholderTextColor="#8B9483"
          />

          <Text style={styles.label}>Тип</Text>
          <View style={styles.typeRow}>
            {tripTypeOptions.map(option => {
              const active = tripData.type === option.value;
              return (
                <Pressable
                  key={option.value}
                  style={[styles.typeChip, active && styles.typeChipActive]}
                  onPress={() => updateField('type', option.value)}
                >
                  <Text style={[styles.typeChipText, active && styles.typeChipTextActive]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.row}>
            <View style={styles.half}>
              <Text style={styles.label}>Сложность (1-5)</Text>
              <TextInput
                style={styles.input}
                value={tripData.complexity ? String(tripData.complexity) : ''}
                onChangeText={value => handleNumberChange('complexity', value)}
                keyboardType="number-pad"
                placeholder="1"
                placeholderTextColor="#8B9483"
              />
            </View>
            <View style={styles.half}>
              <Text style={styles.label}>Макс. участников</Text>
              <TextInput
                style={styles.input}
                value={tripData.maxParticipants ? String(tripData.maxParticipants) : ''}
                onChangeText={value => handleNumberChange('maxParticipants', value)}
                keyboardType="number-pad"
                placeholder="10"
                placeholderTextColor="#8B9483"
              />
            </View>
          </View>

          <Text style={styles.label}>Дата начала</Text>
          <TextInput
            style={styles.input}
            value={tripData.dateFrom}
            onChangeText={value => updateField('dateFrom', value)}
            placeholder="2026-05-01T09:00"
            placeholderTextColor="#8B9483"
          />

          <Text style={styles.label}>Дата завершения</Text>
          <TextInput
            style={styles.input}
            value={tripData.dateTo}
            onChangeText={value => updateField('dateTo', value)}
            placeholder="2026-05-03T18:00"
            placeholderTextColor="#8B9483"
          />

          <Text style={styles.label}>Откуда</Text>
          <TextInput
            style={styles.input}
            value={tripData.addressFrom}
            onChangeText={value => updateField('addressFrom', value)}
            placeholder="Точка старта"
            placeholderTextColor="#8B9483"
          />

          <Text style={styles.label}>Куда</Text>
          <TextInput
            style={styles.input}
            value={tripData.addressTo}
            onChangeText={value => updateField('addressTo', value)}
            placeholder="Точка финиша"
            placeholderTextColor="#8B9483"
          />

          <Text style={styles.label}>Цена</Text>
          <TextInput
            style={styles.input}
            value={tripData.price ? String(tripData.price) : ''}
            onChangeText={value => handleNumberChange('price', value, true)}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor="#8B9483"
          />

          <Text style={styles.label}>Детальное описание</Text>
          <TextInput
            style={[styles.input, styles.textarea]}
            value={tripData.detail}
            onChangeText={value => updateField('detail', value)}
            multiline
            textAlignVertical="top"
            placeholder="Опишите маршрут"
            placeholderTextColor="#8B9483"
          />

          <Text style={styles.label}>Что включено</Text>
          <TextInput
            style={[styles.input, styles.textareaSmall]}
            value={tripData.whatIncluded}
            onChangeText={value => updateField('whatIncluded', value)}
            multiline
            textAlignVertical="top"
            placeholder="Например: трансфер, питание, сопровождение"
            placeholderTextColor="#8B9483"
          />

          <Text style={styles.helperText}>
            Фото пока не загружаются с мобильной формы. Маршрут создаётся без вложений.
          </Text>

          {success ? <Text style={styles.successText}>Путешествие успешно создано.</Text> : null}
          {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

          <Pressable
            style={[styles.submitButton, (!isFormValid || loading) && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={!isFormValid || loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitButtonText}>Опубликовать путешествие</Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F4F6F0',
  },
  content: {
    padding: 18,
    paddingBottom: 32,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#22301A',
    marginBottom: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    shadowColor: '#10150D',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  label: {
    color: '#22301A',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 10,
  },
  input: {
    height: 52,
    borderWidth: 1,
    borderColor: '#D9DFD2',
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#1F281B',
    backgroundColor: '#FFFFFF',
  },
  textarea: {
    minHeight: 120,
    height: 120,
    paddingTop: 14,
  },
  textareaSmall: {
    minHeight: 88,
    height: 88,
    paddingTop: 14,
  },
  typeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  typeChip: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D9DFD2',
    backgroundColor: '#F8FAF5',
  },
  typeChipActive: {
    backgroundColor: '#2D5016',
    borderColor: '#2D5016',
  },
  typeChipText: {
    color: '#42503B',
    fontSize: 13,
    fontWeight: '700',
  },
  typeChipTextActive: {
    color: '#FFFFFF',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  half: {
    flex: 1,
  },
  helperText: {
    marginTop: 14,
    color: '#6E7768',
    fontSize: 13,
    lineHeight: 18,
  },
  successText: {
    marginTop: 14,
    color: '#2F8A1F',
    fontSize: 14,
    fontWeight: '700',
  },
  errorText: {
    marginTop: 14,
    color: '#BC2D2D',
    fontSize: 14,
    lineHeight: 18,
  },
  submitButton: {
    height: 56,
    borderRadius: 16,
    backgroundColor: '#2D5016',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  submitButtonDisabled: {
    backgroundColor: '#A8B09F',
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emptyText: {
    marginTop: 10,
    color: '#5E6758',
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
});
