// src/constants/api.ts

// Android emulator local backend:
// export const BASE_URL = 'http://10.0.2.2:5000';
export const BASE_URL = 'http://192.168.1.144:5000';

export const API_ENDPOINTS = {
  LOGIN: `${BASE_URL}/api/auth/login`,
  REGISTER: `${BASE_URL}/api/auth/register`,
  // Сюда будешь добавлять новые пути, например:
  // TRIPS: `${BASE_URL}/api/trips`,
};
