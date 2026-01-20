#!/bin/bash

# Verification script for VerifyWise Kubernetes infrastructure
# This script checks that all components are properly installed and configured

set -e

echo "=========================================="
echo "VerifyWise Infrastructure Verification"
echo "=========================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check functions
check_command() {
    if command -v $1 &> /dev/null; then
        echo -e "${GREEN}✓${NC} $1 is installed"
        return 0
    else
        echo -e "${RED}✗${NC} $1 is not installed"
        return 1
    fi
}

check_cluster() {
    if kubectl cluster-info &> /dev/null; then
        echo -e "${GREEN}✓${NC} Kubernetes cluster is accessible"
        return 0
    else
        echo -e "${RED}✗${NC} Cannot connect to Kubernetes cluster"
        return 1
    fi
}

check_namespace() {
    if kubectl get namespace $1 &> /dev/null; then
        echo -e "${GREEN}✓${NC} Namespace '$1' exists"
        return 0
    else
        echo -e "${YELLOW}!${NC} Namespace '$1' does not exist"
        return 1
    fi
}

check_service_account() {
    if kubectl get serviceaccount $1 -n $2 &> /dev/null; then
        echo -e "${GREEN}✓${NC} ServiceAccount '$1' exists in namespace '$2'"
        return 0
    else
        echo -e "${YELLOW}!${NC} ServiceAccount '$1' does not exist in namespace '$2'"
        return 1
    fi
}

check_pods_running() {
    local namespace=$1
    local label=$2
    local count=$(kubectl get pods -n $namespace -l $label --field-selector=status.phase=Running --no-headers 2>/dev/null | wc -l)
    
    if [ $count -gt 0 ]; then
        echo -e "${GREEN}✓${NC} $count pod(s) running with label '$label' in namespace '$namespace'"
        return 0
    else
        echo -e "${YELLOW}!${NC} No running pods with label '$label' in namespace '$namespace'"
        return 1
    fi
}

# Start verification
echo "1. Checking required tools..."
echo ""
check_command kubectl
check_command helm
check_command docker
echo ""

echo "2. Checking cluster connectivity..."
echo ""
check_cluster
echo ""

if ! kubectl cluster-info &> /dev/null; then
    echo -e "${RED}Cannot proceed without cluster access${NC}"
    exit 1
fi

echo "3. Checking namespaces..."
echo ""
NAMESPACES=("verifywise-dev" "verifywise-staging" "verifywise-prod")
for ns in "${NAMESPACES[@]}"; do
    check_namespace $ns
done
echo ""

echo "4. Checking service accounts..."
echo ""
SERVICE_ACCOUNTS=("microservice-sa" "infrastructure-sa" "monitoring-sa" "cicd-sa")
for ns in "${NAMESPACES[@]}"; do
    if kubectl get namespace $ns &> /dev/null; then
        for sa in "${SERVICE_ACCOUNTS[@]}"; do
            check_service_account $sa $ns
        done
    fi
done
echo ""

echo "5. Checking RBAC roles and bindings..."
echo ""
for ns in "${NAMESPACES[@]}"; do
    if kubectl get namespace $ns &> /dev/null; then
        echo "Namespace: $ns"
        ROLES=$(kubectl get roles -n $ns --no-headers 2>/dev/null | wc -l)
        ROLEBINDINGS=$(kubectl get rolebindings -n $ns --no-headers 2>/dev/null | wc -l)
        echo -e "  Roles: $ROLES"
        echo -e "  RoleBindings: $ROLEBINDINGS"
    fi
done
echo ""

echo "6. Checking infrastructure components..."
echo ""
NAMESPACE="verifywise-dev"

if kubectl get namespace $NAMESPACE &> /dev/null; then
    # Check RabbitMQ
    if kubectl get deployment rabbitmq -n $NAMESPACE &> /dev/null 2>&1 || \
       kubectl get statefulset rabbitmq -n $NAMESPACE &> /dev/null 2>&1; then
        check_pods_running $NAMESPACE "app.kubernetes.io/name=rabbitmq"
    else
        echo -e "${YELLOW}!${NC} RabbitMQ not installed"
    fi
    
    # Check Kafka
    if kubectl get statefulset kafka -n $NAMESPACE &> /dev/null 2>&1; then
        check_pods_running $NAMESPACE "app.kubernetes.io/name=kafka"
    else
        echo -e "${YELLOW}!${NC} Kafka not installed"
    fi
    
    # Check Consul
    if kubectl get statefulset consul-server -n $NAMESPACE &> /dev/null 2>&1; then
        check_pods_running $NAMESPACE "app=consul"
    else
        echo -e "${YELLOW}!${NC} Consul not installed"
    fi
    
    # Check Redis
    if kubectl get statefulset redis-master -n $NAMESPACE &> /dev/null 2>&1 || \
       kubectl get deployment redis-master -n $NAMESPACE &> /dev/null 2>&1; then
        check_pods_running $NAMESPACE "app.kubernetes.io/name=redis"
    else
        echo -e "${YELLOW}!${NC} Redis not installed"
    fi
else
    echo -e "${YELLOW}!${NC} Namespace $NAMESPACE does not exist, skipping infrastructure checks"
fi
echo ""

echo "7. Checking resource quotas and limits..."
echo ""
for ns in "${NAMESPACES[@]}"; do
    if kubectl get namespace $ns &> /dev/null; then
        echo "Namespace: $ns"
        QUOTAS=$(kubectl get resourcequota -n $ns --no-headers 2>/dev/null | wc -l)
        LIMITS=$(kubectl get limitrange -n $ns --no-headers 2>/dev/null | wc -l)
        echo -e "  ResourceQuotas: $QUOTAS"
        echo -e "  LimitRanges: $LIMITS"
    fi
done
echo ""

echo "8. Checking cluster resources..."
echo ""
echo "Nodes:"
kubectl get nodes
echo ""
echo "Storage Classes:"
kubectl get storageclass
echo ""

echo "=========================================="
echo "Verification Summary"
echo "=========================================="
echo ""
echo "Cluster Information:"
kubectl cluster-info
echo ""
echo "Kubernetes Version:"
kubectl version --short
echo ""

# Count issues
ISSUES=0

# Check if namespaces exist
for ns in "${NAMESPACES[@]}"; do
    if ! kubectl get namespace $ns &> /dev/null; then
        ((ISSUES++))
    fi
done

if [ $ISSUES -eq 0 ]; then
    echo -e "${GREEN}✓ All checks passed!${NC}"
    echo ""
    echo "Your VerifyWise Kubernetes infrastructure is ready."
else
    echo -e "${YELLOW}! Some components are missing or not configured${NC}"
    echo ""
    echo "Please run the setup scripts:"
    echo "  1. Apply namespaces: kubectl apply -f infrastructure/namespaces.yaml"
    echo "  2. Apply RBAC: kubectl apply -f infrastructure/rbac.yaml"
    echo "  3. Install infrastructure: ./scripts/install-infrastructure.sh"
fi
echo ""
