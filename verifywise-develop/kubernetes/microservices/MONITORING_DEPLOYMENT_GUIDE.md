# Monitoring and Observability Deployment Guide

This guide provides step-by-step instructions for deploying and configuring the complete monitoring and observability stack for VerifyWise microservices.

## Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Quick Start](#quick-start)
4. [Component Details](#component-details)
5. [Configuration](#configuration)
6. [Service Instrumentation](#service-instrumentation)
7. [Accessing the UIs](#accessing-the-uis)
8. [Troubleshooting](#troubleshooting)
9. [Production Considerations](#production-considerations)

## Overview

The monitoring stack consists of:

- **Prometheus**: Metrics collection and alerting
- **Grafana**: Visualization and dashboards
- **Jaeger**: Distributed tracing
- **Loki**: Log aggregation
- **Promtail**: Log shipping agent

## Prerequisites

- Kubernetes cluster (Minikube, Kind, or cloud provider)
- kubectl configured and connected to your cluster
- At least 4GB of available memory in the cluster
- At least 2 CPU cores available

## Quick Start

### 1. Deploy the Monitoring Stack

```bash
# Navigate to the scripts directory
cd verifywise-develop/kubernetes/microservices/scripts

# Run the deployment script
./deploy-monitoring.sh
```

The script will:
- Create the `monitoring` namespace
- Deploy Prometheus with pre-configured scrape configs and alert rules
- Deploy Grafana with Prometheus, Loki, and Jaeger data sources
- Deploy Jaeger for distributed tracing
- Deploy Loki for log aggregation
- Deploy Promtail as a DaemonSet to collect logs

### 2. Verify the Deployment

```bash
# Run the test script
./test-monitoring.sh

# Check pod status
kubectl get pods -n monitoring

# Expected output:
# NAME                          READY   STATUS    RESTARTS   AGE
# prometheus-xxxxxxxxxx-xxxxx   1/1     Running   0          2m
# grafana-xxxxxxxxxx-xxxxx      1/1     Running   0          2m
# jaeger-xxxxxxxxxx-xxxxx       1/1     Running   0          2m
# loki-xxxxxxxxxx-xxxxx         1/1     Running   0          2m
# promtail-xxxxx                1/1     Running   0          2m
```

### 3. Access the UIs

```bash
# Prometheus
kubectl port-forward -n monitoring svc/prometheus 9090:9090
# Open http://localhost:9090

# Grafana
kubectl port-forward -n monitoring svc/grafana 3000:3000
# Open http://localhost:3000
# Default credentials: admin/admin

# Jaeger
kubectl port-forward -n monitoring svc/jaeger-query 16686:16686
# Open http://localhost:16686
```

## Component Details

### Prometheus

**Purpose**: Time-series metrics collection and alerting

**Configuration**:
- Scrape interval: 15 seconds
- Retention: 15 days
- Alert evaluation: 15 seconds

**Scrape Targets**:
- Kubernetes API server
- Kubernetes nodes
- All pods with `prometheus.io/scrape: "true"` annotation
- All services with `prometheus.io/scrape: "true"` annotation
- VerifyWise microservices in dev/staging/prod namespaces

**Alert Rules**:
- High error rate (>5% for 5 minutes)
- High latency (p95 >1s for 5 minutes)
- Service down (no metrics for 2 minutes)
- High memory usage (>90% for 5 minutes)
- High CPU usage (>80% for 5 minutes)
- Circuit breaker open
- High event bus queue depth
- Database connection pool exhaustion

**Resources**:
- Requests: 512Mi memory, 500m CPU
- Limits: 2Gi memory, 1000m CPU

### Grafana

**Purpose**: Metrics visualization and dashboards

**Configuration**:
- Default admin credentials: admin/admin (change on first login)
- Pre-configured data sources: Prometheus, Loki, Jaeger
- Pre-configured dashboards: Service Overview

**Data Sources**:
- Prometheus: http://prometheus:9090
- Loki: http://loki:3100
- Jaeger: http://jaeger-query:16686

**Resources**:
- Requests: 256Mi memory, 250m CPU
- Limits: 512Mi memory, 500m CPU

### Jaeger

**Purpose**: Distributed tracing

**Configuration**:
- Storage: In-memory (for development)
- Max traces: 10,000
- Sampling: Probabilistic (50% for services, 10% default)

**Ports**:
- UI: 16686
- Collector HTTP: 14268
- Collector gRPC: 14250
- Agent Compact: 6831 (UDP)
- Agent Binary: 6832 (UDP)
- Zipkin: 9411
- OTLP gRPC: 4317
- OTLP HTTP: 4318

**Resources**:
- Requests: 512Mi memory, 500m CPU
- Limits: 1Gi memory, 1000m CPU

### Loki

**Purpose**: Log aggregation and querying

**Configuration**:
- Storage: Filesystem (for development)
- Retention: 30 days
- Ingestion rate: 10MB/s
- Ingestion burst: 20MB

**Resources**:
- Requests: 512Mi memory, 500m CPU
- Limits: 1Gi memory, 1000m CPU

### Promtail

**Purpose**: Log collection and shipping to Loki

**Configuration**:
- Deployed as DaemonSet (one pod per node)
- Collects logs from all pods in verifywise namespaces
- Parses JSON logs automatically
- Adds Kubernetes metadata as labels

**Resources**:
- Requests: 128Mi memory, 100m CPU
- Limits: 256Mi memory, 200m CPU

## Configuration

### Customizing Prometheus Scrape Configs

Edit `infrastructure/prometheus-setup.yaml`:

```yaml
scrape_configs:
  - job_name: 'my-custom-service'
    static_configs:
      - targets: ['my-service:9090']
```

Apply changes:
```bash
kubectl apply -f infrastructure/prometheus-setup.yaml
kubectl rollout restart deployment/prometheus -n monitoring
```

### Adding Custom Alert Rules

Edit `infrastructure/prometheus-setup.yaml` and add to `alert-rules.yml`:

```yaml
- alert: MyCustomAlert
  expr: my_metric > 100
  for: 5m
  labels:
    severity: warning
  annotations:
    summary: "My custom alert"
    description: "My metric is too high"
```

Apply changes:
```bash
kubectl apply -f infrastructure/prometheus-setup.yaml
# Reload Prometheus config without restart
kubectl exec -n monitoring deployment/prometheus -- curl -X POST http://localhost:9090/-/reload
```

### Adding Grafana Dashboards

1. Access Grafana UI
2. Go to Dashboards > Import
3. Upload JSON dashboard or use dashboard ID from grafana.com
4. Select Prometheus as data source

Or add to ConfigMap in `infrastructure/grafana-setup.yaml`:

```yaml
data:
  my-dashboard.json: |
    {
      "dashboard": {
        "title": "My Dashboard",
        ...
      }
    }
```

### Configuring Log Retention

Edit `infrastructure/loki-setup.yaml`:

```yaml
limits_config:
  retention_period: 720h  # Change to desired retention (e.g., 2160h for 90 days)
```

Apply changes:
```bash
kubectl apply -f infrastructure/loki-setup.yaml
kubectl rollout restart deployment/loki -n monitoring
```

## Service Instrumentation

### Adding Prometheus Metrics

**Node.js/TypeScript Example**:

```typescript
import { Counter, Histogram, Gauge, register } from 'prom-client';
import express from 'express';

const app = express();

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

const dbConnectionsActive = new Gauge({
  name: 'db_connections_active',
  help: 'Number of active database connections'
});

// Middleware to collect metrics
app.use((req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    
    httpRequestsTotal.inc({
      method: req.method,
      route: req.route?.path || req.path,
      status: res.statusCode
    });
    
    httpRequestDuration.observe({
      method: req.method,
      route: req.route?.path || req.path
    }, duration);
  });
  
  next();
});

// Expose metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

app.listen(3000);
```

**Add Prometheus annotations to your service**:

```yaml
apiVersion: v1
kind: Service
metadata:
  name: my-service
  annotations:
    prometheus.io/scrape: "true"
    prometheus.io/port: "3000"
    prometheus.io/path: "/metrics"
spec:
  ports:
    - port: 3000
  selector:
    app: my-service
```

### Adding Distributed Tracing

**Node.js/TypeScript Example**:

```typescript
import { trace } from '@opentelemetry/api';
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node';
import { JaegerExporter } from '@opentelemetry/exporter-jaeger';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';
import { registerInstrumentations } from '@opentelemetry/instrumentation';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { ExpressInstrumentation } from '@opentelemetry/instrumentation-express';

// Initialize tracer
const provider = new NodeTracerProvider({
  resource: {
    attributes: {
      'service.name': 'my-service',
      'service.version': '1.0.0'
    }
  }
});

// Configure Jaeger exporter
const exporter = new JaegerExporter({
  endpoint: 'http://jaeger-collector.monitoring.svc.cluster.local:14268/api/traces'
});

provider.addSpanProcessor(new BatchSpanProcessor(exporter));
provider.register();

// Auto-instrument HTTP and Express
registerInstrumentations({
  instrumentations: [
    new HttpInstrumentation(),
    new ExpressInstrumentation()
  ]
});

// Manual instrumentation example
const tracer = trace.getTracer('my-service');

async function myFunction() {
  const span = tracer.startSpan('myFunction');
  
  try {
    span.setAttributes({
      'custom.attribute': 'value'
    });
    
    // Your code here
    
    span.setStatus({ code: SpanStatusCode.OK });
  } catch (error) {
    span.setStatus({
      code: SpanStatusCode.ERROR,
      message: error.message
    });
    throw error;
  } finally {
    span.end();
  }
}
```

### Adding Structured Logging

**Node.js/TypeScript Example**:

```typescript
interface LogEntry {
  timestamp: string;
  level: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';
  service: string;
  correlationId: string;
  userId?: string;
  message: string;
  metadata?: Record<string, any>;
  error?: {
    message: string;
    stack: string;
  };
}

class Logger {
  constructor(private serviceName: string) {}
  
  private log(level: LogEntry['level'], message: string, metadata?: Record<string, any>, error?: Error) {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      service: this.serviceName,
      correlationId: this.getCorrelationId(),
      userId: this.getCurrentUserId(),
      message,
      metadata
    };
    
    if (error) {
      entry.error = {
        message: error.message,
        stack: error.stack || ''
      };
    }
    
    // Output as JSON for Promtail to parse
    console.log(JSON.stringify(entry));
  }
  
  info(message: string, metadata?: Record<string, any>) {
    this.log('INFO', message, metadata);
  }
  
  error(message: string, error: Error, metadata?: Record<string, any>) {
    this.log('ERROR', message, metadata, error);
  }
  
  private getCorrelationId(): string {
    // Get from request context
    return 'correlation-id';
  }
  
  private getCurrentUserId(): string | undefined {
    // Get from request context
    return undefined;
  }
}

// Usage
const logger = new Logger('my-service');
logger.info('User logged in', { userId: '123' });
logger.error('Database connection failed', new Error('Connection timeout'));
```

## Accessing the UIs

### Prometheus

```bash
kubectl port-forward -n monitoring svc/prometheus 9090:9090
```

Open http://localhost:9090

**Useful Queries**:
- Request rate: `rate(http_requests_total[5m])`
- Error rate: `rate(http_requests_total{status=~"5.."}[5m])`
- Latency p95: `histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))`
- Active services: `up{job="verifywise-services"}`

### Grafana

```bash
kubectl port-forward -n monitoring svc/grafana 3000:3000
```

Open http://localhost:3000

**Default Credentials**: admin/admin (change on first login)

**Pre-configured Dashboards**:
- Service Overview: Request rates, error rates, latency for all services

**Creating Custom Dashboards**:
1. Click "+" > Dashboard
2. Add Panel
3. Select Prometheus as data source
4. Enter PromQL query
5. Configure visualization
6. Save dashboard

### Jaeger

```bash
kubectl port-forward -n monitoring svc/jaeger-query 16686:16686
```

Open http://localhost:16686

**Using Jaeger**:
1. Select service from dropdown
2. Click "Find Traces"
3. Click on a trace to see details
4. View service dependencies in "System Architecture"

## Troubleshooting

### Prometheus Not Scraping Metrics

**Check if service has metrics endpoint**:
```bash
kubectl exec -it <pod-name> -n <namespace> -- curl localhost:3000/metrics
```

**Check Prometheus targets**:
1. Open Prometheus UI
2. Go to Status > Targets
3. Look for your service
4. Check error messages

**Check service annotations**:
```bash
kubectl get service <service-name> -n <namespace> -o yaml | grep prometheus
```

Should show:
```yaml
annotations:
  prometheus.io/scrape: "true"
  prometheus.io/port: "3000"
  prometheus.io/path: "/metrics"
```

### Grafana Not Showing Data

**Check Prometheus data source**:
1. Open Grafana
2. Go to Configuration > Data Sources
3. Click on Prometheus
4. Click "Test" button

**Check if metrics exist in Prometheus**:
1. Open Prometheus UI
2. Query for your metrics
3. If no data, check Prometheus scraping

### Jaeger Not Showing Traces

**Check if service is sending traces**:
```bash
kubectl logs <pod-name> -n <namespace> | grep -i jaeger
```

**Check Jaeger collector logs**:
```bash
kubectl logs -n monitoring -l app=jaeger
```

**Verify Jaeger endpoint**:
```bash
kubectl exec -it <pod-name> -n <namespace> -- curl http://jaeger-collector.monitoring.svc.cluster.local:14268/api/traces
```

### Loki Not Receiving Logs

**Check Promtail logs**:
```bash
kubectl logs -n monitoring -l app=promtail
```

**Check if logs are structured JSON**:
```bash
kubectl logs <pod-name> -n <namespace> | head -n 1
```

Should be JSON format:
```json
{"timestamp":"2024-01-15T10:00:00Z","level":"INFO","service":"my-service","message":"Started"}
```

**Query Loki directly**:
```bash
kubectl port-forward -n monitoring svc/loki 3100:3100
curl 'http://localhost:3100/loki/api/v1/query?query={namespace="verifywise-dev"}'
```

### High Memory Usage

**Check pod memory**:
```bash
kubectl top pods -n monitoring
```

**Increase memory limits**:
Edit deployment and increase limits:
```yaml
resources:
  limits:
    memory: "4Gi"  # Increase as needed
```

**Reduce Prometheus retention**:
```yaml
args:
  - '--storage.tsdb.retention.time=7d'  # Reduce from 15d
```

**Reduce Loki retention**:
```yaml
limits_config:
  retention_period: 168h  # 7 days instead of 30
```

## Production Considerations

### High Availability

**Prometheus**:
- Deploy multiple Prometheus instances
- Use Thanos for long-term storage and global view
- Configure Prometheus federation

**Grafana**:
- Deploy multiple replicas
- Use external database (PostgreSQL) for dashboard storage
- Configure session storage in Redis

**Jaeger**:
- Use Elasticsearch or Cassandra backend
- Deploy separate collector and query components
- Scale collectors horizontally

**Loki**:
- Use object storage backend (S3, GCS, Azure Blob)
- Deploy multiple replicas
- Configure distributed mode

### Persistent Storage

**Prometheus**:
```yaml
volumeMounts:
  - name: storage
    mountPath: /prometheus
volumes:
  - name: storage
    persistentVolumeClaim:
      claimName: prometheus-pvc
```

**Grafana**:
```yaml
volumeMounts:
  - name: storage
    mountPath: /var/lib/grafana
volumes:
  - name: storage
    persistentVolumeClaim:
      claimName: grafana-pvc
```

### Security

**Change Grafana admin password**:
```bash
kubectl exec -it -n monitoring deployment/grafana -- grafana-cli admin reset-admin-password <new-password>
```

**Enable Prometheus authentication**:
Add basic auth to Prometheus:
```yaml
web:
  basic_auth_users:
    admin: <bcrypt-hashed-password>
```

**Use TLS for Jaeger**:
Configure TLS certificates for Jaeger collector

**Network Policies**:
Restrict access to monitoring namespace:
```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: monitoring-policy
  namespace: monitoring
spec:
  podSelector: {}
  policyTypes:
    - Ingress
  ingress:
    - from:
      - namespaceSelector:
          matchLabels:
            name: verifywise-prod
```

### Alerting

**Configure Alertmanager**:
Deploy Alertmanager for alert routing and notification

**Configure alert receivers**:
- Email
- Slack
- PagerDuty
- Webhook

**Example Alertmanager config**:
```yaml
route:
  receiver: 'team-platform'
  group_by: ['alertname', 'cluster', 'service']
  group_wait: 10s
  group_interval: 10s
  repeat_interval: 12h

receivers:
  - name: 'team-platform'
    slack_configs:
      - api_url: '<slack-webhook-url>'
        channel: '#alerts'
```

### Backup and Restore

**Backup Grafana dashboards**:
```bash
kubectl exec -n monitoring deployment/grafana -- grafana-cli admin export-dashboard
```

**Backup Prometheus data**:
```bash
kubectl exec -n monitoring deployment/prometheus -- tar czf /tmp/prometheus-backup.tar.gz /prometheus
kubectl cp monitoring/<prometheus-pod>:/tmp/prometheus-backup.tar.gz ./prometheus-backup.tar.gz
```

### Monitoring the Monitoring Stack

**Create alerts for monitoring components**:
```yaml
- alert: PrometheusDown
  expr: up{job="prometheus"} == 0
  for: 5m
  labels:
    severity: critical
  annotations:
    summary: "Prometheus is down"

- alert: GrafanaDown
  expr: up{job="grafana"} == 0
  for: 5m
  labels:
    severity: critical
  annotations:
    summary: "Grafana is down"
```

## Next Steps

1. **Instrument your services**: Add metrics, tracing, and structured logging
2. **Create custom dashboards**: Build dashboards for your specific use cases
3. **Configure alerts**: Set up alerts for critical issues
4. **Test the stack**: Generate load and verify metrics/traces/logs
5. **Plan for production**: Implement HA, persistent storage, and security

## References

- [Prometheus Documentation](https://prometheus.io/docs/)
- [Grafana Documentation](https://grafana.com/docs/)
- [Jaeger Documentation](https://www.jaegertracing.io/docs/)
- [Loki Documentation](https://grafana.com/docs/loki/)
- [OpenTelemetry Documentation](https://opentelemetry.io/docs/)
