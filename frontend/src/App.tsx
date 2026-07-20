import { useState, useEffect } from 'react';
import { useAuth } from './hooks/useAuth';
import AuthPage from './components/AuthPage';
import MainLayout from './components/MainLayout';
import api from './services/api';
import { User } from './hooks/useAuth';
import { saveAvatarGender } from './services/avatar';

function App() {
  const { loadUser } = useAuth();
  const [user, setUser] = useState(loadUser());
  const [page, setPage] = useState<string>('lobby');
  const [savingGender, setSavingGender] = useState(false);
  const [genderError, setGenderError] = useState<string | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem('user');
    if (raw) {
      try { setUser(JSON.parse(raw)); } catch {}
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const syncProfile = async () => {
      try {
        let response;
        try {
          response = await api.get(`/users/${user.id}`);
        } catch (error: any) {
          if (error.response?.status !== 404) return;
          response = await api.post('/users', {
            userId: user.id,
            username: user.username,
            email: user.email,
          });
        }
        if (!active) return;
        const next = { ...user, ...response.data, gender: response.data.gender || user.gender } as User;
        localStorage.setItem('user', JSON.stringify(next));
        setUser(next);
      } catch (error) {
        console.error('No se pudo sincronizar el perfil de usuario', error);
      }
    };
    syncProfile();
    return () => { active = false; };
  }, [user?.id]);

  if (!user) {
    return <AuthPage onLogin={(u) => { setUser(u); setPage('lobby'); }} />;
  }

  async function chooseGender(gender: 'male' | 'female') {
    if (!user) return;
    setSavingGender(true);
    setGenderError(null);
    const optimisticUser: User = { ...user, gender };
    localStorage.setItem('user', JSON.stringify(optimisticUser));
    setUser(optimisticUser);
    try {
      const next = await saveAvatarGender(optimisticUser, gender);
      localStorage.setItem('user', JSON.stringify(next));
      setUser(next);
    } catch (error: any) {
      // Conservamos la elección local para no bloquear la aplicación. El usuario
      // puede volver a guardarla o cambiarla posteriormente desde Mi perfil.
      console.error('No se pudo sincronizar el personaje con el servidor', error);
    } finally { setSavingGender(false); }
  }

  return (<>
    <MainLayout
      user={user}
      setUser={setUser}
      page={page}
      setPage={setPage}
    />
    {!user.gender && <div className="modal-overlay">
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="gender-title">
        <h3 id="gender-title" className="modal-title">Elige tu personaje</h3>
        <p className="text-muted mb-4">Esta elección crea la base de tu avatar. Después podrás cambiar su ropa y accesorios.</p>
        <div className="grid-2">
          <button className="btn btn-primary btn-lg" disabled={savingGender} onClick={() => chooseGender('male')}>{savingGender ? 'Guardando...' : 'Hombre'}</button>
          <button className="btn btn-primary btn-lg" disabled={savingGender} onClick={() => chooseGender('female')}>{savingGender ? 'Guardando...' : 'Mujer'}</button>
        </div>
        {genderError && <p className="error-message mt-3" role="alert">{genderError}</p>}
      </div>
    </div>}
  </>
  );
}

export default App;
