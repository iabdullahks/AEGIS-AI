# Service Registry (Consul) - Deployment Guide

## Overview

This guide provides step-by-step instructions for deploying Consul as the service registry for the VerifyWise microservices architecture.

## Prerequisites

- Kubernetes cluster (Minikube, Kind, or cloud provider)
- kubectl installed and configured
- Namespace `verifywise-dev` created (or specify your own)

## Quick Start

### Option 1: Automated Deployment

Use the deployment script for a fully automated installation:

```bash
cd verifywise-develop/kubernetes/microservices/scripts
./deploy-service-registry.sh
```

### Option 2: Manual Deployment

Deploy step-by-step using kubectl:

```bash
cd verifywise-develop/kubernetes/microservices

# Step 1: Deploy setup configuration
kubectl apply -f infrastructure/service-registry-setup.yaml

# Step 2: Deploy Consul
kubectl apply -f infrastructure/service-registry-consul.yaml

# Step 3: Wait for Consul to be ready
kubectl wait --for=condition=ready pod -l app=consul -n verifywise-dev --timeout=180s

# Step 4: Verify deployment
kubectl get pods -n verifywise-dev -l app=consul
kubectl get svc -n verifywise-dev -l app=consul
```

## Verification

### 1. Check Pod Status

```bash
kubectl get pods -n verifywise-dev -l app=consul
```

Expected output:
```
NAME       READY   STATUS    RESTARTS   AGE
consul-0   1/1     Running   0          2m
```

### 2. Check Services

```bash
kubectl get svc -n verifywise-dev -l app=consul
```

Expected output:
```
NAME         TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)                                                                   AGE
consul       ClusterIP   10.96.xxx.xxx   <none>        8500/TCP,8600/TCP,8301/TCP,8302/TCP,8300/TCP                            2m
consul-ui    NodePort    10.96.xxx.xxx   <none>        8500:30850/TCP                                                           2m
```

### 3. Check Consul Cluster

```bash
kubectl exec -n verifywise-dev consul-0 -- consul members
```

Expected output:
```
Node      Address          Status  Type    Build   Protocol  DC              Partition  Segment
consul-0  10.244.x.x:8301  alive   server  1.17.x  2         verifywise-dev  default    <all>
```

### 4. Run Automated Tests

```bash
cd verifywise-develop/kubernetes/microservices/scripts
./test-service-registry.sh
```

## Accessing Consul UI

### Minikube

```bash
minikube service consul-ui -n verifywise-dev
```

### Kind or Other Clusters

```bash
kubectl port-forward svc/consul-ui 8500:8500 -n verifywise-dev
```

Then open: http://localhost:8500

### Cloud Providers (with LoadBalancer)

If your cluster supports LoadBalancer services, you can change the service type:

```bash
kubectl patch svc consul-ui -n verifywise-dev -p '{"spec":{"type":"LoadBalancer"}}'
```

## Configuration

### Health Check Settings

Edit the health check configuration:

```bash
kubectl edit configmap service-registry-health-config -n verifywise-dev
```

Default settings:
- **health-check-interval**: 10s
- **health-check-timeout**: 5s
- **deregister-critical-service-after**: 30s

### DNS Configuration

Edit the DNS configuration:

```bash
kubectl edit configmap service-registry-dns-config -n verifywise-dev
```

## Service Registration Example

### Node.js Example

```javascript
const Consul = require('consul');

const consul = new Consul({
  host: 'consul.verifywise-dev.svc.cluster.local',
  port: 8500
});

// Register service
async function registerService() {
  await consul.agent.service.register({
    name: 'my-service',
    id: 'my-service-1',
    address: process.env.POD_IP,
    port: 3000,
    tags: ['microservice', 'v1'],
    check: {
      http: `http://${process.env.POD_IP}:3000/health`,
      interval: '10s',
      timeout: '5s',
      deregisterCriticalServiceAfter: '30s'
    }
  });
  
  console.log('Service registered with Consul');
}

// Deregister on shutdown
process.on('SIGTERM', async () => {
  await consul.agent.service.deregister('my-service-1');
  process.exit(0);
});

registerService();
```

### Python Example

```python
import consul
import os
import atexit

c = consul.Consul(
    host='consul.verifywise-dev.svc.cluster.local',
    port=8500
)

# Register service
def register_service():
    c.agent.service.register(
        name='my-service',
        service_id='my-service-1',
        address=os.environ['POD_IP'],
        port=8000,
        tags=['microservice', 'v1'],
        check=consul.Check.http(
            url=f"http://{os.environ['POD_IP']}:8000/health",
            interval='10s',
            timeout='5s',
            deregister='30s'
        )
    )
    print('Service registered with Consul')

# Deregister on shutdown
def deregister_service():
    c.agent.service.deregister('my-service-1')

atexit.register(deregister_service)
register_service()
```

## Service Discovery Example

### Using HTTP API

```javascript
// Discover service instances
const services = await consul.health.service({
  service: 'my-service',
  passing: true  // Only healthy instances
});

// Get first healthy instance
const instance = services[0];
const serviceUrl = `http://${instance.Service.Address}:${instance.Service.Port}`;
```

### Using DNS

```javascript
const dns = require('dns').promises;

// Resolve service via DNS
const addresses = await dns.resolve4('my-service.service.consul');
const serviceUrl = `http://${addresses[0]}:3000`;
```

## Troubleshooting

### Pod Not Starting

```bash
# Check pod events
kubectl describe pod -n verifywise-dev -l app=consul

# Check logs
kubectl logs -n verifywise-dev -l app=consul --tail=100
```

### Service Registration Failing

1. Verify Consul is accessible:
```bash
kubectl run test-consul --image=curlimages/curl --rm -it --restart=Never -n verifywise-dev -- \
  curl http://consul.verifywise-dev.svc.cluster.local:8500/v1/status/leader
```

2. Check network policies allow communication

3. Verify service registration code and credentials

### DNS Not Working

```bash
# Test DNS resolution
kubectl run test-dns --image=busybox --rm -it --restart=Never -n verifywise-dev -- \
  nslookup my-service.service.consul consul.verifywise-dev.svc.cluster.local
```

### Health Checks Failing

1. Verify health endpoint is accessible:
```bash
kubectl run test-health --image=curlimages/curl --rm -it --restart=Never -n verifywise-dev -- \
  curl http://<service-ip>:<port>/health
```

2. Check health check configuration in Consul UI

3. Review service logs for health check errors

## Scaling

### Development (Single Node)

Default configuration - suitable for local development.

### Staging (3 Nodes)

```bash
# Scale to 3 replicas
kubectl scale statefulset consul -n verifywise-dev --replicas=3

# Update bootstrap_expect
kubectl edit configmap consul-config -n verifywise-dev
# Change "bootstrap_expect": 3
```

### Production (5 Nodes)

```bash
# Scale to 5 replicas
kubectl scale statefulset consul -n verifywise-dev --replicas=5

# Update bootstrap_expect
kubectl edit configmap consul-config -n verifywise-dev
# Change "bootstrap_expect": 5
```

## Monitoring

### Prometheus Integration

Consul exposes Prometheus metrics at `/v1/agent/metrics?format=prometheus`.

Add to Prometheus scrape config:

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

- `consul_health_service_query_total`: Service health queries
- `consul_catalog_service_query_total`: Service catalog queries
- `consul_serf_member_status`: Cluster member status
- `consul_raft_leader`: Raft leader status

## Backup and Recovery

### Backup Consul Data

```bash
# Create snapshot
kubectl exec -n verifywise-dev consul-0 -- consul snapshot save /tmp/backup.snap

# Copy snapshot to local machine
kubectl cp verifywise-dev/consul-0:/tmp/backup.snap ./consul-backup-$(date +%Y%m%d).snap
```

### Restore from Backup

```bash
# Copy snapshot to pod
kubectl cp ./consul-backup.snap verifywise-dev/consul-0:/tmp/backup.snap

# Restore snapshot
kubectl exec -n verifywise-dev consul-0 -- consul snapshot restore /tmp/backup.snap
```

## Cleanup

### Remove Service Registry

```bash
# Delete Consul deployment
kubectl delete -f infrastructure/service-registry-consul.yaml

# Delete setup configuration
kubectl delete -f infrastructure/service-registry-setup.yaml

# Delete persistent volume claims (optional)
kubectl delete pvc -n verifywise-dev -l app=consul
```

## Next Steps

1. **Configure Microservices**: Update your microservices to register with Consul
2. **Implement Health Checks**: Add health check endpoints to your services
3. **Test Service Discovery**: Verify services can discover each other
4. **Monitor**: Set up monitoring and alerting for Consul
5. **Production Hardening**: Enable ACLs and TLS for production

## References

- [Consul Documentation](https://www.consul.io/docs)
- [Consul on Kubernetes](https://www.consul.io/docs/k8s)
- [Service Registry README](infrastructure/SERVICE_REGISTRY_README.md)
- [Microservices Architecture Design](../design.md)

## Support

For issues or questions:
1. Check the [Troubleshooting](#troubleshooting) section
2. Review Consul logs: `kubectl logs -n verifywise-dev -l app=consul`
3. Check the [SERVICE_REGISTRY_README.md](infrastructure/SERVICE_REGISTRY_README.md)
4. Consult the main [README.md](README.md)
