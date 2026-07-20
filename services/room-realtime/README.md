# Room Realtime Service

Lightweight WebSocket server used by the frontend to coordinate room state for prototyping.

Run:

```bash
cd services/room-realtime
npm install
npm start
```

WebSocket endpoint: `ws://localhost:4000`
REST: `GET /room` returns { n, players }.

Authentication:
- If `config/jwt/public.pem` exists, the service will require a JWT signed by the auth-service. The frontend should include the token as `?token=...` when opening the WebSocket or include `token` in the initial `join` message.

Persistence:
- If a Redis server is reachable (`REDIS_HOST`, `REDIS_PORT`), the service will persist the room state under key `room:default` and restore it on start.
