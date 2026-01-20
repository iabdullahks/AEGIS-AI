#!/bin/bash

# Install infrastructure components for VerifyWise Microservices
# This script installs the core infrastructure services needed for the microservices architecture

set -e

echo "=========================================="
echo "VerifyWise Infrastructure Installation"
echo "=========================================="
echo ""

# Check if kubectl is installed
if ! command -v kubectl &> /dev/null; then
    echo "Error: kubectl is not installed"
    exit 1
fi

# Check if helm is installed
if ! command -v helm &> /dev/null; then
    echo "Error: helm is not installed"
    echo "Please install helm: https://helm.sh/docs/intro/install/"
    exit 1
fi

# Check if cluster is accessible
if ! kubectl cluster-info &> /dev/null; then
    echo "Error: Cannot connect to Kubernetes cluster"
    echo "Please ensure your cluster is running and kubectl is configured"
    exit 1
fi

# Configuration
NAMESPACE="verifywise-dev"
INSTALL_API_GATEWAY=${INSTALL_API_GATEWAY:-true}
INSTALL_RABBITMQ=${INSTALL_RABBITMQ:-true}
INSTALL_KAFKA=${INSTALL_KAFKA:-false}
INSTALL_CONSUL=${INSTALL_CONSUL:-true}
INSTALL_REDIS=${INSTALL_REDIS:-true}

echo "Installation Configuration:"
echo "  Target Namespace: $NAMESPACE"
echo "  Install API Gateway: $INSTALL_API_GATEWAY"
echo "  Install RabbitMQ: $INSTALL_RABBITMQ"
echo "  Install Kafka: $INSTALL_KAFKA"
echo "  Install Consul: $INSTALL_CONSUL"
echo "  Install Redis: $INSTALL_REDIS"
echo ""

# Add Helm repositories
echo "Adding Helm repositories..."
helm repo add bitnami https://charts.bitnami.com/bitnami
helm repo add hashicorp https://helm.releases.hashicorp.com
helm repo update

echo ""
echo "=========================================="
echo "Installing Infrastructure Components"
echo "=========================================="
echo ""

# Install API Gateway
if [ "$INSTALL_API_GATEWAY" = true ]; then
    echo "Installing API Gateway..."
    
    # Apply ConfigMap
    kubectl apply -f ../infrastructure/api-gateway-configmap.yaml
    
    # Apply Deployment
    kubectl apply -f ../infrastructure/api-gateway-deployment.yaml
    
    # Wait for deployment
    kubectl rollout status deployment/api-gateway -n $NAMESPACE --timeout=300s
    
    echo "✓ API Gateway installed successfully"
    echo ""
fi

# Install RabbitMQ (Event Bus)
if [ "$INSTALL_RABBITMQ" = true ]; then
    echo "Installing RabbitMQ..."
    helm upgrade --install rabbitmq bitnami/rabbitmq \
        --namespace $NAMESPACE \
        --create-namespace \
        --set auth.username=admin \
        --set auth.password=verifywise-rabbitmq-password \
        --set persistence.enabled=true \
        --set persistence.size=8Gi \
        --set replicaCount=1 \
        --set service.type=ClusterIP \
        --set metrics.enabled=true \
        --wait \
        --timeout 10m
    
    echo "✓ RabbitMQ installed successfully"
    echo ""
fi

# Install Kafka (Alternative Event Bus)
if [ "$INSTALL_KAFKA" = true ]; then
    echo "Installing Kafka..."
    helm upgrade --install kafka bitnami/kafka \
        --namespace $NAMESPACE \
        --create-namespace \
        --set replicaCount=1 \
        --set persistence.enabled=true \
        --set persistence.size=8Gi \
        --set zookeeper.enabled=true \
        --set zookeeper.persistence.enabled=true \
        --set zookeeper.persistence.size=4Gi \
        --wait \
        --timeout 10m
    
    echo "✓ Kafka installed successfully"
    echo ""
fi

# Install Consul (Service Registry)
if [ "$INSTALL_CONSUL" = true ]; then
    echo "Installing Consul (Service Registry)..."
    
    # Use custom deployment script
    SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    if [ -f "$SCRIPT_DIR/deploy-service-registry.sh" ]; then
        bash "$SCRIPT_DIR/deploy-service-registry.sh"
    else
        echo "Warning: deploy-service-registry.sh not found, using Helm..."
        helm upgrade --install consul hashicorp/consul \
            --namespace $NAMESPACE \
            --create-namespace \
            --set global.name=consul \
            --set server.replicas=1 \
            --set server.storage=8Gi \
            --set ui.enabled=true \
            --set ui.service.type=ClusterIP \
            --set client.enabled=true \
            --wait \
            --timeout 10m
    fi
    
    echo "✓ Consul installed successfully"
    echo ""
fi

# Install Redis (Caching)
if [ "$INSTALL_REDIS" = true ]; then
    echo "Installing Redis..."
    helm upgrade --install redis bitnami/redis \
        --namespace $NAMESPACE \
        --create-namespace \
        --set auth.password=verifywise-redis-password \
        --set master.persistence.enabled=true \
        --set master.persistence.size=4Gi \
        --set replica.replicaCount=1 \
        --set replica.persistence.enabled=true \
        --set replica.persistence.size=4Gi \
        --set metrics.enabled=true \
        --wait \
        --timeout 10m
    
    echo "✓ Redis installed successfully"
    echo ""
fi

echo ""
echo "=========================================="
echo "Installation Complete!"
echo "=========================================="
echo ""
echo "Installed Components:"
echo ""

if [ "$INSTALL_API_GATEWAY" = true ]; then
    echo "API Gateway:"
    echo "  Service: api-gateway.$NAMESPACE.svc.cluster.local"
    echo "  Port: 80"
    echo ""
    echo "  Access API Gateway:"
    GATEWAY_IP=$(kubectl get service api-gateway -n $NAMESPACE -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || echo "")
    if [ -z "$GATEWAY_IP" ]; then
        echo "    kubectl port-forward -n $NAMESPACE svc/api-gateway 8080:80"
        echo "    Test: curl http://localhost:8080/health"
    else
        echo "    External IP: $GATEWAY_IP"
        echo "    Test: curl http://$GATEWAY_IP/health"
    fi
    echo ""
fi

if [ "$INSTALL_RABBITMQ" = true ]; then
    echo "RabbitMQ:"
    echo "  Service: rabbitmq.$NAMESPACE.svc.cluster.local"
    echo "  Port: 5672 (AMQP), 15672 (Management UI)"
    echo "  Username: admin"
    echo "  Password: verifywise-rabbitmq-password"
    echo ""
    echo "  Access Management UI:"
    echo "    kubectl port-forward -n $NAMESPACE svc/rabbitmq 15672:15672"
    echo "    Open: http://localhost:15672"
    echo ""
fi

if [ "$INSTALL_KAFKA" = true ]; then
    echo "Kafka:"
    echo "  Service: kafka.$NAMESPACE.svc.cluster.local"
    echo "  Port: 9092"
    echo ""
fi

if [ "$INSTALL_CONSUL" = true ]; then
    echo "Consul:"
    echo "  Service: consul-server.$NAMESPACE.svc.cluster.local"
    echo "  Port: 8500 (HTTP), 8600 (DNS)"
    echo ""
    echo "  Access Consul UI:"
    echo "    kubectl port-forward -n $NAMESPACE svc/consul-ui 8500:80"
    echo "    Open: http://localhost:8500"
    echo ""
fi

if [ "$INSTALL_REDIS" = true ]; then
    echo "Redis:"
    echo "  Service: redis-master.$NAMESPACE.svc.cluster.local"
    echo "  Port: 6379"
    echo "  Password: verifywise-redis-password"
    echo ""
fi

echo "=========================================="
echo "Verify Installation:"
echo "=========================================="
echo ""
echo "Check all pods are running:"
echo "  kubectl get pods -n $NAMESPACE"
echo ""
echo "Check all services:"
echo "  kubectl get svc -n $NAMESPACE"
echo ""
echo "Check persistent volumes:"
echo "  kubectl get pvc -n $NAMESPACE"
echo ""
