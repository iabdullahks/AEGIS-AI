#!/bin/bash

# Build and Push Script for Reporting Service
# This script builds the Docker image and pushes it to the registry

set -e

# Configuration
SERVICE_NAME="reporting-service"
REGISTRY="verifywise"
VERSION=${1:-latest}
IMAGE_NAME="${REGISTRY}/${SERVICE_NAME}:${VERSION}"

echo "🏗️  Building and pushing ${SERVICE_NAME}..."
echo "📦 Image: ${IMAGE_NAME}"

# Navigate to service directory
cd "$(dirname "$0")/.."

# Build the Docker image
echo "🔨 Building Docker image..."
docker build -t ${IMAGE_NAME} .

# Tag as latest if version is not latest
if [ "$VERSION" != "latest" ]; then
    docker tag ${IMAGE_NAME} ${REGISTRY}/${SERVICE_NAME}:latest
fi

# Push to registry
echo "📤 Pushing to registry..."
docker push ${IMAGE_NAME}

if [ "$VERSION" != "latest" ]; then
    docker push ${REGISTRY}/${SERVICE_NAME}:latest
fi

echo "✅ Successfully built and pushed ${IMAGE_NAME}"

# Display image info
echo "📋 Image Information:"
docker images ${REGISTRY}/${SERVICE_NAME} --format "table {{.Repository}}\t{{.Tag}}\t{{.Size}}\t{{.CreatedAt}}"

echo "🎉 Build and push completed successfully!"