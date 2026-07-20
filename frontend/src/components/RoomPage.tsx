import { useState, useEffect, useRef } from 'react';
import { User } from '../hooks/useAuth';
import api from '../services/api';

type Shape = 'circle' | 'square' | 'triangle' | 'pentagon' | 'hexagon';
type EyeStyle = 'dots' | 'wide' | 'sleepy' | 'squares' | 'none';
type MouthStyle = 'line' | 'smile' | 'sad' | 'square' | 'circle' | 'none';
type GlassesStyle = 'none' | 'square' | 'round' | 'visor';
type HatStyle = 'none' | 'triangle' | 'cap' | 'crown';
type BorderStyle = 'solid' | 'dashed' | 'none';
type RoomObjectType = 'block' | 'chair' | 'sofa' | 'plant' | 'lamp' | 'frame';
type EditorMode = 'move' | 'place' | 'erase';
type PlayerRole = 'owner' | 'moderator' | 'guest';
type GameType = 'trivia' | 'race' | 'hunt';

interface RoomTheme {
  floor: string;
  wallLeft: string;
  wallRight: string;
  background: string;
}

interface AvatarAccessories {
  eyes: EyeStyle;
  mouth: MouthStyle;
  glasses: GlassesStyle;
  hat: HatStyle;
}

interface Player {
  id: string;
  x: number;
  y: number;
  shape: Shape;
  color: string;
  clothes: {
    hat?: boolean;
    cape?: boolean;
    glasses?: boolean;
    accessories?: AvatarAccessories;
    border?: BorderStyle;
    scale?: number;
  };
  username?: string;
  voiceEnabled?: boolean;
  userId?: string;
  role?: PlayerRole;
}

interface ChatMsg {
  id: string;
  userId: string;
  username: string;
  content: string;
  ts: number;
}

interface RoomObject {
  id: string;
  x: number;
  y: number;
  type: RoomObjectType;
  color: string;
}

interface Props {
  user: User;
  roomId: string;
  onLeave: () => void;
  onUserUpdate: (user: User) => void;
}

const roomRealtimeUrl = import.meta.env.VITE_ROOM_REALTIME_URL
  || `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/realtime`;
const defaultTheme: RoomTheme = { floor: '#d7a757', wallLeft: '#6eaf3c', wallRight: '#75a2c8', background: '#050505' };
const triviaQuestions = [
  { question: '¿Cuál es el planeta más cercano al Sol?', options: ['Venus', 'Mercurio', 'Marte'], answer: 1 },
  { question: '¿Cuánto es 8 × 7?', options: ['54', '56', '64'], answer: 1 },
  { question: '¿Quién escribió Don Quijote?', options: ['Cervantes', 'Borges', 'Neruda'], answer: 0 },
];
const huntSpots = [{ x: 2, y: 2 }, { x: 5, y: 8 }, { x: 9, y: 3 }, { x: 10, y: 10 }];

function getGameType(roomId: string): GameType | null {
  if (roomId === '10000000-0000-0000-0000-000000000001') return 'trivia';
  if (roomId === '10000000-0000-0000-0000-000000000002') return 'race';
  if (roomId === '10000000-0000-0000-0000-000000000003') return 'hunt';
  return null;
}

function getStoredTheme(roomId: string): RoomTheme {
  try { return { ...defaultTheme, ...JSON.parse(localStorage.getItem(`roomTheme:${roomId}`) || '{}') }; }
  catch { return defaultTheme; }
}

function findPath(start: { x: number; y: number }, target: { x: number; y: number }, size: number, blocked: Set<string>) {
  const key = (x: number, y: number) => `${x},${y}`;
  const queue = [start];
  const previous = new Map<string, { x: number; y: number } | null>([[key(start.x, start.y), null]]);
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (queue.length) {
    const current = queue.shift()!;
    if (current.x === target.x && current.y === target.y) {
      const path: { x: number; y: number }[] = [];
      let cursor: { x: number; y: number } | null = current;
      while (cursor && !(cursor.x === start.x && cursor.y === start.y)) {
        path.unshift(cursor);
        cursor = previous.get(key(cursor.x, cursor.y)) || null;
      }
      return path;
    }
    for (const [dx, dy] of directions) {
      const next = { x: current.x + dx, y: current.y + dy };
      const nextKey = key(next.x, next.y);
      if (next.x < 0 || next.y < 0 || next.x >= size || next.y >= size || blocked.has(nextKey) || previous.has(nextKey)) continue;
      previous.set(nextKey, current);
      queue.push(next);
    }
  }
  return [];
}

const shapeOptions: { value: Shape; label: string }[] = [
  { value: 'circle', label: 'Circulo' },
  { value: 'square', label: 'Cuadro' },
  { value: 'triangle', label: 'Triangulo' },
  { value: 'pentagon', label: 'Pentagono' },
  { value: 'hexagon', label: 'Hexagono' },
];

const avatarColors = ['#00d4ff', '#ef4444', '#fb923c', '#fde047', '#22c55e', '#7c3aed', '#ec4899', '#f8fafc', '#27272a'];
const roomColors = ['#e5e7eb', '#ef4444', '#fb923c', '#fde047', '#22c55e', '#00d4ff', '#7c3aed', '#a16207'];
const objectOptions: { value: RoomObjectType; label: string }[] = [
  { value: 'block', label: 'Bloque' },
  { value: 'chair', label: 'Silla' },
  { value: 'sofa', label: 'Sofa' },
  { value: 'plant', label: 'Planta' },
  { value: 'lamp', label: 'Lampara' },
  { value: 'frame', label: 'Marco' },
];

const defaultAccessories: AvatarAccessories = {
  eyes: 'dots',
  mouth: 'line',
  glasses: 'none',
  hat: 'none',
};

function getStoredRoomSize(roomId: string) {
  try {
    const raw = localStorage.getItem('roomSizes');
    const sizes = raw ? JSON.parse(raw) : {};
    return Math.max(6, Math.min(25, Number(sizes[roomId]) || 15));
  } catch {
    return 15;
  }
}

function getStoredRoomObjects(roomId: string): RoomObject[] {
  try {
    const raw = localStorage.getItem(`roomObjects:${roomId}`);
    const objects = raw ? JSON.parse(raw) : [];
    return Array.isArray(objects) ? objects : [];
  } catch {
    return [];
  }
}

function makeInitialAccessories(user: User): AvatarAccessories {
  try {
    const config = JSON.parse(user.avatarConfig || '{}');
    if (config.accessories) return { ...defaultAccessories, ...config.accessories };
  } catch {}
  return {
    ...defaultAccessories,
    glasses: user.avatarGlasses ? 'square' : 'none',
    hat: user.avatarHat ? 'cap' : 'none',
  };
}

function getAvatarConfig(user: User) {
  try { return JSON.parse(user.avatarConfig || '{}'); } catch { return {}; }
}

function getPlayerAccessories(player: Player): AvatarAccessories {
  return { ...defaultAccessories, ...(player.clothes?.accessories || {}) };
}

function ShapeIcon({ shape, color = '#00d4ff', size = 28, border = 'none' }: { shape: Shape; color?: string; size?: number; border?: BorderStyle }) {
  const stroke = border === 'none' ? 'none' : '#e8eaf2';
  const strokeDasharray = border === 'dashed' ? '4 3' : undefined;

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      {shape === 'circle' && <circle cx="16" cy="16" r="12" fill={color} stroke={stroke} strokeWidth="2" strokeDasharray={strokeDasharray} />}
      {shape === 'square' && <rect x="5" y="5" width="22" height="22" rx="2" fill={color} stroke={stroke} strokeWidth="2" strokeDasharray={strokeDasharray} />}
      {shape === 'triangle' && <polygon points="16,4 29,28 3,28" fill={color} stroke={stroke} strokeWidth="2" strokeDasharray={strokeDasharray} />}
      {shape === 'pentagon' && <polygon points="16,3 29,13 24,29 8,29 3,13" fill={color} stroke={stroke} strokeWidth="2" strokeDasharray={strokeDasharray} />}
      {shape === 'hexagon' && <polygon points="10,4 22,4 30,16 22,28 10,28 2,16" fill={color} stroke={stroke} strokeWidth="2" strokeDasharray={strokeDasharray} />}
    </svg>
  );
}

function AccessoryLayer({ accessories, legacy }: { accessories: AvatarAccessories; legacy?: Player['clothes'] }) {
  const showLegacyGlasses = legacy?.glasses && accessories.glasses === 'none';
  const showLegacyHat = legacy?.hat && accessories.hat === 'none';

  return (
    <>
      {accessories.eyes === 'dots' && (
        <>
          <circle cx="11" cy="14" r="1.8" fill="#07111f" />
          <circle cx="21" cy="14" r="1.8" fill="#07111f" />
        </>
      )}
      {accessories.eyes === 'wide' && (
        <>
          <circle cx="11" cy="14" r="3" fill="none" stroke="#07111f" strokeWidth="1.7" />
          <circle cx="21" cy="14" r="3" fill="none" stroke="#07111f" strokeWidth="1.7" />
        </>
      )}
      {accessories.eyes === 'sleepy' && (
        <>
          <path d="M8 14h6" stroke="#07111f" strokeWidth="2" strokeLinecap="round" />
          <path d="M18 14h6" stroke="#07111f" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {accessories.eyes === 'squares' && (
        <>
          <rect x="8" y="11" width="6" height="6" fill="none" stroke="#07111f" strokeWidth="1.6" />
          <rect x="18" y="11" width="6" height="6" fill="none" stroke="#07111f" strokeWidth="1.6" />
        </>
      )}
      {accessories.mouth === 'line' && <path d="M12 22h8" stroke="#07111f" strokeWidth="2" strokeLinecap="round" />}
      {accessories.mouth === 'smile' && <path d="M11 21c2 4 8 4 10 0" fill="none" stroke="#07111f" strokeWidth="2" strokeLinecap="round" />}
      {accessories.mouth === 'sad' && <path d="M11 24c2-4 8-4 10 0" fill="none" stroke="#07111f" strokeWidth="2" strokeLinecap="round" />}
      {accessories.mouth === 'square' && <rect x="14" y="20" width="5" height="5" fill="none" stroke="#07111f" strokeWidth="1.6" />}
      {accessories.mouth === 'circle' && <circle cx="16" cy="23" r="2.5" fill="none" stroke="#07111f" strokeWidth="1.6" />}
      {(accessories.glasses === 'square' || showLegacyGlasses) && (
        <path d="M7 12h7v6H7zM18 12h7v6h-7zM14 15h4" fill="none" stroke="#07111f" strokeWidth="1.7" />
      )}
      {accessories.glasses === 'round' && (
        <path d="M14 15a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm12 0a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm-12 0h4" fill="none" stroke="#07111f" strokeWidth="1.7" />
      )}
      {accessories.glasses === 'visor' && <rect x="7" y="12" width="18" height="5" rx="2" fill="#07111f" opacity="0.78" />}
      {(accessories.hat === 'triangle' || showLegacyHat) && <polygon points="16,0 24,8 8,8" fill="#e8eaf2" stroke="#07111f" strokeWidth="1" />}
      {accessories.hat === 'cap' && (
        <>
          <rect x="9" y="2" width="14" height="5" rx="1.5" fill="#e8eaf2" stroke="#07111f" strokeWidth="1" />
          <path d="M22 7h6" stroke="#e8eaf2" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {accessories.hat === 'crown' && <polygon points="7,8 10,2 16,7 22,2 25,8 25,11 7,11" fill="#fde047" stroke="#07111f" strokeWidth="1" />}
      {legacy?.cape && <path d="M6 30c4-8 16-8 20 0" stroke="#a855f7" strokeWidth="3" fill="none" />}
    </>
  );
}

function AvatarShape({ player, size = 32 }: { player: Player; size?: number }) {
  const scale = player.clothes?.scale || 1;
  const iconSize = Math.max(16, size * scale);
  const accessories = getPlayerAccessories(player);
  const shirtColor = player.color;
  const pantsColor = player.shape === 'triangle' ? '#6d4c2f' : player.shape === 'square' ? '#1d4ed8' : '#374151';
  const hairColor = player.shape === 'pentagon' ? '#7c2d12' : player.shape === 'hexagon' ? '#111827' : '#8b5a2b';

  return (
    <svg className="habbo-avatar" width={iconSize} height={iconSize * 1.32} viewBox="0 0 36 48">
      <ellipse cx="18" cy="45" rx="12" ry="3" fill="#000" opacity="0.25" />
      <path d="M11 23h14l3 13H8z" fill={shirtColor} stroke="#1f130b" strokeWidth="1.5" />
      <path d="M9 25l-4 10 4 2 5-10zM27 25l4 10-4 2-5-10z" fill="#f2bf8f" stroke="#1f130b" strokeWidth="1.4" />
      <path d="M12 35h6v9h-6zM18 35h6v9h-6z" fill={pantsColor} stroke="#1f130b" strokeWidth="1.4" />
      <path d="M10 44h9v3h-9zM17 44h9v3h-9z" fill="#2b2118" />
      <rect x="10" y="7" width="16" height="17" rx="5" fill="#f2bf8f" stroke="#1f130b" strokeWidth="1.5" />
      <path d="M9 11c2-7 15-8 18-1l-1 5c-4-3-9-4-16-1z" fill={hairColor} stroke="#1f130b" strokeWidth="1.2" />
      {player.shape === 'circle' && <circle cx="18" cy="29" r="3.2" fill="#fff" opacity="0.38" />}
      {player.shape === 'square' && <rect x="14.5" y="25.5" width="7" height="7" fill="#fff" opacity="0.38" />}
      {player.shape === 'triangle' && <polygon points="18,24.5 23,33 13,33" fill="#fff" opacity="0.38" />}
      {player.shape === 'pentagon' && <polygon points="18,24 23,28 21,34 15,34 13,28" fill="#fff" opacity="0.38" />}
      {player.shape === 'hexagon' && <polygon points="15,25 21,25 24,30 21,35 15,35 12,30" fill="#fff" opacity="0.38" />}
      <g transform="translate(1 1)">
        <AccessoryLayer accessories={accessories} legacy={player.clothes} />
      </g>
      {player.clothes?.border === 'solid' && <path d="M11 23h14l3 13H8z" fill="none" stroke="#fff" strokeWidth="1.4" />}
      {player.clothes?.border === 'dashed' && <path d="M11 23h14l3 13H8z" fill="none" stroke="#fff" strokeWidth="1.4" strokeDasharray="3 2" />}
    </svg>
  );
}

function RoomObjectIcon({ type, color, size = 30 }: { type: RoomObjectType; color: string; size?: number }) {
  return (
    <svg className="habbo-object" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <ellipse cx="24" cy="40" rx="16" ry="5" fill="#000" opacity="0.22" />
      {type === 'block' && (
        <>
          <polygon points="10,18 24,10 38,18 24,26" fill={color} stroke="#2c1b11" strokeWidth="1.5" />
          <polygon points="10,18 24,26 24,40 10,32" fill="#9a6b3d" opacity="0.75" stroke="#2c1b11" strokeWidth="1.5" />
          <polygon points="38,18 24,26 24,40 38,32" fill="#5f3f25" opacity="0.65" stroke="#2c1b11" strokeWidth="1.5" />
        </>
      )}
      {type === 'chair' && (
        <>
          <polygon points="14,19 26,12 38,19 26,26" fill={color} stroke="#2c1b11" strokeWidth="1.4" />
          <polygon points="14,19 26,26 26,33 14,26" fill="#7b4b24" opacity="0.55" stroke="#2c1b11" strokeWidth="1.4" />
          <path d="M18 16V6l12 7v10" fill="none" stroke="#2c1b11" strokeWidth="4" strokeLinejoin="round" />
          <path d="M17 27v12M34 22v12" stroke="#2c1b11" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {type === 'sofa' && (
        <>
          <path d="M9 22l13-8 17 9-13 9z" fill={color} stroke="#2c1b11" strokeWidth="1.5" />
          <path d="M9 22v10l17 9V32z" fill="#6b4a2e" opacity="0.65" stroke="#2c1b11" strokeWidth="1.5" />
          <path d="M26 32l13-9v9l-13 9z" fill="#543722" opacity="0.55" stroke="#2c1b11" strokeWidth="1.5" />
          <path d="M13 19v-9l13-7 12 7v13" fill="none" stroke="#2c1b11" strokeWidth="4" strokeLinejoin="round" />
        </>
      )}
      {type === 'plant' && (
        <>
          <polygon points="17,29 30,29 27,41 20,41" fill="#8b5a2b" stroke="#2c1b11" strokeWidth="1.4" />
          <path d="M24 29V16" stroke="#2c1b11" strokeWidth="2" />
          <circle cx="18" cy="17" r="7" fill={color} stroke="#2c1b11" strokeWidth="1.3" />
          <circle cx="28" cy="14" r="8" fill={color} stroke="#2c1b11" strokeWidth="1.3" />
          <circle cx="25" cy="23" r="7" fill={color} stroke="#2c1b11" strokeWidth="1.3" />
        </>
      )}
      {type === 'lamp' && (
        <>
          <path d="M24 20v18M17 39h14" stroke="#2c1b11" strokeWidth="2.5" strokeLinecap="round" />
          <polygon points="24,4 36,20 12,20" fill={color} stroke="#2c1b11" strokeWidth="1.5" />
          <polygon points="18,20 30,20 27,26 21,26" fill="#fff3b0" opacity="0.75" />
        </>
      )}
      {type === 'frame' && (
        <>
          <polygon points="10,16 24,8 38,16 24,24" fill="rgba(255,255,255,0.12)" stroke={color} strokeWidth="3" />
          <polygon points="15,17 24,12 33,17 24,22" fill="#93c5fd" opacity="0.55" />
        </>
      )}
    </svg>
  );
}

function EditorPanel({ title, icon, tone = 'cyan', children }: { title: string; icon: string; tone?: 'cyan' | 'purple'; children: React.ReactNode }) {
  return (
    <section className={`room-editor-panel ${tone}`}>
      <div className="room-editor-title">
        <span>{icon}</span>
        <span>{title}</span>
      </div>
      {children}
    </section>
  );
}

export default function RoomPage({ user, roomId, onLeave, onUserUpdate }: Props) {
  const initialAvatarConfig = getAvatarConfig(user);
  const [gridSize] = useState(() => getStoredRoomSize(roomId));
  const [players, setPlayers] = useState<Record<string, Player>>({});
  const [connected, setConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [reconnectVersion, setReconnectVersion] = useState(0);
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [myId] = useState(() => Math.random().toString(36).slice(2, 9));
  const [avatarShape, setAvatarShape] = useState<Shape>(() => (shapeOptions.some(o => o.value === user.avatarShape) ? user.avatarShape as Shape : 'circle'));
  const [avatarColor, setAvatarColor] = useState(() => user.avatarColor || '#00d4ff');
  const [avatarBorder, setAvatarBorder] = useState<BorderStyle>(initialAvatarConfig.border || 'solid');
  const [avatarScale, setAvatarScale] = useState(Number(initialAvatarConfig.scale) || 1);
  const [accessories, setAccessories] = useState<AvatarAccessories>(() => makeInitialAccessories(user));
  const [roomObjects, setRoomObjects] = useState<RoomObject[]>(() => getStoredRoomObjects(roomId));
  const [selectedObject, setSelectedObject] = useState<RoomObjectType>('block');
  const [selectedObjectColor, setSelectedObjectColor] = useState('#e5e7eb');
  const [editorMode, setEditorMode] = useState<EditorMode>('move');
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [theme, setTheme] = useState<RoomTheme>(() => getStoredTheme(roomId));
  const [pathError, setPathError] = useState<string | null>(null);
  const [gameScore, setGameScore] = useState(0);
  const [triviaIndex, setTriviaIndex] = useState(0);
  const [gameMessage, setGameMessage] = useState('');
  const [collected, setCollected] = useState<string[]>([]);
  const [inviteUserId, setInviteUserId] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [stateLoaded, setStateLoaded] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteAudioRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const walkTimerRef = useRef<number | null>(null);
  const collectedRef = useRef<Set<string>>(new Set());
  const reconnectAttemptRef = useRef(0);
  const currentGame = getGameType(roomId);

  function closeEditor() {
    setEditorOpen(false);
    setEditorMode('move');
  }

  useEffect(() => {
    const handleEditorShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.tagName === 'SELECT' || target?.isContentEditable;
      if (isTyping) return;
      if (event.key.toLowerCase() === 'e') {
        event.preventDefault();
        setEditorOpen(open => !open);
      }
      if (event.key === 'Escape') closeEditor();
    };
    window.addEventListener('keydown', handleEditorShortcut);
    return () => window.removeEventListener('keydown', handleEditorShortcut);
  }, []);

  const myPlayer: Player = players[myId] || {
    id: myId,
    x: 0,
    y: 0,
    shape: avatarShape,
    color: avatarColor,
    clothes: {
      hat: accessories.hat !== 'none',
      cape: user.avatarCape,
      glasses: accessories.glasses !== 'none',
      accessories,
      border: avatarBorder,
      scale: avatarScale,
    },
    username: user.username,
  };

  useEffect(() => {
    localStorage.setItem(`roomObjects:${roomId}`, JSON.stringify(roomObjects));
  }, [roomObjects, roomId]);

  useEffect(() => {
    localStorage.setItem(`roomTheme:${roomId}`, JSON.stringify(theme));
  }, [theme, roomId]);

  useEffect(() => {
    if (roomId.startsWith('local-')) { setStateLoaded(true); return; }
    api.get(`/rooms/${roomId}/state`).then(response => {
      if (Array.isArray(response.data.objects)) setRoomObjects(response.data.objects);
      if (response.data.theme && Object.keys(response.data.theme).length) setTheme(current => ({ ...current, ...response.data.theme }));
      const savedScore = Number(response.data.scores?.[user.id]);
      if (Number.isFinite(savedScore)) setGameScore(savedScore);
      setStateLoaded(true);
    }).catch(() => setStateLoaded(true));
  }, [roomId, user.id]);

  useEffect(() => {
    if (!stateLoaded || roomId.startsWith('local-')) return;
    const role = players[myId]?.role;
    if (role !== 'owner' && role !== 'moderator') return;
    const timer = window.setTimeout(() => {
      api.put(`/rooms/${roomId}/state`, { objects: roomObjects, theme }).catch(() => {});
    }, 700);
    return () => window.clearTimeout(timer);
  }, [roomObjects, theme, stateLoaded, roomId, players[myId]?.role]);

  useEffect(() => {
    if (!stateLoaded || !currentGame || roomId.startsWith('local-')) return;
    const timer = window.setTimeout(() => api.put(`/rooms/${roomId}/score`, { score: gameScore }).catch(() => {}), 500);
    return () => window.clearTimeout(timer);
  }, [gameScore, stateLoaded, currentGame, roomId]);

  // Load existing chat messages
  useEffect(() => {
    api.get(`/rooms/${roomId}/messages?limit=50`).then(res => {
      const msgs: ChatMsg[] = res.data.map((m: any) => ({
        id: m.id, userId: m.userId, username: m.username, content: m.content, ts: new Date(m.createdAt).getTime(),
      }));
      setChatMessages(msgs);
    }).catch(() => {});
  }, [roomId]);

  // WebSocket connection
  useEffect(() => {
    let intentionalClose = false;
    let reconnectTimer: number | null = null;
    const token = localStorage.getItem('accessToken');
    const wsUrl = token
      ? `${roomRealtimeUrl}?token=${encodeURIComponent(token)}`
      : roomRealtimeUrl;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    setPlayers(s => ({
      ...s,
      [myId]: myPlayer,
    }));

    ws.addEventListener('open', () => {
      reconnectAttemptRef.current = 0;
      setConnected(true);
      setConnectionError(null);
      ws.send(JSON.stringify({
        type: 'join',
        id: myId,
        x: 0,
        y: 0,
        shape: avatarShape,
        color: avatarColor,
        clothes: myPlayer.clothes,
        username: user.username,
        userId: user.id,
        ownerId: localStorage.getItem(`roomOwner:${roomId}`),
        roomId,
      }));
      ws.send(JSON.stringify({ type: 'setSize', n: gridSize }));
    });

    ws.addEventListener('message', ev => {
      try {
        const data = JSON.parse(ev.data);
        switch (data.type) {
          case 'joined':
            setPlayers(s => {
              const roomPlayers = Array.isArray(data.room?.players)
                ? Object.fromEntries(data.room.players.map((p: Player) => [p.id, p]))
                : {};
              return { ...s, ...roomPlayers, [data.player.id]: data.player };
            });
            if (data.theme) setTheme(data.theme);
            if (Array.isArray(data.objects)) setRoomObjects(data.objects);
            if (Number.isFinite(Number(data.scores?.[user.id]))) setGameScore(Number(data.scores[user.id]));
            break;
          case 'playerJoined':
            setPlayers(s => ({ ...s, [data.player.id]: data.player }));
            if (localStreamRef.current && data.player.id !== myId) {
              const peer = createVoicePeer(data.player.id);
              peer.createOffer().then(offer => peer.setLocalDescription(offer).then(() => sendVoiceSignal(data.player.id, offer))).catch(() => {
                setVoiceError('No se pudo iniciar el audio con el nuevo jugador.');
              });
            }
            break;
          case 'playerMoved':
            setPlayers(s => ({ ...s, [data.id]: { ...(s[data.id] || {} as Player), x: data.x, y: data.y } }));
            break;
          case 'playerCustomized':
            setPlayers(s => ({ ...s, [data.player.id]: data.player }));
            break;
          case 'playerLeft':
            setPlayers(s => { const c = { ...s }; delete c[data.id]; return c; });
            closeVoicePeer(data.id);
            break;
          case 'chatMessage':
            setChatMessages(s => [...s, { id: Date.now().toString(), userId: data.userId, username: data.username, content: data.content, ts: Date.now() }]);
            break;
          case 'speaking':
            setPlayers(s => s[data.id] ? { ...s, [data.id]: { ...s[data.id], speaking: data.speaking } as any } : s);
            break;
          case 'voiceSignal':
            handleVoiceSignal(data.from, data.signal);
            break;
          case 'voiceState':
            setPlayers(s => s[data.id] ? { ...s, [data.id]: { ...s[data.id], voiceEnabled: data.enabled } } : s);
            if (!data.enabled) closeVoicePeer(data.id);
            break;
          case 'roleChanged':
            setPlayers(s => s[data.id] ? { ...s, [data.id]: { ...s[data.id], role: data.role } } : s);
            break;
          case 'kicked':
            setConnectionError(data.blocked ? 'El propietario te bloqueo de esta sala.' : 'Un moderador te expulso de la sala.');
            setTimeout(onLeave, 1200);
            break;
          case 'roomFull':
            setConnectionError('La sala alcanzo el maximo de jugadores.');
            setTimeout(onLeave, 1500);
            break;
          case 'roomTheme':
            setTheme(data.theme);
            break;
          case 'roomObjects':
            if (Array.isArray(data.objects)) setRoomObjects(data.objects);
            break;
          case 'gameEvent':
            setGameMessage(data.message || 'El minijuego se actualizo.');
            break;
        }
      } catch {}
    });

    ws.addEventListener('error', () => {
      setConnected(false);
      setConnectionError('No se pudo conectar con room-realtime en el puerto 4000.');
    });

    ws.addEventListener('close', () => {
      setConnected(false);
      if (!intentionalClose) {
        const delay = Math.min(1000 * (2 ** reconnectAttemptRef.current), 10000);
        reconnectAttemptRef.current += 1;
        setConnectionError(`Conexion realtime interrumpida. Reconectando en ${Math.ceil(delay / 1000)} s...`);
        reconnectTimer = window.setTimeout(() => setReconnectVersion(version => version + 1), delay);
      }
    });

    return () => {
      intentionalClose = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (walkTimerRef.current !== null) window.clearTimeout(walkTimerRef.current);
      stopVoice(false);
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'leave', id: myId }));
      }
      ws.close();
    };
  }, [roomId, reconnectVersion]);

  function sendVoiceSignal(to: string, signal: RTCSessionDescriptionInit | RTCIceCandidateInit) {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'voiceSignal', to, signal }));
    }
  }

  function closeVoicePeer(remoteId: string) {
    peersRef.current.get(remoteId)?.close();
    peersRef.current.delete(remoteId);
    pendingIceRef.current.delete(remoteId);
    const audio = remoteAudioRef.current.get(remoteId);
    if (audio) {
      audio.pause();
      audio.srcObject = null;
      audio.remove();
      remoteAudioRef.current.delete(remoteId);
    }
  }

  function createVoicePeer(remoteId: string) {
    const existing = peersRef.current.get(remoteId);
    if (existing) return existing;

    const peer = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });
    peersRef.current.set(remoteId, peer);
    localStreamRef.current?.getTracks().forEach(track => peer.addTrack(track, localStreamRef.current!));
    peer.onicecandidate = event => {
      if (event.candidate) sendVoiceSignal(remoteId, event.candidate.toJSON());
    };
    peer.ontrack = event => {
      let audio = remoteAudioRef.current.get(remoteId);
      if (!audio) {
        audio = new Audio();
        audio.autoplay = true;
        audio.dataset.playerId = remoteId;
        document.body.appendChild(audio);
        remoteAudioRef.current.set(remoteId, audio);
      }
      audio.srcObject = event.streams[0];
      audio.play().catch(() => setVoiceError('El navegador bloqueo el audio. Haz clic otra vez en Activar voz.'));
    };
    peer.onconnectionstatechange = () => {
      if (['failed', 'closed'].includes(peer.connectionState)) closeVoicePeer(remoteId);
    };
    return peer;
  }

  async function flushPendingIce(remoteId: string, peer: RTCPeerConnection) {
    const candidates = pendingIceRef.current.get(remoteId) || [];
    pendingIceRef.current.delete(remoteId);
    for (const candidate of candidates) await peer.addIceCandidate(candidate).catch(() => {});
  }

  async function handleVoiceSignal(remoteId: string, signal: RTCSessionDescriptionInit | RTCIceCandidateInit) {
    if (!localStreamRef.current || !remoteId) return;
    try {
      const peer = createVoicePeer(remoteId);
      if ('type' in signal && signal.type) {
        await peer.setRemoteDescription(signal as RTCSessionDescriptionInit);
        await flushPendingIce(remoteId, peer);
        if (signal.type === 'offer') {
          const answer = await peer.createAnswer();
          await peer.setLocalDescription(answer);
          sendVoiceSignal(remoteId, answer);
        }
      } else if (peer.remoteDescription) {
        await peer.addIceCandidate(signal as RTCIceCandidateInit);
      } else {
        const pending = pendingIceRef.current.get(remoteId) || [];
        pending.push(signal as RTCIceCandidateInit);
        pendingIceRef.current.set(remoteId, pending);
      }
    } catch {
      setVoiceError('No se pudo conectar el audio con uno de los jugadores.');
    }
  }

  async function startVoice() {
    setVoiceError(null);
    if (wsRef.current?.readyState !== WebSocket.OPEN) {
      setVoiceError('La voz necesita que el servidor realtime este conectado.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      localStreamRef.current = stream;
      setVoiceEnabled(true);
      setPlayers(s => ({ ...s, [myId]: { ...(s[myId] || myPlayer), voiceEnabled: true } }));
      wsRef.current?.send(JSON.stringify({ type: 'voiceState', enabled: true }));

      for (const remoteId of Object.keys(players).filter(id => id !== myId)) {
        const peer = createVoicePeer(remoteId);
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        sendVoiceSignal(remoteId, offer);
      }
    } catch {
      setVoiceError('No se pudo acceder al microfono. Revisa el permiso del navegador y usa HTTPS o localhost.');
    }
  }

  function stopVoice(notify = true) {
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    localStreamRef.current = null;
    Array.from(peersRef.current.keys()).forEach(closeVoicePeer);
    setVoiceEnabled(false);
    if (notify && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'voiceState', enabled: false }));
      setPlayers(s => s[myId] ? { ...s, [myId]: { ...s[myId], voiceEnabled: false } } : s);
    }
  }

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  function handleCellClick(x: number, y: number) {
    const hasPlayer = Object.values(players).some(p => p.x === x && p.y === y);

    if (editorMode === 'move') {
      movePlayer(x, y);
      return;
    }

    if (!canEditRoom) {
      setPathError('Solo propietarios y moderadores pueden editar la sala.');
      return;
    }

    if (hasPlayer) return;

    if (editorMode === 'erase') {
      const next = roomObjects.filter(obj => obj.x !== x || obj.y !== y);
      setRoomObjects(next);
      if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ type: 'roomObjects', objects: next }));
      return;
    }

    if (editorMode === 'place') {
      const next = [
        ...roomObjects.filter(obj => obj.x !== x || obj.y !== y),
        { id: `${Date.now()}-${x}-${y}`, x, y, type: selectedObject, color: selectedObjectColor },
      ];
      setRoomObjects(next);
      if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ type: 'roomObjects', objects: next }));
      return;
    }

    setPlayers(s => ({
      ...s,
      [myId]: { ...(s[myId] || myPlayer), x, y },
    }));
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'move', id: myId, x, y }));
    }
  }

  function movePlayer(x: number, y: number) {
    if (walkTimerRef.current !== null) window.clearTimeout(walkTimerRef.current);
    const start = players[myId] || myPlayer;
    const blocked = new Set<string>([
      ...roomObjects.map(object => `${object.x},${object.y}`),
      ...Object.values(players).filter(player => player.id !== myId).map(player => `${player.x},${player.y}`),
    ]);
    const path = findPath(start, { x, y }, gridSize, blocked);
    if (!path.length && (start.x !== x || start.y !== y)) {
      setPathError('No existe una ruta libre hasta esa casilla.');
      return;
    }
    setPathError(null);
    let step = 0;
    const walk = () => {
      const next = path[step++];
      if (!next) return;
      setPlayers(current => ({ ...current, [myId]: { ...(current[myId] || myPlayer), ...next } }));
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'move', id: myId, x: next.x, y: next.y }));
      }
      if (currentGame === 'race' && next.x === gridSize - 1 && next.y === gridSize - 1) {
        setGameScore(score => score + 1);
        setGameMessage('¡Llegaste a la meta! +1 punto');
        wsRef.current?.send(JSON.stringify({ type: 'gameEvent', message: `${user.username} llego a la meta.` }));
      }
      if (currentGame === 'hunt') {
        const found = `${next.x},${next.y}`;
        if (huntSpots.some(spot => `${spot.x},${spot.y}` === found) && !collectedRef.current.has(found)) {
          collectedRef.current.add(found);
          setCollected(items => [...items, found]);
          setGameScore(score => score + 1);
          setGameMessage('¡Encontraste un libro!');
        }
      }
      if (step < path.length) walkTimerRef.current = window.setTimeout(walk, 170);
    };
    walk();
  }

  async function applyAvatarChanges() {
    const updated: Player = {
      ...(players[myId] || myPlayer),
      shape: avatarShape,
      color: avatarColor,
      clothes: {
        hat: accessories.hat !== 'none',
        cape: user.avatarCape,
        glasses: accessories.glasses !== 'none',
        accessories,
        border: avatarBorder,
        scale: avatarScale,
      },
      username: user.username,
    };

    setPlayers(s => ({ ...s, [myId]: updated }));
    try {
      const stored = localStorage.getItem('user');
      const currentUser = stored ? JSON.parse(stored) : user;
      const nextUser = {
        ...currentUser,
        avatarShape,
        avatarColor,
        avatarHat: accessories.hat !== 'none',
        avatarGlasses: accessories.glasses !== 'none',
        avatarConfig: JSON.stringify({ accessories, border: avatarBorder, scale: avatarScale }),
      };
      localStorage.setItem('user', JSON.stringify(nextUser));
      onUserUpdate(nextUser);
    } catch {}

    api.put(`/users/${user.id}/avatar`, {
      avatarShape, avatarColor,
      avatarHat: accessories.hat !== 'none',
      avatarCape: Boolean(user.avatarCape),
      avatarGlasses: accessories.glasses !== 'none',
      gender: user.gender,
      avatarConfig: JSON.stringify({ accessories, border: avatarBorder, scale: avatarScale }),
    }).then(response => {
      const nextUser = { ...user, ...response.data };
      localStorage.setItem('user', JSON.stringify(nextUser));
      onUserUpdate(nextUser);
    }).catch(() => setPathError('El avatar se aplicó en esta sala, pero no se pudo guardar en tu perfil.'));

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'customize',
        id: myId,
        shape: avatarShape,
        color: avatarColor,
        clothes: updated.clothes,
        roomId,
      }));
    }
  }

  function sendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const msg = chatInput.trim();
    setChatInput('');

    setChatMessages(s => [...s, { id: Date.now().toString(), userId: myId, username: user.username, content: msg, ts: Date.now() }]);

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'chat', id: myId, username: user.username, content: msg, roomId }));
    }

    api.post(`/rooms/${roomId}/messages`, { content: msg }).catch(() => {});
  }

  async function moderatePlayer(targetId: string, action: 'promote' | 'demote' | 'kick' | 'block') {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ type: 'moderate', targetId, action }));
    if (roomId.startsWith('local-') || action === 'kick') return;
    const target = players[targetId];
    if (!target?.userId) return;
    try {
      const response = await api.get(`/rooms/${roomId}/state`);
      const state = response.data;
      if (action === 'promote') state.moderators = Array.from(new Set([...(state.moderators || []), target.userId]));
      if (action === 'demote') state.moderators = (state.moderators || []).filter((id: string) => id !== target.userId);
      if (action === 'block') state.blockedUsers = Array.from(new Set([...(state.blockedUsers || []), target.userId]));
      await api.put(`/rooms/${roomId}/state`, state);
    } catch {}
  }

  async function inviteUser(event: React.FormEvent) {
    event.preventDefault();
    setInviteMessage('');
    try {
      await api.post(`/rooms/${roomId}/invite`, { userId: inviteUserId.trim() });
      setInviteMessage('Invitacion guardada. El usuario ya puede entrar.');
      setInviteUserId('');
    } catch {
      setInviteMessage('No se pudo invitar. Comprueba el UUID del usuario.');
    }
  }

  function saveRoomTheme() {
    if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.send(JSON.stringify({ type: 'roomTheme', theme }));
  }

  function answerTrivia(answer: number) {
    const question = triviaQuestions[triviaIndex % triviaQuestions.length];
    if (answer === question.answer) {
      setGameScore(score => score + 1);
      setGameMessage('¡Respuesta correcta! +1 punto');
      wsRef.current?.send(JSON.stringify({ type: 'gameEvent', message: `${user.username} respondio correctamente.` }));
    } else {
      setGameMessage('Respuesta incorrecta. Intenta la siguiente.');
    }
    setTriviaIndex(index => index + 1);
  }

  const playerList = Object.values(players);
  const myRole = players[myId]?.role || 'guest';
  const canModerate = myRole === 'owner' || myRole === 'moderator';
  const canEditRoom = !connected || canModerate;
  const previewPlayer: Player = {
    ...myPlayer,
    shape: avatarShape,
    color: avatarColor,
    clothes: { ...myPlayer.clothes, accessories, border: avatarBorder, scale: avatarScale },
  };
  const latestChatByUser = chatMessages.reduce<Record<string, ChatMsg>>((acc, msg) => {
    const current = acc[msg.userId];
    if (!current || current.ts < msg.ts) acc[msg.userId] = msg;
    return acc;
  }, {});
  const now = Date.now();
  const tileWidth = 54;
  const tileHeight = 28;
  const roomWidth = gridSize * tileWidth + tileWidth * 2;
  const roomHeight = gridSize * tileHeight + 210;
  const floorTop = 120;
  const wallHeight = 128;
  const wallWidth = gridSize * (tileWidth / 2);
  const wallDepth = gridSize * (tileHeight / 2);
  const wallStyle = {
    '--wall-width': `${wallWidth}px`,
    '--wall-height': `${wallHeight}px`,
    '--wall-depth': `${wallDepth}px`,
    '--floor-top': `${floorTop}px`,
    '--wall-left-color': theme.wallLeft,
    '--wall-right-color': theme.wallRight,
  } as React.CSSProperties;
  const cells: React.ReactNode[] = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const cellPlayers = playerList.filter(p => p.x === x && p.y === y);
      const cellObject = roomObjects.find(obj => obj.x === x && obj.y === y);
      const left = (x - y) * (tileWidth / 2) + roomWidth / 2 - tileWidth / 2;
      const top = (x + y) * (tileHeight / 2) + floorTop;
      cells.push(
        <div
          key={`${x}-${y}`}
          className={`habbo-tile ${cellPlayers.length > 0 ? 'occupied' : ''} ${cellObject ? 'decorated' : ''}`}
          style={{ width: tileWidth, height: tileHeight, left, top, '--floor-color': theme.floor } as React.CSSProperties}
          onClick={() => handleCellClick(x, y)}
          title={`(${x}, ${y})`}
        >
          {cellObject && (
            <div className="habbo-object-wrap">
              <RoomObjectIcon type={cellObject.type} color={cellObject.color} size={50} />
            </div>
          )}
          {cellPlayers.map(p => (
            <div key={p.id} className="habbo-player-wrap" title={p.username || p.id}>
              {latestChatByUser[p.id] && now - latestChatByUser[p.id].ts < 9000 && (
                <div className="habbo-speech-bubble">
                  <strong>{latestChatByUser[p.id].username}:</strong> {latestChatByUser[p.id].content}
                </div>
              )}
              <AvatarShape player={p} size={38} />
              {p.id === myId && (
                <div className="habbo-player-marker" />
              )}
            </div>
          ))}
        </div>
      );
    }
  }

  return (
    <div className="habbo-page">
      <div className="habbo-topbar">
        <button id="btn-leave-room" className="btn btn-sm btn-secondary" onClick={onLeave}>← Salir</button>
        <div>
          <span style={{ fontWeight: 700, fontSize: '16px' }}>Sala: {roomId.slice(0, 8)}...</span>
        </div>
        <div className="flex items-center gap-3" style={{ marginLeft: 'auto' }}>
          <button type="button" className={`btn btn-sm editor-toggle ${editorOpen ? 'active' : ''}`} onClick={() => editorOpen ? closeEditor() : setEditorOpen(true)}>
            Editar <kbd>E</kbd>
          </button>
          <span className={`connection-pill ${connected ? 'connected' : 'disconnected'}`}>
            <span className={connected ? 'online-dot' : 'offline-dot'} />
            {connected ? 'Conectado' : 'Desconectado'}
          </span>
          <span className="badge badge-cyan">{playerList.length} jugador{playerList.length !== 1 ? 'es' : ''}</span>
        </div>
      </div>

      <div className="habbo-body">
        <div className="habbo-world-panel">
          <div className="habbo-room-toolbar">
            {connectionError && (
              <span className="badge badge-purple" title="Prende services/room-realtime para movimiento multiusuario">
                Modo local
              </span>
            )}
            <span>Tamano fijo</span>
            <span className="badge badge-purple">{gridSize}x{gridSize}</span>
            <span className="badge badge-cyan">
              {editorMode === 'move' ? 'Modo mover' : editorMode === 'place' ? 'Modo colocar' : 'Modo eliminar'}
            </span>
          </div>

          <div className="habbo-room-viewport" style={{ backgroundColor: theme.background }}>
            <div className="habbo-room-stage" style={{ width: roomWidth, height: roomHeight }}>
              <div className="habbo-wall habbo-wall-left" style={wallStyle} />
              <div className="habbo-wall habbo-wall-right" style={wallStyle} />
              <div className="habbo-floor-shadow" />
              {cells}
            </div>
          </div>

          <p className="habbo-room-help">
            Usa Mover para desplazar tu avatar. Usa Colocar o Eliminar para editar la sala sin crear objetos encima de jugadores.
            {pathError && <span className="path-error"> {pathError}</span>}
          </p>
        </div>

        <aside className="room-side-panel">
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
            <div style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-muted)', marginBottom: '8px' }}>
              Jugadores ({playerList.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '80px', overflowY: 'auto' }}>
              {playerList.map(p => (
                <div key={p.id} className="room-player-row">
                  <AvatarShape player={p} size={20} />
                  <span className="room-player-name" style={{ color: p.id === myId ? 'var(--accent-cyan)' : 'var(--text-secondary)' }}>
                    {p.username || p.id.slice(0, 6)}
                    {p.id === myId && ' (tu)'}
                    {p.voiceEnabled && '  🎙️'}
                    <small>{p.role === 'owner' ? ' propietario' : p.role === 'moderator' ? ' moderador' : ' invitado'}</small>
                  </span>
                  {canModerate && p.id !== myId && p.role !== 'owner' && (
                    <span className="moderation-actions">
                      {myRole === 'owner' && <button title="Cambiar rol" onClick={() => moderatePlayer(p.id, p.role === 'moderator' ? 'demote' : 'promote')}>★</button>}
                      <button title="Expulsar" onClick={() => moderatePlayer(p.id, 'kick')}>↪</button>
                      <button title="Bloquear" onClick={() => moderatePlayer(p.id, 'block')}>×</button>
                    </span>
                  )}
                </div>
              ))}
              {playerList.length === 0 && <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Solo estas aqui...</span>}
            </div>
            <button
              type="button"
              className={`btn btn-sm voice-button ${voiceEnabled ? 'voice-active' : 'btn-secondary'}`}
              onClick={() => voiceEnabled ? stopVoice() : startVoice()}
            >
              {voiceEnabled ? '🎙️ Silenciar micrófono' : '🎤 Activar voz'}
            </button>
            {voiceError && <div className="voice-error">{voiceError}</div>}
          </div>

          {editorOpen && <>
          <div className="room-editor-backdrop" onClick={closeEditor} />
          <div className="room-editor-drawer" role="dialog" aria-label="Editor de sala y personaje">
          <div className="room-editor-drawer-header">
            <div><strong>Editor</strong><span>Personaje, sala y objetos</span></div>
            <button type="button" onClick={closeEditor} aria-label="Cerrar editor">×</button>
          </div>
          <div className="room-editor-stack">
            {myRole === 'owner' && !roomId.startsWith('local-') && <EditorPanel title="Acceso privado" icon="@" tone="purple">
              <form className="invite-form" onSubmit={inviteUser}>
                <span>Invita a un usuario mediante su UUID.</span>
                <div className="flex gap-2"><input className="form-input" value={inviteUserId} onChange={e => setInviteUserId(e.target.value)} placeholder="UUID del usuario" required /><button className="btn btn-sm btn-primary">Invitar</button></div>
                {inviteMessage && <small>{inviteMessage}</small>}
              </form>
            </EditorPanel>}

            {currentGame && (
              <EditorPanel title={currentGame === 'trivia' ? 'Trivia Universitaria' : currentGame === 'race' ? 'Carrera del Campus' : 'Busqueda de libros'} icon="!" tone="purple">
                <div className="minigame-panel">
                  <strong>Puntuacion: {gameScore}</strong>
                  {currentGame === 'trivia' && <>
                    <p>{triviaQuestions[triviaIndex % triviaQuestions.length].question}</p>
                    <div className="minigame-options">{triviaQuestions[triviaIndex % triviaQuestions.length].options.map((option, index) => <button key={option} onClick={() => answerTrivia(index)}>{option}</button>)}</div>
                  </>}
                  {currentGame === 'race' && <p>Llega caminando hasta la meta ({gridSize - 1},{gridSize - 1}).</p>}
                  {currentGame === 'hunt' && <p>Encuentra los libros caminando. Progreso: {collected.length}/{huntSpots.length}.</p>}
                  {gameMessage && <span className="minigame-message">{gameMessage}</span>}
                </div>
              </EditorPanel>
            )}

            {canEditRoom && <EditorPanel title="Apariencia de sala" icon="%">
              <div className="theme-grid">
                <label>Piso<input type="color" value={theme.floor} onChange={e => setTheme(current => ({ ...current, floor: e.target.value }))} /></label>
                <label>Pared izquierda<input type="color" value={theme.wallLeft} onChange={e => setTheme(current => ({ ...current, wallLeft: e.target.value }))} /></label>
                <label>Pared derecha<input type="color" value={theme.wallRight} onChange={e => setTheme(current => ({ ...current, wallRight: e.target.value }))} /></label>
                <label>Fondo<input type="color" value={theme.background} onChange={e => setTheme(current => ({ ...current, background: e.target.value }))} /></label>
              </div>
              <button className="btn btn-sm btn-primary" onClick={saveRoomTheme}>Guardar apariencia</button>
            </EditorPanel>}

            <EditorPanel title="Personalizar personaje" icon="*" tone="purple">
              <div className="room-preview-row">
                <div className="room-avatar-preview"><AvatarShape player={previewPlayer} size={54} /></div>
                <div className="room-control-group">
                  <span>Figura base</span>
                  <div className="room-option-row">
                    {shapeOptions.map(option => (
                      <button key={option.value} type="button" className={`room-icon-button ${avatarShape === option.value ? 'selected' : ''}`} onClick={() => setAvatarShape(option.value)} title={option.label}>
                        <ShapeIcon shape={option.value} color={avatarColor} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="room-control-group">
                <span>Color</span>
                <div className="room-color-row">
                  {avatarColors.map(color => (
                    <button key={color} type="button" className={`room-color-swatch ${avatarColor === color ? 'selected' : ''}`} style={{ background: color }} onClick={() => setAvatarColor(color)} />
                  ))}
                </div>
              </div>

              <div className="room-control-group">
                <div className="room-slider-label"><span>Tamano</span><strong>{Math.round(avatarScale * 100)}%</strong></div>
                <input className="room-range" type="range" min="0.75" max="1.25" step="0.05" value={avatarScale} onChange={e => setAvatarScale(Number(e.target.value))} />
              </div>

              <div className="room-control-group">
                <span>Borde</span>
                <div className="room-option-row">
                  {(['none', 'solid', 'dashed'] as BorderStyle[]).map(border => (
                    <button key={border} type="button" className={`room-icon-button ${avatarBorder === border ? 'selected' : ''}`} onClick={() => setAvatarBorder(border)}>
                      {border === 'none' ? '∅' : border === 'solid' ? '□' : '▦'}
                    </button>
                  ))}
                </div>
              </div>

              <button type="button" className="btn btn-sm btn-primary" onClick={applyAvatarChanges}>Guardar cambios</button>
            </EditorPanel>

            {canEditRoom && <EditorPanel title="Editor de sala" icon="#">
              <div className="room-control-group">
                <span>Objetos</span>
                <div className="room-option-row">
                  {objectOptions.map(option => (
                    <button key={option.value} type="button" className={`room-icon-button ${selectedObject === option.value ? 'selected' : ''}`} onClick={() => setSelectedObject(option.value)} title={option.label}>
                      <RoomObjectIcon type={option.value} color={selectedObjectColor} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="room-control-group">
                <span>Color</span>
                <div className="room-color-row">
                  {roomColors.map(color => (
                    <button key={color} type="button" className={`room-color-swatch ${selectedObjectColor === color ? 'selected' : ''}`} style={{ background: color }} onClick={() => setSelectedObjectColor(color)} />
                  ))}
                </div>
              </div>

              <div className="room-editor-actions">
                <button type="button" className={`btn btn-sm ${editorMode === 'move' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setEditorMode('move')}>Mover</button>
                <button type="button" className={`btn btn-sm ${editorMode === 'place' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setEditorMode('place')}>Modo colocar</button>
                <button type="button" className={`btn btn-sm ${editorMode === 'erase' ? 'btn-danger' : 'btn-secondary'}`} onClick={() => setEditorMode('erase')}>Eliminar</button>
              </div>
            </EditorPanel>}

            <EditorPanel title="Accesorios" icon="+" tone="purple">
              <div className="accessory-grid">
                <span>Ojos</span>
                {(['dots', 'wide', 'sleepy', 'squares', 'none'] as EyeStyle[]).map(value => (
                  <button key={value} type="button" className={`room-icon-button ${accessories.eyes === value ? 'selected' : ''}`} onClick={() => setAccessories(s => ({ ...s, eyes: value }))}>{value === 'none' ? 'x' : value === 'sleepy' ? '--' : value === 'squares' ? '[]' : 'oo'}</button>
                ))}
                <span>Boca</span>
                {(['line', 'smile', 'sad', 'square', 'circle', 'none'] as MouthStyle[]).map(value => (
                  <button key={value} type="button" className={`room-icon-button ${accessories.mouth === value ? 'selected' : ''}`} onClick={() => setAccessories(s => ({ ...s, mouth: value }))}>{value === 'none' ? 'x' : value === 'smile' ? 'u' : value === 'sad' ? 'n' : value === 'square' ? '[]' : value === 'circle' ? 'o' : '_'}</button>
                ))}
                <span>Gafas</span>
                {(['none', 'square', 'round', 'visor'] as GlassesStyle[]).map(value => (
                  <button key={value} type="button" className={`room-icon-button ${accessories.glasses === value ? 'selected' : ''}`} onClick={() => setAccessories(s => ({ ...s, glasses: value }))}>{value === 'none' ? 'x' : value === 'square' ? '[]' : value === 'round' ? 'oo' : 'visor'}</button>
                ))}
                <span>Sombrero</span>
                {(['none', 'triangle', 'cap', 'crown'] as HatStyle[]).map(value => (
                  <button key={value} type="button" className={`room-icon-button ${accessories.hat === value ? 'selected' : ''}`} onClick={() => setAccessories(s => ({ ...s, hat: value }))}>{value === 'none' ? 'x' : value === 'triangle' ? '^' : value === 'cap' ? 'cap' : 'crown'}</button>
                ))}
              </div>
              <button type="button" className="btn btn-sm btn-primary" onClick={applyAvatarChanges}>Aplicar accesorios</button>
            </EditorPanel>
          </div>
          </div>
          </>}

          <div className="room-chat-area">
            <div className="room-chat-messages">
              {chatMessages.length === 0 && (
                <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px', marginTop: '20px' }}>
                  Empieza la conversacion
                </div>
              )}
              {chatMessages.map(msg => (
                <div key={msg.id} className={`chat-message ${msg.userId === myId ? 'own' : ''}`}>
                  <div className="chat-content">
                    <div className="chat-username">{msg.username}</div>
                    <div className={`chat-bubble ${msg.userId === myId ? 'own' : 'other'}`}>{msg.content}</div>
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            <form className="chat-input-area" onSubmit={sendChat}>
              <input
                id="chat-input"
                className="chat-input"
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                placeholder="Escribe un mensaje..."
                maxLength={500}
              />
              <button id="btn-send-chat" type="submit" className="btn btn-primary btn-sm" disabled={!chatInput.trim()}>
                ↑
              </button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}

