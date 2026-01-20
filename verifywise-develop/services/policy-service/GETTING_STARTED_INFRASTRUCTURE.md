# Getting Started with Infrastructure Integration

Quick guide to get the Policy Service running with full infrastructure integration.

## Prerequisites

Before starting the Policy Service, ensure these infrastructure components are running:

1. **PostgreSQL** - Database (port 5432)
2. **RabbitMQ** - Event Bus (port 5672)
3. **Consul** - Service Registry & Configuration (port 8500)
4. **Prometheus** (Optional) - Metrics collection (port 9090)
5. **Jaeger** (Optional) - Distributed tracing (port 6831)

## Quick Start

### 1. Install Dependencies

```bash
cd verifywise-develop/services/policy-service
npm install
```

### 2. Configure Environment

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` with your settings:

```env
# Server
PORT=3007
NODE_ENV=development

# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=policy_service_db
DB_USER=postgres
DB_PASSWORD=postgres

# Service Registry (Consul)
SERVICE_REGISTRY_HOST=localhost
SERVICE_REGISTRY_PORT=8500
SERVICE_NAME=policy-service
SERVICE_ID=policy-service-1
SERVICE_HOST=localhost
SERVICE_PORT=3007

# Configuration Service (Consul KV)
CONFIG_SERVICE_HOST=localhost
CONFIG_SERVICE_PORT=8500

# Event Bus (RabbitMQ)
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
RABBITMQ_USER=guest
RABBITMQ_PASSWORD=guest

# Monitoring
PROMETHEUS_PORT=9090
JAEGER_AGENT_HOST=localhost
JAEGER_AGENT_PORT=6831
LOG_LEVEL=info
```

### 3. Set Up Database

```bash
npm run migrate
```

### 4. Start the Service

```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm run build
npm start
```

### 5. Verify Infrastructure Integration

```bash
# Linux/Mac
./scripts/validate-infrastructure.sh

# Windows
scripts\validate-infrastructure.bat
```

## Verify Each Component

### Health Check

```bash
curl http://localhost:3007/health
```

Expected response:
```json
{
  "status": "healthy",
  "service": "policy-service",
  "timestamp": "2024-01-17T10:30:00.000Z"
}
```

### Metrics

```bash
curl http://localhost:3007/metrics
```

Expected: Prometheus metrics in text format

### Service Registry

```bash
curl http://localhost:8500/v1/health/service/policy-service?passing=true
```

Expected: Service registration details

### Distributed Tracing

```bash
curl -H "X-Correlation-ID: test-123" http://localhost:3007/health -v
```

Expected: Response headers include `X-Correlation-ID` and `X-Span-ID`

## Infrastructure Setup (If Not Running)

### Option 1: Docker Compose (Recommended)

Create a `docker-compose.yml` in the project root:

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15
    ports:
      - "5432:5432"
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: policy_service_db

  rabbitmq:
    image: rabbitmq:3-management
    ports:
      - "5672:5672"
      - "15672:15672"
    environment:
      RABBITMQ_DEFAULT_USER: guest
      RABBITMQ_DEFAULT_PASS: guest

  consul:
    image: consul:latest
    ports:
      - "8500:8500"
      - "8600:8600"
    command: agent -server -ui -bootstrap-expect=1 -client=0.0.0.0

  prometheus:
    image: prom/prometheus:latest
    ports:
      - "9090:9090"
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml

  jaeger:
    image: jaegertracing/all-in-one:latest
    ports:
      - "6831:6831/udp"
      - "16686:16686"
```

Start infrastructure:
```bash
docker-compose up -d
```

### Option 2: Local Installation

Install each component locally:

1. **PostgreSQL**: https://www.postgresql.org/download/
2. **RabbitMQ**: https://www.rabbitmq.com/download.html
3. **Consul**: https://www.consul.io/downloads
4. **Prometheus**: https://prometheus.io/download/
5. **Jaeger**: https://www.jaegertracing.io/download/

## Monitoring

### Consul UI

Access Consul UI at: http://localhost:8500/ui

- View registered services
- Check service health
- Browse configuration (KV store)

### RabbitMQ Management

Access RabbitMQ Management at: http://localhost:15672

- Default credentials: guest/guest
- View queues and exchanges
- Monitor message rates

### Prometheus

Access Prometheus at: http://localhost:9090

- Query metrics
- View targets
- Create graphs

### Jaeger UI

Access Jaeger UI at: http://localhost:16686

- View distributed traces
- Analyze request flows
- Identify bottlenecks

## Troubleshooting

### Service Won't Start

**Check logs**:
```bash
npm run dev
```

**Common issues**:
- Database not running → Start PostgreSQL
- RabbitMQ not running → Start RabbitMQ
- Port already in use → Change PORT in .env

### Service Not Registering with Consul

**Check Consul**:
```bash
curl http://localhost:8500/v1/status/leader
```

**Solutions**:
- Ensure Consul is running
- Check SERVICE_REGISTRY_HOST in .env
- Verify network connectivity

### Metrics Not Appearing

**Check metrics endpoint**:
```bash
curl http://localhost:3007/metrics
```

**Solutions**:
- Make some requests to generate metrics
- Verify service is running
- Check Prometheus configuration

### Tracing Not Working

**Check headers**:
```bash
curl -H "X-Correlation-ID: test" http://localhost:3007/health -v
```

**Solutions**:
- Verify tracing middleware is loaded
- Check Jaeger agent is running
- Review service logs

## Next Steps

1. **Test API Endpoints**:
   - Create a policy: `POST /api/policies`
   - List policies: `GET /api/policies`
   - View metrics: `GET /metrics`

2. **Monitor Service**:
   - Check Consul for service health
   - View metrics in Prometheus
   - Trace requests in Jaeger

3. **Deploy to Production**:
   - Update environment variables
   - Configure production infrastructure
   - Set up monitoring alerts

## Useful Commands

```bash
# Start service
npm run dev

# Run migrations
npm run migrate

# Validate infrastructure
./scripts/validate-infrastructure.sh

# View logs
npm run dev | grep "policy-service"

# Test health
curl http://localhost:3007/health

# Test metrics
curl http://localhost:3007/metrics

# Check service registry
curl http://localhost:8500/v1/health/service/policy-service
```

## Documentation

- [Full Infrastructure Integration Guide](./INFRASTRUCTURE_INTEGRATION.md)
- [Quick Reference](./INFRASTRUCTURE_QUICK_REFERENCE.md)
- [Implementation Summary](./TASK_51_IMPLEMENTATION_SUMMARY.md)
- [Validation Report](./TASK_51_VALIDATION_REPORT.md)

## Support

For issues or questions:
1. Check the troubleshooting section
2. Review the full documentation
3. Check service logs
4. Verify infrastructure is running

---

**Ready to go!** Start the service with `npm run dev` and verify with `./scripts/validate-infrastructure.sh`
