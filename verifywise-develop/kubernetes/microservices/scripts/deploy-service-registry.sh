#!/bin/bash

# Deploy Service Registry (Consul) Script
# This script deploys Consul as the service registry for microservices

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE="${NAMESPACE:-verifywise-dev}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="$(dirname "$SCRIPT_DIR")/infrastructure"

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Service Registry (Consul) Deployment${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Function to print status messages
print_status() {
    echo -e "${GREEN}[✓]${NC} $1"
}

print_error() {
    echo -e "${RED}[✗]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[!]${NC} $1"
}

# Check if kubectl is installed
if ! command -v kubectl &> /dev/null; then
    print_error "kubectl is not installed. Please install kubectl first."
    exit 1
fi

# Check if namespace exists
if ! kubectl get namespace "$NAMESPACE" &> /dev/null; then
    print_warning "Namespace $NAMESPACE does not exist. Creating it..."
    kubectl create namespace "$NAMESPACE"
    print_status "Namespace $NAMESPACE created"
fi

# Deploy Service Registry Setup (ConfigMaps, RBAC)
echo ""
echo -e "${YELLOW}Step 1: Deploying Service Registry Setup...${NC}"
if kubectl apply -f "$INFRA_DIR/service-registry-setup.yaml"; then
    print_status "Service Registry setup deployed"
else
    print_error "Failed to deploy Service Registry setup"
    exit 1
fi

# Wait a moment for ConfigMaps to be created
sleep 2

# Deploy Consul
echo ""
echo -e "${YELLOW}Step 2: Deploying Consul...${NC}"
if kubectl apply -f "$INFRA_DIR/service-registry-consul.yaml"; then
    print_status "Consul deployment created"
else
    print_error "Failed to deploy Consul"
    exit 1
fi

# Wait for Consul to be ready
echo ""
echo -e "${YELLOW}Step 3: Waiting for Consul to be ready...${NC}"
echo "This may take a few minutes..."

if kubectl wait --for=condition=ready pod -l app=consul -n "$NAMESPACE" --timeout=180s; then
    print_status "Consul is ready"
else
    print_error "Consul failed to become ready within timeout"
    echo ""
    echo "Checking pod status:"
    kubectl get pods -n "$NAMESPACE" -l app=consul
    echo ""
    echo "Checking pod logs:"
    kubectl logs -n "$NAMESPACE" -l app=consul --tail=50
    exit 1
fi

# Verify deployment
echo ""
echo -e "${YELLOW}Step 4: Verifying deployment...${NC}"

# Check if Consul pod is running
CONSUL_POD=$(kubectl get pods -n "$NAMESPACE" -l app=consul -o jsonpath='{.items[0].metadata.name}')
if [ -z "$CONSUL_POD" ]; then
    print_error "No Consul pod found"
    exit 1
fi
print_status "Consul pod: $CONSUL_POD"

# Check if Consul service is available
CONSUL_SERVICE=$(kubectl get svc -n "$NAMESPACE" consul -o jsonpath='{.metadata.name}')
if [ -z "$CONSUL_SERVICE" ]; then
    print_error "Consul service not found"
    exit 1
fi
print_status "Consul service: $CONSUL_SERVICE"

# Check Consul cluster members
echo ""
echo -e "${YELLOW}Step 5: Checking Consul cluster status...${NC}"
if kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul members; then
    print_status "Consul cluster is healthy"
else
    print_warning "Could not verify Consul cluster status"
fi

# Get service endpoints
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Deployment Summary${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Namespace: $NAMESPACE"
echo ""
echo "Services:"
kubectl get svc -n "$NAMESPACE" -l app=consul
echo ""
echo "Pods:"
kubectl get pods -n "$NAMESPACE" -l app=consul
echo ""

# Get Consul UI access information
CONSUL_UI_NODEPORT=$(kubectl get svc consul-ui -n "$NAMESPACE" -o jsonpath='{.spec.ports[0].nodePort}')
echo -e "${GREEN}Consul UI Access:${NC}"
echo ""

# Detect cluster type
if kubectl get nodes -o jsonpath='{.items[0].status.nodeInfo.containerRuntimeVersion}' | grep -q "minikube"; then
    echo "Minikube detected. Access Consul UI with:"
    echo -e "${YELLOW}  minikube service consul-ui -n $NAMESPACE${NC}"
elif kubectl get nodes -o jsonpath='{.items[0].metadata.name}' | grep -q "kind"; then
    echo "Kind detected. Access Consul UI with port-forward:"
    echo -e "${YELLOW}  kubectl port-forward svc/consul-ui 8500:8500 -n $NAMESPACE${NC}"
    echo "  Then open: http://localhost:8500"
else
    echo "Access Consul UI at NodePort: $CONSUL_UI_NODEPORT"
    NODE_IP=$(kubectl get nodes -o jsonpath='{.items[0].status.addresses[?(@.type=="ExternalIP")].address}')
    if [ -z "$NODE_IP" ]; then
        NODE_IP=$(kubectl get nodes -o jsonpath='{.items[0].status.addresses[?(@.type=="InternalIP")].address}')
    fi
    echo "  URL: http://$NODE_IP:$CONSUL_UI_NODEPORT"
fi

echo ""
echo -e "${GREEN}Service Registry Endpoints:${NC}"
echo "  HTTP API: consul.${NAMESPACE}.svc.cluster.local:8500"
echo "  DNS: consul.${NAMESPACE}.svc.cluster.local:8600"
echo ""

# Configuration information
echo -e "${GREEN}Configuration:${NC}"
echo "  Health Check Interval: 10s"
echo "  Health Check Timeout: 5s"
echo "  Deregister Critical After: 30s"
echo "  DNS Domain: consul"
echo ""

# Next steps
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Next Steps${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "1. Access the Consul UI to verify the deployment"
echo "2. Configure microservices to register with Consul"
echo "3. Implement health check endpoints in your services"
echo "4. Test service discovery using DNS or HTTP API"
echo ""
echo "For more information, see:"
echo "  $INFRA_DIR/SERVICE_REGISTRY_README.md"
echo ""

print_status "Service Registry deployment completed successfully!"
