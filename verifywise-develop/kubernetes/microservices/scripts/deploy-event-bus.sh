#!/bin/bash

# Deploy Event Bus (RabbitMQ) for VerifyWise Microservices
# This script deploys RabbitMQ and configures exchanges, queues, and bindings

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INFRA_DIR="$SCRIPT_DIR/../infrastructure"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Deploying RabbitMQ Event Bus${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    echo -e "${RED}Error: kubectl is not installed${NC}"
    exit 1
fi

# Check if namespace exists
if ! kubectl get namespace verifywise &> /dev/null; then
    echo -e "${YELLOW}Namespace 'verifywise' does not exist. Creating it...${NC}"
    kubectl create namespace verifywise
fi

# Deploy RabbitMQ
echo -e "${YELLOW}Step 1: Deploying RabbitMQ StatefulSet...${NC}"
kubectl apply -f "$INFRA_DIR/event-bus-rabbitmq.yaml"

# Wait for RabbitMQ to be ready
echo -e "${YELLOW}Step 2: Waiting for RabbitMQ to be ready...${NC}"
echo "This may take a few minutes..."

kubectl wait --for=condition=ready pod -l app=rabbitmq -n verifywise --timeout=300s

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ RabbitMQ is ready${NC}"
else
    echo -e "${RED}✗ RabbitMQ failed to become ready${NC}"
    echo "Checking pod status..."
    kubectl get pods -n verifywise -l app=rabbitmq
    echo ""
    echo "Checking pod logs..."
    kubectl logs -n verifywise -l app=rabbitmq --tail=50
    exit 1
fi

# Run setup job to configure exchanges and queues
echo -e "${YELLOW}Step 3: Configuring RabbitMQ exchanges and queues...${NC}"
kubectl apply -f "$INFRA_DIR/event-bus-setup.yaml"

# Wait for setup job to complete
echo "Waiting for setup job to complete..."
kubectl wait --for=condition=complete job/rabbitmq-setup -n verifywise --timeout=120s

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ RabbitMQ configuration completed${NC}"
    echo ""
    echo "Setup job logs:"
    kubectl logs -n verifywise job/rabbitmq-setup
else
    echo -e "${RED}✗ RabbitMQ configuration failed${NC}"
    echo "Checking job status..."
    kubectl describe job rabbitmq-setup -n verifywise
    echo ""
    echo "Job logs:"
    kubectl logs -n verifywise job/rabbitmq-setup
    exit 1
fi

# Display deployment status
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Deployment Summary${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

echo "RabbitMQ Pods:"
kubectl get pods -n verifywise -l app=rabbitmq

echo ""
echo "RabbitMQ Services:"
kubectl get svc -n verifywise -l app=rabbitmq

echo ""
echo "RabbitMQ PVC:"
kubectl get pvc -n verifywise rabbitmq-data

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Access Information${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Get RabbitMQ credentials
RABBITMQ_USER=$(kubectl get secret rabbitmq-secret -n verifywise -o jsonpath='{.data.rabbitmq-username}' | base64 -d)
RABBITMQ_PASS=$(kubectl get secret rabbitmq-secret -n verifywise -o jsonpath='{.data.rabbitmq-password}' | base64 -d)

echo "RabbitMQ AMQP URL (internal):"
echo "  amqp://$RABBITMQ_USER:$RABBITMQ_PASS@rabbitmq.verifywise.svc.cluster.local:5672"
echo ""

echo "RabbitMQ Management UI:"
echo "  To access the management UI, run:"
echo "  kubectl port-forward -n verifywise svc/rabbitmq 15672:15672"
echo "  Then open: http://localhost:15672"
echo "  Username: $RABBITMQ_USER"
echo "  Password: $RABBITMQ_PASS"
echo ""

echo "RabbitMQ Prometheus Metrics:"
echo "  Available at: http://rabbitmq.verifywise.svc.cluster.local:15692/metrics"
echo ""

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Event Bus Topology${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

echo "Exchanges created:"
echo "  - user.events (topic)"
echo "  - project.events (topic)"
echo "  - risk.events (topic)"
echo "  - model.events (topic)"
echo "  - policy.events (topic)"
echo "  - evaluation.events (topic)"
echo "  - notification.events (topic)"
echo "  - dlx (dead letter exchange)"
echo ""

echo "Dead Letter Queues:"
echo "  - user.events.dlq"
echo "  - project.events.dlq"
echo "  - risk.events.dlq"
echo "  - model.events.dlq"
echo "  - policy.events.dlq"
echo "  - evaluation.events.dlq"
echo "  - notification.events.dlq"
echo ""

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Next Steps${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "1. Access the RabbitMQ Management UI to verify the configuration"
echo "2. Services can now publish and consume events using the exchanges"
echo "3. Monitor the event bus using Prometheus metrics"
echo "4. Check dead letter queues for failed message processing"
echo ""

echo -e "${GREEN}✓ Event Bus deployment completed successfully!${NC}"
