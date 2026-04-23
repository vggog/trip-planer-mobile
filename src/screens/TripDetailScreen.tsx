import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BASE_URL } from '../constants/api';
import { useAuth } from '../context/AuthContext';
import { authenticatedFetch } from '../services/api.helper';

interface TripReview {
  text: string;
  rating: number;
  travelerId: number;
  travelerName: string;
}

interface TripDetail {
  id: number;
  title: string;
  type: string;
  dateFrom: string;
  dateTo: string;
  detail?: string;
  whatIncluded?: string;
  price?: number;
  maxParticipants?: number;
  currentParticipants?: number;
  hasAvailableSpots?: boolean;
  guideName?: string;
  guideEmail?: string;
  guideId?: number;
  mediaUrls?: string[];
}

interface TravelerProfile {
  id: number;
}

const fallbackTripImage =
  'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=1200&q=80';

const buildImageUrl = (path?: string) => {
  if (!path) {
    return fallbackTripImage;
  }

  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }

  return `${BASE_URL}${path}`;
};

const formatDateWithTime = (dateStr?: string) => {
  if (!dateStr) {
    return { day: 'Дата уточняется', time: '' };
  }

  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) {
    return { day: 'Дата уточняется', time: '' };
  }

  return {
    day: date.toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }),
    time: date.toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
};

const renderStars = (rating: number) => {
  const normalized = Math.min(5, Math.max(0, Math.round(Number(rating)) || 0));

  return (
    <View style={styles.starsRow}>
      {Array.from({ length: 5 }, (_, index) => (
        <Text
          key={index}
          style={[styles.star, index < normalized ? styles.starFilled : styles.starEmpty]}
        >
          ★
        </Text>
      ))}
    </View>
  );
};

export default function TripDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { tokens, user } = useAuth();
  const tripId = route.params?.tripId;

  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [reviews, setReviews] = useState<TripReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [currentTravelerId, setCurrentTravelerId] = useState<number | null>(null);
  const [isAlreadyBooked, setIsAlreadyBooked] = useState(false);
  const [isBooking, setIsBooking] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);
  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState<number | null>(null);

  const loadReviews = useCallback(async () => {
    if (!tripId) {
      setReviews([]);
      return;
    }

    setReviewsLoading(true);
    try {
      const response = await authenticatedFetch(`${BASE_URL}/api/reviews/${tripId}`);
      if (!response.ok) {
        throw new Error('Не удалось загрузить отзывы');
      }

      const data = await response.json();
      setReviews(Array.isArray(data) ? data : []);
    } catch {
      setReviews([]);
    } finally {
      setReviewsLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    if (!tripId) {
      setTrip(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setBookingError('');
    setShowSuccess(false);

    authenticatedFetch(`${BASE_URL}/api/trips/${tripId}`)
      .then(async response => {
        if (!response.ok) {
          throw new Error('Маршрут не найден');
        }

        const data = await response.json();
        setTrip(data);
      })
      .catch(() => setTrip(null))
      .finally(() => setLoading(false));
  }, [tripId]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    if (!tripId || user?.role !== 'ROLE_TRAVELER' || !tokens) {
      setIsAlreadyBooked(false);
      return;
    }

    authenticatedFetch(`${BASE_URL}/api/trips/traveler`)
      .then(async response => {
        if (!response.ok) {
          throw new Error('Не удалось получить бронирования');
        }

        const data = await response.json();
        const travelerTrips = Array.isArray(data)
          ? data
          : Array.isArray(data?.content)
            ? data.content
            : [];
        const alreadyBooked = travelerTrips.some(
          (travelerTrip: { id: number }) => String(travelerTrip.id) === String(tripId),
        );
        setIsAlreadyBooked(alreadyBooked);
      })
      .catch(() => setIsAlreadyBooked(false));
  }, [tripId, tokens, user]);

  useEffect(() => {
    if (user?.role !== 'ROLE_TRAVELER' || !tokens) {
      setCurrentTravelerId(null);
      return;
    }

    authenticatedFetch(`${BASE_URL}/api/travelers/profile`)
      .then(async response => {
        if (!response.ok) {
          throw new Error('Не удалось загрузить профиль');
        }

        const data: TravelerProfile = await response.json();
        setCurrentTravelerId(data.id);
      })
      .catch(() => setCurrentTravelerId(null));
  }, [tokens, user]);

  const galleryImages = useMemo(
    () => (trip?.mediaUrls?.length ? trip.mediaUrls.map(buildImageUrl) : [fallbackTripImage]),
    [trip],
  );

  const now = new Date();
  const tripStart = trip?.dateFrom ? new Date(trip.dateFrom) : null;
  const tripEnd = trip?.dateTo ? new Date(trip.dateTo) : null;
  const hasValidTripDates =
    tripStart && tripEnd && !Number.isNaN(tripStart.getTime()) && !Number.isNaN(tripEnd.getTime());
  const isTripCompleted = Boolean(hasValidTripDates && tripEnd && now > tripEnd);
  const isTripInProgress = Boolean(
    hasValidTripDates && tripStart && tripEnd && now >= tripStart && now <= tripEnd,
  );
  const isTripStarted = Boolean(hasValidTripDates && tripStart && now >= tripStart);
  const isTraveler = user?.role === 'ROLE_TRAVELER';
  const canBook = !tokens || isTraveler;
  const hasUserReview =
    currentTravelerId !== null && reviews.some(review => review.travelerId === currentTravelerId);
  const canAddReview =
    Boolean(tokens) &&
    isTraveler &&
    isAlreadyBooked &&
    isTripCompleted &&
    !reviewsLoading &&
    !hasUserReview;

  const bookingStatusMessage = isTripCompleted
    ? 'Бронирование закрыто: путешествие завершено'
    : isTripInProgress
      ? 'Бронирование закрыто: путешествие уже началось'
      : isTraveler && isAlreadyBooked
        ? 'Забронировано'
        : '';

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }

    navigation.navigate('Главная');
  };

  const handleOpenMessages = () => {
    if (!tokens) {
      navigation.navigate('Профиль');
      return;
    }

    navigation.navigate('Чаты', {
      tripName: trip?.title,
      guideEmail: trip?.guideEmail,
    });
  };

  const handleBooking = async () => {
    if (!tripId) {
      return;
    }

    if (!tokens) {
      navigation.navigate('Профиль');
      return;
    }

    setBookingError('');
    setIsBooking(true);

    try {
      const response = await authenticatedFetch(`${BASE_URL}/api/travelers/bookings`, {
        method: 'POST',
        body: JSON.stringify({ tripId: Number(tripId) }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Ошибка бронирования');
      }

      setIsAlreadyBooked(true);
      setShowSuccess(true);
      Alert.alert('Успешно', 'Бронирование подтверждено');
    } catch (error) {
      setBookingError(error instanceof Error ? error.message : 'Ошибка бронирования');
    } finally {
      setIsBooking(false);
    }
  };

  const handleReviewSubmit = async () => {
    if (!tripId || !canAddReview) {
      return;
    }

    const text = reviewText.trim();
    if (!text) {
      setReviewError('Введите текст отзыва');
      return;
    }

    if (reviewRating < 1 || reviewRating > 5) {
      setReviewError('Выберите оценку');
      return;
    }

    setReviewError('');
    setReviewSubmitting(true);

    try {
      const response = await authenticatedFetch(`${BASE_URL}/api/reviews/add-review`, {
        method: 'POST',
        body: JSON.stringify({
          tripId: Number(tripId),
          text,
          rating: reviewRating,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Не удалось отправить отзыв');
      }

      setReviewSuccess(true);
      setReviewText('');
      setReviewRating(0);
      loadReviews();
    } catch (error) {
      setReviewError(error instanceof Error ? error.message : 'Не удалось отправить отзыв');
    } finally {
      setReviewSubmitting(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centeredScreen} edges={['top']}>
        <ActivityIndicator size="large" color="#2D5016" />
        <Text style={styles.loaderText}>Загрузка...</Text>
      </SafeAreaView>
    );
  }

  if (!trip) {
    return (
      <SafeAreaView style={styles.centeredScreen} edges={['top']}>
        <Text style={styles.errorTitle}>Маршрут не найден</Text>
        <Pressable style={styles.secondaryButton} onPress={handleBack}>
          <Text style={styles.secondaryButtonText}>Назад</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const startInfo = formatDateWithTime(trip.dateFrom);
  const endInfo = formatDateWithTime(trip.dateTo);
  const spotsLeft = Math.max(0, (trip.maxParticipants ?? 0) - (trip.currentParticipants ?? 0));

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Pressable style={styles.backButton} onPress={handleBack}>
          <Text style={styles.backButtonText}>← Назад</Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.title}>{trip.title}</Text>
          <View style={styles.typeBadge}>
            <Text style={styles.typeBadgeText}>{trip.type}</Text>
          </View>
        </View>

        {showSuccess ? (
          <View style={styles.successBanner}>
            <Text style={styles.successTitle}>Успешно</Text>
            <Text style={styles.successText}>Бронирование подтверждено</Text>
          </View>
        ) : null}

        <Image source={{ uri: galleryImages[0] }} style={styles.heroImage} />

        <View style={styles.priceCardMobile}>
          <Text style={styles.price}>{trip.price ? `${trip.price} ₽` : 'По запросу'}</Text>
          <Text style={styles.spotsText}>
            {trip.hasAvailableSpots ? `Мест осталось: ${spotsLeft}` : 'Мест нет'}
          </Text>

          {canBook && !bookingStatusMessage ? (
            <>
              <Pressable
                style={[
                  styles.bookButton,
                  (!trip.hasAvailableSpots || isBooking || showSuccess) && styles.bookButtonDisabled,
                ]}
                onPress={handleBooking}
                disabled={!trip.hasAvailableSpots || isBooking || showSuccess}
              >
                <Text style={styles.bookButtonText}>
                  {isBooking ? 'Секунду...' : showSuccess ? 'Готово!' : 'Забронировать'}
                </Text>
              </Pressable>
              {bookingError ? <Text style={styles.bookingError}>{bookingError}</Text> : null}
            </>
          ) : null}

          {canBook && bookingStatusMessage ? (
            <View style={styles.bookingStatusBox}>
              <Text style={styles.bookingStatusText}>{bookingStatusMessage}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>График похода</Text>
          <View style={styles.timeline}>
            <View style={styles.timelineItem}>
              <Text style={styles.timelineLabel}>Старт</Text>
              <Text style={styles.timelineDay}>{startInfo.day}</Text>
              {startInfo.time ? <Text style={styles.timelineTime}>{startInfo.time}</Text> : null}
            </View>
            <View style={styles.timelineDivider} />
            <View style={styles.timelineItem}>
              <Text style={styles.timelineLabel}>Финиш</Text>
              <Text style={styles.timelineDay}>{endInfo.day}</Text>
              {endInfo.time ? <Text style={styles.timelineTime}>{endInfo.time}</Text> : null}
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>О маршруте</Text>
          <Text style={styles.sectionText}>{trip.detail || 'Описание пока не добавлено.'}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Что включено</Text>
          <Text style={styles.sectionText}>{trip.whatIncluded || 'Список будет добавлен позже.'}</Text>
        </View>

        {galleryImages.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Галерея маршрута</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.galleryRow}
            >
              {galleryImages.map((imageUrl, index) => (
                <Pressable key={`${imageUrl}-${index}`} onPress={() => setGalleryIndex(index)}>
                  <Image source={{ uri: imageUrl }} style={styles.galleryImage} />
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {isTripStarted ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Отзывы</Text>

            {canAddReview ? (
              <View style={styles.reviewForm}>
                <Text style={styles.reviewHint}>Оцените поездку и поделитесь впечатлениями</Text>
                <View style={styles.ratingPicker}>
                  {[1, 2, 3, 4, 5].map(star => (
                    <Pressable key={star} onPress={() => setReviewRating(star)}>
                      <Text
                        style={[
                          styles.ratingStar,
                          star <= reviewRating ? styles.ratingStarActive : styles.ratingStarInactive,
                        ]}
                      >
                        ★
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  style={styles.reviewInput}
                  value={reviewText}
                  onChangeText={text => {
                    setReviewSuccess(false);
                    setReviewText(text);
                  }}
                  placeholder="Ваш отзыв..."
                  placeholderTextColor="#91988B"
                  multiline
                  numberOfLines={5}
                  textAlignVertical="top"
                  editable={!reviewSubmitting}
                />
                {reviewError ? <Text style={styles.reviewError}>{reviewError}</Text> : null}
                {reviewSuccess ? (
                  <Text style={styles.reviewSuccess}>Спасибо, отзыв опубликован</Text>
                ) : null}
                <Pressable
                  style={[styles.bookButton, reviewSubmitting && styles.bookButtonDisabled]}
                  onPress={handleReviewSubmit}
                  disabled={reviewSubmitting}
                >
                  <Text style={styles.bookButtonText}>
                    {reviewSubmitting ? 'Отправка...' : 'Отправить отзыв'}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {isTraveler && tokens && isAlreadyBooked && !isTripCompleted && !hasUserReview ? (
              <Text style={styles.reviewMetaText}>
                Отзыв можно оставить после окончания путешествия
              </Text>
            ) : null}

            {reviewsLoading ? <Text style={styles.reviewMetaText}>Загрузка отзывов...</Text> : null}
            {!reviewsLoading && reviews.length === 0 ? (
              <Text style={styles.reviewMetaText}>Пока нет отзывов</Text>
            ) : null}

            {!reviewsLoading &&
              reviews.map((review, index) => (
                <View key={`${review.travelerId}-${index}`} style={styles.reviewCard}>
                  <View style={styles.reviewHeader}>
                    <Text style={styles.reviewAuthor}>{review.travelerName}</Text>
                    {renderStars(review.rating)}
                  </View>
                  <Text style={styles.reviewBody}>{review.text}</Text>
                </View>
              ))}
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Ваш гид</Text>
          <Text style={styles.guideText}>Имя: {trip.guideName || 'Не указано'}</Text>
          <Text style={styles.guideText}>Email: {trip.guideEmail || 'Не указано'}</Text>
          {false ? (
            <Pressable style={styles.bookButton} onPress={handleOpenMessages}>
              <Text style={styles.bookButtonText}>
                {tokens ? 'Написать сообщение' : 'Войти, чтобы написать'}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            style={styles.secondaryActionButton}
            onPress={() =>
              navigation.navigate('guideTrips', {
                guideId: trip.guideId,
                guideName: trip.guideName,
              })
            }
            disabled={!trip.guideId}
          >
            <Text style={styles.secondaryActionButtonText}>Все путешествия гида</Text>
          </Pressable>
        </View>
      </ScrollView>

      <Modal
        visible={galleryIndex !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setGalleryIndex(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={styles.modalClose} onPress={() => setGalleryIndex(null)}>
            <Text style={styles.modalCloseText}>✕</Text>
          </Pressable>
          {galleryIndex !== null ? (
            <Image source={{ uri: galleryImages[galleryIndex] }} style={styles.modalImage} />
          ) : null}
          <View style={styles.modalControls}>
            <Pressable
              style={[styles.modalNavButton, galleryIndex === 0 && styles.modalNavButtonDisabled]}
              onPress={() => setGalleryIndex(prev => (prev && prev > 0 ? prev - 1 : prev))}
              disabled={galleryIndex === 0}
            >
              <Text style={styles.modalNavText}>‹</Text>
            </Pressable>
            <Pressable
              style={[
                styles.modalNavButton,
                galleryIndex === galleryImages.length - 1 && styles.modalNavButtonDisabled,
              ]}
              onPress={() =>
                setGalleryIndex(prev =>
                  prev !== null && prev < galleryImages.length - 1 ? prev + 1 : prev,
                )
              }
              disabled={galleryIndex === galleryImages.length - 1}
            >
              <Text style={styles.modalNavText}>›</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F4F6F0',
  },
  centeredScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F4F6F0',
    paddingHorizontal: 24,
  },
  loaderText: {
    marginTop: 12,
    fontSize: 15,
    color: '#5B6655',
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#22301A',
    marginBottom: 16,
  },
  content: {
    paddingHorizontal: 18,
    paddingBottom: 32,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    marginBottom: 8,
  },
  backButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#2D5016',
  },
  header: {
    marginBottom: 18,
  },
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    color: '#1E2818',
    marginBottom: 10,
  },
  typeBadge: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: '#E5F2DE',
  },
  typeBadgeText: {
    color: '#2D5016',
    fontSize: 13,
    fontWeight: '800',
  },
  successBanner: {
    marginBottom: 16,
    borderRadius: 18,
    backgroundColor: '#F1FBEA',
    borderWidth: 1,
    borderColor: '#B5DE9D',
    padding: 16,
  },
  successTitle: {
    color: '#1B4D0E',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
  },
  successText: {
    color: '#3F8C1F',
    fontSize: 14,
  },
  heroImage: {
    width: '100%',
    height: 260,
    borderRadius: 26,
    marginBottom: 18,
    backgroundColor: '#D5DDD0',
  },
  priceCardMobile: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    marginBottom: 18,
    shadowColor: '#10150D',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  price: {
    fontSize: 30,
    fontWeight: '800',
    color: '#2D5016',
    marginBottom: 4,
  },
  spotsText: {
    fontSize: 15,
    color: '#697362',
  },
  secondaryActionButton: {
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2D5016',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    backgroundColor: '#FFFFFF',
  },
  secondaryActionButtonText: {
    color: '#2D5016',
    fontSize: 15,
    fontWeight: '800',
  },
  bookButton: {
    height: 54,
    borderRadius: 16,
    backgroundColor: '#2D5016',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  bookButtonDisabled: {
    backgroundColor: '#A8B09F',
  },
  bookButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  bookingError: {
    marginTop: 12,
    color: '#BC2D2D',
    fontSize: 13,
    lineHeight: 18,
  },
  bookingStatusBox: {
    marginTop: 16,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#EEF1EA',
  },
  bookingStatusText: {
    color: '#495244',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    marginBottom: 18,
    shadowColor: '#10150D',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#2D5016',
    marginBottom: 14,
  },
  sectionText: {
    fontSize: 15,
    lineHeight: 24,
    color: '#444D3E',
  },
  timeline: {
    borderRadius: 18,
    backgroundColor: '#F8FAF5',
    padding: 16,
    gap: 14,
  },
  timelineItem: {
    gap: 4,
  },
  timelineLabel: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: '#8A9383',
  },
  timelineDay: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E2818',
  },
  timelineTime: {
    alignSelf: 'flex-start',
    backgroundColor: '#E5F2DE',
    color: '#2D5016',
    borderRadius: 8,
    paddingVertical: 4,
    paddingHorizontal: 10,
    fontSize: 13,
    fontWeight: '700',
  },
  timelineDivider: {
    height: 1,
    backgroundColor: '#DDE4D7',
  },
  galleryRow: {
    gap: 12,
  },
  galleryImage: {
    width: 220,
    height: 150,
    borderRadius: 18,
    backgroundColor: '#D5DDD0',
  },
  reviewForm: {
    borderRadius: 18,
    backgroundColor: '#F8FAF5',
    padding: 16,
    marginBottom: 16,
  },
  reviewHint: {
    fontSize: 14,
    color: '#53604D',
    marginBottom: 12,
  },
  ratingPicker: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  ratingStar: {
    fontSize: 30,
    marginRight: 6,
  },
  ratingStarActive: {
    color: '#C9A227',
  },
  ratingStarInactive: {
    color: '#CBD1C5',
  },
  reviewInput: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: '#D7DED1',
    borderRadius: 16,
    padding: 14,
    fontSize: 15,
    color: '#1F281B',
    backgroundColor: '#FFFFFF',
  },
  reviewError: {
    color: '#BC2D2D',
    fontSize: 13,
    marginTop: 10,
  },
  reviewSuccess: {
    color: '#3F8C1F',
    fontSize: 13,
    marginTop: 10,
  },
  reviewMetaText: {
    color: '#697362',
    fontSize: 14,
    marginBottom: 12,
  },
  reviewCard: {
    borderRadius: 18,
    backgroundColor: '#F8FAF5',
    borderWidth: 1,
    borderColor: '#E4EADF',
    padding: 16,
    marginBottom: 12,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 10,
  },
  reviewAuthor: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    color: '#2D5016',
  },
  reviewBody: {
    fontSize: 15,
    lineHeight: 22,
    color: '#444D3E',
  },
  starsRow: {
    flexDirection: 'row',
  },
  star: {
    fontSize: 16,
    marginLeft: 2,
  },
  starFilled: {
    color: '#C9A227',
  },
  starEmpty: {
    color: '#CDD3C8',
  },
  guideText: {
    fontSize: 15,
    lineHeight: 22,
    color: '#444D3E',
    marginBottom: 6,
  },
  secondaryButton: {
    minWidth: 140,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#2D5016',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 14, 11, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  modalClose: {
    position: 'absolute',
    top: 54,
    right: 22,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  modalImage: {
    width: '100%',
    height: 380,
    borderRadius: 22,
    resizeMode: 'cover',
  },
  modalControls: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  modalNavButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalNavButtonDisabled: {
    opacity: 0.35,
  },
  modalNavText: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '500',
  },
});
