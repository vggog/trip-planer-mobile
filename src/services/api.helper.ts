import AsyncStorage from '@react-native-async-storage/async-storage';
import { BASE_URL } from '../constants/api';

interface StoredAuthTokens {
  accessToken: string;
  refreshToken: string;
}

let refreshPromise: Promise<string | null> | null = null;
const authChangeListeners = new Set<() => void>();

const notifyAuthChanged = () => {
  authChangeListeners.forEach(listener => listener());
};

export const subscribeToAuthChanges = (listener: () => void) => {
  authChangeListeners.add(listener);

  return () => {
    authChangeListeners.delete(listener);
  };
};

export const getStoredTokens = async (): Promise<StoredAuthTokens | null> => {
  const storedTokens = await AsyncStorage.getItem('auth_tokens');
  if (!storedTokens) {
    return null;
  }

  try {
    return JSON.parse(storedTokens) as StoredAuthTokens;
  } catch {
    await clearStoredAuth();
    return null;
  }
};

export const storeTokens = async (tokens: StoredAuthTokens) => {
  await AsyncStorage.setItem('auth_tokens', JSON.stringify(tokens));
  notifyAuthChanged();
};

export const clearStoredAuth = async () => {
  await AsyncStorage.multiRemove(['auth_tokens', 'user_role', 'user_email']);
  notifyAuthChanged();
};

export const refreshAccessToken = async (): Promise<string | null> => {
  if (!refreshPromise) {
    refreshPromise = refreshTokens().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
};

export const authenticatedFetch = async (url: string, options: any = {}): Promise<Response> => {
  const storedTokens = await getStoredTokens();
  if (!storedTokens) {
    return fetch(url, options);
  }

  const { accessToken, refreshToken } = storedTokens;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...options.headers,
    'Authorization': `Bearer ${accessToken}`,
  };

  let response = await fetch(url, { ...options, headers });

  if ((response.status === 401 || response.status === 403) && refreshToken) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      const retryHeaders = {
        ...headers,
        'Authorization': `Bearer ${newAccessToken}`,
      };
      return fetch(url, { ...options, headers: retryHeaders });
    }
  }

  return response;
};

async function refreshTokens(): Promise<string | null> {
  try {
    const storedTokens = await getStoredTokens();
    if (!storedTokens) return null;

    const { refreshToken } = storedTokens;

    const response = await fetch(`${BASE_URL}/api/auth/refresh-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    if (response.ok) {
      const data = await response.json();
      const updatedTokens = {
        accessToken: data.accessToken,
        refreshToken: data.refreshToken || refreshToken,
      };
      await storeTokens(updatedTokens);
      return data.accessToken;
    } else {
      await clearStoredAuth();
      return null;
    }
  } catch {
    return null;
  }
}
