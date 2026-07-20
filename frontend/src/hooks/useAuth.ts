import { useState } from 'react';
import api from '../services/api';

export interface User {
  id: string;
  username: string;
  email: string;
  avatarShape: string;
  avatarColor: string;
  avatarHat: boolean;
  avatarCape: boolean;
  avatarGlasses: boolean;
  gender?: 'male' | 'female';
  avatarConfig?: string;
}

function loadUser(): User | null {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function useAuth() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function login(email: string, password: string): Promise<boolean> {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post('/auth/login', { email, password });
      const { accessToken } = response.data;
      localStorage.setItem('accessToken', accessToken);

      // Decode JWT payload to get user info
      const payload = JSON.parse(atob(accessToken.split('.')[1]));
      const user: User = {
        id: payload.sub,
        username: payload.username,
        email: payload.email,
        avatarShape: 'circle',
        avatarColor: '#00d4ff',
        avatarHat: false,
        avatarCape: false,
        avatarGlasses: false,
        gender: undefined,
      };

      // Try to fetch full profile
      try {
        const profile = await api.get(`/users/${user.id}`);
        Object.assign(user, profile.data);
      } catch {
        // profile might not exist yet, ok
      }

      localStorage.setItem('user', JSON.stringify(user));
      return true;
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data || 'Login failed. Check your credentials.');
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function register(email: string, username: string, password: string): Promise<boolean> {
    setLoading(true);
    setError(null);
    try {
      await api.post('/auth/register', { email, username, password });
      return true;
    } catch (err: any) {
      const msg = err.response?.data?.message || err.response?.data;
      setError(typeof msg === 'string' ? msg : 'No se pudo crear la cuenta. El correo o usuario puede estar en uso.');
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function verifyEmail(email: string, code: string): Promise<boolean> {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post('/auth/verify-email', { email, code });
      const { accessToken } = response.data;
      localStorage.setItem('accessToken', accessToken);
      const payload = JSON.parse(atob(accessToken.split('.')[1]));
      const user: User = {
        id: payload.sub,
        username: payload.username,
        email: payload.email,
        avatarShape: 'circle',
        avatarColor: '#00d4ff',
        avatarHat: false,
        avatarCape: false,
        avatarGlasses: false,
        gender: undefined,
      };

      try {
        await api.post('/users', {
          userId: user.id,
          username: user.username,
          email: user.email,
        });
      } catch {
        // profile creation might fail if gateway is not routing, non-fatal
      }

      localStorage.setItem('user', JSON.stringify(user));
      return true;
    } catch (err: any) {
      const msg = err.response?.data?.message || err.response?.data;
      setError(typeof msg === 'string' ? msg : 'El código es inválido o expiró.');
      return false;
    } finally {
      setLoading(false);
    }
  }

  async function resendVerification(email: string): Promise<boolean> {
    setError(null);
    try {
      await api.post('/auth/resend-verification', { email });
      return true;
    } catch (err: any) {
      setError(err.response?.data?.message || 'No se pudo reenviar el código todavía.');
      return false;
    }
  }

  function logout() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('user');
    window.location.reload();
  }

  return { login, register, verifyEmail, resendVerification, logout, error, loading, loadUser };
}
