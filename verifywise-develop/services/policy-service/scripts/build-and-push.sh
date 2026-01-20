#!/bin/bash

# Build and push Docker image for Policy Service
# Usage: ./scripts/build-and-push.sh [tag]

set -e

# Configuration
SERVICE_NAME="policy-service"
REGISTRY="${DOCKER_REGISTRY:-verifywise}"
TAG="${1:-latest}"
IMAGE_NAME="${REGISTRY}/${SERVICE_NAME}:${TAG}"

echo "=========================================="
echo "Building and Pushing Policy Service"
echo "=========================================="
echo "Service: ${SERVICE_NAME}"
echo "Registry: ${REGISTRY}"
echo "Tag: ${TAG}"
echo "Full Image: ${IMAGE_NAME}"
echo "=========================================="

# Build Docker image
echo "Building Docker image..."
docker build -t ${IMAGE_NAME} -f Dockerfile .

# Tag as latest if not already
if [ "${TAG}" != "latest" ]; then
  docker tag ${IMAGE_NAME} ${REGISTRY}/${SERVICE_NAME}:latest
fi

# Push to registry
echo "Pushing image to registry..."
docker push ${IMAGE_NAME}

if [ "${TAG}" != "latest" ]; then
  docker push ${REGISTRY}/${SERVICE_NAME}:latest
fi

echo "=========================================="
echo "Build and push completed successfully!"
echo "Image: ${IMAGE_NAME}"
echo "=========================================="
