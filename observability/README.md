# Observabilidad local

La pila incluye Prometheus, Grafana, Loki y Promtail. Debe iniciarse despues de
la aplicacion principal, porque comparte su red de Docker.

El servicio temporal `loki-init` ajusta los permisos del volumen persistente
antes de iniciar Loki. Es normal que despues aparezca con estado `Exited (0)`.

```bash
docker compose up -d
docker compose -f observability/docker-compose.observability.yml up -d
```

Grafana queda en <http://localhost:3001> y Prometheus en
<http://localhost:9090>. Las credenciales predeterminadas de Grafana son
`admin` / `habbo123!`; en un despliegue real se deben definir
`GRAFANA_ADMIN_USER` y `GRAFANA_ADMIN_PASSWORD`.

Si la aplicacion se inicio con un nombre de proyecto distinto, indica la red
real antes de iniciar observabilidad:

```bash
HABBO_DOCKER_NETWORK=mi-proyecto_habbo-network docker compose -f observability/docker-compose.observability.yml up -d
```

El nombre se puede consultar con `docker network ls`. El dashboard **Habbo
University - Observabilidad** se provisiona automaticamente en la carpeta
**Habbo University**.

Para comprobar el estado:

```bash
docker compose -f observability/docker-compose.observability.yml ps
curl http://localhost:9090/api/v1/targets
curl http://localhost:3001/api/health
```
