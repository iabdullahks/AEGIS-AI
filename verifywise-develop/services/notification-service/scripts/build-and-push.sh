#!/bin/bash

# Build and Push Notification Service Docker Image
# This script builds the Docker image and pushes it to a container registry

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
SERVICE_NAME="notification-service"
IMAGE_NAME="${SERVICE_NAME}"
VERSION="${1:-latest}"
REGISTRY="${DOCKER_REGISTRY:-localhost:5000}"
FULL_IMAGE_NAME="${REGISTRY}/${IMAGE_NAME}:${VERSION}"

echo -e "${GREEN}Building and pushing ${SERVICE_NAME}...${NC}"
echo "Image: ${FULL_IMAGE_NAME}"

# Navigate to service directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE_DIR="$(dirname "$SCRIPT_DIR")"
cd "$SERVICE_DIR"

# Build the Docker image
echo -e "${YELLOW}Building Docker image...${NC}"
docker build -t "${IMAGE_NAME}:${VERSION}" -t "${IMAGE_NAME}:latest" .

if [ $? -ne 0 ]; then
    echo -e "${RED}Docker build failed!${NC}"
    exit 1
fi

echo -e "${GREEN}Docker image built successfully!${NC}"

# Tag for registry
echo -e "${YELLOW}Tagging image for registry...${NC}"
docker tag "${IMAGE_NAME}:${VERSION}" "${FULL_IMAGE_NAME}"
docker tag "${IMAGE_NAME}:latest" "${REGISTRY}/${IMAGE_NAME}:latest"

# Push to registry
echo -e "${YELLOW}Pushing image to registry...${NC}"
docker push "${FULL_IMAGE_NAME}"
docker push "${REGISTRY}/${IMAGE_NAME}:latest"

if [ $? -ne 0 ]; then
    echo -e "${RED}Docker push failed!${NC}"
    echo -e "${YELLOW}Note: If using a local registry, make sure it's running:${NC}"
    echo "  docker run -d -p 5000:5000 --name registry registry:2"
    exit 1
fi

echo -e "${GREEN}Docker image pushed successfully!${NC}"
echo ""
echo "Image details:"
echo "  Name: ${FULL_IMAGE_NAME}"
echo "  Size: $(docker images ${IMAGE_NAME}:${VERSION} --format "{{.Size}}")"
echo ""
echo -e "${GREEN}Build and push complete!${NC}"
