import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  clearStoredAuth,
  getStoredTokens,
  storeTokens,
  subscribeToAuthChanges,
} from '../services/api.helper';

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

interface UserData {
  role: string;
  email: string;
}

const decodeBase64 = (input: string): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  let str = input.replace(/=+$/, '');
  let output = '';

  if (str.length % 4 === 1) {
    throw new Error('Invalid base64 string');
  }

  for (
    let bc = 0, bs = 0, buffer: number | undefined, idx = 0;
    (buffer = str.charAt(idx++) ? chars.indexOf(str.charAt(idx - 1)) : NaN), !Number.isNaN(buffer);
    bs = bc % 4 ? bs * 64 + buffer : buffer, bc += 1
  ) {
    if (bc % 4) {
      output += String.fromCharCode(255 & (bs >> ((-2 * bc) & 6)));
    }
  }

  try {
    return decodeURIComponent(
      output
        .split('')
        .map(char => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join(''),
    );
  } catch {
    return output;
  }
};

const getEmailFromToken = (accessToken?: string | null): string => {
  if (!accessToken) {
    return '';
  }

  try {
    const [, payload] = accessToken.split('.');
    if (!payload) {
      return '';
    }

    const normalizedPayload = payload.replace(/-/g, '+').replace(/_/g, '/');
    const paddedPayload = normalizedPayload.padEnd(
      normalizedPayload.length + ((4 - (normalizedPayload.length % 4)) % 4),
      '=',
    );

    const decodedPayload = decodeBase64(paddedPayload);
    const parsedPayload = JSON.parse(decodedPayload);
    return typeof parsedPayload?.sub === 'string' ? parsedPayload.sub : '';
  } catch {
    return '';
  }
};

interface AuthContextType {
  tokens: AuthTokens | null;
  user: UserData | null;
  isLoading: boolean;
  login: (authResponse: any, fallbackEmail?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const resolveUserEmail = (authResponse: any, fallbackEmail?: string): string => {
  if (typeof authResponse?.email === 'string' && authResponse.email.trim()) {
    return authResponse.email.trim();
  }

  if (typeof fallbackEmail === 'string' && fallbackEmail.trim()) {
    return fallbackEmail.trim();
  }

  return getEmailFromToken(authResponse?.accessToken);
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tokens, setTokens] = useState<AuthTokens | null>(null);
  const [user, setUser] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const syncAuthState = async () => {
    try {
      const [storedTokens, storedRole, storedEmail] = await Promise.all([
        getStoredTokens(),
        AsyncStorage.getItem('user_role'),
        AsyncStorage.getItem('user_email'),
      ]);

      setTokens(storedTokens);
      setUser(
        storedTokens && storedRole
          ? {
              role: storedRole,
              email: storedEmail || getEmailFromToken(storedTokens.accessToken),
            }
          : null,
      );
    } catch (error) {
      console.error('Error loading auth data', error);
      setTokens(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    syncAuthState();

    const unsubscribe = subscribeToAuthChanges(() => {
      syncAuthState();
    });

    return unsubscribe;
  }, []);

  const login = async (authResponse: any, fallbackEmail?: string) => {
    const newTokens = {
      accessToken: authResponse.accessToken,
      refreshToken: authResponse.refreshToken,
    };
    const userData = {
      role: authResponse.role,
      email: resolveUserEmail(authResponse, fallbackEmail),
    };

    await Promise.all([
      storeTokens(newTokens),
      AsyncStorage.setItem('user_role', userData.role),
      AsyncStorage.setItem('user_email', userData.email),
    ]);

    setTokens(newTokens);
    setUser(userData);
  };

  const logout = async () => {
    await clearStoredAuth();
    setTokens(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ tokens, user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
