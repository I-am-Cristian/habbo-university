import { useEffect, useState } from 'react';
import { User } from '../hooks/useAuth';
import api from '../services/api';

interface Props {
  user: User;
  onJoinRoom: (roomId: string) => void;
}

interface GameRoom {
  id: string;
  name: string;
  description: string;
  size: number;
  maxPlayers: number;
  icon: string;
  objective: string;
  custom?: boolean;
  ownerId?: string;
  isPrivate?: boolean;
  requiresPassword?: boolean;
}

const presenceUrl = (import.meta.env.VITE_ROOM_REALTIME_URL
  || `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/realtime`).replace(/^ws/, 'http');

const GAME_ROOMS: GameRoom[] = [
  {
    id: '10000000-0000-0000-0000-000000000001',
    name: 'Trivia Universitaria',
    description: 'Compite respondiendo preguntas de cultura general y conocimiento universitario.',
    size: 12,
    maxPlayers: 30,
    icon: '?',
    objective: 'Consigue la mayor puntuacion',
  },
  {
    id: '10000000-0000-0000-0000-000000000002',
    name: 'Carrera del Campus',
    description: 'Encuentra la ruta libre y llega a la meta antes que los demas jugadores.',
    size: 15,
    maxPlayers: 20,
    icon: '>>',
    objective: 'Llega a la esquina opuesta',
  },
  {
    id: '10000000-0000-0000-0000-000000000003',
    name: 'Busqueda Bibliotecaria',
    description: 'Explora la sala y encuentra todos los libros escondidos por el mapa.',
    size: 15,
    maxPlayers: 20,
    icon: '#',
    objective: 'Encuentra los cuatro libros',
  },
];

function saveRoomSize(roomId: string, size: number) {
  try {
    const stored = JSON.parse(localStorage.getItem('roomSizes') || '{}');
    localStorage.setItem('roomSizes', JSON.stringify({ ...stored, [roomId]: size }));
  } catch {
    localStorage.setItem('roomSizes', JSON.stringify({ [roomId]: size }));
  }
}

function readCustomRooms(): GameRoom[] {
  try {
    const rooms = JSON.parse(localStorage.getItem('customRooms') || '[]');
    return Array.isArray(rooms) ? rooms : [];
  } catch {
    return [];
  }
}

export default function LobbyPage({ user, onJoinRoom }: Props) {
  const [customRooms, setCustomRooms] = useState<GameRoom[]>(readCustomRooms);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [roomDescription, setRoomDescription] = useState('');
  const [roomSize, setRoomSize] = useState(15);
  const [maxPlayers, setMaxPlayers] = useState(20);
  const [privateRoom, setPrivateRoom] = useState(false);
  const [roomPassword, setRoomPassword] = useState('');
  const [pendingRoom, setPendingRoom] = useState<GameRoom | null>(null);
  const [accessPassword, setAccessPassword] = useState('');
  const [accessError, setAccessError] = useState('');
  const [presence, setPresence] = useState<Record<string, number>>({});
  const [roomToDelete, setRoomToDelete] = useState<GameRoom | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [createError, setCreateError] = useState('');

  useEffect(() => {
    api.get('/rooms').then(response => {
      const remote: GameRoom[] = response.data.filter((room: any) => !GAME_ROOMS.some(game => game.id === room.id)).map((room: any) => ({
        id: room.id, name: room.name, description: room.description || '', size: room.roomSize || 15,
        maxPlayers: room.maxPlayers, icon: '+', objective: 'Conversar, decorar y compartir', custom: true,
        ownerId: room.ownerId, isPrivate: room.isPrivate, requiresPassword: room.requiresPassword,
      }));
      const localOnly = readCustomRooms().filter(room => room.id.startsWith('local-'));
      const merged = [...remote, ...localOnly.filter(local => !remote.some(room => room.id === local.id))];
      setCustomRooms(merged);
      localStorage.setItem('customRooms', JSON.stringify(merged));
      merged.forEach(room => saveRoomSize(room.id, room.size));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = () => fetch(`${presenceUrl}/presence`).then(response => response.json()).then(data => {
      if (active) setPresence(data.rooms || {});
    }).catch(() => {});
    refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  function joinGame(room: GameRoom) {
    if (room.isPrivate) {
      setPendingRoom(room);
      setAccessPassword('');
      setAccessError('');
      return;
    }
    saveRoomSize(room.id, room.size);
    onJoinRoom(room.id);
  }

  async function enterPrivateRoom(event: React.FormEvent) {
    event.preventDefault();
    if (!pendingRoom) return;
    try {
      await api.post(`/rooms/${pendingRoom.id}/access`, { password: accessPassword });
      saveRoomSize(pendingRoom.id, pendingRoom.size);
      onJoinRoom(pendingRoom.id);
      setPendingRoom(null);
    } catch {
      setAccessError('Contraseña incorrecta o no tienes permiso para entrar.');
    }
  }

  async function createRoom(event: React.FormEvent) {
    event.preventDefault();
    setCreating(true);
    setCreateError('');
    let id: string;
    try {
      const response = await api.post('/rooms', { name: roomName, description: roomDescription, maxPlayers, isPrivate: privateRoom, password: roomPassword, roomSize });
      id = response.data.id;
    } catch (error: any) {
      setCreateError(error.response?.status === 409
        ? 'Ya tienes una sala. Debes eliminarla antes de crear otra.'
        : 'No se pudo crear la sala. Revisa la conexión e inténtalo de nuevo.');
      setCreating(false);
      return;
    }

    const room: GameRoom = {
      id,
      name: roomName,
      description: roomDescription || `Sala creada por ${user.username}`,
      size: roomSize,
      maxPlayers,
      icon: '+',
      objective: 'Conversar, decorar y compartir',
      custom: true,
      ownerId: user.id,
      isPrivate: privateRoom,
      requiresPassword: privateRoom && Boolean(roomPassword),
    };
    const updated = [...customRooms, room];
    setCustomRooms(updated);
    localStorage.setItem('customRooms', JSON.stringify(updated));
    localStorage.setItem(`roomOwner:${id}`, user.id);
    saveRoomSize(id, roomSize);
    setCreating(false);
    setShowCreate(false);
    setRoomName('');
    setRoomDescription('');
    setPrivateRoom(false);
    setRoomPassword('');
    onJoinRoom(id);
  }

  async function deleteRoom() {
    if (!roomToDelete || roomToDelete.ownerId !== user.id) return;
    setDeleting(true);
    setDeleteError('');
    try {
      if (!roomToDelete.id.startsWith('local-')) await api.post('/rooms/delete', { id: roomToDelete.id });
      const updated = customRooms.filter(room => room.id !== roomToDelete.id);
      setCustomRooms(updated);
      localStorage.setItem('customRooms', JSON.stringify(updated));
      localStorage.removeItem(`roomOwner:${roomToDelete.id}`);
      localStorage.removeItem(`roomObjects:${roomToDelete.id}`);
      localStorage.removeItem(`roomTheme:${roomToDelete.id}`);
      try {
        const sizes = JSON.parse(localStorage.getItem('roomSizes') || '{}');
        delete sizes[roomToDelete.id];
        localStorage.setItem('roomSizes', JSON.stringify(sizes));
      } catch {}
      setRoomToDelete(null);
    } catch {
      setDeleteError('No se pudo eliminar la sala. Solo su propietario puede hacerlo.');
    } finally {
      setDeleting(false);
    }
  }

  const rooms = [...GAME_ROOMS, ...customRooms];

  return (
    <>
      <div className="page-header">
        <div className="flex items-center justify-between">
          <div><h2>Salas</h2><p>Juega en una sala especial o crea tu propio espacio.</p></div>
          <button className="btn btn-primary" disabled={customRooms.some(room => room.ownerId === user.id)} onClick={() => { setCreateError(''); setShowCreate(true); }}>+ Crear sala</button>
        </div>
      </div>

      <div className="page-content">
        <div className="game-room-grid">
          {rooms.map((room, index) => (
            <article key={room.id} className="card game-room-card animate-fade-in" style={{ animationDelay: `${index * 0.08}s` }}>
              <div className="card-body">
                <div className="game-room-icon">{room.icon}</div>
                <div className="game-room-heading">
                  <div>
                    <h3>{room.name}</h3>
                    <span>Habbo University</span>
                  </div>
                  <span className={`badge ${room.custom ? 'badge-purple' : 'badge-green'}`}>{room.custom ? 'SALA' : 'MINIJUEGO'}</span>
                  {room.isPrivate && <span className="badge badge-purple">PRIVADA</span>}
                </div>
                <p>{room.description}</p>
                <div className="game-room-objective">Objetivo: {room.objective}</div>
                <div className="game-room-footer">
                  <div className="game-room-stats">
                    <span className="badge badge-purple">{room.size}x{room.size}</span>
                    <span className="badge badge-cyan">{room.maxPlayers} max</span>
                    <span className="badge badge-green">{presence[room.id] || 0} conectados</span>
                  </div>
                  <div className="game-room-actions">
                    {room.custom && room.ownerId === user.id && <button className="btn btn-danger btn-sm" onClick={() => { setRoomToDelete(room); setDeleteError(''); }}>Eliminar</button>}
                    <button id={`btn-join-room-${room.id}`} className="btn btn-primary btn-sm" onClick={() => joinGame(room)}>
                      {room.custom ? 'Entrar' : 'Jugar ahora'}
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      {showCreate && <div className="modal-overlay" onClick={event => event.target === event.currentTarget && setShowCreate(false)}>
        <div className="modal-card">
          <div className="flex items-center justify-between mb-4"><h3 className="modal-title">Crear nueva sala</h3><button className="btn btn-sm btn-secondary" onClick={() => setShowCreate(false)}>x</button></div>
          <form onSubmit={createRoom}>
            {createError && <div className="alert alert-error">{createError}</div>}
            <div className="form-group"><label className="form-label">Nombre</label><input className="form-input" value={roomName} onChange={e => setRoomName(e.target.value)} maxLength={100} required /></div>
            <div className="form-group"><label className="form-label">Descripcion</label><textarea className="form-input" value={roomDescription} onChange={e => setRoomDescription(e.target.value)} rows={2} /></div>
            <div className="grid-2">
              <div className="form-group"><label className="form-label">Tamaño</label><input type="number" className="form-input" min={6} max={25} value={roomSize} onChange={e => setRoomSize(Math.max(6, Math.min(25, Number(e.target.value))))} /></div>
              <div className="form-group"><label className="form-label">Jugadores</label><input type="number" className="form-input" min={2} max={50} value={maxPlayers} onChange={e => setMaxPlayers(Math.max(2, Math.min(50, Number(e.target.value))))} /></div>
            </div>
            <label className="private-room-check"><input type="checkbox" checked={privateRoom} onChange={e => setPrivateRoom(e.target.checked)} /> Sala privada</label>
            {privateRoom && <div className="form-group"><label className="form-label">Contraseña</label><input type="password" className="form-input" value={roomPassword} onChange={e => setRoomPassword(e.target.value)} minLength={4} placeholder="Minimo 4 caracteres" required /></div>}
            <div className="flex gap-3"><button type="button" className="btn btn-secondary flex-1" onClick={() => setShowCreate(false)}>Cancelar</button><button className="btn btn-primary flex-1" disabled={creating}>{creating ? 'Creando...' : 'Crear sala'}</button></div>
          </form>
        </div>
      </div>}

      {pendingRoom && <div className="modal-overlay" onClick={event => event.target === event.currentTarget && setPendingRoom(null)}>
        <div className="modal-card">
          <h3 className="modal-title">Entrar a {pendingRoom.name}</h3>
          <form onSubmit={enterPrivateRoom}>
            <div className="form-group"><label className="form-label">Contraseña o invitación</label><input autoFocus type="password" className="form-input" value={accessPassword} onChange={e => setAccessPassword(e.target.value)} placeholder="Si fuiste invitado, puedes dejarla vacía" /></div>
            {accessError && <div className="alert alert-error">{accessError}</div>}
            <div className="flex gap-3"><button type="button" className="btn btn-secondary flex-1" onClick={() => setPendingRoom(null)}>Cancelar</button><button className="btn btn-primary flex-1">Entrar</button></div>
          </form>
        </div>
      </div>}

      {roomToDelete && <div className="modal-overlay" onClick={event => event.target === event.currentTarget && !deleting && setRoomToDelete(null)}>
        <div className="modal-card">
          <h3 className="modal-title">Eliminar sala</h3>
          <p className="delete-room-warning">¿Seguro que quieres eliminar <strong>{roomToDelete.name}</strong>? Se borrarán sus muebles, colores, permisos, puntuaciones y bloqueos. Esta acción no se puede deshacer.</p>
          {deleteError && <div className="alert alert-error">{deleteError}</div>}
          <div className="flex gap-3"><button className="btn btn-secondary flex-1" disabled={deleting} onClick={() => setRoomToDelete(null)}>Cancelar</button><button className="btn btn-danger flex-1" disabled={deleting} onClick={deleteRoom}>{deleting ? 'Eliminando...' : 'Eliminar definitivamente'}</button></div>
        </div>
      </div>}
    </>
  );
}
