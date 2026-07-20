# Habbo University

> Para publicar la aplicación con Docker, HTTPS, claves JWT y respaldos, consulta [DEPLOYMENT.md](DEPLOYMENT.md).

Habbo University es un monorepo de microservicios Java Spring Boot con un frontend React.

## Estructura del proyecto

- services/api-gateway/ - API Gateway con Spring Cloud Gateway
- services/auth-service/ - Servicio de autenticación JWT
- services/user-service/ - Gestión de perfiles y avatares
- services/room-service/ - CRUD de salas y ocupantes
- services/chat-service/ - Mensajería en tiempo real WebSocket/STOMP
- services/social-service/ - Amigos y presencia social
- frontend/ - Aplicación React 18 + Tailwind CSS

## Requisitos

- Java 17
- Maven 3.9+
- Node.js 18+ y npm
- Docker Desktop (opcional para PostgreSQL y Redis)

## 1) Compilar todo el proyecto

### Backend (Java / Maven)

Desde la raíz del proyecto:

```bash
mvn -DskipTests clean package
```

Esto compila y empaqueta todos los módulos del monorepo.

### Frontend (React / Vite)

```bash
cd frontend
npm install
npm run build
```

## 2) Correr la infraestructura de base de datos

Si necesitas PostgreSQL y Redis para los servicios:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d postgres redis
```

PostgreSQL se publica únicamente en `127.0.0.1:5432` y Redis en
`127.0.0.1:6379`, de modo que los servicios iniciados con Maven puedan
conectarse desde el equipo anfitrión sin exponerlos a la red externa.

## 3) Correr el backend con Maven

Puedes arrancar cada servicio desde la raíz con Maven:

```bash
mvn -pl services/auth-service -am spring-boot:run
```

```bash
mvn -pl services/api-gateway -am spring-boot:run
```

```bash
mvn -pl services/user-service -am spring-boot:run
```

```bash
mvn -pl services/room-service -am spring-boot:run
```

```bash
mvn -pl services/chat-service -am spring-boot:run
```

```bash
mvn -pl services/social-service -am spring-boot:run
```

> Si quieres correr un servicio concreto, cambia el path de services/ por el módulo que necesites.

## 4) Correr el frontend

```bash
cd frontend
npm install
npm run dev
```

El frontend quedará disponible normalmente en:

```text
http://localhost:5173
```

## 5) Credenciales de prueba

- Email: admin@habbo.com
- Contraseña: Habbo123!

PS C:\Users\karol\Downloads\habbo-university - copia\frontend> cd "c:/Users/karol/Downloads/habbo-university - copia/frontend" ; npm run build

PS C:\Users\karol\Downloads\habbo-university - copia\frontend> cd "c:/Users/karol/Downloads/habbo-university - copia/services/auth-service" ; mvn -DskipTests spring-boot:run

cd "c:/Users/karol/Downloads/habbo-university - copia/services/api-gateway" ; mvn -DskipTests spring-boot:run


# Conectarse al contenedor de PostgreSQL
docker exec -it habbo-university-copia-postgres-1 psql -U habbo -d auth_db

cd services/room-realtime
npm.cmd start


docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d postgres redis
