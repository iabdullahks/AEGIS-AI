# Cloud Provider Setup Guide

This guide provides instructions for setting up the VerifyWise microservices infrastructure on major cloud providers.

## Table of Contents

- [Amazon EKS (AWS)](#amazon-eks-aws)
- [Google GKE (Google Cloud)](#google-gke-google-cloud)
- [Azure AKS (Microsoft Azure)](#azure-aks-microsoft-azure)
- [Post-Setup Configuration](#post-setup-configuration)

---

## Amazon EKS (AWS)

### Prerequisites

- AWS CLI installed and configured
- eksctl CLI tool
- kubectl CLI tool
- Helm 3.x

### Installation

```bash
# Install eksctl (if not already installed)
# macOS
brew tap weaveworks/tap
brew install weaveworks/tap/eksctl

# Linux
curl --silent --location "https://github.com/weaveworks/eksctl/releases/latest/download/eksctl_$(uname -s)_amd64.tar.gz" | tar xz -C /tmp
sudo mv /tmp/eksctl /usr/local/bin
```

### Create EKS Cluster

```bash
# Create cluster configuration
cat > eks-cluster.yaml <<EOF
apiVersion: eksctl.io/v1alpha5
kind: ClusterConfig

metadata:
  name: verifywise
  region: us-east-1
  version: "1.28"

managedNodeGroups:
  - name: verifywise-nodes
    instanceType: t3.large
    desiredCapacity: 3
    minSize: 2
    maxSize: 5
    volumeSize: 50
    ssh:
      allow: false
    labels:
      role: worker
    tags:
      Environment: production
      Project: verifywise

iam:
  withOIDC: true

addons:
  - name: vpc-cni
  - name: coredns
  - name: kube-proxy
  - name: aws-ebs-csi-driver
EOF

# Create the cluster
eksctl create cluster -f eks-cluster.yaml

# This will take 15-20 minutes
```

### Configure kubectl

```bash
# Update kubeconfig
aws eks update-kubeconfig --region us-east-1 --name verifywise

# Verify connection
kubectl get nodes
```

### Install AWS Load Balancer Controller

```bash
# Create IAM policy
curl -o iam_policy.json https://raw.githubusercontent.com/kubernetes-sigs/aws-load-balancer-controller/main/docs/install/iam_policy.json

aws iam create-policy \
    --policy-name AWSLoadBalancerControllerIAMPolicy \
    --policy-document file://iam_policy.json

# Create service account
eksctl create iamserviceaccount \
  --cluster=verifywise \
  --namespace=kube-system \
  --name=aws-load-balancer-controller \
  --attach-policy-arn=arn:aws:iam::<AWS_ACCOUNT_ID>:policy/AWSLoadBalancerControllerIAMPolicy \
  --override-existing-serviceaccounts \
  --approve

# Install controller using Helm
helm repo add eks https://aws.github.io/eks-charts
helm repo update

helm install aws-load-balancer-controller eks/aws-load-balancer-controller \
  -n kube-system \
  --set clusterName=verifywise \
  --set serviceAccount.create=false \
  --set serviceAccount.name=aws-load-balancer-controller
```

### Install EBS CSI Driver

```bash
# Create IAM role for EBS CSI driver
eksctl create iamserviceaccount \
  --name ebs-csi-controller-sa \
  --namespace kube-system \
  --cluster verifywise \
  --attach-policy-arn arn:aws:iam::aws:policy/service-role/AmazonEBSCSIDriverPolicy \
  --approve \
  --role-only \
  --role-name AmazonEKS_EBS_CSI_DriverRole

# Install EBS CSI driver
kubectl apply -k "github.com/kubernetes-sigs/aws-ebs-csi-driver/deploy/kubernetes/overlays/stable/?ref=master"
```

### Apply VerifyWise Infrastructure

```bash
# Apply namespaces and RBAC
kubectl apply -f infrastructure/namespaces.yaml
kubectl apply -f infrastructure/rbac.yaml

# Install infrastructure components
./scripts/install-infrastructure.sh
```

### Cleanup

```bash
# Delete the cluster
eksctl delete cluster --name verifywise --region us-east-1
```

---

## Google GKE (Google Cloud)

### Prerequisites

- gcloud CLI installed and configured
- kubectl CLI tool
- Helm 3.x

### Installation

```bash
# Install gcloud (if not already installed)
# Follow instructions at: https://cloud.google.com/sdk/docs/install

# Initialize gcloud
gcloud init
```

### Create GKE Cluster

```bash
# Set project and region
export PROJECT_ID=your-project-id
export REGION=us-central1
export CLUSTER_NAME=verifywise

gcloud config set project $PROJECT_ID
gcloud config set compute/region $REGION

# Create cluster
gcloud container clusters create $CLUSTER_NAME \
  --region $REGION \
  --num-nodes 1 \
  --machine-type n1-standard-4 \
  --disk-size 50 \
  --enable-autoscaling \
  --min-nodes 2 \
  --max-nodes 5 \
  --enable-autorepair \
  --enable-autoupgrade \
  --enable-ip-alias \
  --network "default" \
  --subnetwork "default" \
  --cluster-version "1.28" \
  --addons HorizontalPodAutoscaling,HttpLoadBalancing,GcePersistentDiskCsiDriver

# This will take 5-10 minutes
```

### Configure kubectl

```bash
# Get credentials
gcloud container clusters get-credentials $CLUSTER_NAME --region $REGION

# Verify connection
kubectl get nodes
```

### Configure Workload Identity (Recommended)

```bash
# Enable Workload Identity on cluster
gcloud container clusters update $CLUSTER_NAME \
  --region $REGION \
  --workload-pool=$PROJECT_ID.svc.id.goog

# Configure node pool
gcloud container node-pools update default-pool \
  --cluster=$CLUSTER_NAME \
  --region=$REGION \
  --workload-metadata=GKE_METADATA
```

### Apply VerifyWise Infrastructure

```bash
# Apply namespaces and RBAC
kubectl apply -f infrastructure/namespaces.yaml
kubectl apply -f infrastructure/rbac.yaml

# Install infrastructure components
./scripts/install-infrastructure.sh
```

### Cleanup

```bash
# Delete the cluster
gcloud container clusters delete $CLUSTER_NAME --region $REGION
```

---

## Azure AKS (Microsoft Azure)

### Prerequisites

- Azure CLI installed and configured
- kubectl CLI tool
- Helm 3.x

### Installation

```bash
# Install Azure CLI (if not already installed)
# Follow instructions at: https://docs.microsoft.com/en-us/cli/azure/install-azure-cli

# Login to Azure
az login
```

### Create AKS Cluster

```bash
# Set variables
export RESOURCE_GROUP=verifywise-rg
export CLUSTER_NAME=verifywise
export LOCATION=eastus

# Create resource group
az group create --name $RESOURCE_GROUP --location $LOCATION

# Create AKS cluster
az aks create \
  --resource-group $RESOURCE_GROUP \
  --name $CLUSTER_NAME \
  --node-count 3 \
  --node-vm-size Standard_D4s_v3 \
  --enable-cluster-autoscaler \
  --min-count 2 \
  --max-count 5 \
  --kubernetes-version 1.28 \
  --enable-addons monitoring \
  --generate-ssh-keys \
  --network-plugin azure \
  --enable-managed-identity

# This will take 5-10 minutes
```

### Configure kubectl

```bash
# Get credentials
az aks get-credentials --resource-group $RESOURCE_GROUP --name $CLUSTER_NAME

# Verify connection
kubectl get nodes
```

### Install NGINX Ingress Controller

```bash
# Create namespace
kubectl create namespace ingress-nginx

# Install using Helm
helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx
helm repo update

helm install ingress-nginx ingress-nginx/ingress-nginx \
  --namespace ingress-nginx \
  --set controller.service.annotations."service\.beta\.kubernetes\.io/azure-load-balancer-health-probe-request-path"=/healthz
```

### Apply VerifyWise Infrastructure

```bash
# Apply namespaces and RBAC
kubectl apply -f infrastructure/namespaces.yaml
kubectl apply -f infrastructure/rbac.yaml

# Install infrastructure components
./scripts/install-infrastructure.sh
```

### Cleanup

```bash
# Delete the cluster
az aks delete --resource-group $RESOURCE_GROUP --name $CLUSTER_NAME --yes --no-wait

# Delete resource group (optional)
az group delete --name $RESOURCE_GROUP --yes --no-wait
```

---

## Post-Setup Configuration

After creating your cluster on any cloud provider, follow these steps:

### 1. Verify Cluster Setup

```bash
# Run verification script
./scripts/verify-setup.sh
```

### 2. Configure DNS (for production)

#### AWS Route 53
```bash
# Get load balancer hostname
kubectl get ingress -n verifywise-dev

# Create Route 53 record pointing to the load balancer
```

#### GCP Cloud DNS
```bash
# Get load balancer IP
kubectl get ingress -n verifywise-dev

# Create Cloud DNS record pointing to the IP
```

#### Azure DNS
```bash
# Get load balancer IP
kubectl get ingress -n verifywise-dev

# Create Azure DNS record pointing to the IP
```

### 3. Configure SSL/TLS

Install cert-manager for automatic SSL certificate management:

```bash
# Install cert-manager
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.13.0/cert-manager.yaml

# Create ClusterIssuer for Let's Encrypt
cat <<EOF | kubectl apply -f -
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: letsencrypt-prod
spec:
  acme:
    server: https://acme-v02.api.letsencrypt.org/directory
    email: your-email@example.com
    privateKeySecretRef:
      name: letsencrypt-prod
    solvers:
    - http01:
        ingress:
          class: nginx
EOF
```

### 4. Set Up Monitoring

```bash
# Install Prometheus and Grafana (covered in Phase 1, Task 6)
# See tasks.md for detailed instructions
```

### 5. Configure Backups

#### AWS
- Use AWS Backup or Velero with S3 backend

#### GCP
- Use GCP Backup for GKE or Velero with GCS backend

#### Azure
- Use Azure Backup or Velero with Azure Blob Storage backend

### 6. Security Hardening

```bash
# Apply network policies
kubectl apply -f infrastructure/network-policies.yaml

# Enable Pod Security Standards
kubectl label namespace verifywise-dev pod-security.kubernetes.io/enforce=restricted
kubectl label namespace verifywise-staging pod-security.kubernetes.io/enforce=restricted
kubectl label namespace verifywise-prod pod-security.kubernetes.io/enforce=restricted
```

---

## Cost Optimization Tips

### AWS
- Use Spot Instances for non-production workloads
- Enable cluster autoscaler
- Use AWS Savings Plans

### GCP
- Use Preemptible VMs for non-production workloads
- Enable cluster autoscaler
- Use Committed Use Discounts

### Azure
- Use Spot VMs for non-production workloads
- Enable cluster autoscaler
- Use Azure Reserved VM Instances

---

## Troubleshooting

### Connection Issues
```bash
# Check cluster status
kubectl cluster-info
kubectl get nodes

# Check pod status
kubectl get pods --all-namespaces
```

### Authentication Issues
```bash
# AWS
aws eks update-kubeconfig --region <region> --name <cluster-name>

# GCP
gcloud container clusters get-credentials <cluster-name> --region <region>

# Azure
az aks get-credentials --resource-group <rg> --name <cluster-name>
```

### Resource Issues
```bash
# Check resource usage
kubectl top nodes
kubectl top pods --all-namespaces

# Check resource quotas
kubectl get resourcequota --all-namespaces
```

---

## Additional Resources

- [AWS EKS Documentation](https://docs.aws.amazon.com/eks/)
- [GCP GKE Documentation](https://cloud.google.com/kubernetes-engine/docs)
- [Azure AKS Documentation](https://docs.microsoft.com/en-us/azure/aks/)
- [Kubernetes Documentation](https://kubernetes.io/docs/)
