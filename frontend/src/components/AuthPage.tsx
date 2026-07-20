import { useState } from 'react';
import { useAuth, User } from '../hooks/useAuth';

interface Props {
  onLogin: (user: User) => void;
}

export default function AuthPage({ onLogin }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [awaitingVerification, setAwaitingVerification] = useState(false);
  const [resent, setResent] = useState(false);
  const { login, register, verifyEmail, resendVerification, error, loading, loadUser } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let ok: boolean;
    if (awaitingVerification) {
      ok = await verifyEmail(email, verificationCode);
    } else if (mode === 'login') {
      ok = await login(email, password);
    } else {
      ok = await register(email, username, password);
      if (ok) {
        setAwaitingVerification(true);
        return;
      }
    }
    if (ok) {
      const user = loadUser();
      if (user) onLogin(user);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <h1>🏛 Habbo University</h1>
          <p>Tu mundo virtual colaborativo</p>
        </div>

        {/* Mode tabs */}
        <div className="flex gap-2 mb-6">
          <button
            className={`btn flex-1 ${mode === 'login' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setMode('login')}
            type="button"
            id="tab-login"
          >
            Iniciar Sesión
          </button>
          <button
            className={`btn flex-1 ${mode === 'register' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setMode('register')}
            type="button"
            id="tab-register"
          >
            Registrarse
          </button>
        </div>

        {awaitingVerification ? <form onSubmit={handleSubmit}>
          <p className="text-muted mb-4">Enviamos un código de 6 dígitos a <strong>{email}</strong>. Revisa también la carpeta de spam.</p>
          <div className="form-group">
            <label className="form-label">Código de verificación</label>
            <input autoFocus inputMode="numeric" autoComplete="one-time-code" className="form-input" value={verificationCode} onChange={e => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))} pattern="\d{6}" maxLength={6} required />
          </div>
          {error && <div className="alert alert-error">{error}</div>}
          {resent && <div className="alert alert-success">Código reenviado.</div>}
          <button className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={loading || verificationCode.length !== 6}>{loading ? 'Verificando...' : 'Verificar correo'}</button>
          <button type="button" className="btn btn-secondary mt-3" style={{ width: '100%' }} onClick={async () => setResent(await resendVerification(email))}>Reenviar código</button>
        </form> : <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              id="auth-email"
              type="email"
              className="form-input"
              placeholder="tu@email.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>

          {mode === 'register' && (
            <div className="form-group">
              <label className="form-label">Nombre de usuario</label>
              <input
                id="auth-username"
                type="text"
                className="form-input"
                placeholder="jugador123"
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
                minLength={3}
                maxLength={30}
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Contraseña</label>
            <input
              id="auth-password"
              type="password"
              className="form-input"
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={8}
              maxLength={72}
            />
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <button
            id="auth-submit"
            type="submit"
            className="btn btn-primary btn-lg"
            style={{ width: '100%' }}
            disabled={loading}
          >
            {loading ? (
              <span className="flex items-center gap-2 justify-center">
                <span className="spinner" />
                {mode === 'login' ? 'Entrando...' : 'Creando cuenta...'}
              </span>
            ) : mode === 'login' ? 'Entrar al mundo' : 'Crear cuenta'}
          </button>
        </form>}

        <div className="divider" />
        <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
          {mode === 'login' ? '¿No tienes cuenta? ' : '¿Ya tienes cuenta? '}
          <span
            style={{ color: 'var(--accent-cyan)', cursor: 'pointer', fontWeight: 600 }}
            onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
          >
            {mode === 'login' ? 'Regístrate' : 'Inicia sesión'}
          </span>
        </p>
      </div>
    </div>
  );
}
