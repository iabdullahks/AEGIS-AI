# VerifyWise Microservices Monitoring and Troubleshooting Guide

## Table of Contents
- [Monitoring Overview](#monitoring-overview)
- [Metrics and Alerting](#metrics-and-alerting)
- [Logging](#logging)
- [Distributed Tracing](#distributed-tracing)
- [Health Checks](#health-checks)
- [Performance Monitoring](#performance-monitoring)
- [Troubleshooting Procedures](#troubleshooting-procedures)
- [Common Issues](#common-issues)
- [Incident Response](#incident-response)
- [Maintenance Tasks](#maintenance-tasks)

## Monitoring Overview

The VerifyWise microservices architecture implements comprehensive observability through the three pillars: metrics, logs, and traces.

### Monitoring Stack
```
┌─────────────────────────────────────┐
│            Grafana                  │ ← Visualization
├─────────────────────────────────────┤
│  Prometheus  │  Loki  │   Jaeger    │ ← Collection
├─────────────────────────────────────┤
│        Microservices                │ ← Instrumentation
│  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐   │
│  │Auth │ │Proj │ │Risk │ │Model│   │
│  └─────┘ └─────┘ └─────┘ └─────┘   │
└─────────────────────────────────────┘
```

### Key Monitoring Components

| Component | Purpose | Port | Dashboard |
|-----------|---------|------|-----------|
| Prometheus | Metrics collection and alerting | 9090 | http://prometheus:9090 |
| Grafana | Visualization and dashboards | 3000 | http://grafana:3000 |
| Jaeger | Distributed tracing | 16686 | http://jaeger:16686 |
| Loki | Log aggregation | 3100 | Via Grafana |
| AlertManager | Alert routing and notification | 9093 | http://alertmanager:9093 |

## Metrics and Alerting

### Service Metrics

Each microservice exposes metrics at `/metrics` endpoint:

#### Application Metrics
```
# Request metrics
http_requests_total{method="GET", status="200", service="auth-service"}
http_request_duration_seconds{method="GET", service="auth-service"}

# Business metrics
user_registrations_total{service="auth-service"}
project_creations_total{service="project-service"}
risk_assessments_total{service="risk-service"}
model_evaluations_total{service="evaluation-service"}

# Database metrics
database_connections_active{service="auth-service", database="auth_db"}
database_query_duration_seconds{service="auth-service", operation="select"}

# Event bus metrics
events_published_total{service="auth-service", event_type="user.registered"}
events_consumed_total{service="notification-service", event_type="user.registered"}
```

#### Infrastructure Metrics
```
# Kubernetes metrics
kube_pod_status_ready{pod="auth-service-xxx", namespace="verifywise-prod"}
kube_deployment_status_replicas{deployment="auth-service"}

# Node metrics
node_cpu_usage_percent{node="worker-1"}
node_memory_usage_percent{node="worker-1"}
node_disk_usage_percent{node="worker-1", device="/dev/sda1"}

# Network metrics
container_network_receive_bytes_total{pod="auth-service-xxx"}
container_network_transmit_bytes_total{pod="auth-service-xxx"}
```

### Prometheus Configuration

```yaml
# prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

rule_files:
  - "alert_rules.yml"

scrape_configs:
  - job_name: 'kubernetes-pods'
    kubernetes_sd_configs:
      - role: pod
    relabel_configs:
      - source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_scrape]
        action: keep
        regex: true
      - source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_path]
        action: replace
        target_label: __metrics_path__
        regex: (.+)

  - job_name: 'kubernetes-services'
    kubernetes_sd_configs:
      - role: service
    relabel_configs:
      - source_labels: [__meta_kubernetes_service_annotation_prometheus_io_scrape]
        action: keep
        regex: true

alerting:
  alertmanagers:
    - static_configs:
        - targets:
          - alertmanager:9093
```

### Alert Rules

```yaml
# alert_rules.yml
groups:
  - name: microservices.rules
    rules:
      # High error rate
      - alert: HighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.1
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "High error rate detected"
          description: "Service {{ $labels.service }} has error rate above 10% for 5 minutes"

      # High response time
      - alert: HighResponseTime
        expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 1
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High response time detected"
          description: "Service {{ $labels.service }} 95th percentile response time is above 1 second"

      # Service down
      - alert: ServiceDown
        expr: up == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Service is down"
          description: "Service {{ $labels.instance }} has been down for more than 1 minute"

      # High CPU usage
      - alert: HighCPUUsage
        expr: rate(container_cpu_usage_seconds_total[5m]) * 100 > 80
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "High CPU usage"
          description: "Container {{ $labels.pod }} CPU usage is above 80% for 10 minutes"

      # High memory usage
      - alert: HighMemoryUsage
        expr: (container_memory_usage_bytes / container_spec_memory_limit_bytes) * 100 > 90
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "High memory usage"
          description: "Container {{ $labels.pod }} memory usage is above 90%"

      # Database connection issues
      - alert: DatabaseConnectionHigh
        expr: database_connections_active / database_connections_max > 0.8
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High database connection usage"
          description: "Database {{ $labels.database }} connection usage is above 80%"

      # Event bus lag
      - alert: EventBusLag
        expr: rabbitmq_queue_messages > 1000
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "High event bus queue size"
          description: "RabbitMQ queue {{ $labels.queue }} has more than 1000 messages"

      # Disk space
      - alert: DiskSpaceLow
        expr: (node_filesystem_avail_bytes / node_filesystem_size_bytes) * 100 < 10
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "Low disk space"
          description: "Node {{ $labels.instance }} disk space is below 10%"
```

### AlertManager Configuration

```yaml
# alertmanager.yml
global:
  smtp_smarthost: 'smtp.gmail.com:587'
  smtp_from: 'alerts@verifywise.com'

route:
  group_by: ['alertname']
  group_wait: 10s
  group_interval: 10s
  repeat_interval: 1h
  receiver: 'web.hook'
  routes:
    - match:
        severity: critical
      receiver: 'critical-alerts'
    - match:
        severity: warning
      receiver: 'warning-alerts'

receivers:
  - name: 'web.hook'
    webhook_configs:
      - url: 'http://notification-service:3000/api/webhooks/alerts'

  - name: 'critical-alerts'
    email_configs:
      - to: 'oncall@verifywise.com'
        subject: 'CRITICAL: {{ .GroupLabels.alertname }}'
        body: |
          {{ range .Alerts }}
          Alert: {{ .Annotations.summary }}
          Description: {{ .Annotations.description }}
          {{ end }}
    slack_configs:
      - api_url: 'https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK'
        channel: '#alerts-critical'
        title: 'CRITICAL Alert'
        text: '{{ range .Alerts }}{{ .Annotations.summary }}{{ end }}'

  - name: 'warning-alerts'
    email_configs:
      - to: 'team@verifywise.com'
        subject: 'WARNING: {{ .GroupLabels.alertname }}'
        body: |
          {{ range .Alerts }}
          Alert: {{ .Annotations.summary }}
          Description: {{ .Annotations.description }}
          {{ end }}
```

### Grafana Dashboards

#### Service Overview Dashboard
```json
{
  "dashboard": {
    "title": "VerifyWise Services Overview",
    "panels": [
      {
        "title": "Request Rate",
        "type": "graph",
        "targets": [
          {
            "expr": "sum(rate(http_requests_total[5m])) by (service)",
            "legendFormat": "{{ service }}"
          }
        ]
      },
      {
        "title": "Error Rate",
        "type": "graph",
        "targets": [
          {
            "expr": "sum(rate(http_requests_total{status=~\"5..\"}[5m])) by (service)",
            "legendFormat": "{{ service }}"
          }
        ]
      },
      {
        "title": "Response Time (95th percentile)",
        "type": "graph",
        "targets": [
          {
            "expr": "histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (service, le))",
            "legendFormat": "{{ service }}"
          }
        ]
      },
      {
        "title": "Active Connections",
        "type": "graph",
        "targets": [
          {
            "expr": "sum(database_connections_active) by (service)",
            "legendFormat": "{{ service }}"
          }
        ]
      }
    ]
  }
}
```

## Logging

### Centralized Logging with Loki

#### Log Format
All services use structured JSON logging:
```json
{
  "timestamp": "2024-01-19T10:30:00.000Z",
  "level": "info",
  "service": "auth-service",
  "correlationId": "uuid-1234",
  "userId": "user-5678",
  "message": "User login successful",
  "metadata": {
    "email": "user@example.com",
    "ip": "192.168.1.100",
    "userAgent": "Mozilla/5.0..."
  }
}
```

#### Log Levels
- **ERROR**: System errors, exceptions
- **WARN**: Warnings, deprecated features
- **INFO**: General information, business events
- **DEBUG**: Detailed debugging information

#### Promtail Configuration
```yaml
# promtail.yml
server:
  http_listen_port: 9080
  grpc_listen_port: 0

positions:
  filename: /tmp/positions.yaml

clients:
  - url: http://loki:3100/loki/api/v1/push

scrape_configs:
  - job_name: kubernetes-pods
    kubernetes_sd_configs:
      - role: pod
    pipeline_stages:
      - json:
          expressions:
            timestamp: timestamp
            level: level
            service: service
            message: message
    relabel_configs:
      - source_labels:
          - __meta_kubernetes_pod_node_name
        target_label: __host__
      - action: labelmap
        regex: __meta_kubernetes_pod_label_(.+)
      - action: replace
        replacement: /var/log/pods/*$1/*.log
        separator: /
        source_labels:
          - __meta_kubernetes_pod_uid
          - __meta_kubernetes_pod_container_name
        target_label: __path__
```

### Log Queries

#### Common LogQL Queries
```logql
# All logs from auth service
{service="auth-service"}

# Error logs from all services
{level="error"}

# Logs for specific user
{userId="user-1234"}

# Logs with correlation ID
{correlationId="uuid-5678"}

# Rate of error logs
rate({level="error"}[5m])

# Top error messages
topk(10, count by (message) ({level="error"}))
```

## Distributed Tracing

### Jaeger Integration

#### Trace Context Propagation
```javascript
// Example: Express middleware for trace propagation
const opentracing = require('opentracing');
const jaeger = require('jaeger-client');

const tracer = jaeger.initTracer({
  serviceName: 'auth-service',
  sampler: {
    type: 'const',
    param: 1
  },
  reporter: {
    logSpans: true,
    agentHost: 'jaeger-agent',
    agentPort: 6832
  }
});

app.use((req, res, next) => {
  const parentSpanContext = tracer.extract(opentracing.FORMAT_HTTP_HEADERS, req.headers);
  const span = tracer.startSpan(`${req.method} ${req.path}`, {
    childOf: parentSpanContext
  });
  
  span.setTag('http.method', req.method);
  span.setTag('http.url', req.url);
  span.setTag('user.id', req.user?.id);
  
  req.span = span;
  
  res.on('finish', () => {
    span.setTag('http.status_code', res.statusCode);
    span.finish();
  });
  
  next();
});
```

#### Service-to-Service Tracing
```javascript
// Example: HTTP client with tracing
const axios = require('axios');

async function callProjectService(projectId, span) {
  const childSpan = tracer.startSpan('call-project-service', { childOf: span });
  
  try {
    const headers = {};
    tracer.inject(childSpan, opentracing.FORMAT_HTTP_HEADERS, headers);
    
    const response = await axios.get(`http://project-service:3000/api/projects/${projectId}`, {
      headers
    });
    
    childSpan.setTag('project.id', projectId);
    childSpan.setTag('http.status_code', response.status);
    
    return response.data;
  } catch (error) {
    childSpan.setTag('error', true);
    childSpan.log({ event: 'error', message: error.message });
    throw error;
  } finally {
    childSpan.finish();
  }
}
```

### Trace Analysis

#### Key Metrics from Traces
- **Request latency**: End-to-end request processing time
- **Service dependencies**: Which services call which other services
- **Error propagation**: How errors spread through the system
- **Bottlenecks**: Slowest operations in request flow

#### Common Trace Queries
```
# Find slow requests
operation:"GET /api/projects" duration:>1s

# Find requests with errors
tag:"error=true"

# Find requests for specific user
tag:"user.id=user-1234"

# Find database operations
operation:"database-query"
```

## Health Checks

### Service Health Endpoints

Each service exposes health check endpoints:

#### Basic Health Check
```javascript
// /health endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'auth-service',
    version: process.env.SERVICE_VERSION
  });
});
```

#### Detailed Health Check
```javascript
// /health/detailed endpoint
app.get('/health/detailed', async (req, res) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'auth-service',
    version: process.env.SERVICE_VERSION,
    checks: {}
  };
  
  // Database check
  try {
    await db.query('SELECT 1');
    health.checks.database = { status: 'healthy' };
  } catch (error) {
    health.checks.database = { status: 'unhealthy', error: error.message };
    health.status = 'unhealthy';
  }
  
  // Redis check
  try {
    await redis.ping();
    health.checks.redis = { status: 'healthy' };
  } catch (error) {
    health.checks.redis = { status: 'unhealthy', error: error.message };
    health.status = 'unhealthy';
  }
  
  // Event bus check
  try {
    await eventBus.checkConnection();
    health.checks.eventBus = { status: 'healthy' };
  } catch (error) {
    health.checks.eventBus = { status: 'unhealthy', error: error.message };
    health.status = 'unhealthy';
  }
  
  res.status(health.status === 'healthy' ? 200 : 503).json(health);
});
```

### Kubernetes Health Checks

```yaml
# Deployment with health checks
apiVersion: apps/v1
kind: Deployment
metadata:
  name: auth-service
spec:
  template:
    spec:
      containers:
      - name: auth-service
        image: verifywise/auth-service:latest
        ports:
        - containerPort: 3000
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
          timeoutSeconds: 5
          failureThreshold: 3
        readinessProbe:
          httpGet:
            path: /health/ready
            port: 3000
          initialDelaySeconds: 5
          periodSeconds: 5
          timeoutSeconds: 3
          failureThreshold: 3
        startupProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 10
          periodSeconds: 10
          timeoutSeconds: 5
          failureThreshold: 30
```

## Performance Monitoring

### Key Performance Indicators (KPIs)

#### Service-Level KPIs
- **Availability**: 99.9% uptime target
- **Response Time**: 95th percentile < 500ms
- **Throughput**: Requests per second
- **Error Rate**: < 0.1% error rate

#### Business KPIs
- **User Registration Rate**: New users per day
- **Project Creation Rate**: New projects per day
- **Assessment Completion Rate**: Assessments completed per day
- **Model Evaluation Rate**: Evaluations per day

### Performance Dashboards

#### SLA Dashboard
```json
{
  "dashboard": {
    "title": "SLA Monitoring",
    "panels": [
      {
        "title": "Service Availability",
        "type": "stat",
        "targets": [
          {
            "expr": "avg_over_time(up[24h]) * 100",
            "legendFormat": "{{ service }}"
          }
        ],
        "thresholds": [
          { "color": "red", "value": 99.0 },
          { "color": "yellow", "value": 99.5 },
          { "color": "green", "value": 99.9 }
        ]
      },
      {
        "title": "Response Time SLA",
        "type": "stat",
        "targets": [
          {
            "expr": "histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[24h]))",
            "legendFormat": "{{ service }}"
          }
        ],
        "thresholds": [
          { "color": "green", "value": 0.5 },
          { "color": "yellow", "value": 1.0 },
          { "color": "red", "value": 2.0 }
        ]
      }
    ]
  }
}
```

## Troubleshooting Procedures

### Systematic Troubleshooting Approach

1. **Identify the Problem**
   - Check monitoring dashboards
   - Review recent alerts
   - Examine error logs
   - Analyze user reports

2. **Gather Information**
   - Service status and health
   - Resource utilization
   - Recent deployments
   - External dependencies

3. **Isolate the Issue**
   - Identify affected services
   - Check service dependencies
   - Review configuration changes
   - Examine network connectivity

4. **Implement Solution**
   - Apply immediate fixes
   - Scale resources if needed
   - Rollback if necessary
   - Update configurations

5. **Verify Resolution**
   - Monitor metrics and logs
   - Test functionality
   - Confirm user experience
   - Document resolution

### Troubleshooting Checklist

#### Service Not Responding
```bash
# 1. Check pod status
kubectl get pods -l app=auth-service -n verifywise-prod

# 2. Check pod logs
kubectl logs -f deployment/auth-service -n verifywise-prod

# 3. Check service endpoints
kubectl get endpoints auth-service -n verifywise-prod

# 4. Check ingress/gateway
kubectl get ingress -n verifywise-prod

# 5. Test connectivity
kubectl exec -it debug-pod -- curl http://auth-service:3000/health

# 6. Check resource usage
kubectl top pods -l app=auth-service -n verifywise-prod

# 7. Check events
kubectl get events --field-selector involvedObject.name=auth-service -n verifywise-prod
```

#### High Response Times
```bash
# 1. Check CPU and memory usage
kubectl top pods -n verifywise-prod

# 2. Check database connections
kubectl exec -it postgresql-auth-0 -- psql -U postgres -c "SELECT count(*) FROM pg_stat_activity;"

# 3. Check slow queries
kubectl exec -it postgresql-auth-0 -- psql -U postgres -c "SELECT query, mean_time FROM pg_stat_statements ORDER BY mean_time DESC LIMIT 10;"

# 4. Check event bus queue sizes
kubectl exec -it rabbitmq-0 -- rabbitmqctl list_queues name messages

# 5. Check network latency
kubectl exec -it auth-service-pod -- ping project-service
```

#### Database Issues
```bash
# 1. Check database pod status
kubectl get pods -l app.kubernetes.io/name=postgresql -n verifywise-prod

# 2. Check database logs
kubectl logs postgresql-auth-0 -n verifywise-prod

# 3. Check database connectivity
kubectl exec -it postgresql-auth-0 -- psql -U postgres -c "SELECT 1;"

# 4. Check database size
kubectl exec -it postgresql-auth-0 -- psql -U postgres -c "SELECT pg_size_pretty(pg_database_size('auth_db'));"

# 5. Check active connections
kubectl exec -it postgresql-auth-0 -- psql -U postgres -c "SELECT count(*) FROM pg_stat_activity WHERE state = 'active';"

# 6. Check locks
kubectl exec -it postgresql-auth-0 -- psql -U postgres -c "SELECT * FROM pg_locks WHERE NOT granted;"
```

## Common Issues

### Issue 1: Service Discovery Problems

**Symptoms:**
- Services cannot find each other
- Connection refused errors
- DNS resolution failures

**Diagnosis:**
```bash
# Check Consul status
kubectl exec -it consul-0 -n verifywise-infrastructure -- consul members

# Check service registration
kubectl exec -it consul-0 -n verifywise-infrastructure -- consul catalog services

# Test DNS resolution
kubectl run -it --rm debug --image=busybox --restart=Never -- nslookup auth-service.verifywise-prod.svc.cluster.local
```

**Solutions:**
1. Restart Consul cluster
2. Check network policies
3. Verify service registration code
4. Check DNS configuration

### Issue 2: Event Bus Message Backlog

**Symptoms:**
- High queue sizes in RabbitMQ
- Delayed event processing
- Memory issues in RabbitMQ

**Diagnosis:**
```bash
# Check queue sizes
kubectl exec -it rabbitmq-0 -n verifywise-infrastructure -- rabbitmqctl list_queues name messages

# Check consumer status
kubectl exec -it rabbitmq-0 -n verifywise-infrastructure -- rabbitmqctl list_consumers

# Check memory usage
kubectl exec -it rabbitmq-0 -n verifywise-infrastructure -- rabbitmqctl status
```

**Solutions:**
1. Scale up consumer services
2. Increase RabbitMQ memory limits
3. Implement message TTL
4. Add dead letter queues

### Issue 3: Database Connection Pool Exhaustion

**Symptoms:**
- Connection timeout errors
- High database connection count
- Service unavailability

**Diagnosis:**
```bash
# Check active connections
kubectl exec -it postgresql-auth-0 -- psql -U postgres -c "SELECT count(*) FROM pg_stat_activity;"

# Check connection limits
kubectl exec -it postgresql-auth-0 -- psql -U postgres -c "SHOW max_connections;"

# Check long-running queries
kubectl exec -it postgresql-auth-0 -- psql -U postgres -c "SELECT pid, now() - pg_stat_activity.query_start AS duration, query FROM pg_stat_activity WHERE (now() - pg_stat_activity.query_start) > interval '5 minutes';"
```

**Solutions:**
1. Increase connection pool size
2. Optimize slow queries
3. Implement connection pooling
4. Scale database replicas

### Issue 4: Memory Leaks

**Symptoms:**
- Gradually increasing memory usage
- Out of memory errors
- Pod restarts

**Diagnosis:**
```bash
# Check memory usage over time
kubectl top pods -n verifywise-prod --sort-by=memory

# Check memory limits
kubectl describe pod auth-service-xxx -n verifywise-prod

# Check for memory leaks in application logs
kubectl logs auth-service-xxx -n verifywise-prod | grep -i "memory\|heap\|gc"
```

**Solutions:**
1. Analyze heap dumps
2. Review code for memory leaks
3. Adjust garbage collection settings
4. Increase memory limits temporarily

## Incident Response

### Incident Severity Levels

#### Severity 1 (Critical)
- Complete service outage
- Data loss or corruption
- Security breach
- **Response Time**: 15 minutes
- **Resolution Time**: 4 hours

#### Severity 2 (High)
- Partial service outage
- Significant performance degradation
- **Response Time**: 30 minutes
- **Resolution Time**: 8 hours

#### Severity 3 (Medium)
- Minor service issues
- Non-critical feature unavailable
- **Response Time**: 2 hours
- **Resolution Time**: 24 hours

#### Severity 4 (Low)
- Cosmetic issues
- Enhancement requests
- **Response Time**: 24 hours
- **Resolution Time**: 72 hours

### Incident Response Process

1. **Detection and Alert**
   - Automated monitoring alerts
   - User reports
   - Internal discovery

2. **Initial Response**
   - Acknowledge incident
   - Assess severity
   - Notify stakeholders
   - Begin investigation

3. **Investigation and Diagnosis**
   - Gather information
   - Identify root cause
   - Determine impact
   - Plan resolution

4. **Resolution**
   - Implement fix
   - Test solution
   - Monitor results
   - Communicate status

5. **Post-Incident**
   - Document incident
   - Conduct post-mortem
   - Implement improvements
   - Update procedures

### Incident Communication Template

```
INCIDENT ALERT - [SEVERITY] - [TITLE]

Status: [INVESTIGATING/IDENTIFIED/MONITORING/RESOLVED]
Start Time: [TIMESTAMP]
Services Affected: [LIST OF SERVICES]
Impact: [DESCRIPTION OF USER IMPACT]

Current Status:
[DESCRIPTION OF CURRENT SITUATION]

Next Update: [TIMESTAMP]

Updates:
[TIMESTAMP] - [UPDATE DESCRIPTION]
[TIMESTAMP] - [UPDATE DESCRIPTION]
```

## Maintenance Tasks

### Daily Tasks
- [ ] Review monitoring dashboards
- [ ] Check alert status
- [ ] Review error logs
- [ ] Monitor resource usage
- [ ] Check backup status

### Weekly Tasks
- [ ] Review performance trends
- [ ] Analyze slow queries
- [ ] Check disk space usage
- [ ] Review security logs
- [ ] Update documentation

### Monthly Tasks
- [ ] Capacity planning review
- [ ] Security audit
- [ ] Disaster recovery test
- [ ] Performance optimization
- [ ] Update monitoring rules

### Quarterly Tasks
- [ ] Full system health review
- [ ] SLA compliance review
- [ ] Infrastructure cost analysis
- [ ] Technology stack updates
- [ ] Team training updates

### Maintenance Scripts

#### Daily Health Check
```bash
#!/bin/bash
# daily-health-check.sh

echo "=== Daily Health Check - $(date) ==="

# Check all services
kubectl get pods --all-namespaces | grep -v Running | grep -v Completed

# Check resource usage
kubectl top nodes
kubectl top pods --all-namespaces --sort-by=memory | head -20

# Check recent alerts
curl -s http://alertmanager:9093/api/v1/alerts | jq '.data[] | select(.status.state == "active")'

# Check backup status
./scripts/check-backups.sh

echo "=== Health Check Complete ==="
```

#### Weekly Performance Report
```bash
#!/bin/bash
# weekly-performance-report.sh

WEEK_AGO=$(date -d '7 days ago' +%s)
NOW=$(date +%s)

echo "=== Weekly Performance Report - $(date) ==="

# Average response times
curl -s "http://prometheus:9090/api/v1/query_range?query=histogram_quantile(0.95,rate(http_request_duration_seconds_bucket[5m]))&start=${WEEK_AGO}&end=${NOW}&step=3600" | jq '.data.result'

# Error rates
curl -s "http://prometheus:9090/api/v1/query_range?query=rate(http_requests_total{status=~\"5..\"}[5m])&start=${WEEK_AGO}&end=${NOW}&step=3600" | jq '.data.result'

# Resource utilization
curl -s "http://prometheus:9090/api/v1/query_range?query=rate(container_cpu_usage_seconds_total[5m])&start=${WEEK_AGO}&end=${NOW}&step=3600" | jq '.data.result'

echo "=== Performance Report Complete ==="
```

This comprehensive monitoring and troubleshooting guide provides all the necessary information to effectively monitor, diagnose, and resolve issues in the VerifyWise microservices architecture.