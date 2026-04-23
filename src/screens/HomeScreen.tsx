import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BASE_URL } from '../constants/api';
import { authenticatedFetch } from '../services/api.helper';

type TripType = '' | 'HIKING' | 'MOUNTAIN' | 'WATER';

interface Trip {
  id: number;
  title: string;
  type: string;
  dateFrom?: string;
  dateTo?: string;
  previewImage?: string;
  price?: number;
  addressFrom?: string;
  addressTo?: string;
  complexity?: number;
  maxParticipants?: number;
}

interface TripsResponse {
  content?: Trip[];
  last?: boolean;
}

interface Filters {
  title: string;
  type: TripType;
  dateFrom: string;
  dateTo: string;
  page: number;
  size: number;
}

const initialFilters: Filters = {
  title: '',
  type: '',
  dateFrom: '',
  dateTo: '',
  page: 1,
  size: 6,
};

const tripTypeOptions: Array<{ label: string; value: TripType }> = [
  { label: 'Все типы', value: '' },
  { label: 'Пеший', value: 'HIKING' },
  { label: 'Горный', value: 'MOUNTAIN' },
  { label: 'Водный', value: 'WATER' },
];

const fallbackTripImage =
  'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=900&q=80';
const heroImage =
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1400&q=80';

const buildTripImageUrl = (previewImage?: string) => {
  if (!previewImage) {
    return fallbackTripImage;
  }

  if (previewImage.startsWith('http://') || previewImage.startsWith('https://')) {
    return previewImage;
  }

  return `${BASE_URL}${previewImage}`;
};

const getTripBadge = (trip: Trip) => {
  const now = new Date();
  const startDate = trip.dateFrom ? new Date(trip.dateFrom) : null;
  const endDate = trip.dateTo ? new Date(trip.dateTo) : null;

  const isInProgress =
    startDate &&
    endDate &&
    !Number.isNaN(startDate.getTime()) &&
    !Number.isNaN(endDate.getTime()) &&
    now >= startDate &&
    now <= endDate;

  const isCompleted =
    endDate &&
    !Number.isNaN(endDate.getTime()) &&
    now > endDate;

  if (isCompleted) {
    return { text: 'ЗАВЕРШЁН', style: styles.badgeCompleted };
  }

  if (isInProgress) {
    return { text: 'В ПРОЦЕССЕ', style: styles.badgeInProgress };
  }

  if ((trip.complexity ?? 0) > 3) {
    return { text: trip.type || 'Сложный', style: styles.badgeHard };
  }

  return { text: trip.type || 'Маршрут', style: styles.badgeEasy };
};

const formatDateRange = (dateFrom?: string, dateTo?: string) => {
  const values = [dateFrom, dateTo].filter(Boolean);
  if (!values.length) {
    return 'Даты уточняются';
  }

  return values.join(' - ');
};

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [errorText, setErrorText] = useState('');

  const isFiltersActive = useMemo(
    () =>
      filters.title !== initialFilters.title ||
      filters.type !== initialFilters.type ||
      filters.dateFrom !== initialFilters.dateFrom ||
      filters.dateTo !== initialFilters.dateTo,
    [filters],
  );

  const loadTrips = useCallback(async (currentFilters: Filters, append = false) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
      setErrorText('');
    }

    try {
      const searchParams = new URLSearchParams();
      Object.entries(currentFilters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          searchParams.append(key, String(value));
        }
      });

      const response = await authenticatedFetch(`${BASE_URL}/api/trips?${searchParams.toString()}`);
      if (!response.ok) {
        throw new Error('Не удалось загрузить маршруты');
      }

      const data: TripsResponse = await response.json();
      const nextTrips = Array.isArray(data?.content) ? data.content : [];

      setTrips(prevTrips => (append ? [...prevTrips, ...nextTrips] : nextTrips));
      setHasMore(Boolean(data) && !data.last && nextTrips.length > 0);
    } catch {
      if (!append) {
        setTrips([]);
        setErrorText('Не удалось загрузить маршруты. Проверьте соединение с сервером.');
      }
      setHasMore(false);
    } finally {
      if (append) {
        setLoadingMore(false);
      } else {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadTrips(initialFilters);
  }, [loadTrips]);

  const handleSearch = () => {
    const nextFilters = { ...filters, page: 1, size: 6 };
    setFilters(nextFilters);
    loadTrips(nextFilters);
  };

  const handleReset = () => {
    setFilters(initialFilters);
    loadTrips(initialFilters);
  };

  const handleLoadMore = () => {
    if (loading || loadingMore || !hasMore) {
      return;
    }

    const nextFilters = {
      ...filters,
      page: filters.page + 1,
      size: 6,
    };

    setFilters(nextFilters);
    loadTrips(nextFilters, true);
  };

  const renderTripCard = ({ item }: { item: Trip }) => {
    const badge = getTripBadge(item);

    return (
      <Pressable
        style={styles.card}
        onPress={() => navigation.navigate('tripDetail', { tripId: item.id })}
      >
        <View style={styles.cardImageWrap}>
          <Image source={{ uri: buildTripImageUrl(item.previewImage) }} style={styles.cardImage} />
          <View style={[styles.badge, badge.style]}>
            <Text style={styles.badgeText}>{badge.text}</Text>
          </View>
        </View>

        <View style={styles.cardContent}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {item.title || 'Маршрут'}
            </Text>
            <Text style={styles.cardPrice}>{item.price ? `${item.price} ₽` : 'По запросу'}</Text>
          </View>

          <Text style={styles.cardRoute} numberOfLines={2}>
            {item.addressFrom || 'Точка старта'} → {item.addressTo || 'Точка финиша'}
          </Text>

          <Text style={styles.cardDates}>{formatDateRange(item.dateFrom, item.dateTo)}</Text>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{item.complexity ?? '-'}/5</Text>
              <Text style={styles.statLabel}>Сложность</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{item.maxParticipants ?? '-'}</Text>
              <Text style={styles.statLabel}>Мест всего</Text>
            </View>
          </View>

          <Text style={styles.detailsLink}>Подробнее</Text>
        </View>
      </Pressable>
    );
  };

  const ListHeader = (
    <View>
      <ImageBackground source={{ uri: heroImage }} style={styles.hero} imageStyle={styles.heroImage}>
        <View style={styles.heroOverlay}>
          <Text style={styles.heroTitle}>Откройте мир пеших приключений</Text>

          <View style={styles.searchCard}>
            <View style={styles.formGroup}>
              <Text style={styles.label}>Название маршрута</Text>
              <TextInput
                placeholder="Например: Эльбрус, Алтай..."
                placeholderTextColor="#8E8E93"
                style={styles.input}
                value={filters.title}
                onChangeText={title => setFilters(prev => ({ ...prev, title }))}
              />
            </View>

            <View style={styles.formRow}>
              <View style={[styles.formGroup, styles.formHalf]}>
                <Text style={styles.label}>Дата начала</Text>
                <TextInput
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#8E8E93"
                  style={styles.input}
                  value={filters.dateFrom}
                  onChangeText={dateFrom => setFilters(prev => ({ ...prev, dateFrom }))}
                />
              </View>

              <View style={[styles.formGroup, styles.formHalf]}>
                <Text style={styles.label}>Дата окончания</Text>
                <TextInput
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#8E8E93"
                  style={styles.input}
                  value={filters.dateTo}
                  onChangeText={dateTo => setFilters(prev => ({ ...prev, dateTo }))}
                />
              </View>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Тип маршрута</Text>
              <View style={styles.chipsRow}>
                {tripTypeOptions.map(option => {
                  const isActive = filters.type === option.value;
                  return (
                    <Pressable
                      key={option.value || 'all'}
                      style={[styles.chip, isActive && styles.chipActive]}
                      onPress={() => setFilters(prev => ({ ...prev, type: option.value }))}
                    >
                      <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Pressable style={styles.searchButton} onPress={handleSearch}>
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.searchButtonText}>Найти маршруты</Text>
              )}
            </Pressable>

            {isFiltersActive && (
              <Pressable style={styles.resetButton} onPress={handleReset}>
                <Text style={styles.resetButtonText}>Очистить фильтры</Text>
              </Pressable>
            )}
          </View>
        </View>
      </ImageBackground>

      <View style={styles.resultsHeader}>
        <Text style={styles.resultsTitle}>Популярные маршруты</Text>
        <Text style={styles.resultsSubtitle}>
          Подберите путешествие по направлению, датам и типу маршрута
        </Text>
      </View>

      {errorText ? <Text style={styles.infoText}>{errorText}</Text> : null}
      {!loading && !errorText && trips.length === 0 ? (
        <Text style={styles.infoText}>Маршруты не найдены</Text>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <FlatList
        data={trips}
        renderItem={renderTripCard}
        keyExtractor={item => item.id.toString()}
        ListHeaderComponent={ListHeader}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.35}
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footerLoader}>
              <ActivityIndicator color="#2D5016" />
              <Text style={styles.footerLoaderText}>Загрузка...</Text>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F4F6F0',
  },
  contentContainer: {
    paddingBottom: 32,
  },
  hero: {
    minHeight: 680,
    justifyContent: 'flex-start',
  },
  heroImage: {
    resizeMode: 'cover',
  },
  heroOverlay: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 26,
    paddingBottom: 28,
    backgroundColor: 'rgba(0, 0, 0, 0.38)',
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 22,
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  searchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  formGroup: {
    marginBottom: 14,
  },
  formRow: {
    flexDirection: 'row',
    gap: 12,
  },
  formHalf: {
    flex: 1,
  },
  label: {
    color: '#22301A',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  input: {
    height: 54,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D9DFD2',
    paddingHorizontal: 16,
    fontSize: 15,
    color: '#20241F',
    backgroundColor: '#FFFFFF',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D9DFD2',
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: '#F8FAF5',
  },
  chipActive: {
    backgroundColor: '#2D5016',
    borderColor: '#2D5016',
  },
  chipText: {
    color: '#42503B',
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  searchButton: {
    height: 58,
    borderRadius: 16,
    backgroundColor: '#2D5016',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    shadowColor: '#2D5016',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  searchButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  resetButton: {
    alignSelf: 'center',
    marginTop: 14,
    paddingVertical: 6,
  },
  resetButtonText: {
    color: '#66725F',
    fontSize: 14,
    textDecorationLine: 'underline',
  },
  resultsHeader: {
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 10,
  },
  resultsTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#22301A',
    marginBottom: 6,
  },
  resultsSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#65705E',
  },
  infoText: {
    paddingHorizontal: 18,
    paddingTop: 12,
    color: '#5E6758',
    fontSize: 15,
  },
  card: {
    marginHorizontal: 18,
    marginTop: 16,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    shadowColor: '#10150D',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  cardImageWrap: {
    height: 220,
    backgroundColor: '#D7DDD2',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  badge: {
    position: 'absolute',
    top: 14,
    left: 14,
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  badgeCompleted: {
    backgroundColor: '#6C757D',
  },
  badgeInProgress: {
    backgroundColor: '#C77600',
  },
  badgeHard: {
    backgroundColor: '#A63A2F',
  },
  badgeEasy: {
    backgroundColor: '#2D5016',
  },
  cardContent: {
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '800',
    color: '#1F251B',
  },
  cardPrice: {
    fontSize: 16,
    fontWeight: '800',
    color: '#2D5016',
  },
  cardRoute: {
    fontSize: 14,
    lineHeight: 20,
    color: '#586252',
    marginBottom: 8,
  },
  cardDates: {
    fontSize: 13,
    color: '#7A8474',
    marginBottom: 14,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statBox: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: '#F4F6F0',
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#22301A',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 12,
    color: '#65705E',
  },
  detailsLink: {
    marginTop: 14,
    color: '#2D5016',
    fontSize: 15,
    fontWeight: '800',
  },
  footerLoader: {
    paddingTop: 18,
    alignItems: 'center',
    gap: 8,
  },
  footerLoaderText: {
    color: '#65705E',
    fontSize: 14,
  },
});
