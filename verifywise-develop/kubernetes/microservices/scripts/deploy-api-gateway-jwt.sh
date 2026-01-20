#!/bin/bash

# Deploy API Gateway with JWT Validation
# This script deploys the enhanced API Gateway with JWT validation and feature flags

set -e

NAMESPACE="verifywise-dev"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="$SCRIPT_DIR/../infrastructure"

echo "=========================================="
echo "Deploying API Gateway with JWT Validation"
echo "=========================================="

# Check if namespace exists
if ! kubectl get namespace $NAMESPACE &> /dev/null; then
    echo "Error: Namespace $NAMESPACE does not exist"
    echo "Please run setup-minikube.sh or setup-kind.sh first"
    exit 1
fi

# Check if OpenResty image is available
echo ""
echo "Checking OpenResty image availability..."
if ! docker pull openresty/openresty:alpine &> /dev/null; then
    echo "Warning: Could not pull OpenResty image. Continuing anyway..."
fi

# Install lua-resty-jwt library in OpenResty
echo ""
echo "Note: The OpenResty image needs lua-resty-jwt library"
echo "You may need to build a custom image with:"
echo "  opm install SkyLothar/lua-resty-jwt"
echo ""

# Apply ConfigMaps
echo "Applying ConfigMaps..."
kubectl apply -f "$INFRA_DIR/api-gateway-with-jwt.yaml"

# Apply Secrets (update with actual secrets in production)
echo ""
echo "Applying Secrets..."
echo "WARNING: Using default secrets. Update these in production!"
kubectl apply -f "$INFRA_DIR/api-gateway-deployment-jwt.yaml"

# Apply Deployment and Service
echo ""
echo "Deploying API Gateway..."
kubectl apply -f "$INFRA_DIR/api-gateway-deployment-jwt.yaml"

# Wait for deployment to be ready
echo ""
echo "Waiting for API Gateway to be ready..."
kubectl wait --for=condition=available --timeout=120s \
    deployment/api-gateway-jwt -n $NAMESPACE

# Get service information
echo ""
echo "=========================================="
echo "API Gateway Deployment Complete!"
echo "=========================================="
echo ""
echo "Service Information:"
kubectl get svc api-gateway-jwt -n $NAMESPACE

echo ""
echo "Pod Status:"
kubectl get pods -n $NAMESPACE -l app=api-gateway,version=jwt-enabled

echo ""
echo "=========================================="
echo "Configuration:"
echo "=========================================="
echo "Feature Flags:"
kubectl get configmap feature-flags -n $NAMESPACE -o yaml | grep -A 10 "data:"

echo ""
echo "=========================================="
echo "Testing the API Gateway:"
echo "=========================================="
echo ""
echo "1. Get the API Gateway URL:"
echo "   minikube service api-gateway-jwt -n $NAMESPACE --url"
echo ""
echo "2. Test health endpoint:"
echo "   curl \$(minikube service api-gateway-jwt -n $NAMESPACE --url)/health"
echo ""
echo "3. Test Auth Service routing (login):"
echo "   curl -X POST \$(minikube service api-gateway-jwt -n $NAMESPACE --url)/api/auth/login \\"
echo "     -H 'Content-Type: application/json' \\"
echo "     -d '{\"email\":\"test@example.com\",\"password\":\"password\"}'"
echo ""
echo "4. Test JWT validation (protected endpoint):"
echo "   curl \$(minikube service api-gateway-jwt -n $NAMESPACE --url)/api/users \\"
echo "     -H 'Authorization: Bearer YOUR_JWT_TOKEN'"
echo ""
echo "=========================================="
echo "Feature Flag Management:"
echo "=========================================="
echo ""
echo "To toggle Auth Service routing:"
echo "  kubectl edit configmap feature-flags -n $NAMESPACE"
echo "  Change 'auth-service-enabled' to 'true' or 'false'"
echo ""
echo "To update JWT secret:"
echo "  kubectl edit secret auth-service-secrets -n $NAMESPACE"
echo ""
echo "=========================================="
