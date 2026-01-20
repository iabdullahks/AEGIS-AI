# Service Registry (Consul) - Quick Reference

## Quick Commands

### Deployment

```bash
# Deploy Service Registry
./scripts/deploy-service-registry.sh

# Test Service Registry
./scripts/test-service-registry.sh

# Check status
kubectl get pods -n verifywise-dev -l app=consul
kubectl get svc -n verifywise-dev -l app=consul
```

### Access Consul UI

```bash
# Minikube
minikube service consul-ui -n verifywise-dev

# Port-forward (Kind/Other)
kubectl port-forward svc/consul-ui 8500:8500 -n verifywise-dev
# Open: http://localhost:8500
```

### Consul CLI Commands

```bash
# Get pod name
CONSUL_POD=$(kubectl get pods -n verifywise-dev -l app=consul -o jsonpath='{.items[0].metadata.name}')

# List cluster members
kubectl exec -n verifywise-dev $CONSUL_POD -- consul members

# List services
kubectl exec -n verifywise-dev $CONSUL_POD -- consul catalog services

# Check service health
kubectl exec -n verifywise-dev $CONSUL_POD -- consul health service <service-name>

# View service details
kubectl exec -n verifywise-dev $CONSUL_POD -- consul catalog service <service-name>
```

## Service Registration

### Node.js

```javascript
const Consul = require('consul');
const consul = new Consul({
  host: 'consul.verifywise-dev.svc.cluster.local',
  port: 8500
});

await consul.agent.service.register({
  name: 'my-service',
  id: 'my-service-1',
  address: process.env.POD_IP,
  port: 3000,
  check: {
    http: `http://${process.env.POD_IP}:3000/health`,
    interval: '10s'
  }
});
```

### Python

```python
import consul
c = consul.Consul(host='consul.verifywise-dev.svc.cluster.local', port=8500)

c.agent.service.register(
    name='my-service',
    service_id='my-service-1',
    address=os.environ['POD_IP'],
    port=8000,
    check=consul.Check.http(f"http://{os.environ['POD_IP']}:8000/health", interval='10s')
)
```

## Service Discovery

### HTTP API

```javascript
// Get healthy instances
const services = await consul.health.service({
  service: 'my-service',
  passing: true
});

const url = `http://${services[0].Service.Address}:${services[0].Service.Port}`;
```

### DNS

```bash
# Resolve service
nslookup my-service.service.consul consul.verifywise-dev.svc.cluster.local
```

```javascript
// In Node.js
const dns = require('dns').promises;
const addresses = await dns.resolve4('my-service.service.consul');
```

## Configuration

### Endpoints

- **HTTP API**: `consul.verifywise-dev.svc.cluster.local:8500`
- **DNS**: `consul.verifywise-dev.svc.cluster.local:8600`
- **UI**: NodePort 30850 or port-forward to 8500

### Health Check Defaults

- **Interval**: 10s
- **Timeout**: 5s
- **Deregister After**: 30s

### DNS Format

- **Service**: `<service-name>.service.consul`
- **Node**: `<node-name>.node.consul`

## Troubleshooting

### Check Consul Status

```bash
# Pod status
kubectl get pod -n verifywise-dev -l app=consul

# Logs
kubectl logs -n verifywise-dev -l app=consul --tail=50

# Describe pod
kubectl describe pod -n verifywise-dev -l app=consul
```

### Test Connectivity

```bash
# Test HTTP API
kubectl run test --image=curlimages/curl --rm -it --restart=Never -n verifywise-dev -- \
  curl http://consul.verifywise-dev.svc.cluster.local:8500/v1/status/leader

# Test DNS
kubectl run test --image=busybox --rm -it --restart=Never -n verifywise-dev -- \
  nslookup consul.service.consul consul.verifywise-dev.svc.cluster.local
```

### Common Issues

**Pod not starting**: Check PVC and storage
```bash
kubectl get pvc -n verifywise-dev
kubectl describe pvc -n verifywise-dev consul-data-consul-0
```

**Service not registering**: Verify Consul address and network policies

**Health checks failing**: Check health endpoint accessibility

## Monitoring

### Metrics Endpoint

```bash
# Get Prometheus metrics
kubectl exec -n verifywise-dev $CONSUL_POD -- \
  wget -qO- http://localhost:8500/v1/agent/metrics?format=prometheus
```

### Key Metrics

- `consul_health_service_query_total`
- `consul_catalog_service_query_total`
- `consul_serf_member_status`

## Backup

```bash
# Create snapshot
kubectl exec -n verifywise-dev $CONSUL_POD -- consul snapshot save /tmp/backup.snap

# Download snapshot
kubectl cp verifywise-dev/$CONSUL_POD:/tmp/backup.snap ./consul-backup.snap

# Restore snapshot
kubectl cp ./consul-backup.snap verifywise-dev/$CONSUL_POD:/tmp/backup.snap
kubectl exec -n verifywise-dev $CONSUL_POD -- consul snapshot restore /tmp/backup.snap
```

## Cleanup

```bash
# Delete Consul
kubectl delete -f infrastructure/service-registry-consul.yaml
kubectl delete -f infrastructure/service-registry-setup.yaml

# Delete PVCs (optional)
kubectl delete pvc -n verifywise-dev -l app=consul
```

## Files

- **Deployment**: `infrastructure/service-registry-consul.yaml`
- **Setup**: `infrastructure/service-registry-setup.yaml`
- **Deploy Script**: `scripts/deploy-service-registry.sh`
- **Test Script**: `scripts/test-service-registry.sh`
- **README**: `infrastructure/SERVICE_REGISTRY_README.md`
- **Deployment Guide**: `SERVICE_REGISTRY_DEPLOYMENT_GUIDE.md`

## Next Steps

1. Deploy: `./scripts/deploy-service-registry.sh`
2. Verify: `./scripts/test-service-registry.sh`
3. Access UI: Port-forward and open http://localhost:8500
4. Register services: Use examples above
5. Test discovery: Query services via API or DNS

## References

- [Full Documentation](infrastructure/SERVICE_REGISTRY_README.md)
- [Deployment Guide](SERVICE_REGISTRY_DEPLOYMENT_GUIDE.md)
- [Consul Docs](https://www.consul.io/docs)
