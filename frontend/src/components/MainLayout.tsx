import { useState } from 'react';
import { User } from '../hooks/useAuth';
import { useAuth } from '../hooks/useAuth';
import LobbyPage from './LobbyPage';
import RoomPage from './RoomPage';
import FriendsPage from './FriendsPage';
import ProfilePage from './ProfilePage';

interface Props {
  user: User;
  setUser: (u: User | null) => void;
  page: string;
  setPage: (p: string) => void;
}

const navItems = [
  { id: 'lobby', label: 'Lobby', icon: '🏠' },
  { id: 'friends', label: 'Amigos', icon: '👥' },
  { id: 'profile', label: 'Mi Perfil', icon: '👤' },
];

function getAvatarBg(shape: string, color: string): string {
  return color || '#00d4ff';
}

export default function MainLayout({ user, setUser, page, setPage }: Props) {
  const { logout } = useAuth();
  const [roomId, setRoomId] = useState<string | null>(null);

  function goToRoom(id: string) {
    setRoomId(id);
    setPage('room');
  }

  function leaveRoom() {
    setRoomId(null);
    setPage('lobby');
  }

  return (
    <div className="app-container">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <h1>🏛 Habbo University</h1>
          <p>Mundo Virtual</p>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section">Menú</div>
          {navItems.map(item => (
            <div
              key={item.id}
              id={`nav-${item.id}`}
              className={`nav-item ${page === item.id ? 'active' : ''}`}
              onClick={() => { setPage(item.id); setRoomId(null); }}
            >
              <span className="icon">{item.icon}</span>
              {item.label}
            </div>
          ))}

          {roomId && (
            <div
              className={`nav-item ${page === 'room' ? 'active' : ''}`}
              onClick={() => setPage('room')}
            >
              <span className="icon">🎮</span>
              Sala activa
              <span className="badge badge-green" style={{ marginLeft: 'auto', fontSize: '10px' }}>Live</span>
            </div>
          )}
        </nav>

        <div className="sidebar-user">
          <div
            className="avatar-mini"
            style={{ background: `linear-gradient(135deg, ${user.avatarColor || '#00d4ff'}, ${user.avatarColor || '#a855f7'})` }}
          >
            {user.username?.charAt(0).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="truncate" style={{ fontWeight: 600, fontSize: '13px' }}>{user.username}</div>
            <div className="flex items-center gap-1 mt-1">
              <span className="online-dot" />
              <span style={{ fontSize: '11px', color: 'var(--accent-green)' }}>En línea</span>
            </div>
          </div>
          <button
            id="btn-logout"
            className="btn btn-sm btn-secondary"
            onClick={logout}
            title="Cerrar sesión"
            style={{ padding: '6px 8px' }}
          >
            ↩
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="main-content">
        {page === 'lobby' && <LobbyPage user={user} onJoinRoom={goToRoom} />}
        {page === 'room' && roomId && <RoomPage user={user} roomId={roomId} onLeave={leaveRoom} onUserUpdate={next => setUser(next)} />}
        {page === 'friends' && <FriendsPage user={user} />}
        {page === 'profile' && <ProfilePage user={user} setUser={setUser} />}
      </main>
    </div>
  );
}
