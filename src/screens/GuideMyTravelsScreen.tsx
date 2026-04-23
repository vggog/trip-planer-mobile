import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BASE_URL } from '../constants/api';
import { useAuth } from '../context/AuthContext';
import { authenticatedFetch } from '../services/api.helper';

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

type GuideTripFilter = 'all' | 'upcoming' | 'past';

const fallbackTripImage =
  'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=900&q=80';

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

  const isCompleted = endDate && !Number.isNaN(endDate.getTime()) && now > endDate;

  if (isCompleted) {
    return { text: 'ЗАВЕРШЕН', style: styles.badgeCompleted };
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

export default function GuideMyTravelsScreen() {
  const navigation = useNavigation<any>();
  const { tokens, user } = useAuth();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [filter, setFilter] = useState<GuideTripFilter>('all');

  const loadTrips = useCallback(async () => {
    if (!tokens || user?.role !== 'ROLE_GUIDE') {
      setTrips([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    setErrorText('');

    try {
      const profileResponse = await authenticatedFetch(`${BASE_URL}/api/guides/profile`);
      if (!profileResponse.ok) {
        throw new Error('Не удалось загрузить профиль гида');
      }

      const profile = await profileResponse.json();
      if (!profile?.id) {
        throw new Error('Не найден id гида');
      }

      const tripsResponse = await authenticatedFetch(`${BASE_URL}/api/guide/${profile.id}/trips`);
      if (!tripsResponse.ok) {
        throw new Error('Не удалось загрузить путешествия гида');
      }

      const data = await tripsResponse.json();
      const nextTrips = Array.isArray(data) ? data : Array.isArray(data?.content) ? data.content : [];
      setTrips(nextTrips);
    } catch (error) {
      console.error('Guide trips load error', error);
      setTrips([]);
      setErrorText('Не удалось загрузить путешествия. Проверьте соединение с сервером.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tokens, user?.role]);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  const filteredTrips = useMemo(() => {
    const now = new Date();

    return trips.filter(trip => {
      if (filter === 'all') {
        return true;
      }

      const tripEnd = trip.dateTo ? new Date(trip.dateTo) : null;
      if (!tripEnd || Number.isNaN(tripEnd.getTime())) {
        return filter !== 'past';
      }

      return filter === 'past' ? tripEnd < now : tripEnd >= now;
    });
  }, [filter, trips]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadTrips();
  };

  const renderFilterButton = (nextFilter: GuideTripFilter, label: string) => {
    const isActive = nextFilter === filter;

    return (
      <Pressable
        style={[styles.filterButton, isActive && styles.filterButtonActive]}
        onPress={() => setFilter(nextFilter)}
      >
        <Text style={[styles.filterButtonText, isActive && styles.filterButtonTextActive]}>{label}</Text>
      </Pressable>
    );
  };

  const renderTripCard = ({ item }: { item: Trip }) => {
    const badge = getTripBadge(item);

    return (
      <Pressable style={styles.card} onPress={() => navigation.navigate('tripDetail', { tripId: item.id })}>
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

  const listHeader = (
    <View style={styles.headerBlock}>
      <Text style={styles.title}>Мои путешествия</Text>
      <Text style={styles.subtitle}>Все маршруты, которые вы создали как гид</Text>

      <View style={styles.filterRow}>
        {renderFilterButton('all', 'Все')}
        {renderFilterButton('upcoming', 'Предстоящие')}
        {renderFilterButton('past', 'Прошедшие')}
      </View>
    </View>
  );

  if (!tokens || user?.role !== 'ROLE_GUIDE') {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <View style={styles.emptyState}>
          <Text style={styles.title}>Мои путешествия</Text>
          <Text style={styles.emptyText}>Экран доступен только гиду после входа.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {loading ? (
        <View style={styles.emptyState}>
          <ActivityIndicator size="large" color="#2D5016" />
          <Text style={styles.loadingText}>Загрузка...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredTrips}
          renderItem={renderTripCard}
          keyExtractor={item => item.id.toString()}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              {errorText ||
                (filter === 'past'
                  ? 'У вас пока нет прошедших путешествий'
                  : filter === 'upcoming'
                    ? 'У вас пока нет предстоящих путешествий'
                    : 'У вас пока нет созданных путешествий')}
            </Text>
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#2D5016" />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F4F6F0',
  },
  listContent: {
    paddingBottom: 32,
  },
  headerBlock: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 8,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#22301A',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#65705E',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    marginBottom: 2,
  },
  filterButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#C9D4C2',
    backgroundColor: '#F7FAF5',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  filterButtonActive: {
    backgroundColor: '#2D5016',
    borderColor: '#2D5016',
  },
  filterButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#2D5016',
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: '#5E6758',
  },
  emptyText: {
    paddingHorizontal: 18,
    paddingTop: 18,
    textAlign: 'center',
    color: '#5E6758',
    fontSize: 15,
    lineHeight: 22,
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
});
