# Monitoring Stack Quick Reference

Quick commands and configurations for the VerifyWise monitoring stack.

## Quick Commands

### Deployment

```bash
# Deploy all monitoring components
./scripts/deploy-monitoring.sh

# Test deployment
./scripts/test-monitoring.sh

# Check status
kubectl get pods -n monitoring
```

### Access UIs

```bash
# Prometheus (metrics)
kubectl port-forward -n monitoring svc/prometheus 9090:9090
# http://localhost:9090

# Grafana (dashboards)
kubectl port-forward -n monitoring svc/grafana 3000:3000
# http://localhost:3000 (admin/admin)

# Jaeger (tracing)
kubectl port-forward -n monitoring svc/jaeger-query 16686:16686
# http://localhost:16686
```

### Logs

```bash
# View Prometheus logs
kubectl logs -n monitoring -l app=prometheus

# View Grafana logs
kubectl logs -n monitoring -l app=grafana

# View Jaeger logs
kubectl logs -n monitoring -l app=jaeger

# View Loki logs
kubectl logs -n monitoring -l app=loki

# View Promtail logs
kubectl logs -n monitoring -l app=promtail
```

### Restart Components

```bash
# Restart Prometheus
kubectl rollout restart deployment/prometheus -n monitoring

# Restart Grafana
kubectl rollout restart deployment/grafana -n monitoring

# Restart Jaeger
kubectl rollout restart deployment/jaeger -n monitoring

# Restart Loki
kubectl rollout restart deployment/loki -n monitoring

# Restart Promtail
kubectl rollout restart daemonset/promtail -n monitoring
```

### Delete Components

```bash
# Delete all monitoring components
kubectl delete namespace monitoring

# Delete specific component
kubectl delete deployment prometheus -n monitoring
```

## Service Instrumentation

### Prometheus Metrics (Node.js)

```typescript
import { Counter, Histogram, register } from 'prom-client';

const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status']
});

const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration',
  labelNames: ['method', 'route'],
  buckets: [0.1, 0.5, 1, 2, 5]
});

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});
```

### Service Annotations

```yaml
apiVersion: v1
kind: Service
metadata:
  name: my-service
  annotations:
    prometheus.io/scrape: "true"
    prometheus.io/port: "3000"
    prometheus.io/path: "/metrics"
```

### Distributed Tracing (Node.js)

```typescript
import { trace } from '@opentelemetry/api';
import { JaegerExporter } from '@opentelemetry/exporter-jaeger';

const exporter = new JaegerExporter({
  endpoint: 'http://jaeger-collector.monitoring.svc.cluster.local:14268/api/traces'
});

const tracer = trace.getTracer('my-service');

const span = tracer.startSpan('operation');
span.setAttributes({ 'key': 'value' });
span.end();
```

### Structured Logging (Node.js)

```typescript
const log = {
  timestamp: new Date().toISOString(),
  level: 'INFO',
  service: 'my-service',
  correlationId: 'abc-123',
  message: 'User logged in',
  metadata: { userId: '123' }
};

console.log(JSON.stringify(log));
```

## Useful Prometheus Queries

```promql
# Request rate per service
sum(rate(http_requests_total[5m])) by (service)

# Error rate per service
sum(rate(http_requests_total{status=~"5.."}[5m])) by (service)

# Request duration p95
histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (service, le))

# Active services
count(up{job="verifywise-services"} == 1)

# Memory usage
container_memory_working_set_bytes{namespace=~"verifywise-.*"} / container_spec_memory_limit_bytes{namespace=~"verifywise-.*"}

# CPU usage
rate(container_cpu_usage_seconds_total{namespace=~"verifywise-.*"}[5m])
```

## Useful Loki Queries

```logql
# All logs from a service
{service="auth-service"}

# Error logs
{namespace="verifywise-prod"} |= "ERROR"

# Logs with specific correlation ID
{namespace="verifywise-prod"} | json | correlationId="abc-123"

# Count errors per service
sum(count_over_time({namespace="verifywise-prod"} |= "ERROR" [5m])) by (service)

# Logs from specific user
{namespace="verifywise-prod"} | json | userId="123"
```

## Alert Rules

```yaml
# High error rate
- alert: HighErrorRate
  expr: rate(http_requests_total{status=~"5.."}[5m]) / rate(http_requests_total[5m]) > 0.05
  for: 5m

# High latency
- alert: HighLatency
  expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 1
  for: 5m

# Service down
- alert: ServiceDown
  expr: up{job="verifywise-services"} == 0
  for: 2m

# High memory
- alert: HighMemory
  expr: container_memory_working_set_bytes / container_spec_memory_limit_bytes > 0.9
  for: 5m
```

## Configuration Files

```
infrastructure/
├── monitoring-namespace.yaml      # Monitoring namespace
├── prometheus-setup.yaml          # Prometheus deployment + config
├── grafana-setup.yaml            # Grafana deployment + dashboards
├── jaeger-setup.yaml             # Jaeger all-in-one
├── loki-setup.yaml               # Loki deployment + config
└── promtail-setup.yaml           # Promtail DaemonSet + config
```

## Endpoints

| Component  | Port  | Path                | Purpose                |
|------------|-------|---------------------|------------------------|
| Prometheus | 9090  | /                   | Web UI                 |
| Prometheus | 9090  | /metrics            | Prometheus metrics     |
| Prometheus | 9090  | /api/v1/query       | Query API              |
| Grafana    | 3000  | /                   | Web UI                 |
| Grafana    | 3000  | /api/health         | Health check           |
| Jaeger     | 16686 | /                   | Web UI                 |
| Jaeger     | 14268 | /api/traces         | Collector HTTP         |
| Jaeger     | 6831  | -                   | Agent UDP (compact)    |
| Loki       | 3100  | /ready              | Health check           |
| Loki       | 3100  | /loki/api/v1/push   | Log ingestion          |
| Loki       | 3100  | /loki/api/v1/query  | Query API              |

## Resource Requirements

| Component  | CPU Request | CPU Limit | Memory Request | Memory Limit |
|------------|-------------|-----------|----------------|--------------|
| Prometheus | 500m        | 1000m     | 512Mi          | 2Gi          |
| Grafana    | 250m        | 500m      | 256Mi          | 512Mi        |
| Jaeger     | 500m        | 1000m     | 512Mi          | 1Gi          |
| Loki       | 500m        | 1000m     | 512Mi          | 1Gi          |
| Promtail   | 100m        | 200m      | 128Mi          | 256Mi        |

## Troubleshooting

### Prometheus not scraping

```bash
# Check targets
kubectl port-forward -n monitoring svc/prometheus 9090:9090
# Open http://localhost:9090/targets

# Check service annotations
kubectl get svc <service> -o yaml | grep prometheus

# Test metrics endpoint
kubectl exec -it <pod> -- curl localhost:3000/metrics
```

### Grafana no data

```bash
# Test Prometheus connection
kubectl exec -n monitoring deployment/grafana -- curl http://prometheus:9090/api/v1/query?query=up

# Check data source config
kubectl get configmap -n monitoring grafana-datasources -o yaml
```

### Jaeger no traces

```bash
# Check collector logs
kubectl logs -n monitoring -l app=jaeger

# Test collector endpoint
kubectl exec -it <pod> -- curl http://jaeger-collector.monitoring.svc.cluster.local:14268/api/traces
```

### Loki no logs

```bash
# Check Promtail logs
kubectl logs -n monitoring -l app=promtail

# Test Loki endpoint
kubectl port-forward -n monitoring svc/loki 3100:3100
curl 'http://localhost:3100/loki/api/v1/query?query={namespace="verifywise-dev"}'
```

## Production Checklist

- [ ] Change Grafana admin password
- [ ] Configure persistent storage for Prometheus
- [ ] Configure persistent storage for Grafana
- [ ] Use Elasticsearch backend for Jaeger
- [ ] Use object storage for Loki
- [ ] Configure Alertmanager
- [ ] Set up alert receivers (Slack, email, PagerDuty)
- [ ] Enable TLS for all components
- [ ] Configure network policies
- [ ] Set up backup for Grafana dashboards
- [ ] Configure high availability
- [ ] Set up monitoring for monitoring stack
- [ ] Document runbooks for common issues
- [ ] Test disaster recovery procedures

## Support

For issues or questions:
1. Check logs: `kubectl logs -n monitoring -l app=<component>`
2. Check pod status: `kubectl get pods -n monitoring`
3. Check events: `kubectl get events -n monitoring`
4. Review deployment guide: `MONITORING_DEPLOYMENT_GUIDE.md`
5. Review infrastructure README: `infrastructure/MONITORING_README.md`
