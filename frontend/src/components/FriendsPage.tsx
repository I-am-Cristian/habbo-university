import { useEffect, useState } from 'react';
import { User } from '../hooks/useAuth';
import api from '../services/api';

interface Props {
  user: User;
}

interface Friendship {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'BLOCKED';
  createdAt: string;
}

function friendIdFor(userId: string, friendship: Friendship) {
  return friendship.requesterId === userId ? friendship.addresseeId : friendship.requesterId;
}

export default function FriendsPage({ user }: Props) {
  const [friends, setFriends] = useState<Friendship[]>([]);
  const [pending, setPending] = useState<Friendship[]>([]);
  const [targetUsername, setTargetUsername] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [usernames, setUsernames] = useState<Record<string, string>>({});

  async function loadUsernames(items: Friendship[]) {
    const ids = [...new Set(items.flatMap(item => [item.requesterId, item.addresseeId]).filter(id => id !== user.id))];
    const entries = await Promise.all(ids.map(async id => {
      try {
        const response = await api.get(`/users/${id}`);
        return [id, response.data.username || id.slice(0, 8)] as const;
      } catch {
        return [id, id.slice(0, 8)] as const;
      }
    }));
    setUsernames(current => ({ ...current, ...Object.fromEntries(entries) }));
  }

  async function loadFriends() {
    setLoading(true);
    setError(null);
    try {
      const [friendsRes, pendingRes] = await Promise.all([
        api.get('/friends'),
        api.get('/friends/pending'),
      ]);
      setFriends(friendsRes.data);
      setPending(pendingRes.data);
      await loadUsernames([...friendsRes.data, ...pendingRes.data]);
    } catch {
      setError('No se pudo cargar amigos. Revisa que social-service este encendido.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFriends();
  }, []);

  async function sendRequest(e: React.FormEvent) {
    e.preventDefault();
    const cleanUsername = targetUsername.trim();
    if (!cleanUsername || cleanUsername.toLowerCase() === user.username.toLowerCase()) return;

    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const profile = await api.get(`/users/by-username/${encodeURIComponent(cleanUsername)}`);
      await api.post(`/friends/request/${profile.data.id}`);
      setTargetUsername('');
      setSuccess(`Solicitud enviada a ${profile.data.username}.`);
      await loadFriends();
    } catch (error: any) {
      setError(error.response?.status === 404
        ? 'No encontramos un usuario con ese nombre.'
        : 'La solicitud ya existe o no se puede enviar.');
    } finally {
      setSaving(false);
    }
  }

  async function respond(friendshipId: string, action: 'accept' | 'reject') {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await api.put(`/friends/${friendshipId}/${action}`);
      setSuccess(action === 'accept' ? 'Solicitud aceptada.' : 'Solicitud rechazada.');
      await loadFriends();
    } catch {
      setError('No se pudo actualizar la solicitud.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Amigos</h2>
          <p>Gestiona solicitudes y conexiones dentro de Habbo University</p>
        </div>
      </div>

      <div className="page-content">
        <div className="card mb-6">
          <div className="card-body">
            <form onSubmit={sendRequest} className="flex gap-3 flex-wrap">
              <input
                className="form-input"
                value={targetUsername}
                onChange={e => setTargetUsername(e.target.value)}
                placeholder="Nombre de usuario"
                style={{ flex: 1, minWidth: '260px' }}
              />
              <button className="btn btn-primary" disabled={saving || !targetUsername.trim()}>
                Enviar solicitud
              </button>
            </form>
          </div>
        </div>

        {error && (
          <div className="alert alert-error mb-6">
            {error}
          </div>
        )}
        {success && <div className="alert alert-success mb-6">{success}</div>}

        {loading ? (
          <div className="flex items-center justify-center" style={{ height: '180px', gap: '12px' }}>
            <span className="spinner" style={{ width: '24px', height: '24px' }} />
            <span className="text-muted">Cargando amigos...</span>
          </div>
        ) : (
          <div className="grid-2">
            <div className="card">
              <div className="card-body">
                <h3 className="mb-4">Solicitudes pendientes</h3>
                <div className="flex flex-col gap-3">
                  {pending.map(item => (
                    <div key={item.id} className="friend-row">
                      <div>
                        <div style={{ fontWeight: 700 }}>{usernames[item.requesterId] || `Usuario ${item.requesterId.slice(0, 8)}`}</div>
                        <div className="text-sm text-muted">{item.requesterId}</div>
                      </div>
                      <div className="flex gap-2">
                        <button className="btn btn-primary btn-sm" disabled={saving} onClick={() => respond(item.id, 'accept')}>
                          Aceptar
                        </button>
                        <button className="btn btn-secondary btn-sm" disabled={saving} onClick={() => respond(item.id, 'reject')}>
                          Rechazar
                        </button>
                      </div>
                    </div>
                  ))}
                  {pending.length === 0 && <p className="text-muted">No tienes solicitudes pendientes.</p>}
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-body">
                <h3 className="mb-4">Mis amigos</h3>
                <div className="flex flex-col gap-3">
                  {friends.map(item => {
                    const friendId = friendIdFor(user.id, item);
                    return (
                      <div key={item.id} className="friend-row">
                        <div className="flex items-center gap-3">
                          <span className="online-dot" />
                          <div>
                            <div style={{ fontWeight: 700 }}>{usernames[friendId] || `Usuario ${friendId.slice(0, 8)}`}</div>
                            <div className="text-sm text-muted">{friendId}</div>
                          </div>
                        </div>
                        <span className="badge badge-green">Amigo</span>
                      </div>
                    );
                  })}
                  {friends.length === 0 && <p className="text-muted">Aun no tienes amigos agregados.</p>}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
