# Despliegue

## Requisitos

- Docker Engine 24+ con Docker Compose v2.
- Un dominio con HTTPS para habilitar micrófono y WebRTC fuera de localhost.
- Puertos 80/443 administrados por un proxy TLS, o el puerto configurado en `APP_PORT`.

## Preparación

1. Copia `.env.example` como `.env`.
2. Cambia todas las contraseñas de ejemplo por valores aleatorios largos.
3. Genera un par RSA exclusivo del despliegue:

```bash
mkdir -p config/jwt
openssl genpkey -algorithm RSA -out config/jwt/private.pem -pkeyopt rsa_keygen_bits:2048
openssl rsa -pubout -in config/jwt/private.pem -out config/jwt/public.pem
chmod 600 config/jwt/private.pem
```

En Linux, configura `HOST_UID=$(id -u)` y `HOST_GID=$(id -g)` en `.env`; esto permite que `auth-service` lea la clave privada sin ejecutarse como root.

El mismo `public.pem` es utilizado por el gateway y por `room-realtime`. No publiques `private.pem` ni lo incluyas en una imagen.

## Construcción y arranque

```bash
docker compose build
docker compose up -d
docker compose ps
```

Con `APP_BIND_ADDRESS=127.0.0.1` la aplicación queda disponible en `http://localhost:3000` para el proxy HTTPS. Si se necesita acceso directo temporal desde otra máquina, cambia la dirección a `0.0.0.0` y limita el puerto con el firewall:

```env
APP_BIND_ADDRESS=0.0.0.0
APP_PORT=8088
```

Nginx sirve el frontend y enruta internamente `/api/` y `/realtime`; no es necesario publicar PostgreSQL, Redis ni los microservicios.

## HTTPS

Coloca Caddy, Traefik, Nginx Proxy Manager o un balanceador delante del puerto de la aplicación. Debe aceptar WebSocket en `/realtime`. El frontend selecciona automáticamente `wss://` cuando la página usa HTTPS.

## Verificación

```bash
docker compose ps
docker compose logs --tail=100 auth-service api-gateway room-service room-realtime frontend
curl http://localhost:3000/health
```

Comprueba después registro/inicio de sesión, creación y eliminación de una sala, acceso privado, chat, movimiento y voz con dos usuarios.

## Actualización y respaldo

```bash
docker compose build
docker compose up -d
docker compose exec postgres pg_dumpall -U "$POSTGRES_USER" > backup.sql
```

Flyway aplica automáticamente las migraciones pendientes. El volumen `postgres_data` conserva salas, permisos, decoración, puntuaciones y mensajes entre despliegues.
