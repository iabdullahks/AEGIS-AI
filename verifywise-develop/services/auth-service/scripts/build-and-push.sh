#!/bin/bash

# Build and Push Auth Service Docker Image
# This script builds the Docker image and pushes it to a container registry

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
SERVICE_NAME="auth-service"
VERSION="${VERSION:-latest}"
REGISTRY="${DOCKER_REGISTRY:-localhost:5000}"
IMAGE_NAME="${REGISTRY}/${SERVICE_NAME}:${VERSION}"

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Building and Pushing Auth Service${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo -e "${RED}Error: Docker is not running${NC}"
    exit 1
fi

# Navigate to service directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE_DIR="$(dirname "$SCRIPT_DIR")"
cd "$SERVICE_DIR"

echo -e "${YELLOW}Service Directory: ${SERVICE_DIR}${NC}"
echo -e "${YELLOW}Image Name: ${IMAGE_NAME}${NC}"
echo ""

# Build Docker image
echo -e "${GREEN}Step 1: Building Docker image...${NC}"
docker build -t "${SERVICE_NAME}:${VERSION}" -t "${IMAGE_NAME}" .

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Docker image built successfully${NC}"
else
    echo -e "${RED}✗ Failed to build Docker image${NC}"
    exit 1
fi

echo ""

# Tag image with additional tags if specified
if [ -n "$ADDITIONAL_TAGS" ]; then
    echo -e "${GREEN}Step 2: Tagging image with additional tags...${NC}"
    IFS=',' read -ra TAGS <<< "$ADDITIONAL_TAGS"
    for tag in "${TAGS[@]}"; do
        docker tag "${SERVICE_NAME}:${VERSION}" "${REGISTRY}/${SERVICE_NAME}:${tag}"
        echo -e "${GREEN}✓ Tagged as ${REGISTRY}/${SERVICE_NAME}:${tag}${NC}"
    done
    echo ""
fi

# Push to registry
echo -e "${GREEN}Step 3: Pushing image to registry...${NC}"
docker push "${IMAGE_NAME}"

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Image pushed successfully to ${IMAGE_NAME}${NC}"
else
    echo -e "${RED}✗ Failed to push image${NC}"
    exit 1
fi

# Push additional tags if specified
if [ -n "$ADDITIONAL_TAGS" ]; then
    IFS=',' read -ra TAGS <<< "$ADDITIONAL_TAGS"
    for tag in "${TAGS[@]}"; do
        docker push "${REGISTRY}/${SERVICE_NAME}:${tag}"
        echo -e "${GREEN}✓ Pushed ${REGISTRY}/${SERVICE_NAME}:${tag}${NC}"
    done
fi

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Build and Push Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "Image: ${GREEN}${IMAGE_NAME}${NC}"
echo ""
echo "Next steps:"
echo "  1. Deploy to Kubernetes: ./scripts/deploy-k8s.sh"
echo "  2. Verify deployment: kubectl get pods -n verifywise-services"
echo ""
