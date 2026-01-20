# Troubleshooting Guide

Common issues and solutions for VerifyWise Kubernetes infrastructure.

## Table of Contents

- [Cluster Issues](#cluster-issues)
- [Pod Issues](#pod-issues)
- [Networking Issues](#networking-issues)
- [Storage Issues](#storage-issues)
- [Infrastructure Component Issues](#infrastructure-component-issues)
- [Performance Issues](#performance-issues)
- [Security Issues](#security-issues)

---

## Cluster Issues

### Cannot Connect to Cluster

**Symptoms:**
```
Unable to connect to the server: dial tcp: lookup kubernetes.docker.internal
```

**Solutions:**

1. Check if cluster is running:
```bash
# Minikube
minikube status -p verifywise

# Kind
kind get clusters
```

2. Update kubeconfig:
```bash
# Minikube
minikube update-context -p verifywise

# Kind
kind export kubeconfig --name verifywise
```

3. Verify kubectl context:
```bash
kubectl config current-context
kubectl config get-contexts
kubectl config use-context <context-name>
```

### Cluster Won't Start

**Symptoms:**
- Minikube/Kind fails to start
- Timeout errors during startup

**Solutions:**

1. Check Docker is running:
```bash
docker info
```

2. Increase resources:
```bash
# Minikube
minikube delete -p verifywise
minikube start -p verifywise --memory=16384 --cpus=8

# Kind - edit cluster config to add more nodes
```

3. Check for port conflicts:
```bash
# Check if ports 80, 443, 8080 are in use
netstat -an | grep LISTEN | grep -E ':(80|443|8080)'
```

4. Clear Minikube cache:
```bash
minikube delete -p verifywise --purge
rm -rf ~/.minikube
```

### Node Not Ready

**Symptoms:**
```
NAME       STATUS     ROLES           AGE   VERSION
minikube   NotReady   control-plane   5m    v1.28.0
```

**Solutions:**

1. Check node status:
```bash
kubectl describe node <node-name>
```

2. Check system pods:
```bash
kubectl get pods -n kube-system
```

3. Restart kubelet (Minikube):
```bash
minikube ssh -p verifywise
sudo systemctl restart kubelet
```

---

## Pod Issues

### Pods Stuck in Pending

**Symptoms:**
```
NAME                        READY   STATUS    RESTARTS   AGE
rabbitmq-0                  0/1     Pending   0          5m
```

**Solutions:**

1. Check pod events:
```bash
kubectl describe pod -n verifywise-dev <pod-name>
```

2. Check resource availability:
```bash
kubectl top nodes
kubectl describe node <node-name>
```

3. Check PVC status:
```bash
kubectl get pvc -n verifywise-dev
```

4. Check resource quotas:
```bash
kubectl describe resourcequota -n verifywise-dev
```

### Pods Stuck in CrashLoopBackOff

**Symptoms:**
```
NAME                        READY   STATUS             RESTARTS   AGE
rabbitmq-0                  0/1     CrashLoopBackOff   5          5m
```

**Solutions:**

1. Check pod logs:
```bash
kubectl logs -n verifywise-dev <pod-name>
kubectl logs -n verifywise-dev <pod-name> --previous
```

2. Check pod events:
```bash
kubectl describe pod -n verifywise-dev <pod-name>
```

3. Check resource limits:
```bash
kubectl get pod -n verifywise-dev <pod-name> -o yaml | grep -A 10 resources
```

4. Increase memory/CPU limits if needed:
```bash
kubectl edit deployment -n verifywise-dev <deployment-name>
```

### ImagePullBackOff

**Symptoms:**
```
NAME                        READY   STATUS             RESTARTS   AGE
auth-service-xxx            0/1     ImagePullBackOff   0          2m
```

**Solutions:**

1. Check image name and tag:
```bash
kubectl describe pod -n verifywise-dev <pod-name> | grep Image
```

2. Verify image exists:
```bash
docker pull <image-name>
```

3. Check image pull secrets:
```bash
kubectl get secrets -n verifywise-dev
kubectl describe secret -n verifywise-dev <secret-name>
```

4. For private registries, create image pull secret:
```bash
kubectl create secret docker-registry regcred \
  --docker-server=<registry-url> \
  --docker-username=<username> \
  --docker-password=<password> \
  --docker-email=<email> \
  -n verifywise-dev
```

### Pod Evicted

**Symptoms:**
```
NAME                        READY   STATUS    RESTARTS   AGE
rabbitmq-0                  0/1     Evicted   0          10m
```

**Solutions:**

1. Check eviction reason:
```bash
kubectl describe pod -n verifywise-dev <pod-name>
```

2. Common causes:
   - Disk pressure: Clean up unused images and volumes
   - Memory pressure: Increase node memory or reduce pod requests
   - Node maintenance: Wait for pod to reschedule

3. Clean up evicted pods:
```bash
kubectl get pods -n verifywise-dev | grep Evicted | awk '{print $1}' | xargs kubectl delete pod -n verifywise-dev
```

---

## Networking Issues

### Service Not Accessible

**Symptoms:**
- Cannot connect to service from within cluster
- Timeout errors when accessing service

**Solutions:**

1. Check service exists:
```bash
kubectl get svc -n verifywise-dev
```

2. Check service endpoints:
```bash
kubectl get endpoints -n verifywise-dev <service-name>
```

3. Check pod labels match service selector:
```bash
kubectl get svc -n verifywise-dev <service-name> -o yaml | grep selector
kubectl get pods -n verifywise-dev --show-labels
```

4. Test connectivity from debug pod:
```bash
kubectl run -it --rm debug --image=busybox --restart=Never -n verifywise-dev -- sh
# Inside pod:
wget -O- http://<service-name>.<namespace>.svc.cluster.local:<port>
```

### DNS Resolution Failing

**Symptoms:**
- Services cannot resolve each other by name
- "Name or service not known" errors

**Solutions:**

1. Check CoreDNS pods:
```bash
kubectl get pods -n kube-system -l k8s-app=kube-dns
```

2. Test DNS resolution:
```bash
kubectl run -it --rm debug --image=busybox --restart=Never -- nslookup kubernetes.default
```

3. Check CoreDNS logs:
```bash
kubectl logs -n kube-system -l k8s-app=kube-dns
```

4. Restart CoreDNS:
```bash
kubectl rollout restart deployment coredns -n kube-system
```

### Ingress Not Working

**Symptoms:**
- Cannot access services via Ingress
- 404 or 503 errors

**Solutions:**

1. Check Ingress resource:
```bash
kubectl get ingress -n verifywise-dev
kubectl describe ingress -n verifywise-dev <ingress-name>
```

2. Check Ingress controller:
```bash
# Minikube
minikube addons list | grep ingress

# Kind/Generic
kubectl get pods -n ingress-nginx
```

3. Check Ingress controller logs:
```bash
kubectl logs -n ingress-nginx -l app.kubernetes.io/name=ingress-nginx
```

4. Verify backend service:
```bash
kubectl get svc -n verifywise-dev <backend-service>
```

### Network Policies Blocking Traffic

**Symptoms:**
- Services cannot communicate despite correct configuration
- Connection timeouts between pods

**Solutions:**

1. Check network policies:
```bash
kubectl get networkpolicy -n verifywise-dev
kubectl describe networkpolicy -n verifywise-dev <policy-name>
```

2. Temporarily disable network policies for testing:
```bash
kubectl delete networkpolicy -n verifywise-dev --all
```

3. Verify pod labels match policy selectors:
```bash
kubectl get pods -n verifywise-dev --show-labels
```

---

## Storage Issues

### PVC Stuck in Pending

**Symptoms:**
```
NAME                STATUS    VOLUME   CAPACITY   ACCESS MODES   STORAGECLASS
rabbitmq-data-pvc   Pending                                      standard
```

**Solutions:**

1. Check PVC events:
```bash
kubectl describe pvc -n verifywise-dev <pvc-name>
```

2. Check storage class:
```bash
kubectl get storageclass
```

3. Check if storage provisioner is running:
```bash
kubectl get pods -n kube-system | grep storage
```

4. For Minikube, ensure storage-provisioner addon is enabled:
```bash
minikube addons enable storage-provisioner -p verifywise
```

### Insufficient Storage

**Symptoms:**
- Pods failing due to disk pressure
- PVC cannot be expanded

**Solutions:**

1. Check available storage:
```bash
kubectl get pv
kubectl get pvc -n verifywise-dev
```

2. Clean up unused PVCs:
```bash
kubectl get pvc -n verifywise-dev
kubectl delete pvc -n verifywise-dev <unused-pvc>
```

3. Expand PVC (if storage class supports it):
```bash
kubectl edit pvc -n verifywise-dev <pvc-name>
# Increase spec.resources.requests.storage
```

4. For Minikube, increase disk size:
```bash
minikube delete -p verifywise
minikube start -p verifywise --disk-size=50g
```

---

## Infrastructure Component Issues

### RabbitMQ Not Starting

**Symptoms:**
- RabbitMQ pod in CrashLoopBackOff
- Connection refused errors

**Solutions:**

1. Check RabbitMQ logs:
```bash
kubectl logs -n verifywise-dev -l app.kubernetes.io/name=rabbitmq
```

2. Check RabbitMQ configuration:
```bash
kubectl get configmap -n verifywise-dev
kubectl describe configmap -n verifywise-dev rabbitmq-config
```

3. Check persistent volume:
```bash
kubectl get pvc -n verifywise-dev | grep rabbitmq
```

4. Reinstall RabbitMQ:
```bash
helm uninstall rabbitmq -n verifywise-dev
helm install rabbitmq bitnami/rabbitmq -n verifywise-dev --set auth.password=verifywise-rabbitmq-password
```

### Consul Not Starting

**Symptoms:**
- Consul pods not ready
- Service discovery not working

**Solutions:**

1. Check Consul logs:
```bash
kubectl logs -n verifywise-dev -l app=consul
```

2. Check Consul server status:
```bash
kubectl exec -it -n verifywise-dev consul-server-0 -- consul members
```

3. Reinstall Consul:
```bash
helm uninstall consul -n verifywise-dev
helm install consul hashicorp/consul -n verifywise-dev
```

### Redis Connection Issues

**Symptoms:**
- Cannot connect to Redis
- Authentication failures

**Solutions:**

1. Check Redis logs:
```bash
kubectl logs -n verifywise-dev -l app.kubernetes.io/name=redis
```

2. Test Redis connection:
```bash
kubectl run -it --rm redis-test --image=redis --restart=Never -n verifywise-dev -- redis-cli -h redis-master.verifywise-dev.svc.cluster.local -a verifywise-redis-password ping
```

3. Check Redis password:
```bash
kubectl get secret -n verifywise-dev redis -o jsonpath="{.data.redis-password}" | base64 --decode
```

---

## Performance Issues

### High CPU Usage

**Solutions:**

1. Check resource usage:
```bash
kubectl top nodes
kubectl top pods -n verifywise-dev
```

2. Identify resource-intensive pods:
```bash
kubectl top pods -n verifywise-dev --sort-by=cpu
```

3. Increase CPU limits:
```bash
kubectl edit deployment -n verifywise-dev <deployment-name>
```

4. Scale horizontally:
```bash
kubectl scale deployment -n verifywise-dev <deployment-name> --replicas=3
```

### High Memory Usage

**Solutions:**

1. Check memory usage:
```bash
kubectl top pods -n verifywise-dev --sort-by=memory
```

2. Check for memory leaks in logs:
```bash
kubectl logs -n verifywise-dev <pod-name> | grep -i "memory\|oom"
```

3. Increase memory limits:
```bash
kubectl edit deployment -n verifywise-dev <deployment-name>
```

### Slow Pod Startup

**Solutions:**

1. Check image pull time:
```bash
kubectl describe pod -n verifywise-dev <pod-name> | grep -A 5 "Events:"
```

2. Use image pull policy IfNotPresent:
```yaml
spec:
  containers:
  - name: container-name
    imagePullPolicy: IfNotPresent
```

3. Pre-pull images:
```bash
# For Minikube
minikube ssh -p verifywise
docker pull <image-name>
```

---

## Security Issues

### RBAC Permission Denied

**Symptoms:**
```
Error from server (Forbidden): pods is forbidden: User "system:serviceaccount:verifywise-dev:microservice-sa" cannot list resource "pods"
```

**Solutions:**

1. Check service account:
```bash
kubectl get sa -n verifywise-dev
```

2. Check role bindings:
```bash
kubectl get rolebinding -n verifywise-dev
kubectl describe rolebinding -n verifywise-dev <rolebinding-name>
```

3. Verify pod is using correct service account:
```bash
kubectl get pod -n verifywise-dev <pod-name> -o yaml | grep serviceAccount
```

4. Update role permissions:
```bash
kubectl edit role -n verifywise-dev <role-name>
```

### Secret Not Found

**Symptoms:**
```
Error: secret "rabbitmq-secret" not found
```

**Solutions:**

1. Check if secret exists:
```bash
kubectl get secrets -n verifywise-dev
```

2. Create missing secret:
```bash
kubectl create secret generic <secret-name> \
  --from-literal=key=value \
  -n verifywise-dev
```

3. Check secret is mounted correctly:
```bash
kubectl describe pod -n verifywise-dev <pod-name> | grep -A 10 Mounts
```

---

## Getting More Help

### Useful Debugging Commands

```bash
# Get all resources in namespace
kubectl get all -n verifywise-dev

# Get events sorted by time
kubectl get events -n verifywise-dev --sort-by='.lastTimestamp'

# Get pod YAML
kubectl get pod -n verifywise-dev <pod-name> -o yaml

# Execute command in pod
kubectl exec -it -n verifywise-dev <pod-name> -- /bin/sh

# Copy files from pod
kubectl cp verifywise-dev/<pod-name>:/path/to/file ./local-file

# Port forward to pod
kubectl port-forward -n verifywise-dev <pod-name> 8080:8080

# Watch resources
kubectl get pods -n verifywise-dev -w
```

### Enable Verbose Logging

```bash
# kubectl with verbose output
kubectl get pods -n verifywise-dev -v=8

# Enable debug logging for specific component
kubectl set env deployment/<deployment-name> -n verifywise-dev LOG_LEVEL=debug
```

### Collect Diagnostic Information

```bash
# Create diagnostic bundle
mkdir -p diagnostics
kubectl get all -n verifywise-dev -o yaml > diagnostics/resources.yaml
kubectl get events -n verifywise-dev > diagnostics/events.txt
kubectl logs -n verifywise-dev --all-containers=true --prefix=true > diagnostics/logs.txt
kubectl describe nodes > diagnostics/nodes.txt
```

---

## Additional Resources

- [Kubernetes Troubleshooting Guide](https://kubernetes.io/docs/tasks/debug/)
- [kubectl Cheat Sheet](https://kubernetes.io/docs/reference/kubectl/cheatsheet/)
- [Helm Troubleshooting](https://helm.sh/docs/faq/troubleshooting/)
- [Minikube Troubleshooting](https://minikube.sigs.k8s.io/docs/handbook/troubleshooting/)
