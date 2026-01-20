#!/bin/bash

# Deploy API Gateway to Kubernetes
# Usage: ./deploy-api-gateway.sh [dev|staging|prod]

set -e

ENVIRONMENT=${1:-dev}

echo "Deploying API Gateway to $ENVIRONMENT environment..."

case $ENVIRONMENT in
  dev)
    NAMESPACE="verifywise-dev"
    CONFIG_FILE="../infrastructure/api-gateway-configmap.yaml"
    DEPLOYMENT_FILE="../infrastructure/api-gateway-deployment.yaml"
    ;;
  staging)
    NAMESPACE="verifywise-staging"
    CONFIG_FILE="../infrastructure/api-gateway-staging.yaml"
    DEPLOYMENT_FILE="../infrastructure/api-gateway-staging.yaml"
    ;;
  prod)
    NAMESPACE="verifywise-prod"
    CONFIG_FILE="../infrastructure/api-gateway-prod.yaml"
    DEPLOYMENT_FILE="../infrastructure/api-gateway-prod.yaml"
    ;;
  *)
    echo "Invalid environment: $ENVIRONMENT"
    echo "Usage: ./deploy-api-gateway.sh [dev|staging|prod]"
    exit 1
    ;;
esac

# Check if namespace exists
if ! kubectl get namespace $NAMESPACE &> /dev/null; then
    echo "Error: Namespace $NAMESPACE does not exist"
    echo "Please run: kubectl apply -f ../infrastructure/namespaces.yaml"
    exit 1
fi

# Apply ConfigMap
echo "Applying API Gateway ConfigMap..."
kubectl apply -f $CONFIG_FILE

# Apply Deployment
echo "Applying API Gateway Deployment..."
kubectl apply -f $DEPLOYMENT_FILE

# Wait for deployment to be ready
echo "Waiting for API Gateway deployment to be ready..."
kubectl rollout status deployment/api-gateway -n $NAMESPACE --timeout=300s

# Get service information
echo ""
echo "API Gateway deployed successfully!"
echo ""
echo "Service information:"
kubectl get service api-gateway -n $NAMESPACE

echo ""
echo "Pod status:"
kubectl get pods -n $NAMESPACE -l app=api-gateway

echo ""
echo "To test the API Gateway health endpoint:"

# Get the LoadBalancer IP or use port-forward
EXTERNAL_IP=$(kubectl get service api-gateway -n $NAMESPACE -o jsonpath='{.status.loadBalancer.ingress[0].ip}' 2>/dev/null || echo "")

if [ -z "$EXTERNAL_IP" ]; then
    echo "  kubectl port-forward -n $NAMESPACE service/api-gateway 8080:80"
    echo "  curl http://localhost:8080/health"
else
    echo "  curl http://$EXTERNAL_IP/health"
fi

echo ""
echo "To view logs:"
echo "  kubectl logs -n $NAMESPACE -l app=api-gateway -f"

echo ""
echo "To scale the deployment:"
echo "  kubectl scale deployment/api-gateway -n $NAMESPACE --replicas=<count>"
