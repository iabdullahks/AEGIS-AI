#!/bin/bash

# Deploy Configuration Service Script
# This script deploys the Configuration Service using Consul KV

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
echo -e "${GREEN}Configuration Service Deployment${NC}"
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

# Check if Consul is running (prerequisite)
echo ""
echo -e "${YELLOW}Checking prerequisites...${NC}"
if ! kubectl get pods -n "$NAMESPACE" -l app=consul | grep -q "Running"; then
    print_error "Consul is not running. Please deploy Consul first (Task 4)."
    echo "Run: ./scripts/deploy-service-registry.sh"
    exit 1
fi
print_status "Consul is running"

# Deploy Configuration Service Setup
echo ""
echo -e "${YELLOW}Step 1: Deploying Configuration Service Setup...${NC}"
if kubectl apply -f "$INFRA_DIR/config-service-setup.yaml"; then
    print_status "Configuration Service setup deployed"
else
    print_error "Failed to deploy Configuration Service setup"
    exit 1
fi

# Wait a moment for resources to be created
sleep 2

# Deploy Configuration Service (Consul KV initialization)
echo ""
echo -e "${YELLOW}Step 2: Deploying Configuration Service (Consul KV)...${NC}"
if kubectl apply -f "$INFRA_DIR/config-service-consul-kv.yaml"; then
    print_status "Configuration Service deployment created"
else
    print_error "Failed to deploy Configuration Service"
    exit 1
fi

# Wait for initialization job to complete
echo ""
echo -e "${YELLOW}Step 3: Waiting for Configuration Service initialization...${NC}"
echo "This may take a few minutes..."

# Wait for job to complete
if kubectl wait --for=condition=complete job/config-service-init -n "$NAMESPACE" --timeout=180s 2>/dev/null; then
    print_status "Configuration Service initialized successfully"
elif kubectl wait --for=condition=failed job/config-service-init -n "$NAMESPACE" --timeout=5s 2>/dev/null; then
    print_error "Configuration Service initialization failed"
    echo ""
    echo "Checking job logs:"
    kubectl logs -n "$NAMESPACE" job/config-service-init --tail=50
    exit 1
else
    print_warning "Initialization job is still running. Checking status..."
    kubectl get jobs -n "$NAMESPACE" -l app=config-service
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

# Check if configurations were initialized
echo ""
echo -e "${YELLOW}Step 5: Checking configuration initialization...${NC}"
if kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv get config/initialized &> /dev/null; then
    print_status "Configurations initialized in Consul KV"
    
    # Get initialization timestamp
    INIT_TIME=$(kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv get config/initialized_at 2>/dev/null || echo "unknown")
    echo "  Initialized at: $INIT_TIME"
else
    print_warning "Configurations not yet initialized. Check job logs."
fi

# Count configuration keys
echo ""
echo -e "${YELLOW}Step 6: Counting configuration keys...${NC}"
KEY_COUNT=$(kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv get -keys config/ 2>/dev/null | wc -l || echo "0")
print_status "Total configuration keys: $KEY_COUNT"

# Show sample configurations
echo ""
echo -e "${YELLOW}Step 7: Sample configurations...${NC}"
echo ""
echo "Global configurations:"
kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv get -recurse config/global/ 2>/dev/null | head -10 || echo "  (none found)"
echo ""
echo "Development environment configurations:"
kubectl exec -n "$NAMESPACE" "$CONSUL_POD" -- consul kv get -recurse config/dev/ 2>/dev/null | head -10 || echo "  (none found)"

# Get deployment summary
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Deployment Summary${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Namespace: $NAMESPACE"
echo ""
echo "ConfigMaps:"
kubectl get configmaps -n "$NAMESPACE" -l app=config-service
echo ""
echo "Secrets:"
kubectl get secrets -n "$NAMESPACE" -l app=config-service
echo ""
echo "Jobs:"
kubectl get jobs -n "$NAMESPACE" -l app=config-service
echo ""

# Configuration access information
echo -e "${GREEN}Configuration Access:${NC}"
echo ""
echo "Consul HTTP API:"
echo "  Internal: http://consul.${NAMESPACE}.svc.cluster.local:8500"
echo ""
echo "Configuration Structure:"
echo "  config/"
echo "    ├── global/          # Global configurations"
echo "    ├── dev/             # Development environment"
echo "    ├── staging/         # Staging environment"
echo "    └── production/      # Production environment"
echo ""

# Client library information
echo -e "${GREEN}Client Libraries:${NC}"
echo ""
echo "TypeScript/JavaScript:"
echo "  ConfigMap: config-service-client-lib"
echo "  Key: config-client.ts"
echo ""
echo "Python:"
echo "  ConfigMap: config-service-client-lib"
echo "  Key: config-client.py"
echo ""

# Example usage
echo -e "${GREEN}Example Usage:${NC}"
echo ""
echo "Get a configuration value:"
echo -e "${YELLOW}  kubectl exec -n $NAMESPACE $CONSUL_POD -- \\${NC}"
echo -e "${YELLOW}    consul kv get config/dev/auth-service/jwt/expiration${NC}"
echo ""
echo "Set a configuration value:"
echo -e "${YELLOW}  kubectl exec -n $NAMESPACE $CONSUL_POD -- \\${NC}"
echo -e "${YELLOW}    consul kv put config/dev/auth-service/jwt/expiration 7200${NC}"
echo ""
echo "List all configurations:"
echo -e "${YELLOW}  kubectl exec -n $NAMESPACE $CONSUL_POD -- \\${NC}"
echo -e "${YELLOW}    consul kv get -recurse config/${NC}"
echo ""
echo "Export configurations (backup):"
echo -e "${YELLOW}  kubectl exec -n $NAMESPACE $CONSUL_POD -- \\${NC}"
echo -e "${YELLOW}    consul kv export config/ > config-backup.json${NC}"
echo ""

# Security recommendations
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Security Recommendations${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "1. Update secrets in production:"
echo "   - Database passwords"
echo "   - JWT secrets"
echo "   - OAuth credentials"
echo "   - Encryption keys"
echo ""
echo "2. Enable Consul ACLs for production"
echo "3. Use TLS for Consul communication"
echo "4. Implement secret rotation policies"
echo "5. Audit configuration changes"
echo ""

# Next steps
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Next Steps${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "1. Review and update configuration values for your environment"
echo "2. Update secrets in config-secrets Secret"
echo "3. Configure microservices to use Configuration Service"
echo "4. Implement configuration watchers in services"
echo "5. Set up staging and production configurations"
echo ""
echo "For more information, see:"
echo "  $INFRA_DIR/CONFIG_SERVICE_README.md"
echo ""

print_status "Configuration Service deployment completed successfully!"

