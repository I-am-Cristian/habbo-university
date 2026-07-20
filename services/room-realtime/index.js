const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const REQUIRE_JWT = process.env.REQUIRE_JWT === 'true';

// load public key for verifying tokens (used by auth-service)
let PUBLIC_KEY = null;
const publicKeyPaths = [
  path.join(__dirname, 'config', 'jwt', 'public.pem'),
  path.join(__dirname, '..', '..', 'config', 'jwt', 'public.pem'),
];
for (const publicKeyPath of publicKeyPaths) {
  try {
    PUBLIC_KEY = fs.readFileSync(publicKeyPath, 'utf8');
    break;
  } catch (_) {}
}
if (!PUBLIC_KEY) console.warn('Public key not found; JWT verification is disabled unless REQUIRE_JWT=true.');
if (REQUIRE_JWT && !PUBLIC_KEY) {
  throw new Error('JWT public key is required but config/jwt/public.pem was not found');
}

const app = express();
app.use(cors());
app.use(express.json());

// Simple in-memory room state: roomId -> room
const ROOM_SIZE_DEFAULT = 10;
const GAME_ROOM_IDS = new Set([
  '10000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000002',
  '10000000-0000-0000-0000-000000000003',
]);
let rooms = {};

function getRoom(roomId = 'default') {
  if (!rooms[roomId]) {
    rooms[roomId] = {
      n: ROOM_SIZE_DEFAULT,
      players: {},
      ownerId: null,
      moderators: [],
      blockedUsers: [],
      theme: null,
    };
  }
  return rooms[roomId];
}

// try connect to redis for persistence
let redis = null;
let redisAvailable = false;
let persistenceTimer = null;
const Redis = require('ioredis');
const REDIS_HOST = process.env.REDIS_HOST || 'redis';
const REDIS_PORT = process.env.REDIS_PORT ? Number(process.env.REDIS_PORT) : 6379;
try {
  redis = new Redis({
    host: REDIS_HOST,
    port: REDIS_PORT,
    connectTimeout: 2000,
    maxRetriesPerRequest: 1,
    retryStrategy: times => Math.min(times * 500, 5000),
  });
  redis.on('ready', () => {
    redisAvailable = true;
    console.log(`Redis connected at ${REDIS_HOST}:${REDIS_PORT}`);
  });
  redis.on('close', () => { redisAvailable = false; });
  redis.on('error', error => {
    redisAvailable = false;
    console.warn(`Redis unavailable (${error.code || error.message}); realtime continues in memory.`);
  });
  // load saved room if exists
  redis.get('room:default').then((val) => {
    if (val) {
      try {
        const parsed = JSON.parse(val);
        if (parsed && typeof parsed === 'object') rooms = parsed.rooms || { default: parsed };
      } catch (e) {}
    }
  }).catch(() => {});
} catch (e) {
  redis = null;
}

app.get('/room', (req, res) => {
  const room = getRoom(req.query.roomId || 'default');
  res.json({ n: room.n, players: Object.values(room.players) });
});

app.get('/presence', (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  const presence = {};
  Object.entries(rooms).forEach(([roomId, room]) => {
    presence[roomId] = Object.keys(room.players || {}).length;
  });
  res.json({ rooms: presence, total: Object.values(presence).reduce((sum, count) => sum + count, 0) });
});

app.get('/health', (req, res) => res.json({
  status: 'UP',
  websocketClients: wss ? wss.clients.size : 0,
  redis: redisAvailable ? 'UP' : 'DEGRADED',
}));

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

function safeSend(client, payload) {
  if (!client || client.readyState !== WebSocket.OPEN) return false;
  try {
    client.send(typeof payload === 'string' ? payload : JSON.stringify(payload), error => {
      if (error) console.warn('WebSocket send failed:', error.message);
    });
    return true;
  } catch (error) {
    console.warn('WebSocket send failed:', error.message);
    return false;
  }
}

function schedulePersistence() {
  if (!redis || !redisAvailable || persistenceTimer) return;
  persistenceTimer = setTimeout(() => {
    persistenceTimer = null;
    redis.set('room:default', JSON.stringify({ rooms })).catch(error => {
      redisAvailable = false;
      console.warn('Could not persist realtime state; continuing in memory:', error.message);
    });
  }, 100);
}

function broadcast(roomId, data, except) {
  const message = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client !== except && client.readyState === WebSocket.OPEN && client.roomId === roomId) {
      safeSend(client, message);
    }
  });

  // persist room state to redis
  schedulePersistence();
}

wss.on('connection', (ws, req) => {
  ws.isAlive = true;
  try {
    const requestUrl = new URL(req.url, 'http://localhost');
    ws.token = requestUrl.searchParams.get('token') || null;
  } catch (e) {
    ws.token = null;
  }
  ws.on('pong', () => (ws.isAlive = true));
  ws.on('error', error => console.warn('WebSocket client error:', error.message));

  ws.on('message', async (msg) => {
    let data;
    try {
      data = JSON.parse(msg);
    } catch (e) {
      return;
    }

    // Production requires JWT explicitly. Local development can run without a
    // token even when the repository public key is present.
    if (REQUIRE_JWT) {
      const token = data.token || data.authToken || (ws.token && ws.token);
      if (!token) {
        safeSend(ws, { type: 'error', message: 'missing_token' });
        return;
      }
      try {
        const payload = jwt.verify(token, PUBLIC_KEY, { algorithms: ['RS256'] });
        ws.token = token;
        ws.user = payload;
      } catch (err) {
        safeSend(ws, { type: 'error', message: 'invalid_token' });
        return;
      }
    }

    switch (data.type) {
      case 'join': {
        const roomId = data.roomId || 'default';
        const room = getRoom(roomId);
        const id = data.id || Math.random().toString(36).slice(2, 9);
        const userId = (ws.user && ws.user.sub) || data.userId || id;
        // A reconnect replaces the stale socket for the same account instead of inflating presence.
        const previousSocket = Array.from(wss.clients).find(client => client !== ws && client.roomId === roomId && client.userId === userId);
        if (previousSocket) previousSocket.close();
        if (!roomId.startsWith('local-') && ws.token) {
          try {
            const gateway = process.env.API_GATEWAY_URL || 'http://127.0.0.1:8083/api/v1';
            const identityHeaders = {
              authorization: `Bearer ${ws.token}`,
              'X-User-Id': userId,
              'X-User-Name': (ws.user && ws.user.username) || data.username || userId,
            };
            const response = await fetch(`${gateway}/rooms/${roomId}/access`, {
              method: 'POST', headers: { 'content-type': 'application/json', ...identityHeaders },
              body: JSON.stringify({ password: '' }),
            });
            if (!response.ok) {
              safeSend(ws, { type: 'kicked', blocked: response.status === 403 });
              ws.close();
              break;
            }
            const metadataResponse = await fetch(`${gateway}/rooms/${roomId}`, {
              headers: identityHeaders,
            });
            if (metadataResponse.ok) {
              const metadata = await metadataResponse.json();
              room.maxPlayers = Number(metadata.maxPlayers) || 20;
              room.n = Number(metadata.roomSize) || room.n;
            }
            const stateResponse = await fetch(`${gateway}/rooms/${roomId}/state`, {
              headers: identityHeaders,
            });
            if (stateResponse.ok) {
              const persisted = await stateResponse.json();
              room.ownerId = persisted.ownerId || room.ownerId;
              room.moderators = persisted.moderators || [];
              room.blockedUsers = persisted.blockedUsers || [];
              room.objects = persisted.objects || [];
              room.theme = persisted.theme || room.theme;
              room.scores = persisted.scores || {};
            }
          } catch (error) {
            safeSend(ws, { type: 'error', message: 'room_access_unavailable' });
            break;
          }
        }
        if (Object.keys(room.players).length >= (room.maxPlayers || 50)) {
          safeSend(ws, { type: 'roomFull' });
          break;
        }
        if ((room.blockedUsers || []).includes(userId)) {
          safeSend(ws, { type: 'kicked', blocked: true });
          ws.close();
          break;
        }
        if (!room.ownerId) room.ownerId = data.ownerId || userId;
        const role = room.ownerId === userId ? 'owner' : (room.moderators || []).includes(userId) ? 'moderator' : 'guest';
        const player = {
          id,
          userId,
          role,
          x: data.x ?? 0,
          y: data.y ?? 0,
          shape: data.shape || 'circle',
          color: data.color || '#00aaff',
          clothes: data.clothes || {},
          username: data.username || id,
        };
        room.players[id] = player;
        ws.playerId = id;
        ws.userId = userId;
        ws.roomId = roomId;
        safeSend(ws, { type: 'joined', player, room: { n: room.n, players: Object.values(room.players) }, theme: room.theme, objects: room.objects || [], scores: room.scores || {} });
        broadcast(roomId, { type: 'playerJoined', player }, ws);
        break;
      }
      case 'move': {
        const roomId = ws.roomId || data.roomId || 'default';
        const room = getRoom(roomId);
        const { x, y } = data;
        const id = ws.playerId;
        if (room.players[id]) {
          const current = room.players[id];
          const nextX = Number(x);
          const nextY = Number(y);
          const isAdjacent = Math.abs(current.x - nextX) + Math.abs(current.y - nextY) === 1;
          const isInside = nextX >= 0 && nextY >= 0 && nextX < room.n && nextY < room.n;
          const isOccupied = Object.values(room.players).some(player => player.id !== id && player.x === nextX && player.y === nextY);
          const hasObject = (room.objects || []).some(object => object.x === nextX && object.y === nextY);
          if (!isAdjacent || !isInside || isOccupied || hasObject) break;
          room.players[id].x = x;
          room.players[id].y = y;
          broadcast(roomId, { type: 'playerMoved', id, x, y });
        }
        break;
      }
      case 'customize': {
        const roomId = ws.roomId || data.roomId || 'default';
        const room = getRoom(roomId);
        const id = ws.playerId;
        const { clothes, shape, color } = data;
        if (room.players[id]) {
          if (clothes) room.players[id].clothes = clothes;
          if (shape) room.players[id].shape = shape;
          if (color) room.players[id].color = color;
          broadcast(roomId, { type: 'playerCustomized', player: room.players[id] });
        }
        break;
      }
      case 'setSize': {
        const roomId = ws.roomId || data.roomId || 'default';
        const room = getRoom(roomId);
        const { n } = data;
        room.n = Math.max(3, Math.min(50, Number(n) || ROOM_SIZE_DEFAULT));
        broadcast(roomId, { type: 'roomResized', n: room.n });
        break;
      }
      case 'chat': {
        const roomId = ws.roomId || data.roomId || 'default';
        broadcast(roomId, {
          type: 'chatMessage',
          userId: data.id,
          username: data.username,
          content: data.content,
        }, ws);
        break;
      }
      case 'voiceSignal': {
        const target = Array.from(wss.clients).find((client) =>
          client.readyState === WebSocket.OPEN &&
          client.roomId === ws.roomId &&
          client.playerId === data.to
        );
        if (target && ws.playerId) {
          safeSend(target, { type: 'voiceSignal', from: ws.playerId, signal: data.signal });
        }
        break;
      }
      case 'voiceState': {
        const roomId = ws.roomId || data.roomId || 'default';
        const room = getRoom(roomId);
        if (ws.playerId && room.players[ws.playerId]) {
          room.players[ws.playerId].voiceEnabled = Boolean(data.enabled);
          broadcast(roomId, { type: 'voiceState', id: ws.playerId, enabled: Boolean(data.enabled) });
        }
        break;
      }
      case 'moderate': {
        const roomId = ws.roomId || 'default';
        const room = getRoom(roomId);
        const actor = room.players[ws.playerId];
        const target = room.players[data.targetId];
        if (!actor || !target || target.role === 'owner') break;
        const canModerate = actor.role === 'owner' || actor.role === 'moderator';
        if (!canModerate) break;
        if ((data.action === 'promote' || data.action === 'demote') && actor.role === 'owner') {
          target.role = data.action === 'promote' ? 'moderator' : 'guest';
          room.moderators = Object.values(room.players).filter(player => player.role === 'moderator').map(player => player.userId);
          broadcast(roomId, { type: 'roleChanged', id: target.id, role: target.role });
        }
        if (data.action === 'kick' || data.action === 'block') {
          if (data.action === 'block' && !room.blockedUsers.includes(target.userId)) room.blockedUsers.push(target.userId);
          const targetSocket = Array.from(wss.clients).find(client => client.playerId === target.id && client.roomId === roomId);
          if (targetSocket) {
            safeSend(targetSocket, { type: 'kicked', blocked: data.action === 'block' });
            setTimeout(() => targetSocket.close(), 250);
          }
          delete room.players[target.id];
          broadcast(roomId, { type: 'playerLeft', id: target.id });
        }
        break;
      }
      case 'roomTheme': {
        const roomId = ws.roomId || 'default';
        const room = getRoom(roomId);
        const actor = room.players[ws.playerId];
        if (!actor || !['owner', 'moderator'].includes(actor.role)) break;
        room.theme = data.theme;
        broadcast(roomId, { type: 'roomTheme', theme: room.theme });
        break;
      }
      case 'roomObjects': {
        const roomId = ws.roomId || 'default';
        const room = getRoom(roomId);
        const actor = room.players[ws.playerId];
        if (!actor || !['owner', 'moderator'].includes(actor.role) || !Array.isArray(data.objects)) break;
        room.objects = data.objects.slice(0, 500);
        broadcast(roomId, { type: 'roomObjects', objects: room.objects }, ws);
        break;
      }
      case 'gameEvent': {
        const roomId = ws.roomId || 'default';
        if (!GAME_ROOM_IDS.has(roomId)) break;
        broadcast(roomId, { type: 'gameEvent', message: String(data.message || '').slice(0, 160) }, ws);
        break;
      }
      case 'leave': {
        const roomId = ws.roomId || data.roomId || 'default';
        const room = getRoom(roomId);
        const id = ws.playerId;
        if (room.players[id]) {
          delete room.players[id];
          broadcast(roomId, { type: 'playerLeft', id });
        }
        break;
      }
    }
  });

  ws.on('close', () => {
    const room = getRoom(ws.roomId || 'default');
    if (ws.playerId && room.players[ws.playerId]) {
      delete room.players[ws.playerId];
      broadcast(ws.roomId || 'default', { type: 'playerLeft', id: ws.playerId });
    }
  });
});

// heartbeat
setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false;
    ws.ping(() => {});
  });
}, 30000);

const PORT = process.env.PORT || 4000;
server.on('error', error => {
  console.error('Realtime HTTP server error:', error);
  process.exitCode = 1;
});
server.listen(PORT, () => {
  console.log('Room realtime service listening on', PORT);
});
