# Guía integral de sustentación, arquitectura y calidad — Habbo University

> Documento de trabajo para la sustentación técnica de Arquitecturas de Software (ARSW), Intersemestral 2026. Consolida los lineamientos del profesor, la presentación del proyecto y la implementación encontrada en este repositorio. Está adaptado al despliegue actual en AWS.

## 1. Cómo usar este documento

Este archivo sirve para cuatro propósitos:

1. preparar la exposición individual de 10 minutos;
2. verificar el cumplimiento de los criterios de calidad;
3. distinguir lo que ya está implementado de lo que todavía debe demostrarse o construirse;
4. recopilar evidencias reproducibles para responder preguntas del jurado.

La regla más importante es **no presentar una aspiración como si fuera una evidencia**. Por ejemplo, la presentación propone auto-scaling menor a 60 segundos y disponibilidad del 99 %, pero el despliegue actual usa una única instancia EC2 con Docker Compose. Por tanto, hoy esos dos valores son objetivos; solo serán resultados cuando existan mediciones y una infraestructura que los soporte.

### Convenciones de estado

| Estado | Significado |
|---|---|
| ✅ Implementado | Se encontró una implementación verificable en el repositorio. |
| 🟡 Parcial | Existe una base, pero falta configuración, automatización o evidencia. |
| ❌ Pendiente | No se encontró implementación o evidencia en el repositorio. |
| 📸 Evidencia | Captura, reporte, comando o demostración que debe prepararse. |

---

## 2. Resumen ejecutivo del proyecto

**Habbo University** es una plataforma social multijugador inspirada en mundos virtuales clásicos. Permite que usuarios registrados creen un perfil y un avatar, ingresen a salas virtuales, se desplacen e interactúen, conversen, administren salas y establezcan relaciones sociales.

### Problema

Las comunidades digitales suelen estar fragmentadas entre herramientas de chat, juegos y redes sociales. Las plataformas clásicas de mundos virtuales no siempre ofrecen una experiencia moderna, extensible o enfocada en comunidades universitarias y temáticas.

### Propuesta de valor

Reunir identidad digital, salas virtuales, comunicación y actividades sociales en una experiencia web accesible desde el navegador, con interacción en tiempo real y una arquitectura separada por capacidades del negocio.

### Público objetivo

- jóvenes entre 15 y 35 años;
- estudiantes universitarios;
- comunidades de videojuegos;
- creadores y comunidades digitales.

### Funcionalidades verificadas en la implementación

- registro, inicio de sesión y verificación de correo;
- autenticación con access token JWT y refresh token;
- perfiles y personalización de avatar;
- listado, creación, consulta y eliminación de salas;
- salas públicas y privadas, invitaciones, bloqueo y moderación;
- persistencia de estado, decoración y puntajes de sala;
- solicitudes de amistad, aceptación, rechazo y lista de amigos;
- historial de mensajes persistido por sala;
- presencia, movimiento, chat de sala, cambios de objetos y temas en tiempo real;
- señalización para audio entre participantes mediante mensajes WebSocket;
- minijuegos y salas sembradas desde migraciones.

### Caso de uso principal en tiempo real

Varios usuarios autenticados ingresan a una misma sala. Cada navegador abre una conexión WebSocket con `room-realtime`; el servicio valida el JWT, registra la presencia, recibe eventos como movimiento, mensaje, cambio de objetos o señalización de audio y los distribuye a los demás clientes de esa sala. El estado compartido se conserva en Redis para recuperarlo después de un reinicio del proceso.

**Aclaración técnica:** WebSocket coordina presencia, movimiento, mensajes y señalización. Si el audio se transmite directamente entre navegadores con WebRTC, el servidor no transporta el audio; ayuda a negociar las conexiones. No conviene afirmar que WebSocket y WebRTC tienen la misma ruta ni el mismo comportamiento de latencia.

---

## 3. Requerimientos y trazabilidad

| ID | Requerimiento funcional | Componentes | Evidencia sugerida |
|---|---|---|---|
| RF-01 | Registrar y autenticar usuarios | frontend, auth-service, PostgreSQL | registro, correo de verificación y login exitoso |
| RF-02 | Administrar sesión segura | auth-service, gateway | JWT RS256, expiración y acceso protegido |
| RF-03 | Consultar y personalizar perfil/avatar | user-service, frontend | cambio de avatar visible tras recargar |
| RF-04 | Crear, listar y eliminar salas | room-service, frontend | operación y fila persistida en BD |
| RF-05 | Controlar acceso a salas | room-service | prueba de sala pública, privada, invitación y bloqueo |
| RF-06 | Interactuar dentro de una sala | room-realtime, frontend | dos navegadores, movimiento sincronizado |
| RF-07 | Conversar en una sala | room-realtime y chat-service | mensaje instantáneo y recuperación del historial |
| RF-08 | Comunicarse por audio | WebRTC en frontend, señalización WebSocket | dos dispositivos con HTTPS y micrófono habilitado |
| RF-09 | Gestionar amistades | social-service | solicitud, aceptación, rechazo y listado |
| RF-10 | Administrar/moderar una sala | room-service, room-realtime | rol propietario/moderador y acción sobre participante |
| RF-11 | Conservar estado y puntajes | room-service, PostgreSQL, Redis | reinicio controlado y verificación posterior |
| RF-12 | Ejecutar minijuegos | frontend, room-service | ingreso, interacción y puntaje persistente |

### Historias de usuario mínimas para mostrar

**HU-01 — Ingreso seguro.** Como visitante quiero registrarme e iniciar sesión para acceder a las funciones sociales. Criterios: los datos inválidos se rechazan, la contraseña no se almacena en texto plano, el correo se verifica y se emite un token con expiración.

**HU-02 — Sala colaborativa.** Como usuario autenticado quiero entrar a una sala y ver los movimientos y mensajes de otros usuarios sin recargar la página. Criterios: conexión autenticada, presencia consistente, eventos visibles en los demás clientes y reconexión controlada.

**HU-03 — Sala privada.** Como propietario quiero restringir el acceso e invitar o bloquear usuarios. Criterios: un usuario no invitado recibe rechazo; uno invitado entra; solo propietario o moderador ejecuta acciones privilegiadas.

**HU-04 — Persistencia.** Como usuario quiero que la configuración de mi sala y el historial relevante sobrevivan a un reinicio. Criterios: datos durables en PostgreSQL y estado efímero recuperable desde Redis.

---

## 4. Arquitectura implementada

### 4.1 Estilo arquitectónico

El sistema usa un **monorepo de servicios separados por capacidad de negocio**, con frontend SPA, API Gateway, servicios Spring Boot, un servidor Node.js para tiempo real, PostgreSQL y Redis. En ejecución, cada componente se empaqueta en un contenedor Docker.

Es razonable denominarla arquitectura de microservicios a escala académica porque existen procesos desplegables y responsabilidades distintas. Sin embargo, todos los servicios comparten una instancia EC2 y un servidor PostgreSQL. Esto reduce costo y complejidad, pero conserva puntos únicos de falla y limita la independencia operativa. Una defensa precisa es mejor que afirmar aislamiento total.

### 4.2 Diagrama de contexto

```mermaid
C4Context
    title Contexto de Habbo University
    Person(user, "Usuario", "Crea su identidad, entra a salas e interactúa")
    System(habbo, "Habbo University", "Plataforma social multijugador web")
    System_Ext(mail, "Proveedor SMTP", "Entrega correos de verificación")
    System_Ext(dns, "DNS", "Resuelve el dominio público")
    System_Ext(aws, "AWS", "Hospeda cómputo, red y almacenamiento")
    Rel(user, habbo, "Usa", "HTTPS / WSS / WebRTC")
    Rel(habbo, mail, "Envía correo", "SMTP/TLS")
    Rel(dns, habbo, "Dirige tráfico")
    Rel(habbo, aws, "Se ejecuta en")
```

### 4.3 Diagrama de componentes

```mermaid
flowchart LR
    U[Usuario / navegador] -->|HTTPS| C[Caddy]
    C --> FE[React + Nginx]
    FE -->|REST /api/v1| GW[API Gateway]
    FE <-->|WSS /realtime| RT[room-realtime]
    FE <-.->|WebRTC audio P2P| U2[Otro navegador]

    GW --> AUTH[auth-service]
    GW --> USER[user-service]
    GW --> ROOM[room-service]
    GW --> CHAT[chat-service]
    GW --> SOCIAL[social-service]

    AUTH --> PG[(PostgreSQL)]
    USER --> PG
    ROOM --> PG
    CHAT --> PG
    SOCIAL --> PG
    RT --> REDIS[(Redis)]
    AUTH --> SMTP[Proveedor SMTP]
```

### 4.4 Responsabilidades

| Componente | Responsabilidad |
|---|---|
| Caddy | terminación TLS, renovación automática de certificado y entrada pública 80/443 |
| Frontend React | interfaz, estado del cliente, consumo REST, conexión WebSocket y WebRTC |
| API Gateway | único acceso lógico a APIs, validación JWT y enrutamiento |
| auth-service | usuarios de acceso, credenciales, verificación, JWT y refresh tokens |
| user-service | perfil, identidad visual, avatar y estado de usuario |
| room-service | catálogo, permisos, configuración durable y puntuación de salas |
| chat-service | persistencia y consulta del historial de mensajes |
| social-service | solicitudes y relaciones de amistad |
| room-realtime | conexiones, presencia y difusión de eventos por sala |
| PostgreSQL | persistencia transaccional separada en bases lógicas por servicio |
| Redis | estado compartido de baja latencia para la experiencia en tiempo real |

### 4.5 Despliegue actual en AWS

```mermaid
flowchart TB
    Internet((Internet)) --> DNS[DNS / dominio]
    DNS --> EIP[Elastic IP]
    EIP --> SG[Security Group: 80, 443; 22 solo IP administradora]
    subgraph AWS[AWS Region]
      subgraph AZ[Una Availability Zone]
        subgraph EC2[EC2 Ubuntu + Docker Compose]
          C[Caddy]
          F[Frontend]
          G[API Gateway]
          MS[5 servicios Spring]
          R[room-realtime]
          P[(PostgreSQL + volumen EBS)]
          RD[(Redis)]
          C --> F
          F --> G
          F --> R
          G --> MS
          MS --> P
          R --> RD
        end
      end
    end
    SG --> C
    BK[(Snapshot/AWS Backup y copia SQL externa — pendiente)] -.-> P
```

**Estado honesto:** es un despliegue válido para un MVP y una sustentación, pero no es de alta disponibilidad. EC2, PostgreSQL, Redis y todos los servicios están en un solo host y una sola zona. Reinicio automático de contenedores no equivale a tolerancia a la pérdida de la instancia.

### 4.6 Arquitectura objetivo que se implementará después en AWS

La arquitectura que se defenderá como **evolución planificada** utiliza un Application Load Balancer (ALB) como punto de entrada de las cargas HTTP/HTTPS y WebSocket. El ALB no debe apuntar a un único API Gateway: debe apuntar a un **Target Group con al menos dos réplicas** del API Gateway, ubicadas en dos Availability Zones. Si solo existiera una réplica detrás del ALB, habría balanceo nominal, pero no alta disponibilidad real.

El ALB puede enrutar por ruta:

- `/api/*` hacia el Target Group de réplicas del API Gateway;
- `/realtime/*` hacia el Target Group de réplicas de `room-realtime` con soporte WebSocket;
- `/*` hacia el frontend, si se sirve desde contenedores; como alternativa más eficiente, el frontend estático puede publicarse en S3 + CloudFront.

El API Gateway sigue siendo el único punto lógico de entrada a los microservicios REST, pero el ALB es el punto de entrada físico de AWS y elimina la dependencia de una sola instancia del gateway. `room-realtime` no debe atravesar el gateway Java si no aporta una política necesaria: el ALB puede dirigir WebSocket directamente al servicio de tiempo real, reduciendo saltos y separando su escalado.

```mermaid
flowchart TB
    U[Usuarios] -->|HTTPS / WSS| DNS[Route 53 / DNS]
    DNS --> ALB[Application Load Balancer público<br/>mínimo 2 AZ]

    ALB -->|/api/*| TGW[Target Group API Gateway]
    ALB -->|/realtime/*| TGR[Target Group room-realtime]
    ALB -->|/*| TGF[Target Group frontend]

    subgraph AZA[Availability Zone A]
      G1[API Gateway réplica A]
      RT1[room-realtime réplica A]
      F1[frontend réplica A]
      MS1[Microservicios réplica A]
    end

    subgraph AZB[Availability Zone B]
      G2[API Gateway réplica B]
      RT2[room-realtime réplica B]
      F2[frontend réplica B]
      MS2[Microservicios réplica B]
    end

    TGW --> G1
    TGW --> G2
    TGR --> RT1
    TGR --> RT2
    TGF --> F1
    TGF --> F2
    G1 --> MS1
    G1 --> MS2
    G2 --> MS1
    G2 --> MS2

    MS1 --> RDS[(RDS PostgreSQL Multi-AZ)]
    MS2 --> RDS
    RT1 --> REDIS[(ElastiCache Redis compartido)]
    RT2 --> REDIS

    PROM[Prometheus] --> G1
    PROM --> G2
    PROM --> MS1
    PROM --> MS2
    PROM --> RT1
    PROM --> RT2
    OTEL[OpenTelemetry Collector] --> LOKI[Loki]
    LOKI --> GRAF[Grafana]
    PROM --> GRAF
```

#### Decisiones necesarias para que funcione

1. **Dos AZ y dos réplicas mínimas.** Cada servicio crítico debe poder continuar si falla una tarea, instancia o zona.
2. **Health checks reales.** El Target Group del gateway debe consultar un endpoint de readiness que solo sea saludable cuando el proceso pueda atender tráfico. Liveness y readiness no son lo mismo.
3. **API Gateway sin estado local.** Las réplicas no deben guardar sesión en memoria. El JWT permite validar solicitudes en cualquier réplica.
4. **Descubrimiento interno.** Los nombres fijos de Docker Compose deben sustituirse por ECS Service Connect/Cloud Map o balanceadores internos.
5. **WebSocket distribuido.** Redis debe utilizarse como pub/sub o adaptador entre réplicas. Persistir estado en Redis no garantiza por sí solo que un evento recibido en la réplica A llegue a un cliente conectado a la B.
6. **Drenaje de conexiones.** Al desplegar o reducir capacidad, se debe dar tiempo a cerrar/reconectar WebSockets y configurar el deregistration delay del Target Group.
7. **Base de datos altamente disponible.** RDS Multi-AZ elimina la base instalada en la misma EC2; las aplicaciones deben manejar reconexión y pools.
8. **Auto Scaling independiente.** Gateway, servicios REST y tiempo real se escalan por separado. CPU/memoria sirven como comienzo; para tiempo real conviene añadir conexiones activas y eventos por segundo.
9. **Observabilidad transversal.** OpenTelemetry proporciona contexto/trazas; Prometheus recolecta métricas; Loki centraliza logs; Grafana correlaciona y presenta. Esta pila demuestra los cuatro requisitos, pero no se contará como quinto requisito de calidad.

#### Sobre afinidad de sesiones WebSocket

Una conexión WebSocket, una vez establecida, permanece en el target seleccionado. Esto no resuelve la comunicación entre conexiones ubicadas en targets distintos. El diseño correcto usa Redis pub/sub para distribuir eventos por `roomId`; la afinidad basada en cookie puede reducir movimientos entre targets durante reconexiones, pero no debe ser el mecanismo de consistencia.

#### Despliegue recomendado

Para implementar esta arquitectura más adelante se recomienda ECS con servicios desplegados en subredes privadas de dos AZ. El ALB ocupa subredes públicas; RDS y ElastiCache permanecen privados. Cada imagen se publica en ECR y cada servicio define `desiredCount >= 2`, health check, límites de CPU/memoria y política de auto-scaling. Si se decide continuar con EC2 en lugar de ECS, se requiere un Auto Scaling Group multi-AZ y evitar que varias copias de todo el Compose compitan por una base local.

### 4.7 Secuencia del caso en tiempo real

```mermaid
sequenceDiagram
    actor A as Usuario A
    participant FE as React
    participant WS as room-realtime
    participant Redis
    actor B as Usuario B

    A->>FE: Ingresa a una sala
    FE->>WS: Abre WSS con JWT
    WS->>WS: Valida firma RS256 y registra usuario
    WS->>Redis: Guarda estado de sala
    WS-->>B: playerJoined
    A->>FE: Mueve avatar / envía mensaje
    FE->>WS: Evento con roomId
    WS->>WS: Valida identidad, sala y permisos
    WS->>Redis: Actualiza estado
    WS-->>B: Difunde evento solo a la sala
    WS-->>FE: Heartbeat / continuidad
```

### 4.8 Modelo de dominio y datos

```mermaid
erDiagram
    AUTH_USER ||--o{ REFRESH_TOKEN : posee
    AUTH_USER ||--|| USER_PROFILE : representa
    AUTH_USER ||--o{ ROOM : crea
    AUTH_USER ||--o{ FRIENDSHIP : solicita_o_recibe
    ROOM ||--o{ MESSAGE : contiene
    ROOM ||--|| ROOM_STATE : conserva
    ROOM ||--o{ INVITATION : autoriza

    AUTH_USER {
      uuid id PK
      string email UK
      string username UK
      string password_hash
      boolean verified
    }
    USER_PROFILE {
      uuid id PK
      string username
      string avatar_config
      boolean online
    }
    ROOM {
      uuid id PK
      uuid owner_id
      string name
      string access_type
      json state
      int score
    }
    MESSAGE {
      uuid id PK
      uuid room_id
      uuid user_id
      string content
      timestamp created_at
    }
    FRIENDSHIP {
      uuid id PK
      uuid requester_id
      uuid addressee_id
      string status
    }
```

Este diagrama es conceptual. Antes de presentarlo, compárese con todas las migraciones Flyway; los nombres y relaciones deben coincidir exactamente con el esquema desplegado.

### 4.9 Patrones y decisiones

- **API Gateway:** centraliza validación y enrutamiento; costo: puede convertirse en cuello de botella y punto de falla.
- **Database per service lógica:** cada servicio usa su base (`auth_db`, `user_db`, etc.) dentro del mismo PostgreSQL; mejora separación lógica, no aislamiento físico.
- **SPA + reverse proxy:** despliegue sencillo y un solo origen web; reduce problemas CORS.
- **Token firmado asimétricamente:** auth-service posee la clave privada y consumidores verifican con clave pública; evita compartir un secreto de firma.
- **Flyway:** esquema versionado y repetible; exige disciplina con migraciones compatibles hacia atrás.
- **Estado durable y efímero separado:** PostgreSQL conserva negocio; Redis acelera el estado compartido de salas.
- **Pub/sub de eventos dentro del proceso:** WebSocket distribuye mensajes a clientes conectados; en el estado actual no se evidencia un bus distribuido entre varias réplicas de `room-realtime`.
- **Contenedores:** entornos reproducibles y componentes sustituibles; Docker Compose por sí solo no proporciona orquestación multi-host ni despliegue sin downtime.

### 4.10 Trade-offs

| Decisión | Beneficio | Costo/riesgo | Alternativa futura |
|---|---|---|---|
| Una EC2 con Compose | bajo costo y operación sencilla | host y AZ únicos; actualización con interrupción posible | ECS/Fargate o ASG multi-AZ |
| Un PostgreSQL con varias BD | simplicidad y menor costo | falla compartida y escalado conjunto | RDS Multi-AZ e instancias/esquemas aislados |
| Redis local en EC2 | latencia baja | sin réplica ni failover administrado | ElastiCache Multi-AZ |
| WebSocket Node dedicado | adecuado para eventos bidireccionales | estado/conexiones complican escalado horizontal | adaptador Redis pub/sub y balanceador |
| WebRTC P2P | audio de baja latencia y menor ancho de banda del servidor | NAT, permisos y mallas costosas con muchos usuarios | TURN y, para grupos grandes, SFU |
| JWT en `localStorage` | implementación simple | impacto mayor ante XSS | cookie HttpOnly/SameSite + mitigaciones CSRF |
| Microservicios | separación y evolución independiente | operación, fallas distribuidas y consistencia eventual | monolito modular para menor escala |

---

## 5. Escenarios de calidad medibles

Un escenario completo contiene **fuente, estímulo, entorno, artefacto, respuesta y medida**. La cifra debe probarse, no suponerse.

Los **cuatro requisitos de calidad oficiales del proyecto** son:

| Prioridad | Requisito | Objetivo que se defenderá | Mecanismo arquitectónico principal |
|---:|---|---|---|
| 1 | Rendimiento | p95 de eventos en tiempo real < 150 ms con 100 usuarios | WebSocket, Redis, medición extremo a extremo y escalado separado |
| 2 | Mantenibilidad | cambio de un servicio desplegable en < 3 min, con validaciones automáticas | servicios desacoplados, contenedores, CI/CD, pruebas y observabilidad |
| 3 | Escalabilidad | soportar 3 veces la carga base sin rediseñar y escalar en < 60 s | ALB, ECS Service Auto Scaling, servicios stateless y Redis pub/sub |
| 4 | Disponibilidad | SLO mensual ≥ 99 % y continuidad ante la falla de una réplica | dos AZ, mínimo dos réplicas, health checks, ALB y RDS Multi-AZ |

Seguridad sigue siendo obligatoria como propiedad básica del sistema, pero no se presentará como uno de los cuatro escenarios seleccionados. De igual manera, observabilidad es el mecanismo transversal utilizado para **medir y demostrar** los cuatro requisitos, no un quinto requisito oficial.

### 5.1 Rendimiento, latencia y concurrencia — prioridad alta

| Parte | Definición |
|---|---|
| Fuente | 100 usuarios virtuales autenticados |
| Estímulo | envían mensajes o movimientos en una misma sala |
| Entorno | versión desplegada en AWS, carga normal controlada |
| Artefacto | Caddy, room-realtime, Redis y clientes WebSocket |
| Respuesta | acepta, valida y distribuye eventos sin perder conexiones |
| Medida | p95 extremo a extremo < 150 ms, error < 1 %, sin pérdida de mensajes de prueba |

**Estado:** 🟡 arquitectura compatible, resultado aún no demostrado. La latencia debe medirse desde el envío del cliente hasta la recepción en otro cliente. Medir solo el tiempo HTTP del servidor no prueba la experiencia en tiempo real.

**Prueba recomendada:** k6 con extensión WebSocket o Artillery. Ejecutar calentamiento, 100 usuarios durante al menos 5 minutos y repetir tres veces. Guardar script, versión del commit, región, tipo de instancia, p50/p95/p99, throughput, errores, CPU, memoria y conexiones.

### 5.2 Control complementario: seguridad

| Parte | Definición |
|---|---|
| Fuente | atacante externo o usuario autenticado sin privilegios |
| Estímulo | solicita API/evento protegido con token ausente, alterado, expirado o identidad ajena |
| Entorno | producción AWS |
| Artefacto | Caddy, gateway, servicios y room-realtime |
| Respuesta | rechaza la operación, no filtra datos y registra el intento sin secretos |
| Medida | 100 % de casos negativos reciben 401/403 o error controlado; 0 secretos en repositorio/logs |

**Implementado:** HTTPS, JWT RS256, clave privada montada solo en auth-service, puertos internos no expuestos públicamente, Security Group mínimo documentado y validación JWT en gateway y tiempo real.

**Brechas importantes:** servicios internos con `permitAll`, CORS global `*`, token del WebSocket potencialmente en query string, token web en `localStorage`, Actuator ampliamente expuesto dentro de la ruta de red, falta de rate limiting y falta de escaneo automatizado. La red privada reduce exposición, pero no reemplaza autorización dentro de cada servicio.

### 5.3 Disponibilidad y recuperación — requisito oficial

| Parte | Definición |
|---|---|
| Fuente | falla de un contenedor de servicio |
| Estímulo | el proceso termina inesperadamente |
| Entorno | AWS en operación normal |
| Artefacto | contenedor y Docker daemon |
| Respuesta | Docker reinicia el contenedor y el resto continúa cuando no depende de él |
| Medida inicial | recuperación < 60 s y funciones no dependientes disponibles |

**Estado actual:** 🟡 `restart: unless-stopped` y healthchecks de PostgreSQL/Redis aportan recuperación de proceso. No cubre caída de EC2, AZ, volumen o base de datos.

**Estado objetivo AWS:** ALB distribuido en dos AZ, al menos dos réplicas saludables del gateway y de los componentes críticos, servicios en subredes privadas, RDS Multi-AZ y reemplazo automático de tareas. La prueba debe detener una réplica y demostrar que la sonda externa continúa respondiendo a través del ALB.

El objetivo de **uptime ≥ 99 % mensual** permite aproximadamente **7 h 18 min de indisponibilidad al mes**. Para sostener esa afirmación se necesita una sonda externa y un reporte mensual; un contenedor marcado `Up` no demuestra disponibilidad para el usuario.

### 5.4 Escalabilidad — requisito oficial

| Parte | Definición |
|---|---|
| Fuente | aumento de salas y usuarios conectados a 3 veces la línea base |
| Estímulo | carga pico sostenida |
| Entorno | despliegue productivo |
| Artefacto | frontend, gateway, servicios, tiempo real, Redis y BD |
| Respuesta | agrega capacidad sin rediseñar funcionalidad y mantiene SLO |
| Medida objetivo | capacidad activa < 60 s; p95 < 150 ms; error < 1 % |

**Estado actual:** ❌ no existe auto-scaling verificable en Docker Compose sobre una EC2. Verticalmente se puede cambiar el tipo de instancia, pero no cumple el escenario automático de la presentación.

**Estado objetivo AWS:** imágenes en ECR, servicios en ECS, ALB, mínimo dos tareas en dos AZ, Service Auto Scaling por CPU/memoria/conexiones o métrica de negocio, RDS Multi-AZ y Redis administrado. El tiempo real exige un adaptador pub/sub compartido para que un evento llegue a clientes conectados a réplicas distintas.

### 5.5 Mantenibilidad y evolución — requisito oficial

| Parte | Definición |
|---|---|
| Fuente | desarrollador modifica un servicio |
| Estímulo | cambia código y publica una versión compatible |
| Entorno | pipeline automatizado |
| Artefacto | servicio, pruebas e imagen Docker |
| Respuesta | valida, construye y despliega solo la unidad afectada con rollback disponible |
| Medida | pipeline verde, cobertura acordada, despliegue < 3 min y sin indisponibilidad observable |

**Estado:** 🟡 módulos, contenedores y migraciones ayudan; no se encontró pipeline ni suite de pruebas. Docker no garantiza por sí solo despliegue sin downtime.

### 5.6 Mecanismo transversal: observabilidad y diagnóstico

| Parte | Definición |
|---|---|
| Fuente | operador o alarma |
| Estímulo | tasa de errores o latencia supera el umbral |
| Entorno | AWS producción |
| Artefacto | todos los componentes |
| Respuesta | se detecta, alerta y permite seguir la solicitud entre componentes |
| Medida | alerta < 2 min; diagnóstico inicial < 10 min; logs correlacionados por request ID |

**Estado actual:** 🟡 Actuator y métricas Prometheus están configurados en servicios Java; existe `/health` en tiempo real. No se encontró todavía la pila desplegada en el repositorio.

**Estado objetivo AWS:** Prometheus recolecta métricas de aplicación; OpenTelemetry instrumenta y propaga el contexto; Loki centraliza logs; Grafana presenta dashboards y alertas. Para trazas distribuidas completas hace falta además un backend compatible con OTLP, por ejemplo Grafana Tempo. Loki almacena logs, no trazas. Debe propagarse un `traceId` desde el ALB/gateway hasta el microservicio y aparecer en logs para correlación.

---

## 6. Matriz de cumplimiento real

| Criterio | Estado | Evidencia actual | Acción necesaria |
|---|---:|---|---|
| caso de uso en tiempo real | ✅ | WebSocket, eventos por sala, heartbeat, Redis | demo con dos clientes y captura de latencia |
| arquitectura por componentes | ✅ | servicios, gateway, frontend y contenedores | exportar diagramas legibles |
| despliegue AWS | ✅ | guía EC2, Compose AWS, Caddy y Elastic IP | capturas de EC2, SG, DNS y HTTPS |
| HTTPS | ✅/📸 | Caddy configurado | mostrar certificado y `curl` |
| autenticación JWT | ✅ | RS256 y validación | pruebas de token inválido/expirado |
| persistencia versionada | ✅ | PostgreSQL + Flyway | mostrar migraciones y datos tras reinicio |
| recuperación de contenedor | 🟡 | política restart | ejecutar prueba de caos controlada |
| disponibilidad 99 % | ❌ | objetivo en presentación | sonda externa + reporte o declarar pendiente |
| escalado x3 / < 60 s | ❌ | objetivo en presentación | ECS/ASG y prueba, o declarar pendiente |
| latencia p95 < 150 ms | ❌ | objetivo en presentación | prueba de carga reproducible |
| observabilidad | 🟡 | endpoints métricos | CloudWatch/Prometheus, dashboards y alarmas |
| pruebas unitarias | ❌ | no se encontraron | agregar JUnit/Vitest/Jest |
| integración | ❌ | no se encontraron | Testcontainers y pruebas API/WS |
| interfaz/E2E | ❌ | no se encontraron | Playwright o Cypress |
| CI/CD | ❌ | no se encontró workflow | pipeline build-test-scan-deploy |
| SonarQube/SonarCloud | ❌ | no se encontró configuración | integrar y conservar quality gate |
| respaldo y restauración | 🟡 | procedimiento documentado | automatizar, sacar de EC2 y probar restore |
| trazabilidad | 🟡 | funcionalidades identificables | issues/HU → commits → PR → pruebas |

---

## 7. Plan priorizado para cumplir los criterios

### P0 — Obligatorio antes de sustentar

- [ ] Ejecutar la aplicación pública y verificar `https://DOMINIO/health`.
- [ ] Ensayar el flujo completo con dos navegadores/dispositivos.
- [ ] Corregir cualquier afirmación no demostrada en las diapositivas: auto-scaling, 99 %, p95 y despliegue sin downtime deben decir **objetivo** o incluir reporte.
- [ ] Agregar al menos pruebas unitarias de lógica crítica: autenticación, permisos de sala, amistad y moderación.
- [ ] Agregar una prueba de integración para PostgreSQL/Flyway y una para WebSocket autenticado.
- [ ] Crear pipeline que compile backend, instale/build frontend, ejecute pruebas y publique artefactos/reportes.
- [ ] Ejecutar análisis Sonar y resolver vulnerabilidades/bugs críticos; guardar captura del Quality Gate.
- [ ] Ejecutar una prueba de carga del escenario de 100 usuarios y conservar reporte.
- [ ] Preparar los seis diagramas mínimos: contexto, componentes, despliegue, clases, ER y secuencia.
- [ ] Guardar las evidencias en `docs/evidencias/` con fecha, commit y ambiente.
- [ ] Ensayar con cronómetro hasta quedar entre 9:00 y 9:40 minutos.

### P1 — Calidad técnica de alto impacto

- [ ] Restringir CORS al dominio real.
- [ ] Aplicar autorización también en servicios, sin confiar en encabezados aportados por el navegador.
- [ ] Evitar token en query string; autenticar en el primer mensaje o protocolo seguro y prevenir registro del token.
- [ ] Añadir rate limiting a login, registro, reenvío de correo, API y eventos WebSocket.
- [ ] Configurar límites de tamaño/frecuencia de mensajes y máximo de conexiones por usuario/IP.
- [ ] Validar `Origin` en WebSocket.
- [ ] Deshabilitar o proteger endpoints Actuator sensibles; publicar solo lo necesario a la red de monitoreo.
- [ ] Centralizar logs estructurados y propagar `correlationId`.
- [ ] Configurar alarmas de CPU, memoria, disco, estado HTTP, errores 5xx y backup fallido.
- [ ] Automatizar backup diario y ejecutar restauración de prueba.
- [ ] Eliminar claves/credenciales de ejemplo del historial y rotar cualquier secreto que haya sido real.

### P2 — Para cumplir literalmente alta disponibilidad y auto-scaling

- [ ] Publicar imágenes versionadas e inmutables en Amazon ECR.
- [ ] Llevar servicios a ECS/Fargate o ECS sobre EC2 en mínimo dos AZ y mantener al menos dos tareas para componentes críticos.
- [ ] Colocar un ALB público multi-AZ con listener HTTPS, certificado ACM y reglas `/api/*`, `/realtime/*` y `/*`.
- [ ] Crear un Target Group del API Gateway con health check de readiness; nunca dejar el ALB apuntando a una única réplica.
- [ ] Crear un Target Group independiente para `room-realtime`, habilitar WebSocket y configurar drenaje de conexiones.
- [ ] Configurar ECS Service Auto Scaling con una métrica correlacionada con demanda.
- [ ] Migrar PostgreSQL a RDS Multi-AZ, con backups y restauración point-in-time.
- [ ] Migrar Redis a ElastiCache con redundancia.
- [ ] Implementar distribución de eventos entre réplicas de tiempo real usando Redis pub/sub/adapter.
- [ ] Desplegar Prometheus, Grafana, Loki, OpenTelemetry Collector y, si se requieren trazas, Grafana Tempo.
- [ ] Implementar TURN para WebRTC y evaluar SFU si aumenta el tamaño de las salas.
- [ ] Definir infraestructura como código (Terraform, CDK o CloudFormation).

---

## 8. Estrategia de pruebas y evidencias

### Pirámide mínima

| Nivel | Qué probar | Herramienta sugerida | Evidencia |
|---|---|---|---|
| unitario backend | reglas, validaciones y permisos | JUnit 5 + Mockito | XML/HTML de resultados y cobertura JaCoCo |
| integración backend | repositorios, Flyway, seguridad, API | Spring Boot Test + Testcontainers | pipeline verde y logs |
| unitario frontend | componentes y hooks | Vitest + Testing Library | reporte de cobertura |
| E2E | registro, login, sala, amistad | Playwright | video/captura y reporte HTML |
| tiempo real | auth, join, broadcast, desconexión | Jest/ws o Artillery | conteos enviados/recibidos |
| carga | 100 conexiones/eventos concurrentes | k6/Artillery | p50, p95, p99, errores y throughput |
| seguridad | dependencias, secretos, imagen y DAST | OWASP Dependency-Check, npm audit, Gitleaks, Trivy, ZAP | reportes sin hallazgos críticos |
| resiliencia | detener servicio y restaurar datos | procedimiento controlado | tiempos RTO/RPO observados |

### Casos negativos indispensables

1. petición sin JWT, con firma alterada y token expirado;
2. usuario intenta borrar o modificar una sala ajena;
3. usuario bloqueado intenta entrar;
4. participante intenta moderar sin rol;
5. contenido vacío, excesivo o malformado;
6. desconexión de red y reconexión sin duplicar presencia;
7. caída de Redis o PostgreSQL y respuesta degradada/controlada;
8. refresh token revocado o reutilizado;
9. acceso directo a puertos 5432, 6379, 4000 y 8080–8085 desde Internet;
10. XSS en chat, nombres, biografía y objetos de sala.

### Protocolo de prueba de carga

1. Identificar el commit y desplegar exactamente esa versión.
2. Registrar tipo de EC2, región, fecha y configuración.
3. Crear usuarios de prueba sin usar credenciales reales.
4. Calentar el sistema durante 2 minutos.
5. Aumentar gradualmente 10 → 50 → 100 conexiones.
6. Mantener 100 usuarios por 5–10 minutos.
7. Enviar eventos con ritmo realista y medir recepción en otro cliente.
8. Recopilar p50/p95/p99, tasa de error, pérdida, throughput, CPU, RAM, red y conexiones.
9. Repetir tres veces; reportar mediana y peor ejecución.
10. Concluir “cumple/no cumple” contra el umbral, sin ocultar resultados.

### Prueba de recuperación

En una ventana controlada, iniciar una sonda cada segundo, detener un contenedor no crítico, observar el reinicio y calcular el tiempo hasta respuestas correctas. Luego verificar que otras capacidades continuaron. Para base de datos, usar un respaldo no productivo, restaurarlo en un entorno aislado y comparar conteos/checksums. Nunca hacer la demostración destructiva sobre datos únicos.

### Estructura de evidencias

```text
docs/evidencias/
├── 01-requerimientos/
├── 02-diagramas/
├── 03-pruebas-unitarias-integracion/
├── 04-pruebas-carga/
├── 05-sonar-seguridad/
├── 06-pipeline/
├── 07-aws-observabilidad/
└── 08-demo-tiempo-real/
```

Cada evidencia debe indicar: fecha UTC, commit SHA, ambiente, comando, configuración, resultado, umbral, conclusión y responsable.

---

## 9. Pipeline CI/CD recomendado

```mermaid
flowchart LR
    PR[Push/PR] --> B[Compilar]
    B --> U[Unitarias]
    U --> I[Integración]
    I --> Q[Sonar Quality Gate]
    Q --> S[Secretos, dependencias e imágenes]
    S --> F[Build frontend]
    F --> IMG[Imágenes versionadas]
    IMG --> REG[ECR]
    REG --> D[Deploy staging]
    D --> SM[Smoke + E2E]
    SM -->|aprobación| PROD[Deploy producción]
    PROD --> V[Health check]
    V -->|falla| RB[Rollback]
```

Reglas mínimas:

- ninguna entrega si falla compilación, pruebas, hallazgo crítico o Quality Gate;
- etiquetar imágenes con SHA, nunca depender solo de `latest`;
- secretos desde GitHub/AWS Secrets Manager, nunca dentro del YAML;
- despliegue de producción protegido por ambiente/aprobación;
- smoke test posterior y rollback definido;
- conservar reportes como artefactos del pipeline.

Un pipeline que solo hace `docker compose up --build` no demuestra integración continua ni calidad: debe ejecutar controles y dejar resultados auditables.

---

## 10. Seguridad para producción AWS

### Red

- Security Group: 80/443 públicos; 22 únicamente desde una IP administradora o preferiblemente AWS Systems Manager Session Manager.
- No publicar PostgreSQL, Redis, gateway ni puertos de microservicios.
- Mantener servicios en red privada; para evolución multi-AZ, usar subredes públicas solo para ALB y privadas para tareas/BD.
- Restringir salida cuando sea viable y revisar reglas periódicamente.

### Identidad y secretos

- Clave JWT privada solo en auth-service; rotación planificada y `kid` para transición de claves.
- Contraseñas largas y únicas; credenciales SMTP, BD y claves en Secrets Manager/SSM.
- Rol IAM de mínimo privilegio para EC2/ECS; evitar access keys permanentes.
- No incluir `.env`, PEM privados, backups o reportes con datos personales en Git.

### Aplicación

- Validar autorización en la capa dueña del recurso.
- Derivar identidad del JWT validado; no confiar en `X-User-Id` enviado por el navegador.
- Sanitizar contenido renderizado y aplicar CSP para reducir XSS.
- Rate limiting, límites de payload y timeouts.
- Cookies HttpOnly/Secure/SameSite para refresh token; evaluar mover access token fuera de `localStorage`.
- CORS con lista explícita de orígenes.
- Mensajes de error sin stack traces ni datos internos.

### Datos y privacidad

- EBS cifrado, TLS en tránsito y respaldo cifrado.
- Definir retención de mensajes, cuentas y logs.
- Minimizar datos personales y documentar eliminación de cuenta.
- Probar restauración; “tener backup” sin restaurarlo no demuestra recuperación.

---

## 11. Observabilidad y operación

### Señales mínimas

| Señal | Métricas |
|---|---|
| tráfico | solicitudes/s, eventos/s, conexiones WebSocket, usuarios/salas activas |
| errores | 4xx, 5xx, errores WebSocket, fallos de auth, eventos rechazados |
| latencia | p50/p95/p99 REST y entrega de evento extremo a extremo |
| saturación | CPU, memoria, disco, IOPS, conexiones BD, Redis y file descriptors |
| negocio | registros, salas, mensajes y amistades, sin datos personales en etiquetas |

### Alarmas iniciales sugeridas

- health externo falla 2 de 3 minutos;
- 5xx > 2 % durante 5 minutos;
- p95 REST > 500 ms o p95 tiempo real > 150 ms durante 5 minutos;
- CPU > 80 %, memoria > 85 % o disco > 80 %;
- reinicios de contenedor > 2 en 10 minutos;
- backup fallido o sin backup válido por más de 24 horas;
- aumento anómalo de login fallido o conexiones rechazadas.

### SLI, SLO y SLA

- **SLI:** medición real, por ejemplo proporción de health checks exitosos.
- **SLO:** objetivo interno, por ejemplo 99 % mensual.
- **SLA:** compromiso contractual con consecuencias. Para este proyecto académico debe hablarse de SLO, salvo que exista un contrato.

Disponibilidad mensual:

```text
disponibilidad = solicitudes válidas exitosas / solicitudes válidas totales × 100
```

Definir antes qué respuestas cuentan, cómo se excluye mantenimiento y desde dónde se mide.

---

## 12. Guion exacto de sustentación (10 minutos)

### 0:00–2:00 — Contexto y requerimientos

> Habbo University es una plataforma social multijugador web para crear identidad digital e interactuar en salas virtuales. Integra registro, perfiles y avatares, salas públicas o privadas, amistades, chat, movimiento, moderación, minijuegos y audio. Su valor es concentrar comunidad y experiencia inmersiva en el navegador. El caso que dirige la arquitectura es la interacción simultánea dentro de una sala: dos usuarios deben verse, moverse y comunicarse sin recargar. Para ello el cliente usa REST para operaciones durables y WebSocket para eventos bidireccionales; WebRTC se usa para audio entre pares y WebSocket realiza su señalización.

**Mostrar:** una sola vista del producto y la tabla RF resumida.

### 2:00–4:00 — Escenarios de calidad

> Los cuatro requisitos seleccionados son rendimiento, mantenibilidad, escalabilidad y disponibilidad. Rendimiento se evalúa con 100 usuarios y p95 menor a 150 ms. Mantenibilidad se evidencia con pruebas y despliegue independiente menor a tres minutos. Escalabilidad busca soportar tres veces la carga y agregar capacidad en menos de 60 segundos mediante ECS Service Auto Scaling. Disponibilidad busca un SLO mensual de 99 % y continuidad si falla una réplica. Grafana, Prometheus, Loki y OpenTelemetry no son un quinto requisito: son los mecanismos con los que observamos y demostramos los cuatro anteriores.

**Mostrar:** 2 o 3 escenarios completos con medida y reporte, no cinco definiciones superficiales.

### 4:00–7:00 — Defensa de arquitectura

> Separamos responsabilidades en gateway, autenticación, perfiles, salas, chat, social y tiempo real. En la arquitectura objetivo de AWS, un Application Load Balancer público recibe HTTPS y WSS en dos zonas. La ruta `/api/*` se distribuye a por lo menos dos réplicas del API Gateway, mientras `/realtime/*` va a réplicas de tiempo real que escalan de forma independiente. El gateway enruta REST a los microservicios. PostgreSQL pasa a RDS Multi-AZ y Redis a un recurso compartido. No basta duplicar WebSocket: Redis pub/sub permite que un evento recibido por una réplica llegue a clientes conectados a otra. Hoy el MVP vive en una EC2; la topología multi-AZ es la evolución que se implementará y deberá probarse.

**Mostrar:** componentes, despliegue y secuencia. Mover el cursor siguiendo el flujo.

### 7:00–9:00 — Evidencias técnicas

> La trazabilidad conecta historias con servicios, commits y pruebas. El pipeline compila Java y React, ejecuta unitarias e integración, analiza Sonar y construye imágenes versionadas. Esta ejecución obtuvo [resultado real]. En carga, [N] conexiones produjeron p95 de [valor] y [tasa] de error. En AWS, Grafana muestra latencia, tráfico, errores y saturación; Loki permite buscar los logs asociados al `traceId`, y OpenTelemetry conserva el contexto entre gateway y microservicio. La prueba de disponibilidad detiene una réplica y demuestra que el ALB mantiene el servicio. Finalmente, dos clientes prueban el flujo en tiempo real.

**Mostrar:** máximo cuatro evidencias ya abiertas: pipeline, Sonar, carga y demo real-time.

### 9:00–10:00 — Cierre

> La fortaleza principal es la relación directa entre los cuatro requisitos y las decisiones: WebSocket y medición para rendimiento; servicios, pruebas y pipeline para mantenibilidad; ALB y auto-scaling para escalabilidad; dos zonas, réplicas y RDS Multi-AZ para disponibilidad. Grafana, Prometheus, Loki y OpenTelemetry permiten comprobarlo. El riesgo principal es el estado distribuido de WebSocket y se mitiga con Redis pub/sub, reconexión y drenaje. La arquitectura actual valida el MVP y la evolución AWS convierte los objetivos en resultados medibles.

---

## 13. Preguntas probables y respuestas defendibles

**¿Por qué microservicios y no monolito?**  
Porque autenticación, perfiles, salas, chat y social tienen responsabilidades y ritmos de cambio diferentes. Aun así, para este tamaño un monolito modular habría reducido costo operativo. Elegimos separación para practicar límites y despliegue por servicio, aceptando más complejidad.

**¿Dónde está el tiempo real?**  
En la conexión WebSocket entre cada navegador y `room-realtime`: presencia, movimiento, mensajes, objetos, tema y señalización se difunden por sala sin polling ni recarga. El audio WebRTC viaja entre clientes cuando la negociación se completa.

**¿Por qué Redis y PostgreSQL?**  
PostgreSQL ofrece persistencia transaccional para usuarios, salas, amistades y mensajes. Redis sirve estado de acceso rápido y coordinación temporal. No deben intercambiarse sin analizar durabilidad y consistencia.

**¿Qué ocurre si cae un microservicio?**  
Docker intenta reiniciarlo y capacidades no dependientes pueden continuar, pero la función de ese servicio falla temporalmente. Si cae EC2, todo queda indisponible. Esa es una limitación explícita del MVP.

**¿El sistema escala automáticamente?**  
No en el despliegue actual. Compose en una EC2 permite escalado vertical y réplicas manuales con limitaciones. El objetivo se implementaría con ECS Service Auto Scaling, ALB, múltiples AZ y estado compartido correctamente diseñado.

**¿Cómo demuestra p95 menor a 150 ms?**  
Con un script versionado que crea 100 conexiones, envía eventos y mide hasta que otro cliente los recibe, acompañado por métricas de infraestructura. Si no hay reporte, debe responderse que es un objetivo aún no validado.

**¿Cómo maneja consistencia distribuida?**  
Cada servicio controla sus datos. Los flujos actuales reducen transacciones entre servicios, pero pueden existir estados parciales. La evolución debe introducir eventos idempotentes, outbox y compensaciones cuando aparezcan procesos multi-servicio críticos.

**¿Por qué JWT RS256?**  
Autenticación firma con clave privada y gateway/tiempo real verifican con pública. Así los verificadores no pueden emitir tokens. Sigue siendo necesario rotar claves, controlar expiración y revocación de refresh tokens.

**¿Qué riesgo ve en WebSocket?**  
Conexiones persistentes consumen recursos, complican balanceo y despliegue y necesitan heartbeat, reconexión, límites y autenticación. Para varias réplicas también se necesita distribuir eventos entre nodos.

**¿Docker garantiza cero downtime?**  
No. Empaqueta y reinicia procesos. Cero o casi cero downtime requiere múltiples instancias saludables detrás de un balanceador y estrategia rolling/blue-green con compatibilidad de datos.

**¿Qué evidencia prueba observabilidad?**  
Un dashboard y una alarma disparada durante una falla controlada, con logs correlacionados que permiten encontrar la causa. Mostrar solo `/health` prueba muy poco.

---

## 14. Lista de capturas y artefactos para el día de la sustentación

- [ ] URL pública con candado y certificado válido.
- [ ] diagrama de contexto legible.
- [ ] diagrama de componentes consistente con contenedores reales.
- [ ] diagrama de despliegue AWS actual, sin servicios imaginarios.
- [ ] diagrama de clases del dominio central.
- [ ] ER validado contra Flyway.
- [ ] secuencia del caso WebSocket/WebRTC.
- [ ] tablero de historias e issues con estados.
- [ ] historial de commits/PR que muestre trazabilidad individual.
- [ ] pipeline verde identificado por SHA.
- [ ] reporte de pruebas y cobertura.
- [ ] Quality Gate de Sonar.
- [ ] reporte de carga con p95/p99.
- [ ] Security Group mostrando solo puertos previstos, ocultando IDs sensibles si se publica.
- [ ] dashboard/alarma y logs de una misma solicitud.
- [ ] backup exitoso y restauración probada.
- [ ] demo preparada con dos sesiones y plan B en video.

### Plan B de demostración

Grabar un video corto, sin editar resultados, con dos ventanas: login, entrada a la misma sala, movimiento, chat, audio y reconexión. Conservar también capturas de pipeline, Sonar y carga en local. La falla de Internet no debería dejar la sustentación sin evidencia.

---

## 15. Checklist operativo AWS

### Antes

- [ ] DNS resuelve a la Elastic IP.
- [ ] certificado HTTPS válido y no próximo a vencer.
- [ ] Security Group revisado; SSH no está abierto al mundo.
- [ ] volumen EBS cifrado y con espacio suficiente.
- [ ] `.env` y claves no están en Git.
- [ ] seed admin desactivado o contraseña rotada.
- [ ] todos los contenedores están saludables/estables.
- [ ] backup reciente copiado fuera de la instancia.
- [ ] alarmas en estado OK.

### Comandos de evidencia no destructivos

```bash
docker compose -f docker-compose.yml -f docker-compose.aws.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.aws.yml ps
docker compose -f docker-compose.yml -f docker-compose.aws.yml logs --tail=100
curl -i https://DOMINIO/health
curl -s https://DOMINIO/health
```

No proyectar `.env`, tokens, claves privadas, cookies, headers de autorización ni logs que contengan datos personales.

### Después de cambios

- [ ] smoke test de health, login, sala y WebSocket;
- [ ] revisar 5xx, reinicios y consumo;
- [ ] confirmar migraciones exitosas;
- [ ] verificar que existe rollback;
- [ ] registrar versión y resultado.

---

## 16. Definición de terminado para la sustentación

El proyecto está listo cuando:

1. los requerimientos mostrados funcionan en la versión desplegada;
2. cada atributo prioritario tiene escenario y evidencia cuantitativa;
3. los seis diagramas coinciden con código, datos y AWS;
4. la prueba real-time funciona con dos clientes y tiene respaldo grabado;
5. pruebas, Sonar, seguridad y pipeline dejan reportes asociados a un commit;
6. las limitaciones se declaran con claridad y tienen plan técnico realista;
7. el discurso dura máximo 10 minutos;
8. se pueden responder las preguntas anteriores sin leer diapositivas.

---

## 17. Referencias de apoyo

### Fuentes del proyecto

- `Lineamientos_Sustentacion_ARSW_Intersemestral_2026_Final.pdf`.
- `Presentación Marketing Redes Sociales Formas Abstractas Verde (1).pdf`.
- `README.md`, `AWS_DEPLOYMENT.md`, `DEPLOYMENT.md`.
- `docker-compose.yml`, `docker-compose.aws.yml`, `Caddyfile`.
- código y migraciones de `services/` y `frontend/`.

### AWS (documentación oficial)

- [AWS Well-Architected: desplegar en múltiples ubicaciones](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel_fault_isolation_multiaz_region_system.html).
- [Amazon ECS Service Auto Scaling](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/service-auto-scaling.html).
- [Buenas prácticas de auto-scaling de ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/capacity-autoscaling-best-practice.html).
- [Alarmas de Amazon CloudWatch](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Alarms.html).
- [Monitoreo de Amazon EBS](https://docs.aws.amazon.com/ebs/latest/userguide/monitoring-overview.html).
- [Métricas de AWS Backup en CloudWatch](https://docs.aws.amazon.com/aws-backup/latest/devguide/cloudwatch.html).

> Última revisión documental: 2026-07-20. Las métricas entre corchetes del guion (`[resultado real]`, `[N]`, etc.) deben reemplazarse únicamente con resultados obtenidos de la versión que será sustentada.
