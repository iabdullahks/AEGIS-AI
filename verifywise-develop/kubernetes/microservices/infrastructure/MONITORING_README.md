# Monitoring and Observability Infrastructure

This directory contains the Kubernetes manifests for deploying the complete monitoring and observability stack for the VerifyWise microservices architecture.

## Components

### 1. Prometheus
- **Purpose**: Metrics collection and storage
- **Port**: 9090
- **Features**:
  - Scrapes metrics from all microservices
  - Stores time-series data
  - Provides PromQL query language
  - Alerting rules engine

### 2. Grafana
- **Purpose**: Metrics visualization and dashboards
- **Port**: 3000
- **Features**:
  - Pre-configured dashboards for all services
  - Connects to Prometheus as data source
  - Custom dashboard support
  - Alert visualization

### 3. Jaeger
- **Purpose**: Distributed tracing
- **Ports**: 
  - UI: 16686
  - Collector: 14268
  - Agent: 6831 (UDP)
- **Features**:
  - Trace collection from all services
  - Service dependency visualization
  - Performance analysis
  - Root cause analysis

### 4. Loki
- **Purpose**: Centralized logging
- **Port**: 3100
- **Features**:
  - Log aggregation from all services
  - Label-based log queries
  - Integration with Grafana
  - Efficient log storage

### 5. Promtail
- **Purpose**: Log shipping agent for Loki
- **Features**:
  - Collects logs from Kubernetes pods
  - Labels logs with metadata
  - Ships logs to Loki

## Quick Start

### Deploy All Monitoring Components

```bash
# Deploy the complete monitoring stack
kubectl apply -f monitoring-namespace.yaml
kubectl apply -f prometheus-setup.yaml
kubectl apply -f grafana-setup.yaml
kubectl apply -f jaeger-setup.yaml
kubectl apply -f loki-setup.yaml
kubectl apply -f promtail-setup.yaml

# Wait for all pods to be ready
kubectl wait --for=condition=ready pod -l app=prometheus -n monitoring --timeout=300s
kubectl wait --for=condition=ready pod -l app=grafana -n monitoring --timeout=300s
kubectl wait --for=condition=ready pod -l app=jaeger -n monitoring --timeout=300s
kubectl wait --for=condition=ready pod -l app=loki -n monitoring --timeout=300s
```

### Access the UIs

```bash
# Prometheus UI
kubectl port-forward -n monitoring svc/prometheus 9090:9090
# Access at http://localhost:9090

# Grafana UI
kubectl port-forward -n monitoring svc/grafana 3000:3000
# Access at http://localhost:3000
# Default credentials: admin/admin

# Jaeger UI
kubectl port-forward -n monitoring svc/jaeger-query 16686:16686
# Access at http://localhost:16686
```

## Configuration

### Prometheus Configuration

Prometheus is configured to scrape metrics from:
- All microservices (via service discovery)
- Kubernetes API server
- Node exporters
- Event bus (RabbitMQ)
- Databases (PostgreSQL)

### Grafana Dashboards

Pre-configured dashboards include:
- **Service Overview**: Request rates, latency, error rates for all services
- **Infrastructure**: CPU, memory, disk usage for all pods
- **Event Bus**: Message rates, queue depths, consumer lag
- **Database**: Connection pools, query performance, slow queries
- **API Gateway**: Request routing, rate limiting, authentication

### Alert Rules

Prometheus alert rules are configured for:
- High error rates (>5% for 5 minutes)
- High latency (p95 >1s for 5 minutes)
- Service down (no metrics for 2 minutes)
- High memory usage (>90% for 5 minutes)
- High CPU usage (>80% for 5 minutes)
- Circuit breaker open
- Event bus queue depth high

## Service Instrumentation

### Adding Metrics to Your Service

```typescript
import { Counter, Histogram, Gauge, register } from 'prom-client';

// Define metrics
const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status']
});

const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route'],
  buckets: [0.1, 0.5, 1, 2, 5]
});

// Expose metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});
```

### Adding Distributed Tracing

```typescript
import { trace } from '@opentelemetry/api';
import { JaegerExporter } from '@opentelemetry/exporter-jaeger';
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node';

const provider = new NodeTracerProvider();
const exporter = new JaegerExporter({
  endpoint: 'http://jaeger-collector.monitoring.svc.cluster.local:14268/api/traces'
});

provider.addSpanProcessor(new BatchSpanProcessor(exporter));
provider.register();

const tracer = trace.getTracer('my-service');
```

### Adding Structured Logging

```typescript
interface LogEntry {
  timestamp: string;
  level: string;
  service: string;
  correlationId: string;
  message: string;
  metadata?: Record<string, any>;
}

function log(level: string, message: string, metadata?: Record<string, any>) {
  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level,
    service: process.env.SERVICE_NAME || 'unknown',
    correlationId: getCorrelationId(),
    message,
    metadata
  };
  console.log(JSON.stringify(entry));
}
```

## Troubleshooting

### Prometheus Not Scraping Metrics

1. Check if service has `/metrics` endpoint:
   ```bash
   kubectl exec -it <pod-name> -- curl localhost:3000/metrics
   ```

2. Check Prometheus targets:
   - Open Prometheus UI
   - Go to Status > Targets
   - Look for your service

3. Check service discovery:
   ```bash
   kubectl get servicemonitor -n monitoring
   ```

### Grafana Not Showing Data

1. Check Prometheus data source:
   - Open Grafana
   - Go to Configuration > Data Sources
   - Test Prometheus connection

2. Check if metrics exist in Prometheus:
   - Open Prometheus UI
   - Query for your metrics

### Jaeger Not Showing Traces

1. Check if service is sending traces:
   ```bash
   kubectl logs <pod-name> | grep -i jaeger
   ```

2. Check Jaeger collector logs:
   ```bash
   kubectl logs -n monitoring -l app=jaeger-collector
   ```

### Loki Not Receiving Logs

1. Check Promtail logs:
   ```bash
   kubectl logs -n monitoring -l app=promtail
   ```

2. Check if logs are structured JSON:
   ```bash
   kubectl logs <pod-name> | head -n 1
   ```

## Maintenance

### Prometheus Data Retention

Prometheus retains data for 15 days by default. To change:

```yaml
args:
  - '--storage.tsdb.retention.time=30d'
```

### Grafana Backup

Export dashboards:
```bash
kubectl exec -n monitoring <grafana-pod> -- grafana-cli admin export-dashboard
```

### Loki Data Retention

Loki retains logs for 30 days by default. Configure in `loki-config.yaml`.

## Scaling

### Prometheus

For high-volume metrics:
- Use Prometheus federation
- Deploy Thanos for long-term storage
- Increase storage volume size

### Loki

For high-volume logs:
- Increase replica count
- Use object storage backend (S3, GCS)
- Configure log retention policies

### Jaeger

For high-volume traces:
- Use Elasticsearch backend
- Configure sampling rates
- Increase collector replicas

## Security

### Authentication

- Grafana: Change default admin password
- Prometheus: Enable basic auth if exposed externally
- Jaeger: Use OAuth proxy if exposed externally

### Network Policies

All monitoring components are isolated in the `monitoring` namespace with network policies restricting access.

## References

- [Prometheus Documentation](https://prometheus.io/docs/)
- [Grafana Documentation](https://grafana.com/docs/)
- [Jaeger Documentation](https://www.jaegertracing.io/docs/)
- [Loki Documentation](https://grafana.com/docs/loki/)
