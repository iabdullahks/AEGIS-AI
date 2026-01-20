# Service Registry (Consul) - Deployment Guide

## Overview

This directory contains Kubernetes manifests for deploying Consul as the service registry for the VerifyWise microservices architecture. Consul provides service discovery, health checking, and service mesh capabilities.

## Architecture

The service registry deployment includes:

- **Consul Server**: StatefulSet running Consul in server mode
- **Consul UI**: Web interface for monitoring and managing services
- **Health Check Configuration**: Configurable health check intervals and timeouts
- **DNS Service Discovery**: DNS-based service discovery for microservices
- **Metrics Endpoint**: Prometheus-compatible metrics for monitoring

## Components

### 1. Consul Server (StatefulSet)

- **Image**: `hashicorp/consul:1.17`
- **Replicas**: 1 (single node for development, can be scaled to 3+ for production)
- **Ports**:
  - 8500: HTTP API and UI
  - 8600: DNS
  - 8301: Serf LAN
  - 8302: Serf WAN
  - 8300: Server RPC

### 2. Health Check Configuration

Default health check settings:
- **Interval**: 10 seconds
- **Timeout**: 5 seconds
- **Deregister After**: 30 seconds (critical services)

### 3. Service Discovery DNS

Services can be discovered using DNS:
- Format: `<service-name>.service.consul`
- Example: `auth-service.service.consul`

## Deployment

### Prerequisites

- Kubernetes cluster running (Minikube, Kind, or cloud provider)
- kubectl configured to access the cluster
- Namespace `verifywise-dev` created

### Deploy Service Registry

```bash
# Deploy Consul service registry
kubectl apply -f infrastructure/service-registry-setup.yaml
kubectl apply -f infrastructure/service-registry-consul.yaml

# Verify deployment
kubectl get pods -n verifywise-dev -l app=consul
kubectl get svc -n verifywise-dev -l app=consul

# Check Consul is ready
kubectl wait --for=condition=ready pod -l app=consul -n verifywise-dev --timeout=120s
```

### Access Consul UI

#### Local Development (Minikube/Kind)

```bash
# Get the NodePort
kubectl get svc consul-ui -n verifywise-dev

# For Minikube
minikube service consul-ui -n verifywise-dev

# For Kind, use port-forward
kubectl port-forward svc/consul-ui 8500:8500 -n verifywise-dev
```

Then access: http://localhost:8500

#### Production (with Ingress)

Create an Ingress resource:

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: consul-ui-ingress
  namespace: verifywise-dev
spec:
  rules:
  - host: consul.verifywise.local
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: consul-ui
            port:
              number: 8500
```

## Service Registration

### Registering a Service

Microservices can register with Consul using the HTTP API or Consul client libraries.

#### Example: Node.js Service Registration

```javascript
const Consul = require('consul');

const consul = new Consul({
  host: 'consul.verifywise-dev.svc.cluster.local',
  port: 8500
});

// Register service
await consul.agent.service.register({
  name: 'auth-service',
  id: 'auth-service-1',
  address: process.env.POD_IP,
  port: 3000,
  tags: ['microservice', 'auth', 'v1'],
  check: {
    http: `http://${process.env.POD_IP}:3000/health`,
    interval: '10s',
    timeout: '5s',
    deregisterCriticalServiceAfter: '30s'
  }
});

// Deregister on shutdown
process.on('SIGTERM', async () => {
  await consul.agent.service.deregister('auth-service-1');
  process.exit(0);
});
```

#### Example: Python Service Registration

```python
import consul
import os

c = consul.Consul(
    host='consul.verifywise-dev.svc.cluster.local',
    port=8500
)

# Register service
c.agent.service.register(
    name='evaluation-service',
    service_id='evaluation-service-1',
    address=os.environ['POD_IP'],
    port=8000,
    tags=['microservice', 'evaluation', 'v1'],
    check=consul.Check.http(
        url=f"http://{os.environ['POD_IP']}:8000/health",
        interval='10s',
        timeout='5s',
        deregister='30s'
    )
)

# Deregister on shutdown
import atexit
atexit.register(lambda: c.agent.service.deregister('evaluation-service-1'))
```

### Service Discovery

#### Using HTTP API

```javascript
// Discover service instances
const services = await consul.health.service({
  service: 'auth-service',
  passing: true  // Only return healthy instances
});

// Get service address
const serviceUrl = `http://${services[0].Service.Address}:${services[0].Service.Port}`;
```

#### Using DNS

```javascript
const dns = require('dns').promises;

// Resolve service via DNS
const addresses = await dns.resolve4('auth-service.service.consul');
const serviceUrl = `http://${addresses[0]}:3000`;
```

## Health Checks

### Health Check Types

Consul supports multiple health check types:

1. **HTTP Health Check**
   ```json
   {
     "http": "http://service-ip:port/health",
     "interval": "10s",
     "timeout": "5s"
   }
   ```

2. **TCP Health Check**
   ```json
   {
     "tcp": "service-ip:port",
     "interval": "10s",
     "timeout": "5s"
   }
   ```

3. **Script Health Check**
   ```json
   {
     "script": "/usr/local/bin/check-health.sh",
     "interval": "10s",
     "timeout": "5s"
   }
   ```

4. **TTL Health Check**
   ```json
   {
     "ttl": "30s"
   }
   ```

### Implementing Health Endpoints

Services should implement health check endpoints:

```javascript
// Express.js example
app.get('/health', (req, res) => {
  // Check database connection
  const dbHealthy = await checkDatabaseConnection();
  
  // Check dependencies
  const depsHealthy = await checkDependencies();
  
  if (dbHealthy && depsHealthy) {
    res.status(200).json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      checks: {
        database: 'ok',
        dependencies: 'ok'
      }
    });
  } else {
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      checks: {
        database: dbHealthy ? 'ok' : 'failed',
        dependencies: depsHealthy ? 'ok' : 'failed'
      }
    });
  }
});
```

## Monitoring

### Prometheus Metrics

Consul exposes Prometheus-compatible metrics at `/v1/agent/metrics?format=prometheus`.

#### Scrape Configuration

```yaml
scrape_configs:
  - job_name: 'consul'
    static_configs:
      - targets: ['consul.verifywise-dev.svc.cluster.local:8500']
    metrics_path: '/v1/agent/metrics'
    params:
      format: ['prometheus']
```

### Key Metrics

- `consul_health_service_query_total`: Total service health queries
- `consul_health_service_not_found_total`: Services not found
- `consul_catalog_service_query_total`: Service catalog queries
- `consul_serf_member_status`: Cluster member status

## Configuration

### Environment-Specific Configuration

The service registry can be configured for different environments:

#### Development
- Single Consul server
- NodePort for UI access
- Relaxed health check intervals

#### Staging
- 3 Consul servers (HA)
- Ingress for UI access
- Standard health check intervals

#### Production
- 5 Consul servers (HA)
- Ingress with TLS
- Strict health check intervals
- ACLs enabled
- Encryption enabled

### Customizing Health Check Intervals

Edit the `service-registry-health-config` ConfigMap:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: service-registry-health-config
  namespace: verifywise-dev
data:
  health-check-interval: "5s"      # Check every 5 seconds
  health-check-timeout: "3s"       # Timeout after 3 seconds
  deregister-critical-service-after: "60s"  # Deregister after 60 seconds
```

## Troubleshooting

### Check Consul Status

```bash
# Check if Consul is running
kubectl get pods -n verifywise-dev -l app=consul

# View Consul logs
kubectl logs -n verifywise-dev -l app=consul --tail=100

# Check Consul cluster members
kubectl exec -n verifywise-dev consul-0 -- consul members

# Check registered services
kubectl exec -n verifywise-dev consul-0 -- consul catalog services
```

### Common Issues

#### 1. Consul Pod Not Starting

```bash
# Check pod events
kubectl describe pod -n verifywise-dev -l app=consul

# Check persistent volume
kubectl get pvc -n verifywise-dev
```

#### 2. Services Not Registering

- Verify Consul service is accessible: `consul.verifywise-dev.svc.cluster.local:8500`
- Check service registration code
- Verify network policies allow communication
- Check Consul logs for registration errors

#### 3. Health Checks Failing

- Verify health check endpoint is accessible
- Check health check interval and timeout settings
- Review service logs for health check errors
- Test health endpoint manually: `curl http://service-ip:port/health`

#### 4. DNS Resolution Not Working

```bash
# Test DNS resolution from a pod
kubectl run -it --rm debug --image=busybox --restart=Never -- nslookup auth-service.service.consul consul.verifywise-dev.svc.cluster.local
```

### Debug Commands

```bash
# Access Consul CLI
kubectl exec -it -n verifywise-dev consul-0 -- /bin/sh

# Inside the pod:
consul members                    # List cluster members
consul catalog services           # List registered services
consul catalog nodes              # List registered nodes
consul health service auth-service  # Check service health
consul kv get -recurse            # List all KV pairs
```

## Security Considerations

### Production Hardening

For production deployments, enable:

1. **ACLs (Access Control Lists)**
   ```bash
   consul acl bootstrap
   ```

2. **TLS Encryption**
   - Generate TLS certificates
   - Configure Consul to use TLS
   - Update client configurations

3. **Network Policies**
   - Restrict access to Consul ports
   - Allow only necessary service-to-service communication

4. **Secrets Management**
   - Store ACL tokens in Kubernetes Secrets
   - Rotate tokens regularly

## Scaling

### Horizontal Scaling

For production, scale to 3 or 5 servers for high availability:

```bash
# Scale to 3 replicas
kubectl scale statefulset consul -n verifywise-dev --replicas=3

# Update bootstrap_expect in ConfigMap to 3
kubectl edit configmap consul-config -n verifywise-dev
```

### Resource Limits

Adjust resource limits based on load:

```yaml
resources:
  requests:
    memory: "512Mi"
    cpu: "500m"
  limits:
    memory: "1Gi"
    cpu: "1000m"
```

## Integration with Microservices

### Service Registration Pattern

Each microservice should:

1. Register with Consul on startup
2. Implement health check endpoint
3. Deregister on graceful shutdown
4. Use Consul for service discovery

### Example Integration

See the `examples/` directory for complete integration examples:
- Node.js service with Consul
- Python service with Consul
- Service discovery client
- Health check implementation

## References

- [Consul Documentation](https://www.consul.io/docs)
- [Consul on Kubernetes](https://www.consul.io/docs/k8s)
- [Service Discovery Patterns](https://microservices.io/patterns/service-registry.html)
- [Health Check Best Practices](https://www.consul.io/docs/discovery/checks)

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review Consul logs
3. Consult the main microservices documentation
4. Contact the DevOps team
