#!/bin/bash

# Build and Push Evaluation Service Docker Image
# This script builds the Docker image and pushes it to a container registry

set -e

# Configuration
SERVICE_NAME="evaluation-service"
IMAGE_NAME="${SERVICE_NAME}"
VERSION="${1:-latest}"
REGISTRY="${DOCKER_REGISTRY:-localhost:5000}"
FULL_IMAGE_NAME="${REGISTRY}/${IMAGE_NAME}:${VERSION}"

echo "=========================================="
echo "Building Evaluation Service Docker Image"
echo "=========================================="
echo "Service: ${SERVICE_NAME}"
echo "Image: ${FULL_IMAGE_NAME}"
echo "Version: ${VERSION}"
echo "=========================================="

# Navigate to project root
cd "$(dirname "$0")/../.."

# Build the Docker image
echo "Building Docker image..."
docker build \
  -f EvalServer/Dockerfile \
  -t ${IMAGE_NAME}:${VERSION} \
  -t ${IMAGE_NAME}:latest \
  -t ${FULL_IMAGE_NAME} \
  .

echo "✓ Docker image built successfully"

# Push to registry if not localhost
if [ "${REGISTRY}" != "localhost:5000" ]; then
  echo "Pushing image to registry..."
  docker push ${FULL_IMAGE_NAME}
  
  if [ "${VERSION}" != "latest" ]; then
    docker tag ${IMAGE_NAME}:${VERSION} ${REGISTRY}/${IMAGE_NAME}:latest
    docker push ${REGISTRY}/${IMAGE_NAME}:latest
  fi
  
  echo "✓ Image pushed to registry successfully"
else
  echo "⚠ Skipping push to localhost registry"
  echo "  To push to a remote registry, set DOCKER_REGISTRY environment variable"
fi

echo ""
echo "=========================================="
echo "Build Complete!"
echo "=========================================="
echo "Image: ${FULL_IMAGE_NAME}"
echo ""
echo "Next steps:"
echo "  1. Deploy to Kubernetes: ./scripts/deploy-k8s.sh"
echo "  2. Test deployment: ./scripts/test-deployment.sh"
echo "=========================================="
