import { useState } from 'react';
import { User } from '../hooks/useAuth';
import { AvatarGender, saveAvatarGender } from '../services/avatar';

interface Props {
  user: User;
  setUser: (u: User | null) => void;
}

export default function ProfilePage({ user, setUser }: Props) {
  const [savingGender, setSavingGender] = useState(false);
  const [genderError, setGenderError] = useState<string | null>(null);

  async function changeGender(gender: AvatarGender) {
    setSavingGender(true);
    setGenderError(null);
    try {
      const next = await saveAvatarGender(user, gender);
      localStorage.setItem('user', JSON.stringify(next));
      setUser(next);
    } catch (error: any) {
      setGenderError(error.response?.data?.message || 'No se pudo cambiar el personaje. Inténtalo de nuevo.');
    } finally {
      setSavingGender(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Mi perfil</h2>
          <p>Gestiona tu identidad dentro de Habbo University</p>
        </div>
      </div>

      <div className="page-content">
        <div className="profile-panel">
          <div
            className="profile-avatar"
            style={{ background: `linear-gradient(135deg, ${user.avatarColor || '#00d4ff'}, #8b5cf6)` }}
          >
            {user.username?.charAt(0).toUpperCase()}
          </div>

          <div className="profile-details">
            <div className="profile-field">
              <span className="profile-label">Usuario</span>
              <strong>{user.username}</strong>
            </div>
            <div className="profile-field">
              <span className="profile-label">Correo</span>
              <strong>{user.email}</strong>
            </div>
            <div className="profile-field">
              <span className="profile-label">Estado</span>
              <span className="badge badge-green">En linea</span>
            </div>
            <div className="profile-field">
              <span className="profile-label">Personaje</span>
              <div className="grid-2">
                <button className={`btn ${user.gender === 'male' ? 'btn-primary' : ''}`} disabled={savingGender} onClick={() => changeGender('male')}>Hombre</button>
                <button className={`btn ${user.gender === 'female' ? 'btn-primary' : ''}`} disabled={savingGender} onClick={() => changeGender('female')}>Mujer</button>
              </div>
              {genderError && <span className="error-message" role="alert">{genderError}</span>}
            </div>
          </div>

          <button className="btn btn-primary" onClick={() => setUser({ ...user, username: user.username })}>
            Refrescar perfil
          </button>
        </div>
      </div>
    </>
  );
}
