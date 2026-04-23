import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BASE_URL } from '../constants/api';
import { authenticatedFetch } from '../services/api.helper';

type TripFilter = 'all' | 'upcoming' | 'past';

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

export default function GuideTripsScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const guideId = route.params?.guideId;
  const guideName = route.params?.guideName?.trim() || 'гида';

  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(false);
  const [tripFilter, setTripFilter] = useState<TripFilter>('all');

  useEffect(() => {
    if (!guideId) {
      setTrips([]);
      return;
    }

    const loadGuideTrips = async () => {
      setLoading(true);
      try {
        const response = await authenticatedFetch(`${BASE_URL}/api/guide/${guideId}/trips`);
        if (!response.ok) {
          throw new Error('Не удалось загрузить путешествия гида');
        }

        const data = await response.json();
        const nextTrips = Array.isArray(data) ? data : Array.isArray(data?.content) ? data.content : [];
        setTrips(nextTrips);
      } catch {
        setTrips([]);
      } finally {
        setLoading(false);
      }
    };

    loadGuideTrips();
  }, [guideId]);

  const displayedTrips = useMemo(() => {
    const now = new Date();

    return trips.filter(trip => {
      if (tripFilter === 'all') {
        return true;
      }

      const tripEnd = trip.dateTo ? new Date(trip.dateTo) : null;
      if (!tripEnd || Number.isNaN(tripEnd.getTime())) {
        return tripFilter !== 'past';
      }

      return tripFilter === 'past' ? tripEnd < now : tripEnd >= now;
    });
  }, [tripFilter, trips]);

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

  const header = (
    <View style={styles.headerBlock}>
      <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
        <Text style={styles.backButtonText}>← Назад</Text>
      </Pressable>

      <Text style={styles.title}>Гид {guideName}</Text>

      <View style={styles.filterRow}>
        {[
          { key: 'all', label: 'Все' },
          { key: 'upcoming', label: 'Предстоящие' },
          { key: 'past', label: 'Прошедшие' },
        ].map(filter => {
          const active = tripFilter === filter.key;
          return (
            <Pressable
              key={filter.key}
              style={[styles.filterButton, active && styles.filterButtonActive]}
              onPress={() => setTripFilter(filter.key as TripFilter)}
            >
              <Text style={[styles.filterButtonText, active && styles.filterButtonTextActive]}>
                {filter.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const emptyText =
    tripFilter === 'past'
      ? 'У этого гида пока нет прошедших путешествий'
      : tripFilter === 'upcoming'
        ? 'У этого гида пока нет предстоящих путешествий'
        : 'У этого гида пока нет путешествий';

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {loading ? (
        <View style={styles.emptyState}>
          <ActivityIndicator size="large" color="#2D5016" />
          <Text style={styles.loadingText}>Загрузка...</Text>
        </View>
      ) : (
        <FlatList
          data={displayedTrips}
          renderItem={renderTripCard}
          keyExtractor={item => item.id.toString()}
          ListHeaderComponent={header}
          ListEmptyComponent={<Text style={styles.emptyText}>{emptyText}</Text>}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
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
    paddingTop: 10,
    paddingBottom: 8,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    marginBottom: 6,
  },
  backButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2D5016',
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#22301A',
    marginBottom: 14,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  filterButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#CFE0C5',
    backgroundColor: '#FFFFFF',
  },
  filterButtonActive: {
    backgroundColor: '#2D5016',
    borderColor: '#2D5016',
  },
  filterButtonText: {
    color: '#2D5016',
    fontSize: 14,
    fontWeight: '700',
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
