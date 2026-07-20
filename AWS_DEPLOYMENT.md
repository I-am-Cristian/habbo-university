# Despliegue en AWS EC2

Esta es la ruta recomendada para el estado actual del proyecto: una instancia EC2 con Docker Compose y Caddy como entrada HTTPS. PostgreSQL, Redis y los microservicios permanecen en la red privada de Docker.

## 1. Crear la infraestructura

1. Reserva una **Elastic IP** en la región elegida.
2. Crea una instancia EC2 con **Ubuntu Server 24.04 LTS**, arquitectura `x86_64`.
3. Usa como punto de partida `t3.large` (2 vCPU, 8 GiB) y un volumen raíz `gp3` cifrado de al menos 30 GiB. La aplicación ejecuta seis procesos Java, Node, PostgreSQL y Redis; 4 GiB puede resultar insuficiente durante la construcción.
4. Asocia la Elastic IP a la instancia.
5. En el Security Group permite únicamente:
   - TCP 22 desde tu IP pública (`x.x.x.x/32`).
   - TCP 80 desde cualquier origen.
   - TCP 443 desde cualquier origen.
   - UDP 443 desde cualquier origen (HTTP/3; opcional).
6. En Route 53 o en tu proveedor DNS crea un registro `A` del dominio hacia la Elastic IP.

No abras 3000, 4000, 5432, 6379 ni 8080-8085.

## 2. Conectarse e instalar Docker

Desde PowerShell, cambia las rutas y la dirección:

```powershell
ssh -i "C:\ruta\habbo-aws.pem" ubuntu@IP_ELASTICA
```

Dentro de la instancia instala Docker Engine y el complemento Compose siguiendo el repositorio oficial de Docker para Ubuntu. Resumen ejecutable:

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin git openssl
sudo usermod -aG docker ubuntu
exit
```

Conéctate de nuevo y verifica:

```bash
docker --version
docker compose version
```

## 3. Subir y configurar el proyecto

La opción más limpia es alojarlo en un repositorio privado y clonarlo:

```bash
git clone URL_DEL_REPOSITORIO habbo-university
cd habbo-university
cp .env.example .env
nano .env
```

En `.env` configura como mínimo:

```env
POSTGRES_PASSWORD=UNA_CLAVE_ALEATORIA_MUY_LARGA
HOST_UID=1000
HOST_GID=1000
DOMAIN=habbo.tudominio.com
APP_BIND_ADDRESS=127.0.0.1
APP_SEED_ADMIN_ENABLED=false
APP_SEED_ADMIN_PASSWORD=OTRA_CLAVE_ALEATORIA_MUY_LARGA
```

`DOMAIN` es obligatorio para el servicio Caddy. Si falta, Compose detendrá la validación con `required variable DOMAIN is missing`. Escriba únicamente el host, sin `https://` ni una ruta.

Comprueba los identificadores reales con `id -u` e `id -g` y úsalos en `HOST_UID` y `HOST_GID`.

Genera las claves JWT solamente en el servidor:

```bash
mkdir -p config/jwt
openssl genpkey -algorithm RSA -out config/jwt/private.pem -pkeyopt rsa_keygen_bits:2048
openssl rsa -pubout -in config/jwt/private.pem -out config/jwt/public.pem
chmod 600 config/jwt/private.pem
chmod 644 config/jwt/public.pem
```

## 4. Arrancar y comprobar

Cuando el registro DNS ya apunte a la Elastic IP:

```bash
docker compose -f docker-compose.yml -f docker-compose.aws.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.aws.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.aws.yml ps
docker compose -f docker-compose.yml -f docker-compose.aws.yml logs --tail=100 caddy frontend api-gateway auth-service room-realtime
curl -I https://habbo.tudominio.com/health
```

Verifica también las tres rutas que Caddy distribuye. `/api/*` se envía al API Gateway, `/realtime/*` a `room-realtime` (el prefijo se elimina) y el resto al frontend:

```bash
curl -i https://habbo.tudominio.com/health
curl -i https://habbo.tudominio.com/realtime/health
curl -i -X POST https://habbo.tudominio.com/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  --data '{"email":"USUARIO_DE_PRUEBA","password":"CONTRASENA_DE_PRUEBA"}'
```

Resultados esperados: `200` para ambos health checks; el login debe devolver JSON y nunca el `index.html` del frontend. Un `401` con credenciales deliberadamente incorrectas también demuestra que la petición alcanzó autenticación. No copie tokens ni contraseñas reales en capturas o tickets.

Caddy obtiene y renueva el certificado automáticamente. El dominio con HTTPS es necesario para que el navegador autorice el micrófono.

Prueba con dos navegadores o dispositivos: registro e inicio de sesión, crear/eliminar sala, sala privada, invitación y bloqueo, chat, voz, movimiento y colisiones, editor y minijuegos.

## 5. Actualizar

```bash
cd ~/habbo-university
git pull --ff-only
docker compose -f docker-compose.yml -f docker-compose.aws.yml up -d --build
docker image prune -f
```

Después de cambios en Spring, Caddy o frontend, **reiniciar solo Caddy no es suficiente**. Para aplicar específicamente la corrección de login y enrutamiento:

```bash
docker compose -f docker-compose.yml -f docker-compose.aws.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.aws.yml build --no-cache api-gateway auth-service frontend room-realtime
docker compose -f docker-compose.yml -f docker-compose.aws.yml up -d --force-recreate api-gateway auth-service room-realtime frontend caddy
docker compose -f docker-compose.yml -f docker-compose.aws.yml ps
docker compose -f docker-compose.yml -f docker-compose.aws.yml logs --tail=150 api-gateway auth-service caddy
```

La corrección requiere Spring Boot `3.2.12`, que administra una versión compatible de Spring Framework para Spring Cloud Gateway `4.1.6`. No vuelva a forzar `spring-framework.version=6.1.10` en el POM raíz.

Si `/api/v1/rooms/{id}/messages` devuelve `500`, revise los logs de `chat-service`, no los de `room-service`, porque la ruta de mensajes se dirige al servicio de chat:

```bash
docker compose -f docker-compose.yml -f docker-compose.aws.yml logs --since=5m chat-service api-gateway
```

## 6. Respaldo

Guarda un respaldo SQL fuera de la instancia y programa snapshots del volumen EBS:

```bash
mkdir -p backups
docker compose exec -T postgres pg_dumpall -U habbo | gzip > "backups/habbo-$(date +%F-%H%M).sql.gz"
```

Un único EC2 no ofrece alta disponibilidad. Antes de manejar usuarios reales conviene automatizar snapshots con AWS Backup o Data Lifecycle Manager y copiar los SQL a S3. La evolución posterior sería mover PostgreSQL a RDS y los contenedores a ECS, pero no es necesaria para publicar esta versión.
