import { User } from '../hooks/useAuth';
import api from './api';

export type AvatarGender = 'male' | 'female';

export async function saveAvatarGender(user: User, gender: AvatarGender): Promise<User> {
  const avatarConfig = user.avatarConfig || JSON.stringify({
    accessories: { eyes: 'dots', mouth: 'smile', glasses: 'none', hat: 'none' },
    border: 'solid',
    scale: 1,
  });
  const payload = {
    avatarShape: user.avatarShape || (gender === 'male' ? 'square' : 'circle'),
    avatarColor: user.avatarColor || (gender === 'male' ? '#00d4ff' : '#ec4899'),
    avatarHat: Boolean(user.avatarHat),
    avatarCape: Boolean(user.avatarCape),
    avatarGlasses: Boolean(user.avatarGlasses),
    gender,
    avatarConfig,
  };

  try {
    const response = await api.put(`/users/${user.id}/avatar`, payload);
    return { ...user, ...response.data };
  } catch (error: any) {
    if (error.response?.status !== 404) throw error;

    // El alta del perfil puede haber fallado temporalmente durante el registro.
    // Lo creamos aquí y repetimos la actualización elegida por el usuario.
    try {
      await api.post('/users', {
        userId: user.id,
        username: user.username,
        email: user.email,
      });
    } catch (createError: any) {
      // Un conflicto significa que otro intento ya creó el perfil.
      if (createError.response?.status !== 409) throw createError;
    }

    const response = await api.put(`/users/${user.id}/avatar`, payload);
    return { ...user, ...response.data };
  }
}
