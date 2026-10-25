import { Platform } from 'react-native';
import * as SecureStore from '@/lib/secure-storage';

function resolveApiBaseUrl(): string {
  const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

  if (configuredUrl) {
    return configuredUrl.replace(/\/+$/, '');
  }

  if (Platform.OS === 'web') {
    return 'http://localhost:4000';
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:4000';
  }

  return 'http://localhost:4000';
}

export const API_BASE_URL = resolveApiBaseUrl();

export const SESSION_TOKEN_KEY = 'artist_wrld_session_token';

export type AuthUser = {
  id: string;
  fullName: string;
  username: string;
  email: string;
  role: 'ADMIN' | 'ARTIST' | 'BUYER' | 'DELIVERY_MAN';
};

type ApiResponse<T> = {
  message?: string;
  user?: T;
};

export async function getStoredSessionToken(): Promise<string | null> {
  return SecureStore.getItemAsync(SESSION_TOKEN_KEY);
}

export async function authenticatedFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const token = await getStoredSessionToken();

  if (!token) {
    throw new Error('You are not logged in. Please sign in again.');
  }

  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);

  const targetUrl = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;

  return fetch(targetUrl, {
    ...options,
    headers,
  });
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = await getStoredSessionToken();

  if (!token) {
    return null;
  }

  try {
    const response = await authenticatedFetch('/api/auth/me');

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        await SecureStore.deleteItemAsync(SESSION_TOKEN_KEY);
        return null;
      }

      throw new Error('Unable to verify your session.');
    }

    const data = (await response.json()) as ApiResponse<AuthUser>;
    return data.user ?? null;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === 'You are not logged in. Please sign in again.'
    ) {
      return null;
    }

    throw error;
  }
}

export async function logout(): Promise<void> {
  try {
    const token = await getStoredSessionToken();

    if (token) {
      await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    }
  } finally {
    await SecureStore.deleteItemAsync(SESSION_TOKEN_KEY);
  }
}
