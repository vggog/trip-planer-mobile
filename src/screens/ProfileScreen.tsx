import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  Image,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { API_ENDPOINTS, BASE_URL } from '../constants/api';
import { authenticatedFetch } from '../services/api.helper';

export default function ProfileScreen() {
  const { tokens, user, login, logout } = useAuth();

  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [role, setRole] = useState<'ROLE_TRAVELER' | 'ROLE_GUIDE'>('ROLE_TRAVELER');

  const [profileData, setProfileData] = useState<any>(null);
  const [fetchingProfile, setFetchingProfile] = useState(false);

  useEffect(() => {
    const loadProfile = async () => {
      if (!tokens || !user) {
        return;
      }

      setFetchingProfile(true);
      try {
        const endpoint =
          user.role === 'ROLE_GUIDE'
            ? `${BASE_URL}/api/guides/profile`
            : `${BASE_URL}/api/travelers/profile`;

        const response = await authenticatedFetch(endpoint);
        if (response.ok) {
          const data = await response.json();
          setProfileData(data);
        }
      } catch (e) {
        console.error('Failed to fetch profile', e);
      } finally {
        setFetchingProfile(false);
      }
    };

    loadProfile();
  }, [tokens, user]);

  const handleAuth = async () => {
    if (!email || !password) {
      return Alert.alert('Ошибка', 'Заполните поля');
    }

    if (isRegisterMode && password !== confirmPassword) {
      return Alert.alert('Ошибка', 'Пароли не совпадают');
    }

    setLoading(true);

    const url = isRegisterMode ? API_ENDPOINTS.REGISTER : API_ENDPOINTS.LOGIN;
    const body = isRegisterMode
      ? { email, password, firstName, lastName, phoneNumber, role }
      : { email, password };

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();
      if (response.ok) {
        if (isRegisterMode) {
          Alert.alert('Успех', 'Зайдите под своими данными');
          setIsRegisterMode(false);
          setConfirmPassword('');
          setRole('ROLE_TRAVELER');
        } else {
          await login(data, email);
        }
      } else {
        Alert.alert('Ошибка', data.message || 'Ошибка сервера');
      }
    } catch {
      Alert.alert('Ошибка', 'Сетевая ошибка');
    } finally {
      setLoading(false);
    }
  };

  if (tokens) {
    return (
      <View style={styles.screen}>
        {fetchingProfile ? (
          <ActivityIndicator size="large" color="#385E27" />
        ) : (
          <View style={styles.profileCard}>
            <Image
              source={
                profileData?.avatarUrl
                  ? {
                      uri: `${BASE_URL}${profileData.avatarUrl}`,
                      headers: { Authorization: `Bearer ${tokens.accessToken}` },
                    }
                  : { uri: 'https://via.placeholder.com/150' }
              }
              style={styles.avatar}
            />
            <Text style={styles.userName}>
              {profileData?.firstName} {profileData?.lastName}
            </Text>
            <Text style={styles.userEmail}>{profileData?.email}</Text>
            {profileData?.phoneNumber ? (
              <Text style={styles.userPhone}>{profileData.phoneNumber}</Text>
            ) : null}

            {user?.role === 'ROLE_GUIDE' ? (
              <View
                style={[
                  styles.statusBadge,
                  profileData?.verified ? styles.statusApproved : styles.statusPending,
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    profileData?.verified ? styles.statusTextApproved : styles.statusTextPending,
                  ]}
                >
                  {profileData?.verified ? 'Подтверждён' : 'Ожидает верификации'}
                </Text>
              </View>
            ) : null}

            <View style={styles.divider} />
            <TouchableOpacity style={styles.logoutButton} onPress={logout}>
              <Text style={styles.buttonText}>Выйти</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <View style={styles.card}>
        <Text style={styles.title}>{isRegisterMode ? 'Регистрация' : 'Вход'}</Text>

        {isRegisterMode ? (
          <>
            <TextInput
              placeholder="Имя"
              style={styles.input}
              value={firstName}
              onChangeText={setFirstName}
            />
            <TextInput
              placeholder="Фамилия"
              style={styles.input}
              value={lastName}
              onChangeText={setLastName}
            />
            <TextInput
              placeholder="Телефон"
              style={styles.input}
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              keyboardType="phone-pad"
            />
          </>
        ) : null}

        <TextInput
          placeholder="Email"
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
        />
        <TextInput
          placeholder="Пароль"
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        {isRegisterMode ? (
          <>
            <TextInput
              placeholder="Повторите пароль"
              style={styles.input}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
            />

            <Text style={styles.roleLabel}>Кто вы?</Text>
            <View style={styles.roleRow}>
              <TouchableOpacity
                style={[styles.roleChip, role === 'ROLE_TRAVELER' && styles.roleChipActive]}
                onPress={() => setRole('ROLE_TRAVELER')}
              >
                <Text
                  style={[
                    styles.roleChipText,
                    role === 'ROLE_TRAVELER' && styles.roleChipTextActive,
                  ]}
                >
                  Путешественник
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.roleChip, role === 'ROLE_GUIDE' && styles.roleChipActive]}
                onPress={() => setRole('ROLE_GUIDE')}
              >
                <Text
                  style={[
                    styles.roleChipText,
                    role === 'ROLE_GUIDE' && styles.roleChipTextActive,
                  ]}
                >
                  Гид
                </Text>
              </TouchableOpacity>
            </View>
          </>
        ) : null}

        <TouchableOpacity style={styles.button} onPress={handleAuth} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>{isRegisterMode ? 'Создать' : 'Войти'}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setIsRegisterMode(!isRegisterMode)} style={styles.switchBtn}>
          <Text style={styles.switchText}>
            {isRegisterMode ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Регистрация'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContainer: { flexGrow: 1, paddingVertical: 40, backgroundColor: '#fff' },
  screen: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F5F5' },
  card: { paddingHorizontal: 25 },
  profileCard: {
    width: '85%',
    padding: 20,
    backgroundColor: '#fff',
    borderRadius: 20,
    alignItems: 'center',
    elevation: 5,
  },
  avatar: { width: 100, height: 100, borderRadius: 50, marginBottom: 15, backgroundColor: '#eee' },
  userName: { fontSize: 22, fontWeight: 'bold', color: '#333' },
  userEmail: { fontSize: 14, color: '#666', marginBottom: 20 },
  userPhone: { fontSize: 16, color: '#666', marginBottom: 15 },
  statusBadge: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 20,
    marginTop: 5,
    marginBottom: 10,
  },
  statusApproved: {
    backgroundColor: '#E8F5E9',
  },
  statusPending: {
    backgroundColor: '#FFF3E0',
  },
  statusText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  statusTextApproved: {
    color: '#388E3C',
  },
  statusTextPending: {
    color: '#F57C00',
  },
  divider: { width: '100%', height: 1, backgroundColor: '#eee', marginBottom: 20 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#385E27', textAlign: 'center', marginBottom: 30 },
  input: {
    width: '100%',
    height: 50,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    paddingHorizontal: 15,
    marginBottom: 15,
  },
  button: {
    width: '100%',
    height: 50,
    backgroundColor: '#385E27',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
  },
  logoutButton: {
    backgroundColor: '#FF3B30',
    paddingHorizontal: 40,
    height: 45,
    borderRadius: 10,
    justifyContent: 'center',
  },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  roleLabel: { color: '#385E27', fontWeight: '700', marginBottom: 10, marginTop: -2 },
  roleRow: { flexDirection: 'row', gap: 10, marginBottom: 15 },
  roleChip: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#C9D4C2',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F7FAF5',
    paddingHorizontal: 10,
  },
  roleChipActive: {
    backgroundColor: '#385E27',
    borderColor: '#385E27',
  },
  roleChipText: { color: '#385E27', fontSize: 14, fontWeight: '700' },
  roleChipTextActive: { color: '#fff' },
  switchBtn: { marginTop: 20, alignItems: 'center' },
  switchText: { color: '#385E27', fontWeight: '600' },
});
